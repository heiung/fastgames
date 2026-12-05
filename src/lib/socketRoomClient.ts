import { normalizeRoomId } from '@shared/roomId';
import type { ChatChannel, PublicRoomState, RoomSettings } from '@shared/types';
import { getSocket, reconnectSocketWithProfile } from './socket';
import type {
  CreateRoomParams,
  RoomActionResponse,
  RoomTransport,
  VoiceSignalPayload,
} from './roomTransport';

export class SocketRoomClient implements RoomTransport {
  readonly mode = 'socket' as const;

  private connected = false;
  private connectionListeners = new Set<(connected: boolean) => void>();
  private stateListeners = new Set<(state: PublicRoomState) => void>();
  private peerJoinedListeners = new Set<(p: { playerId: string; name: string }) => void>();
  private peerLeftListeners = new Set<(p: { playerId: string }) => void>();
  private signalListeners = new Set<
    (p: { fromPlayerId: string; signal: VoiceSignalPayload }) => void
  >();

  constructor() {
    const socket = getSocket();
    this.connected = socket.connected;

    socket.on('connect', () => {
      this.connected = true;
      for (const cb of this.connectionListeners) cb(true);
    });

    socket.on('disconnect', () => {
      this.connected = false;
      for (const cb of this.connectionListeners) cb(false);
    });

    socket.on('room:state', (state: PublicRoomState) => {
      for (const cb of this.stateListeners) cb(state);
    });

    socket.on('voice:peer_joined', (payload: { playerId: string; name: string }) => {
      for (const cb of this.peerJoinedListeners) cb(payload);
    });

    socket.on('voice:peer_left', (payload: { playerId: string }) => {
      for (const cb of this.peerLeftListeners) cb(payload);
    });

    socket.on(
      'voice:signal',
      (payload: { fromPlayerId: string; signal: VoiceSignalPayload }) => {
        for (const cb of this.signalListeners) cb(payload);
      }
    );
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

  private emitAck<T>(event: string, ...args: unknown[]): Promise<T> {
    return new Promise((resolve) => {
      const socket = getSocket();
      socket.emit(event, ...args, (res: T) => {
        resolve(res);
      });
    });
  }

  async createRoom(params: CreateRoomParams): Promise<RoomActionResponse> {
    if (!getSocket().connected) {
      reconnectSocketWithProfile(params.playerName);
    }
    return this.emitAck<RoomActionResponse>('room:create', {
      playerName: params.playerName,
      gameType: params.gameType,
      mode: params.mode,
      customRoomId: params.customRoomId,
      settings: params.settings,
      autoStart: params.autoStart,
    });
  }

  async joinRoom(
    rawRoomId: string,
    _playerId: string,
    playerName: string
  ): Promise<RoomActionResponse> {
    const roomId = normalizeRoomId(rawRoomId);
    const res = await this.emitAck<RoomActionResponse>('room:join', {
      roomId,
      playerName,
    });
    if (res.ok && res.state && !res.roomId) {
      return { ...res, roomId: res.state.roomId };
    }
    return res;
  }

  async leaveRoom(_roomId: string, _playerId: string): Promise<void> {
    await this.emitAck<{ ok: boolean }>('room:leave');
  }

  startGame(_roomId: string, _playerId: string): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('room:start');
  }

  rematch(_roomId: string, _playerId: string): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('room:rematch');
  }

  backToLobby(_roomId: string, _playerId: string): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('room:back_to_lobby');
  }

  updateSettings(
    _roomId: string,
    _playerId: string,
    settings: Partial<RoomSettings>
  ): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('room:settings', settings);
  }

  sendGameAction(
    _roomId: string,
    _playerId: string,
    action: Record<string, unknown>
  ): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('game:action', action);
  }

  sendChat(
    _roomId: string,
    _playerId: string,
    text: string,
    channel: ChatChannel
  ): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('chat:send', { text, channel });
  }

  joinVoice(
    _roomId: string,
    _playerId: string,
    _playerName: string,
    muted: boolean,
    deafened: boolean
  ): Promise<{ ok: boolean; error?: string }> {
    return this.emitAck<{ ok: boolean; error?: string }>('voice:join', { muted, deafened });
  }

  async leaveVoice(_roomId: string, _playerId: string): Promise<void> {
    getSocket().emit('voice:leave');
  }

  async updateVoiceState(
    _roomId: string,
    _playerId: string,
    muted: boolean,
    deafened: boolean
  ): Promise<void> {
    getSocket().emit('voice:state', { muted, deafened });
  }

  async sendVoiceSignal(
    _roomId: string,
    _fromPlayerId: string,
    targetPlayerId: string,
    signal: VoiceSignalPayload
  ): Promise<void> {
    getSocket().emit('voice:signal', { targetPlayerId, signal });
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

let singletonSocketClient: SocketRoomClient | null = null;
export function getSocketRoomClient(): SocketRoomClient {
  if (!singletonSocketClient) {
    singletonSocketClient = new SocketRoomClient();
  }
  return singletonSocketClient;
}
