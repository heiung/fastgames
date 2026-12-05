import {
  get,
  onChildAdded,
  onChildRemoved,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  set,
  update,
  type DatabaseReference,
  type Unsubscribe,
} from 'firebase/database';
import {
  appendRtdbChat,
  applyRtdbGameAction,
  backToLobbyRtdbRoom,
  createRtdbRoomRecord,
  findRtdbActiveAISeat,
  joinRtdbRoom,
  leaveRtdbRoom,
  rematchRtdbRoom,
  startRtdbRoom,
  stepRtdbAI,
  tickRtdbWerewolf,
  toPublicRoomState,
  updateRtdbSettings,
  type RtdbRoomRecord,
} from '@shared/firebaseRoomReducer';
import {
  generateRoomId,
  getGameByRoomId,
  isValidRoomId,
  isValidRoomIdForGame,
  normalizeRoomId,
} from '@shared/roomId';
import { isTimedGame } from '@shared/gameRegistry';
import { GAME_CATALOG, type ChatChannel, type PublicRoomState, type RoomSettings } from '@shared/types';
import { rtdb as rawRtdb } from './firebase';
import type {
  CreateRoomParams,
  RoomActionResponse,
  RoomTransport,
  VoiceSignalPayload,
} from './roomTransport';

function requireRtdb() {
  if (!rawRtdb) throw new Error('Firebase Realtime Database chưa được cấu hình.');
  return rawRtdb;
}

export class FirebaseRoomClient implements RoomTransport {
  readonly mode = 'firebase' as const;

  private connected = false;
  private connectionListeners = new Set<(connected: boolean) => void>();
  private stateListeners = new Set<(state: PublicRoomState) => void>();
  private peerJoinedListeners = new Set<(p: { playerId: string; name: string }) => void>();
  private peerLeftListeners = new Set<(p: { playerId: string }) => void>();
  private signalListeners = new Set<(p: { fromPlayerId: string; signal: VoiceSignalPayload }) => void>();

  private activeRoomId: string | null = null;
  private activePlayerId: string | null = null;
  private roomUnsub: Unsubscribe | null = null;
  private aiTimer: ReturnType<typeof setTimeout> | null = null;
  private werewolfInterval: ReturnType<typeof setInterval> | null = null;

  private voiceUnsubs: Unsubscribe[] = [];
  private activeVoiceRoomId: string | null = null;
  private activeVoicePlayerId: string | null = null;

  constructor() {
    if (!rawRtdb) return;
    const connRef = ref(rawRtdb, '.info/connected');
    onValue(connRef, (snap) => {
      this.connected = Boolean(snap.val());
      for (const cb of this.connectionListeners) cb(this.connected);
    });
  }

  isConnected(): boolean {
    return this.connected;
  }

  onConnectionChange(cb: (connected: boolean) => void): () => void {
    this.connectionListeners.add(cb);
    cb(this.connected);
    return () => this.connectionListeners.delete(cb);
  }

  onRoomState(cb: (state: PublicRoomState) => void): () => void {
    this.stateListeners.add(cb);
    return () => this.stateListeners.delete(cb);
  }

  private emitRoomState(state: PublicRoomState) {
    for (const cb of this.stateListeners) cb(state);
  }

  private stopRoomSubscriptions() {
    if (this.roomUnsub) {
      this.roomUnsub();
      this.roomUnsub = null;
    }
    if (this.aiTimer) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    if (this.werewolfInterval) {
      clearInterval(this.werewolfInterval);
      this.werewolfInterval = null;
    }
    this.activeRoomId = null;
  }

  private subscribeToRoom(roomId: string, playerId: string) {
    this.stopRoomSubscriptions();
    this.activeRoomId = roomId;
    this.activePlayerId = playerId;

    const roomRef = ref(requireRtdb(), `rooms/${roomId}`);
    this.roomUnsub = onValue(roomRef, (snap) => {
      const val = snap.val() as RtdbRoomRecord | null;
      if (!val || !val.meta) return;

      const publicState = toPublicRoomState(val, this.activePlayerId);
      this.emitRoomState(publicState);

      this.manageHostAutomation(val);
    });
  }

  private manageHostAutomation(record: RtdbRoomRecord) {
    if (record.meta.hostId !== this.activePlayerId || record.meta.phase !== 'PLAYING') {
      if (this.aiTimer) {
        clearTimeout(this.aiTimer);
        this.aiTimer = null;
      }
      if (this.werewolfInterval) {
        clearInterval(this.werewolfInterval);
        this.werewolfInterval = null;
      }
      return;
    }

    // 1. Host AI Turn Scheduler
    const activeAI = findRtdbActiveAISeat(record);
    if (activeAI) {
      if (!this.aiTimer) {
        const delay =
          record.meta.gameType === 'monopoly' ||
          record.meta.gameType === 'cangua' ||
          record.meta.gameType === 'uno' ||
          record.meta.gameType === 'explodingkittens' ||
          record.meta.gameType === 'splendor' ||
          record.meta.gameType === 'catan'
            ? 650
            : 480;
        const targetRoomId = record.meta.roomId;
        this.aiTimer = setTimeout(async () => {
          this.aiTimer = null;
          const rRef = ref(requireRtdb(), `rooms/${targetRoomId}`);
          await runTransaction(rRef, (cur) => {
            if (cur === null) return cur;
            const next = stepRtdbAI(cur as RtdbRoomRecord);
            return next ?? (cur as RtdbRoomRecord);
          });
        }, delay);
      }
    } else if (this.aiTimer) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }

    // 2. Host Timed-Phase Countdown Ticker (Werewolf, Exploding Kittens, Spyfall)
    if (isTimedGame(record.meta.gameType)) {
      if (!this.werewolfInterval) {
        const targetRoomId = record.meta.roomId;
        this.werewolfInterval = setInterval(async () => {
          const rRef = ref(requireRtdb(), `rooms/${targetRoomId}`);
          const snap = await get(rRef);
          if (!snap.exists()) return;
          const cur = snap.val() as RtdbRoomRecord;
          const ticked = tickRtdbWerewolf(cur, Date.now());
          if (!ticked) return;
          await runTransaction(rRef, (latest) => {
            if (latest === null) return latest;
            return tickRtdbWerewolf(latest as RtdbRoomRecord, Date.now()) ?? (latest as RtdbRoomRecord);
          });
        }, 500);
      }
    } else if (this.werewolfInterval) {
      clearInterval(this.werewolfInterval);
      this.werewolfInterval = null;
    }
  }

  async createRoom(params: CreateRoomParams): Promise<RoomActionResponse> {
    if (this.activeRoomId && this.activePlayerId) {
      await this.leaveRoom(this.activeRoomId, this.activePlayerId);
    }

    const meta = GAME_CATALOG[params.gameType];
    if (!meta) {
      return { ok: false, error: 'Trò chơi không tồn tại.' };
    }

    let roomId: string;
    if (params.customRoomId && params.customRoomId.trim()) {
      const normalized = normalizeRoomId(params.customRoomId);
      if (!isValidRoomIdForGame(normalized, params.gameType)) {
        return {
          ok: false,
          error: `Mã phòng cho ${meta.name} phải bắt đầu bằng ${meta.roomPrefix} + 6 chữ số (VD: ${meta.roomPrefix}123456).`,
        };
      }
      roomId = normalized;
    } else {
      roomId = generateRoomId(params.gameType);
    }

    const built = createRtdbRoomRecord({
      roomId,
      playerId: params.playerId,
      playerName: params.playerName,
      gameType: params.gameType,
      mode: params.mode,
      settings: params.settings,
      autoStart: params.autoStart,
    });

    if (built.error || !built.record) {
      return { ok: false, error: built.error ?? 'Không thể tạo phòng.' };
    }

    const roomRef = ref(requireRtdb(), `rooms/${roomId}`);
    const existingSnap = await get(roomRef);
    if (existingSnap.exists()) {
      if (params.customRoomId && params.customRoomId.trim()) {
        return { ok: false, error: `Mã phòng ${roomId} đã tồn tại. Hãy chọn mã khác.` };
      }
      // Regenerate once if random collided
      roomId = generateRoomId(params.gameType, new Set([roomId]));
      const rebuilt = createRtdbRoomRecord({
        roomId,
        playerId: params.playerId,
        playerName: params.playerName,
        gameType: params.gameType,
        mode: params.mode,
        settings: params.settings,
        autoStart: params.autoStart,
      });
      if (!rebuilt.record) return { ok: false, error: 'Không thể tạo phòng.' };
      built.record = rebuilt.record;
    }

    const finalRef = ref(requireRtdb(), `rooms/${roomId}`);
    const tx = await runTransaction(finalRef, (cur) => {
      if (cur !== null) return; // Abort if created concurrently
      return built.record;
    });

    if (!tx.committed) {
      return { ok: false, error: `Mã phòng ${roomId} đã tồn tại. Hãy thử lại.` };
    }

    this.subscribeToRoom(roomId, params.playerId);
    const pub = toPublicRoomState(built.record, params.playerId);
    return { ok: true, roomId, state: pub };
  }

  async joinRoom(
    rawRoomId: string,
    playerId: string,
    playerName: string
  ): Promise<RoomActionResponse> {
    const roomId = normalizeRoomId(rawRoomId);
    if (!isValidRoomId(roomId) || !getGameByRoomId(roomId)) {
      return {
        ok: false,
        error:
          'Mã phòng không đúng định dạng (2 chữ tiền tố trò chơi + 6 số, VD: CH123456, OT123456, UN123456).',
      };
    }

    if (this.activeRoomId && this.activeRoomId !== roomId && this.activePlayerId) {
      await this.leaveRoom(this.activeRoomId, this.activePlayerId);
    }

    const roomRef = ref(requireRtdb(), `rooms/${roomId}`);
    const snap = await get(roomRef);
    if (!snap.exists()) {
      return { ok: false, error: `Không tìm thấy phòng ${roomId}. Hãy kiểm tra lại mã phòng.` };
    }

    let txError: string | undefined;
    const tx = await runTransaction(roomRef, (cur) => {
      if (cur === null) return cur;
      const res = joinRtdbRoom(cur as RtdbRoomRecord, playerId, playerName);
      if (res.error || !res.record) {
        txError = res.error;
        return; // Abort transaction cleanly
      }
      return res.record;
    });

    if (!tx.committed || !tx.snapshot.exists()) {
      return { ok: false, error: txError ?? `Không thể tham gia phòng ${roomId}.` };
    }

    this.subscribeToRoom(roomId, playerId);
    const record = tx.snapshot.val() as RtdbRoomRecord;
    return { ok: true, roomId, state: toPublicRoomState(record, playerId) };
  }

  async leaveRoom(roomId: string, playerId: string): Promise<void> {
    await this.leaveVoice(roomId, playerId);
    this.stopRoomSubscriptions();

    const normalized = normalizeRoomId(roomId);
    const roomRef = ref(requireRtdb(), `rooms/${normalized}`);
    const snap = await get(roomRef);
    if (!snap.exists()) return;

    await runTransaction(roomRef, (cur) => {
      if (cur === null) return cur;
      return leaveRtdbRoom(cur as RtdbRoomRecord, playerId);
    });
  }

  private async runRoomTx(
    roomId: string,
    mutator: (cur: RtdbRoomRecord) => { record?: RtdbRoomRecord; error?: string }
  ): Promise<{ ok: boolean; error?: string }> {
    const normalized = normalizeRoomId(roomId);
    const roomRef = ref(requireRtdb(), `rooms/${normalized}`);
    const snap = await get(roomRef);
    if (!snap.exists()) return { ok: false, error: 'Phòng không tồn tại.' };

    let txError: string | undefined;
    const tx = await runTransaction(roomRef, (cur) => {
      if (cur === null) return cur;
      const res = mutator(cur as RtdbRoomRecord);
      if (res.error || !res.record) {
        txError = res.error;
        return;
      }
      return res.record;
    });

    if (!tx.committed) {
      return { ok: false, error: txError ?? 'Thao tác không thể thực hiện.' };
    }
    return { ok: true };
  }

  startGame(roomId: string, playerId: string) {
    return this.runRoomTx(roomId, (cur) => startRtdbRoom(cur, playerId));
  }

  rematch(roomId: string, playerId: string) {
    return this.runRoomTx(roomId, (cur) => rematchRtdbRoom(cur, playerId));
  }

  backToLobby(roomId: string, playerId: string) {
    return this.runRoomTx(roomId, (cur) => backToLobbyRtdbRoom(cur, playerId));
  }

  updateSettings(roomId: string, playerId: string, settings: Partial<RoomSettings>) {
    return this.runRoomTx(roomId, (cur) => updateRtdbSettings(cur, playerId, settings));
  }

  sendGameAction(roomId: string, playerId: string, action: Record<string, unknown>) {
    return this.runRoomTx(roomId, (cur) => applyRtdbGameAction(cur, playerId, action));
  }

  sendChat(roomId: string, playerId: string, text: string, channel: ChatChannel) {
    return this.runRoomTx(roomId, (cur) => appendRtdbChat(cur, playerId, text, channel));
  }

  // --- WebRTC Voice Call Signaling over RTDB ---

  async joinVoice(
    roomId: string,
    playerId: string,
    playerName: string,
    muted: boolean,
    deafened: boolean
  ): Promise<{ ok: boolean; error?: string }> {
    const normalized = normalizeRoomId(roomId);
    await this.cleanupVoiceListeners();

    this.activeVoiceRoomId = normalized;
    this.activeVoicePlayerId = playerId;

    const myVoiceRef = ref(requireRtdb(), `rooms/${normalized}/voiceParticipants/${playerId}`);
    onDisconnect(myVoiceRef).remove().catch(() => {});
    await set(myVoiceRef, { playerId, name: playerName, muted, deafened });

    const allVoiceRef = ref(requireRtdb(), `rooms/${normalized}/voiceParticipants`);
    const existingSnap = await get(allVoiceRef);
    const existingIds = new Set<string>();
    if (existingSnap.exists()) {
      const val = existingSnap.val() as Record<string, { playerId: string; name: string }>;
      for (const p of Object.values(val)) {
        if (p && p.playerId !== playerId) {
          existingIds.add(p.playerId);
        }
      }
    }

    const unsubAdd = onChildAdded(allVoiceRef, (snap) => {
      const p = snap.val() as { playerId: string; name: string } | null;
      if (!p || p.playerId === playerId) return;
      // Avoid WebRTC offer glare: deterministic initiator or newly joined peer
      if (!existingIds.has(p.playerId) || playerId < p.playerId) {
        for (const cb of this.peerJoinedListeners) cb({ playerId: p.playerId, name: p.name });
      }
      existingIds.delete(p.playerId);
    });

    const unsubRem = onChildRemoved(allVoiceRef, (snap) => {
      const p = snap.val() as { playerId: string } | null;
      if (!p || p.playerId === playerId) return;
      for (const cb of this.peerLeftListeners) cb({ playerId: p.playerId });
    });

    const mySignalsRef = ref(requireRtdb(), `rooms/${normalized}/signals/${playerId}`);
    onDisconnect(mySignalsRef).remove().catch(() => {});
    const unsubSig = onChildAdded(mySignalsRef, (snap) => {
      const data = snap.val() as { fromPlayerId: string; signal: VoiceSignalPayload } | null;
      remove(snap.ref).catch(() => {});
      if (!data || data.fromPlayerId === playerId) return;
      for (const cb of this.signalListeners) cb(data);
    });

    this.voiceUnsubs.push(unsubAdd, unsubRem, unsubSig);
    return { ok: true };
  }

  private async cleanupVoiceListeners() {
    for (const unsub of this.voiceUnsubs) unsub();
    this.voiceUnsubs = [];
  }

  async leaveVoice(roomId: string, playerId: string): Promise<void> {
    const normalized = normalizeRoomId(roomId || this.activeVoiceRoomId || '');
    await this.cleanupVoiceListeners();
    if (!normalized || !playerId) return;
    const myVoiceRef = ref(requireRtdb(), `rooms/${normalized}/voiceParticipants/${playerId}`);
    const mySignalsRef = ref(requireRtdb(), `rooms/${normalized}/signals/${playerId}`);
    await Promise.all([
      remove(myVoiceRef).catch(() => {}),
      remove(mySignalsRef).catch(() => {}),
    ]);
    this.activeVoiceRoomId = null;
    this.activeVoicePlayerId = null;
  }

  async updateVoiceState(
    roomId: string,
    playerId: string,
    muted: boolean,
    deafened: boolean
  ): Promise<void> {
    const normalized = normalizeRoomId(roomId);
    const myVoiceRef: DatabaseReference = ref(requireRtdb(),
      `rooms/${normalized}/voiceParticipants/${playerId}`
    );
    await update(myVoiceRef, { muted, deafened }).catch(() => {});
  }

  async sendVoiceSignal(
    roomId: string,
    fromPlayerId: string,
    targetPlayerId: string,
    signal: VoiceSignalPayload
  ): Promise<void> {
    const normalized = normalizeRoomId(roomId);
    const targetRef = ref(requireRtdb(), `rooms/${normalized}/signals/${targetPlayerId}`);
    await push(targetRef, JSON.parse(JSON.stringify({ fromPlayerId, signal }))).catch(() => {});
  }

  onVoicePeerJoined(cb: (payload: { playerId: string; name: string }) => void): () => void {
    this.peerJoinedListeners.add(cb);
    return () => this.peerJoinedListeners.delete(cb);
  }

  onVoicePeerLeft(cb: (payload: { playerId: string }) => void): () => void {
    this.peerLeftListeners.add(cb);
    return () => this.peerLeftListeners.delete(cb);
  }

  onVoiceSignal(
    cb: (payload: { fromPlayerId: string; signal: VoiceSignalPayload }) => void
  ): () => void {
    this.signalListeners.add(cb);
    return () => this.signalListeners.delete(cb);
  }
}

let singletonClient: FirebaseRoomClient | null = null;
export function getFirebaseRoomClient(): FirebaseRoomClient {
  if (!singletonClient) {
    singletonClient = new FirebaseRoomClient();
  }
  return singletonClient;
}
