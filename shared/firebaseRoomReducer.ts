import {
  GAME_CATALOG,
  type AIDifficulty,
  type ChatChannel,
  type ChatMessage,
  type GameType,
  type PlayMode,
  type PlayerSeat,
  type PublicRoomState,
  type RoomPhase,
  type RoomSettings,
  type VoiceParticipant,
} from './types';
import { isValidRoomIdForGame, normalizeRoomId } from './roomId';
import {
  applyTicTacToeMove,
  changeTicTacToeBoardSize,
  createTicTacToeState,
  pickTicTacToeAIMove,
  resetTicTacToeRound,
  type TicTacToeState,
} from './games/tictactoe';
import {
  applyChessMove,
  createChessState,
  offerOrAcceptChessDraw,
  pickChessAIMove,
  resignChessGame,
  type ChessGameState,
} from './games/chess';
import {
  applyXiangqiMove,
  createXiangqiState,
  offerOrAcceptXiangqiDraw,
  pickXiangqiAIMove,
  resignXiangqiGame,
  type XiangqiCoord,
  type XiangqiGameState,
} from './games/xiangqi';
import {
  applyMonopolyAction,
  createMonopolyState,
  pickMonopolyAIAction,
  type MonopolyAction,
  type MonopolyGameState,
} from './games/monopoly';
import {
  applyCaNguaMove,
  createCaNguaState,
  pickCaNguaAIMove,
  rollCaNguaDice,
  type CaNguaGameState,
} from './games/cangua';
import {
  advanceWerewolfPhase,
  applyWerewolfAction,
  createWerewolfState,
  sanitizeWerewolfStateForPlayer,
  type WerewolfAction,
  type WerewolfFullState,
} from './games/werewolf';
import {
  applyRegisteredGameAction,
  createRegisteredGameState,
  findRegisteredActiveAISeat,
  isRegisteredNewGame,
  pickRegisteredAIAction,
  resetRegisteredGameRound,
  sanitizeRegisteredGameState,
  tickRegisteredGameState,
} from './gameRegistry';

const SEAT_COLORS = [
  '#EF4444',
  '#3B82F6',
  '#22C55E',
  '#F59E0B',
  '#A855F7',
  '#EC4899',
  '#06B6D4',
  '#F97316',
  '#10B981',
  '#6366F1',
  '#84CC16',
  '#E11D48',
];

export interface RtdbRoomRecord {
  meta: {
    roomId: string;
    gameType: GameType;
    mode: PlayMode;
    phase: RoomPhase;
    hostId: string;
    createdAt: number;
    settings: RoomSettings;
  };
  seats: PlayerSeat[];
  /** Stored as JSON string so RTDB never strips null array elements (TicTacToe, Xiangqi) or empty objects */
  gameStateJson: string;
  chat?: Record<string, ChatMessage> | ChatMessage[];
  voiceParticipants?: Record<string, VoiceParticipant>;
}

function cleanForRtdb<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function normalizeChatList(raw?: Record<string, ChatMessage> | ChatMessage[]): ChatMessage[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : Object.values(raw);
  return [...arr].filter(Boolean).sort((a, b) => a.timestamp - b.timestamp).slice(-150);
}

function normalizeSeats(raw?: PlayerSeat[] | Record<string, PlayerSeat>): PlayerSeat[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : Object.values(raw);
  return [...arr].filter(Boolean).sort((a, b) => a.seatIndex - b.seatIndex);
}

function parseGameState(json: string | undefined): unknown {
  if (!json || json === 'null') return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export function createRtdbRoomRecord(input: {
  roomId: string;
  playerId: string;
  playerName: string;
  gameType: GameType;
  mode: PlayMode;
  settings?: Partial<RoomSettings>;
  autoStart?: boolean;
  now?: number;
}): { record?: RtdbRoomRecord; error?: string } {
  const meta = GAME_CATALOG[input.gameType];
  if (!meta) return { error: 'Trò chơi không tồn tại.' };
  const roomId = normalizeRoomId(input.roomId);
  if (!isValidRoomIdForGame(roomId, input.gameType)) {
    return {
      error: `Mã phòng cho ${meta.name} phải bắt đầu bằng ${meta.roomPrefix} + 6 chữ số (VD: ${meta.roomPrefix}123456).`,
    };
  }
  if (input.mode === 'ai' && !meta.supportsAI) {
    return { error: `${meta.name} chỉ hỗ trợ chơi với bạn bè (tối thiểu ${meta.minPlayers} người).` };
  }

  const now = input.now ?? Date.now();
  const difficulty: AIDifficulty = input.settings?.aiDifficulty ?? 'medium';
  const maxBots = Math.max(0, meta.maxPlayers - 1);
  const defaultBots = meta.minPlayers === 2 && meta.maxPlayers === 2 ? 1 : Math.min(3, maxBots);
  const botCount =
    input.mode === 'ai'
      ? Math.min(maxBots, Math.max(1, input.settings?.botCount ?? defaultBots))
      : 0;

  const settings: RoomSettings = {
    aiDifficulty: difficulty,
    botCount,
    discussionSeconds: Math.max(30, Math.min(240, input.settings?.discussionSeconds ?? 90)),
    caroBoardSize: input.settings?.caroBoardSize === 25 ? 25 : 3,
    goBoardSize:
      input.settings?.goBoardSize === 13 || input.settings?.goBoardSize === 19
        ? input.settings.goBoardSize
        : 9,
  };

  const seats: PlayerSeat[] = [
    {
      seatIndex: 0,
      playerId: input.playerId,
      name: input.playerName.trim() || 'Người chơi 1',
      isBot: false,
      isHost: true,
      connected: true,
      ready: true,
      color: SEAT_COLORS[0],
    },
  ];

  if (input.mode === 'ai') {
    for (let i = 1; i <= botCount; i++) {
      seats.push({
        seatIndex: i,
        playerId: `BOT_${roomId}_${i}`,
        name: `AI Bot ${i}`,
        isBot: true,
        isHost: false,
        connected: true,
        ready: true,
        color: SEAT_COLORS[i % SEAT_COLORS.length],
      });
    }
  }

  const initChat: ChatMessage = {
    id: `sys-${now}`,
    senderId: 'SYSTEM',
    senderName: 'Hệ thống',
    channel: 'ALL',
    text: `Phòng ${roomId} (${meta.name}) đã được tạo.`,
    timestamp: now,
    isSystem: true,
  };

  let record: RtdbRoomRecord = {
    meta: {
      roomId,
      gameType: input.gameType,
      mode: input.mode,
      phase: 'WAITING',
      hostId: input.playerId,
      createdAt: now,
      settings,
    },
    seats,
    gameStateJson: 'null',
    chat: { [initChat.id]: initChat },
  };

  if (input.autoStart && seats.length >= meta.minPlayers) {
    const started = startRtdbRoom(record, input.playerId, now);
    if (started.record) record = started.record;
  }

  return { record: cleanForRtdb(record) };
}

export function joinRtdbRoom(
  current: RtdbRoomRecord | null,
  playerId: string,
  playerName: string,
  now = Date.now()
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) {
    return { error: 'Không tìm thấy phòng. Hãy kiểm tra lại mã phòng.' };
  }

  const seats = normalizeSeats(current.seats);
  const existing = seats.find((s) => s.playerId === playerId);
  const cleanName = playerName.trim();

  if (existing) {
    const updatedSeats = seats.map((s) =>
      s.playerId === playerId
        ? { ...s, connected: true, name: cleanName || s.name }
        : s
    );
    return {
      record: cleanForRtdb({
        ...current,
        seats: updatedSeats,
      }),
    };
  }

  const meta = GAME_CATALOG[current.meta.gameType];
  if (current.meta.phase !== 'WAITING') {
    return { error: `Phòng ${current.meta.roomId} đã bắt đầu chơi.` };
  }
  if (seats.length >= meta.maxPlayers) {
    return { error: `Phòng ${current.meta.roomId} đã đủ tối đa ${meta.maxPlayers} người chơi.` };
  }

  const seatIndex = seats.length;
  const resolvedName = cleanName || `Người chơi ${seatIndex + 1}`;
  const nextSeats: PlayerSeat[] = [
    ...seats,
    {
      seatIndex,
      playerId,
      name: resolvedName,
      isBot: false,
      isHost: false,
      connected: true,
      ready: true,
      color: SEAT_COLORS[seatIndex % SEAT_COLORS.length],
    },
  ];

  const chatList = normalizeChatList(current.chat);
  if (meta.supportsChat) {
    chatList.push({
      id: `sys-${now}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'SYSTEM',
      senderName: 'Hệ thống',
      channel: 'ALL',
      text: `${resolvedName} đã vào phòng.`,
      timestamp: now,
      isSystem: true,
    });
  }
  const chatMap: Record<string, ChatMessage> = {};
  for (const c of chatList.slice(-150)) chatMap[c.id] = c;

  return {
    record: cleanForRtdb({
      ...current,
      seats: nextSeats,
      chat: chatMap,
    }),
  };
}

export function leaveRtdbRoom(
  current: RtdbRoomRecord | null,
  playerId: string,
  now = Date.now()
): RtdbRoomRecord | null {
  if (!current || !current.meta) return null;

  const seats = normalizeSeats(current.seats);
  const meta = GAME_CATALOG[current.meta.gameType];
  let nextSeats: PlayerSeat[];

  if (current.meta.phase === 'WAITING') {
    nextSeats = seats
      .filter((s) => s.playerId !== playerId)
      .map((s, idx) => ({
        ...s,
        seatIndex: idx,
        color: SEAT_COLORS[idx % SEAT_COLORS.length],
      }));
  } else {
    nextSeats = seats.map((s) =>
      s.playerId === playerId ? { ...s, connected: false } : s
    );
  }

  const connectedHumans = nextSeats.filter((s) => !s.isBot && s.connected);
  if (connectedHumans.length === 0 && (current.meta.phase === 'WAITING' || current.meta.mode === 'ai')) {
    return null; // Delete empty room
  }

  let nextHostId = current.meta.hostId;
  if (nextHostId === playerId) {
    const candidate = nextSeats.find((s) => !s.isBot && s.connected) ?? nextSeats.find((s) => !s.isBot) ?? nextSeats[0];
    if (candidate) {
      nextHostId = candidate.playerId;
      nextSeats = nextSeats.map((s) => ({ ...s, isHost: s.playerId === nextHostId }));
    }
  }

  const nextVoice = { ...(current.voiceParticipants ?? {}) };
  delete nextVoice[playerId];

  const leavingSeat = seats.find((s) => s.playerId === playerId);
  const chatList = normalizeChatList(current.chat);
  if (leavingSeat && meta.supportsChat && current.meta.phase === 'WAITING') {
    chatList.push({
      id: `sys-${now}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'SYSTEM',
      senderName: 'Hệ thống',
      channel: 'ALL',
      text: `${leavingSeat.name} đã rời phòng.`,
      timestamp: now,
      isSystem: true,
    });
  }
  const chatMap: Record<string, ChatMessage> = {};
  for (const c of chatList.slice(-150)) chatMap[c.id] = c;

  return cleanForRtdb({
    ...current,
    meta: { ...current.meta, hostId: nextHostId },
    seats: nextSeats,
    chat: chatMap,
    voiceParticipants: nextVoice,
  });
}

export function updateRtdbSettings(
  current: RtdbRoomRecord | null,
  playerId: string,
  next: Partial<RoomSettings>
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  if (current.meta.hostId !== playerId) return { error: 'Chỉ chủ phòng mới được thay đổi cài đặt.' };
  if (current.meta.phase !== 'WAITING') return { error: 'Chỉ đổi cài đặt khi đang ở sảnh chờ.' };

  const meta = GAME_CATALOG[current.meta.gameType];
  const settings: RoomSettings = { ...current.meta.settings };
  if (next.aiDifficulty) settings.aiDifficulty = next.aiDifficulty;
  if (next.discussionSeconds !== undefined) {
    settings.discussionSeconds = Math.max(30, Math.min(240, next.discussionSeconds));
  }
  if (next.caroBoardSize === 3 || next.caroBoardSize === 25) {
    settings.caroBoardSize = next.caroBoardSize;
  }
  if (next.goBoardSize === 9 || next.goBoardSize === 13 || next.goBoardSize === 19) {
    settings.goBoardSize = next.goBoardSize;
  }

  let seats = normalizeSeats(current.seats);
  if (next.botCount !== undefined && current.meta.mode === 'ai' && meta.supportsAI) {
    const humans = seats.filter((s) => !s.isBot);
    const maxBots = Math.max(0, meta.maxPlayers - humans.length);
    const clampedBots = Math.max(1, Math.min(maxBots, next.botCount));
    settings.botCount = clampedBots;
    const merged: PlayerSeat[] = [...humans];
    for (let i = 1; i <= clampedBots; i++) {
      merged.push({
        seatIndex: merged.length,
        playerId: `BOT_${current.meta.roomId}_${i}`,
        name: `AI Bot ${i}`,
        isBot: true,
        isHost: false,
        connected: true,
        ready: true,
        color: SEAT_COLORS[merged.length % SEAT_COLORS.length],
      });
    }
    seats = merged.map((s, idx) => ({
      ...s,
      seatIndex: idx,
      color: SEAT_COLORS[idx % SEAT_COLORS.length],
    }));
  }

  return {
    record: cleanForRtdb({
      ...current,
      meta: { ...current.meta, settings },
      seats,
    }),
  };
}

export function startRtdbRoom(
  current: RtdbRoomRecord | null,
  playerId: string,
  now = Date.now()
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  if (current.meta.hostId !== playerId) return { error: 'Chỉ chủ phòng mới có quyền bắt đầu.' };

  const seats = normalizeSeats(current.seats);
  const meta = GAME_CATALOG[current.meta.gameType];
  if (seats.length < meta.minPlayers) {
    return { error: `Cần tối thiểu ${meta.minPlayers} người chơi để bắt đầu (hiện có ${seats.length}).` };
  }
  if (seats.length > meta.maxPlayers) {
    return { error: `Số lượng vượt quá tối đa ${meta.maxPlayers} người.` };
  }
  if (!meta.supportsAI && seats.some((s) => s.isBot)) {
    return { error: `${meta.name} chỉ hỗ trợ người chơi thật.` };
  }

  let initialState: unknown = null;
  switch (current.meta.gameType) {
    case 'tictactoe':
      initialState = createTicTacToeState('X', current.meta.settings.caroBoardSize ?? 3);
      break;
    case 'chess':
      initialState = createChessState();
      break;
    case 'xiangqi':
      initialState = createXiangqiState();
      break;
    case 'monopoly':
      initialState = createMonopolyState(
        seats.map((s) => ({ seatIndex: s.seatIndex, name: s.name, color: s.color }))
      );
      break;
    case 'cangua':
      initialState = createCaNguaState(
        seats.map((s) => ({ seatIndex: s.seatIndex, name: s.name }))
      );
      break;
    case 'werewolf':
      initialState = createWerewolfState(
        seats.map((s) => ({
          seatIndex: s.seatIndex,
          playerId: s.playerId,
          name: s.name,
          color: s.color,
        })),
        current.meta.settings.discussionSeconds,
        now
      );
      break;
    default:
      if (isRegisteredNewGame(current.meta.gameType)) {
        initialState = createRegisteredGameState(
          current.meta.gameType,
          seats,
          current.meta.settings,
          now
        );
      }
      break;
  }

  return {
    record: cleanForRtdb({
      ...current,
      meta: { ...current.meta, phase: 'PLAYING' },
      gameStateJson: JSON.stringify(initialState),
    }),
  };
}

export function rematchRtdbRoom(
  current: RtdbRoomRecord | null,
  playerId: string,
  now = Date.now()
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  if (current.meta.hostId !== playerId && current.meta.mode !== 'ai') {
    return { error: 'Chỉ chủ phòng mới có quyền bắt đầu ván mới.' };
  }
  if (current.meta.gameType === 'tictactoe') {
    const prev = parseGameState(current.gameStateJson) as TicTacToeState | null;
    if (prev) {
      return {
        record: cleanForRtdb({
          ...current,
          meta: { ...current.meta, phase: 'PLAYING' },
          gameStateJson: JSON.stringify(resetTicTacToeRound(prev)),
        }),
      };
    }
  }
  if (current.meta.gameType === 'connectfour') {
    const prev = parseGameState(current.gameStateJson);
    if (prev) {
      return {
        record: cleanForRtdb({
          ...current,
          meta: { ...current.meta, phase: 'PLAYING' },
          gameStateJson: JSON.stringify(
            resetRegisteredGameRound(
              current.meta.gameType,
              prev,
              normalizeSeats(current.seats),
              current.meta.settings,
              now
            )
          ),
        }),
      };
    }
  }
  return startRtdbRoom(current, current.meta.hostId, now);
}

export function backToLobbyRtdbRoom(
  current: RtdbRoomRecord | null,
  playerId: string
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  if (current.meta.hostId !== playerId) return { error: 'Chỉ chủ phòng mới có thể quay lại sảnh.' };
  return {
    record: cleanForRtdb({
      ...current,
      meta: { ...current.meta, phase: 'WAITING' },
      gameStateJson: 'null',
    }),
  };
}

export function applyRtdbGameAction(
  current: RtdbRoomRecord | null,
  actorId: string,
  action: Record<string, unknown>,
  now = Date.now()
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  if (current.meta.phase !== 'PLAYING') return { error: 'Ván đấu chưa bắt đầu.' };

  const seats = normalizeSeats(current.seats);
  const seat = seats.find((s) => s.playerId === actorId);
  if (!seat) return { error: 'Bạn không thuộc phòng này.' };

  const state = parseGameState(current.gameStateJson);
  if (!state) return { error: 'Trạng thái ván đấu không hợp lệ.' };

  let nextState: unknown = state;
  let nextMeta = current.meta;

  switch (current.meta.gameType) {
    case 'tictactoe': {
      const st = state as TicTacToeState;
      if (action.type === 'SET_BOARD_SIZE') {
        if (seat.seatIndex !== 0) {
          return { error: 'Chỉ chủ phòng mới được đổi chế độ bàn cờ.' };
        }
        const nextSize = Number(action.boardSize) === 25 ? 25 : 3;
        nextState = changeTicTacToeBoardSize(st, nextSize);
        nextMeta = {
          ...current.meta,
          settings: { ...current.meta.settings, caroBoardSize: nextSize },
        };
      } else {
        const res = applyTicTacToeMove(st, seat.seatIndex, Number(action.cellIndex));
        if (res.error) return { error: res.error };
        nextState = res.state;
      }
      break;
    }
    case 'chess': {
      const st = state as ChessGameState;
      if (action.type === 'RESIGN') {
        nextState = resignChessGame(st, seat.seatIndex);
      } else if (action.type === 'DRAW_OFFER') {
        nextState = offerOrAcceptChessDraw(st, seat.seatIndex, Boolean(action.accept));
      } else {
        const res = applyChessMove(st, seat.seatIndex, {
          from: String(action.from),
          to: String(action.to),
          promotion: action.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        });
        if (res.error) return { error: res.error };
        nextState = res.state;
      }
      break;
    }
    case 'xiangqi': {
      const st = state as XiangqiGameState;
      if (action.type === 'RESIGN') {
        nextState = resignXiangqiGame(st, seat.seatIndex);
      } else if (action.type === 'DRAW_OFFER') {
        nextState = offerOrAcceptXiangqiDraw(st, seat.seatIndex, Boolean(action.accept));
      } else {
        const res = applyXiangqiMove(st, seat.seatIndex, {
          from: action.from as XiangqiCoord,
          to: action.to as XiangqiCoord,
        });
        if (res.error) return { error: res.error };
        nextState = res.state;
      }
      break;
    }
    case 'monopoly': {
      const res = applyMonopolyAction(
        state as MonopolyGameState,
        seat.seatIndex,
        action as unknown as MonopolyAction
      );
      if (res.error) return { error: res.error };
      nextState = res.state;
      break;
    }
    case 'cangua': {
      const st = state as CaNguaGameState;
      if (action.type === 'ROLL') {
        const res = rollCaNguaDice(
          st,
          seat.seatIndex,
          action.forcedDice as [number, number] | undefined
        );
        if (res.error) return { error: res.error };
        nextState = res.state;
      } else if (action.type === 'MOVE') {
        const res = applyCaNguaMove(st, seat.seatIndex, String(action.moveId));
        if (res.error) return { error: res.error };
        nextState = res.state;
      } else {
        return { error: 'Hành động Cờ Cá Ngựa không hợp lệ.' };
      }
      break;
    }
    case 'werewolf': {
      const res = applyWerewolfAction(
        state as WerewolfFullState,
        actorId,
        action as unknown as WerewolfAction,
        now
      );
      if (res.error) return { error: res.error };
      nextState = res.state;
      break;
    }
    default: {
      if (isRegisteredNewGame(current.meta.gameType)) {
        const res = applyRegisteredGameAction(
          current.meta.gameType,
          state,
          seats,
          seat.seatIndex,
          actorId,
          action,
          current.meta.settings,
          now
        );
        if (res.error) return { error: res.error };
        nextState = res.state;
        if (res.nextSettings) {
          nextMeta = {
            ...current.meta,
            settings: { ...current.meta.settings, ...res.nextSettings },
          };
        }
      }
      break;
    }
  }

  return {
    record: cleanForRtdb({
      ...current,
      meta: nextMeta,
      gameStateJson: JSON.stringify(nextState),
    }),
  };
}

export function findRtdbActiveAISeat(current: RtdbRoomRecord): PlayerSeat | null {
  if (current.meta.mode !== 'ai' || current.meta.phase !== 'PLAYING') return null;
  const seats = normalizeSeats(current.seats);
  const state = parseGameState(current.gameStateJson);
  if (!state) return null;

  switch (current.meta.gameType) {
    case 'tictactoe': {
      const st = state as TicTacToeState;
      if (st.winner) return null;
      const seat = seats[st.turn === 'X' ? 0 : 1];
      return seat?.isBot ? seat : null;
    }
    case 'chess': {
      const st = state as ChessGameState;
      if (st.winnerSeat !== null) return null;
      const seat = seats[st.turn === 'w' ? 0 : 1];
      return seat?.isBot ? seat : null;
    }
    case 'xiangqi': {
      const st = state as XiangqiGameState;
      if (st.winnerSeat !== null) return null;
      const seat = seats[st.turn === 'red' ? 0 : 1];
      return seat?.isBot ? seat : null;
    }
    case 'monopoly': {
      const st = state as MonopolyGameState;
      if (st.turnPhase === 'GAME_OVER') return null;
      const seat = seats.find((s) => s.seatIndex === st.currentSeat);
      return seat?.isBot ? seat : null;
    }
    case 'cangua': {
      const st = state as CaNguaGameState;
      if (st.turnPhase === 'GAME_OVER') return null;
      const seat = seats.find((s) => s.seatIndex === st.currentSeat);
      return seat?.isBot ? seat : null;
    }
    default:
      if (isRegisteredNewGame(current.meta.gameType)) {
        return findRegisteredActiveAISeat(current.meta.gameType, state, seats);
      }
      return null;
  }
}

export function stepRtdbAI(current: RtdbRoomRecord | null): RtdbRoomRecord | null {
  if (!current || !current.meta) return null;
  const activeAI = findRtdbActiveAISeat(current);
  if (!activeAI) return null;

  const state = parseGameState(current.gameStateJson);
  if (!state) return null;
  const diff = current.meta.settings.aiDifficulty;
  let action: Record<string, unknown> | null = null;

  if (current.meta.gameType === 'tictactoe') {
    const cellIndex = pickTicTacToeAIMove(state as TicTacToeState, activeAI.seatIndex, diff);
    if (cellIndex >= 0) action = { cellIndex };
  } else if (current.meta.gameType === 'chess') {
    const move = pickChessAIMove(state as ChessGameState, activeAI.seatIndex, diff);
    if (move) action = move;
  } else if (current.meta.gameType === 'xiangqi') {
    const move = pickXiangqiAIMove(state as XiangqiGameState, activeAI.seatIndex, diff);
    if (move) action = move;
  } else if (current.meta.gameType === 'monopoly') {
    const mAction = pickMonopolyAIAction(state as MonopolyGameState, activeAI.seatIndex, diff);
    if (mAction) action = mAction as unknown as Record<string, unknown>;
  } else if (current.meta.gameType === 'cangua') {
    const cAction = pickCaNguaAIMove(state as CaNguaGameState, activeAI.seatIndex, diff);
    if (cAction) action = cAction as unknown as Record<string, unknown>;
  } else if (isRegisteredNewGame(current.meta.gameType)) {
    action = pickRegisteredAIAction(current.meta.gameType, state, activeAI.seatIndex, diff);
  }

  if (!action) return null;
  const res = applyRtdbGameAction(current, activeAI.playerId, action);
  return res.record ?? null;
}

export function tickRtdbWerewolf(current: RtdbRoomRecord | null, now = Date.now()): RtdbRoomRecord | null {
  if (!current || !current.meta || current.meta.phase !== 'PLAYING') return null;

  if (current.meta.gameType === 'werewolf') {
    const wf = parseGameState(current.gameStateJson) as WerewolfFullState | null;
    if (!wf || wf.phase === 'GAME_OVER') return null;
    if (wf.phaseDeadline <= 0 || now < wf.phaseDeadline) return null;

    const next = advanceWerewolfPhase(wf, now);
    return cleanForRtdb({
      ...current,
      gameStateJson: JSON.stringify(next),
    });
  }

  if (isRegisteredNewGame(current.meta.gameType)) {
    const raw = parseGameState(current.gameStateJson);
    const next = tickRegisteredGameState(current.meta.gameType, raw, now);
    if (!next) return null;
    return cleanForRtdb({
      ...current,
      gameStateJson: JSON.stringify(next),
    });
  }

  return null;
}

export function appendRtdbChat(
  current: RtdbRoomRecord | null,
  playerId: string,
  text: string,
  channel: ChatChannel = 'ALL',
  now = Date.now()
): { record?: RtdbRoomRecord; error?: string } {
  if (!current || !current.meta) return { error: 'Phòng không tồn tại.' };
  const meta = GAME_CATALOG[current.meta.gameType];
  if (!meta.supportsChat) return { error: 'Trò chơi này không bật khung chat.' };

  const seats = normalizeSeats(current.seats);
  const seat = seats.find((s) => s.playerId === playerId);
  if (!seat) return { error: 'Bạn không thuộc phòng này.' };

  const cleanText = text.trim().slice(0, 400);
  if (!cleanText) return { error: 'Tin nhắn trống.' };

  let resolvedChannel: ChatChannel = channel;
  if (current.meta.gameType === 'werewolf' && current.meta.phase === 'PLAYING') {
    const wf = parseGameState(current.gameStateJson) as WerewolfFullState | null;
    const wfPlayer = wf?.players.find((p) => p.playerId === playerId);
    if (wf && wfPlayer && wf.phase !== 'GAME_OVER') {
      if (!wfPlayer.alive) {
        resolvedChannel = 'GHOST';
      } else if (wf.phase.startsWith('NIGHT_')) {
        if (wfPlayer.role === 'WEREWOLF' && channel === 'WOLF') {
          resolvedChannel = 'WOLF';
        } else {
          return { error: 'Ban đêm cả làng giữ im lặng (chỉ phe Ma Sói được chat kênh Sói).' };
        }
      } else {
        resolvedChannel = 'ALL';
      }
    }
  } else {
    resolvedChannel = 'ALL';
  }

  const msg: ChatMessage = {
    id: `msg-${now}-${Math.random().toString(36).slice(2, 7)}`,
    senderId: seat.playerId,
    senderName: seat.name,
    channel: resolvedChannel,
    text: cleanText,
    timestamp: now,
  };

  const list = [...normalizeChatList(current.chat), msg].slice(-150);
  const chatMap: Record<string, ChatMessage> = {};
  for (const c of list) chatMap[c.id] = c;

  return {
    record: cleanForRtdb({
      ...current,
      chat: chatMap,
    }),
  };
}

export function toPublicRoomState(
  record: RtdbRoomRecord,
  viewerId: string | null
): PublicRoomState {
  const meta = GAME_CATALOG[record.meta.gameType];
  const seats = normalizeSeats(record.seats);
  const rawState = parseGameState(record.gameStateJson);
  let gameState = rawState;
  let chat = normalizeChatList(record.chat);

  if (record.meta.gameType === 'werewolf' && rawState) {
    const wf = rawState as WerewolfFullState;
    gameState = sanitizeWerewolfStateForPlayer(wf, viewerId);
    const viewer = wf.players.find((p) => p.playerId === viewerId);
    chat = chat.filter((m) => {
      if (wf.phase === 'GAME_OVER' || m.channel === 'ALL') return true;
      if (m.channel === 'WOLF') return viewer?.role === 'WEREWOLF';
      if (m.channel === 'GHOST') return viewer ? !viewer.alive : false;
      return false;
    });
  } else if (isRegisteredNewGame(record.meta.gameType) && rawState) {
    gameState = sanitizeRegisteredGameState(record.meta.gameType, rawState, viewerId);
  }

  const voiceParticipants = record.voiceParticipants
    ? Object.values(record.voiceParticipants).filter(Boolean)
    : [];

  return {
    roomId: record.meta.roomId,
    gameType: record.meta.gameType,
    mode: record.meta.mode,
    phase: record.meta.phase,
    hostId: record.meta.hostId,
    seats,
    minPlayers: meta.minPlayers,
    maxPlayers: meta.maxPlayers,
    supportsChat: meta.supportsChat,
    supportsVoice: meta.supportsVoice,
    settings: { ...record.meta.settings },
    gameState,
    chat,
    voiceParticipants,
    createdAt: record.meta.createdAt,
  };
}
