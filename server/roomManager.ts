import {
  GAME_CATALOG,
  type AIDifficulty,
  type ChatChannel,
  type ChatMessage,
  type GameType,
  type PlayMode,
  type PublicRoomState,
  type RoomPhase,
  type RoomSettings,
  type RoomSummary,
  type VoiceParticipant,
  type PlayerSeat,
} from '../shared/types';
import {
  generateRoomId,
  isValidRoomId,
  isValidRoomIdForGame,
  normalizeRoomId,
} from '../shared/roomId';
import {
  applyTicTacToeMove,
  changeTicTacToeBoardSize,
  createTicTacToeState,
  pickTicTacToeAIMove,
  resetTicTacToeRound,
  type TicTacToeState,
} from '../shared/games/tictactoe';
import {
  applyChessMove,
  createChessState,
  offerOrAcceptChessDraw,
  pickChessAIMove,
  resignChessGame,
  type ChessGameState,
} from '../shared/games/chess';
import {
  applyXiangqiMove,
  createXiangqiState,
  offerOrAcceptXiangqiDraw,
  pickXiangqiAIMove,
  resignXiangqiGame,
  type XiangqiCoord,
  type XiangqiGameState,
} from '../shared/games/xiangqi';
import {
  applyMonopolyAction,
  createMonopolyState,
  pickMonopolyAIAction,
  type MonopolyAction,
  type MonopolyGameState,
} from '../shared/games/monopoly';
import {
  applyCaNguaMove,
  createCaNguaState,
  pickCaNguaAIMove,
  rollCaNguaDice,
  type CaNguaGameState,
} from '../shared/games/cangua';
import {
  advanceWerewolfPhase,
  applyWerewolfAction,
  createWerewolfState,
  sanitizeWerewolfStateForPlayer,
  type WerewolfAction,
  type WerewolfFullState,
} from '../shared/games/werewolf';
import {
  applyRegisteredGameAction,
  createRegisteredGameState,
  findRegisteredActiveAISeat,
  isRegisteredNewGame,
  pickRegisteredAIAction,
  resetRegisteredGameRound,
  sanitizeRegisteredGameState,
  tickRegisteredGameState,
} from '../shared/gameRegistry';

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

export interface InternalRoom {
  roomId: string;
  gameType: GameType;
  mode: PlayMode;
  phase: RoomPhase;
  hostId: string;
  seats: PlayerSeat[];
  settings: RoomSettings;
  gameState: unknown;
  chat: ChatMessage[];
  voiceParticipants: VoiceParticipant[];
  createdAt: number;
  aiTimer: NodeJS.Timeout | null;
}

export interface CreateRoomInput {
  playerId: string;
  playerName: string;
  gameType: GameType;
  mode: PlayMode;
  customRoomId?: string;
  settings?: Partial<RoomSettings>;
  autoStart?: boolean;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private onRoomUpdated?: (roomId: string) => void;

  constructor(onRoomUpdated?: (roomId: string) => void) {
    this.onRoomUpdated = onRoomUpdated;
  }

  setUpdateCallback(cb: (roomId: string) => void) {
    this.onRoomUpdated = cb;
  }

  getRoom(roomId: string): InternalRoom | undefined {
    return this.rooms.get(normalizeRoomId(roomId));
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  listPublicSummaries(): RoomSummary[] {
    return Array.from(this.rooms.values()).map((r) => {
      const meta = GAME_CATALOG[r.gameType];
      return {
        roomId: r.roomId,
        gameType: r.gameType,
        mode: r.mode,
        phase: r.phase,
        playerCount: r.seats.length,
        maxPlayers: meta.maxPlayers,
        minPlayers: meta.minPlayers,
      };
    });
  }

  createRoom(input: CreateRoomInput): { room?: InternalRoom; error?: string } {
    const meta = GAME_CATALOG[input.gameType];
    if (!meta) return { error: 'Trò chơi không tồn tại.' };

    if (input.mode === 'ai' && !meta.supportsAI) {
      return { error: `${meta.name} chỉ hỗ trợ chơi với bạn bè (tối thiểu ${meta.minPlayers} người).` };
    }

    let roomId: string;
    if (input.customRoomId && input.customRoomId.trim()) {
      const normalized = normalizeRoomId(input.customRoomId);
      if (!isValidRoomIdForGame(normalized, input.gameType)) {
        return {
          error: `Mã phòng cho ${meta.name} phải bắt đầu bằng ${meta.roomPrefix} + 6 chữ số (VD: ${meta.roomPrefix}123456).`,
        };
      }
      if (this.rooms.has(normalized)) {
        return { error: `Mã phòng ${normalized} đã tồn tại. Hãy chọn mã khác.` };
      }
      roomId = normalized;
    } else {
      roomId = generateRoomId(input.gameType, new Set(this.rooms.keys()));
    }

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

    const room: InternalRoom = {
      roomId,
      gameType: input.gameType,
      mode: input.mode,
      phase: 'WAITING',
      hostId: input.playerId,
      seats,
      settings,
      gameState: null,
      chat: [
        {
          id: `sys-${Date.now()}`,
          senderId: 'SYSTEM',
          senderName: 'Hệ thống',
          channel: 'ALL',
          text: `Phòng ${roomId} (${meta.name}) đã được tạo.`,
          timestamp: Date.now(),
          isSystem: true,
        },
      ],
      voiceParticipants: [],
      createdAt: Date.now(),
      aiTimer: null,
    };

    this.rooms.set(roomId, room);

    if (input.autoStart && seats.length >= meta.minPlayers) {
      this.startGame(roomId, input.playerId);
    }

    return { room };
  }

  joinRoom(
    rawRoomId: string,
    playerId: string,
    playerName: string
  ): { room?: InternalRoom; error?: string; reconnected?: boolean } {
    const roomId = normalizeRoomId(rawRoomId);
    if (!isValidRoomId(roomId)) {
      return { error: 'Mã phòng không đúng định dạng (2 chữ tiền tố trò chơi + 6 số, VD: CH123456, OT123456).' };
    }
    const room = this.rooms.get(roomId);
    if (!room) {
      return { error: `Không tìm thấy phòng ${roomId}. Hãy kiểm tra lại mã phòng.` };
    }

    const existing = room.seats.find((s) => s.playerId === playerId);
    if (existing) {
      existing.connected = true;
      if (playerName.trim()) existing.name = playerName.trim();
      return { room, reconnected: true };
    }

    const meta = GAME_CATALOG[room.gameType];
    if (room.phase !== 'WAITING') {
      return { error: `Phòng ${roomId} đã bắt đầu chơi.` };
    }
    if (room.seats.length >= meta.maxPlayers) {
      return { error: `Phòng ${roomId} đã đủ tối đa ${meta.maxPlayers} người chơi.` };
    }

    const seatIndex = room.seats.length;
    const cleanName = playerName.trim() || `Người chơi ${seatIndex + 1}`;
    room.seats.push({
      seatIndex,
      playerId,
      name: cleanName,
      isBot: false,
      isHost: false,
      connected: true,
      ready: true,
      color: SEAT_COLORS[seatIndex % SEAT_COLORS.length],
    });

    if (meta.supportsChat) {
      room.chat.push({
        id: `sys-${Date.now()}-${Math.random()}`,
        senderId: 'SYSTEM',
        senderName: 'Hệ thống',
        channel: 'ALL',
        text: `${cleanName} đã vào phòng.`,
        timestamp: Date.now(),
        isSystem: true,
      });
    }

    return { room };
  }

  updateConnection(roomId: string, playerId: string, connected: boolean) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (seat) seat.connected = connected;
    if (!connected) {
      room.voiceParticipants = room.voiceParticipants.filter((v) => v.playerId !== playerId);
    }
  }

  leaveRoom(roomId: string, playerId: string): { deleted: boolean } {
    const room = this.getRoom(roomId);
    if (!room) return { deleted: true };

    room.voiceParticipants = room.voiceParticipants.filter((v) => v.playerId !== playerId);

    if (room.phase === 'WAITING') {
      const idx = room.seats.findIndex((s) => s.playerId === playerId);
      if (idx !== -1) {
        const leavingName = room.seats[idx].name;
        room.seats.splice(idx, 1);
        room.seats.forEach((s, i) => {
          s.seatIndex = i;
          s.color = SEAT_COLORS[i % SEAT_COLORS.length];
        });
        const meta = GAME_CATALOG[room.gameType];
        if (meta.supportsChat) {
          room.chat.push({
            id: `sys-${Date.now()}-${Math.random()}`,
            senderId: 'SYSTEM',
            senderName: 'Hệ thống',
            channel: 'ALL',
            text: `${leavingName} đã rời phòng.`,
            timestamp: Date.now(),
            isSystem: true,
          });
        }
      }
    } else {
      const seat = room.seats.find((s) => s.playerId === playerId);
      if (seat) seat.connected = false;
    }

    const humansConnected = room.seats.filter((s) => !s.isBot && s.connected);
    if (humansConnected.length === 0 && (room.phase === 'WAITING' || room.mode === 'ai')) {
      if (room.aiTimer) clearTimeout(room.aiTimer);
      this.rooms.delete(room.roomId);
      return { deleted: true };
    }

    if (room.hostId === playerId) {
      const nextHost = room.seats.find((s) => !s.isBot) ?? room.seats[0];
      if (nextHost) {
        room.hostId = nextHost.playerId;
        room.seats.forEach((s) => {
          s.isHost = s.playerId === room.hostId;
        });
      }
    }

    return { deleted: false };
  }

  toggleReady(roomId: string, playerId: string): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.phase !== 'WAITING') return { error: 'Ván đấu đã bắt đầu.' };
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) return { error: 'Không tìm thấy ghế của bạn.' };
    seat.ready = !seat.ready;
    return {};
  }

  updateRoomSettings(
    roomId: string,
    playerId: string,
    next: Partial<RoomSettings>
  ): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.hostId !== playerId) return { error: 'Chỉ chủ phòng mới được thay đổi cài đặt.' };
    if (room.phase !== 'WAITING') return { error: 'Chỉ đổi cài đặt khi đang ở sảnh chờ.' };

    const meta = GAME_CATALOG[room.gameType];
    if (next.aiDifficulty) room.settings.aiDifficulty = next.aiDifficulty;
    if (next.discussionSeconds !== undefined) {
      room.settings.discussionSeconds = Math.max(30, Math.min(240, next.discussionSeconds));
    }
    if (next.caroBoardSize === 3 || next.caroBoardSize === 25) {
      room.settings.caroBoardSize = next.caroBoardSize;
    }
    if (next.goBoardSize === 9 || next.goBoardSize === 13 || next.goBoardSize === 19) {
      room.settings.goBoardSize = next.goBoardSize;
    }

    if (next.botCount !== undefined && room.mode === 'ai' && meta.supportsAI) {
      const humanSeats = room.seats.filter((s) => !s.isBot);
      const maxBots = Math.max(0, meta.maxPlayers - humanSeats.length);
      const clampedBots = Math.max(1, Math.min(maxBots, next.botCount));
      room.settings.botCount = clampedBots;
      const newSeats: PlayerSeat[] = [...humanSeats];
      for (let i = 1; i <= clampedBots; i++) {
        newSeats.push({
          seatIndex: newSeats.length,
          playerId: `BOT_${room.roomId}_${i}`,
          name: `AI Bot ${i}`,
          isBot: true,
          isHost: false,
          connected: true,
          ready: true,
          color: SEAT_COLORS[newSeats.length % SEAT_COLORS.length],
        });
      }
      newSeats.forEach((s, idx) => {
        s.seatIndex = idx;
        s.color = SEAT_COLORS[idx % SEAT_COLORS.length];
      });
      room.seats = newSeats;
    }

    return {};
  }

  startGame(roomId: string, playerId: string): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.hostId !== playerId) return { error: 'Chỉ chủ phòng mới có quyền bắt đầu.' };

    const meta = GAME_CATALOG[room.gameType];
    if (room.seats.length < meta.minPlayers) {
      return {
        error: `Cần tối thiểu ${meta.minPlayers} người chơi để bắt đầu (hiện có ${room.seats.length}).`,
      };
    }
    if (room.seats.length > meta.maxPlayers) {
      return { error: `Số lượng vượt quá tối đa ${meta.maxPlayers} người.` };
    }
    if (!meta.supportsAI && room.seats.some((s) => s.isBot)) {
      return { error: `${meta.name} chỉ hỗ trợ người chơi thật.` };
    }

    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }

    room.phase = 'PLAYING';

    switch (room.gameType) {
      case 'tictactoe':
        room.gameState = createTicTacToeState('X', room.settings.caroBoardSize ?? 3);
        break;
      case 'chess':
        room.gameState = createChessState();
        break;
      case 'xiangqi':
        room.gameState = createXiangqiState();
        break;
      case 'monopoly':
        room.gameState = createMonopolyState(
          room.seats.map((s) => ({ seatIndex: s.seatIndex, name: s.name, color: s.color }))
        );
        break;
      case 'cangua':
        room.gameState = createCaNguaState(
          room.seats.map((s) => ({ seatIndex: s.seatIndex, name: s.name }))
        );
        break;
      case 'werewolf':
        room.gameState = createWerewolfState(
          room.seats.map((s) => ({
            seatIndex: s.seatIndex,
            playerId: s.playerId,
            name: s.name,
            color: s.color,
          })),
          room.settings.discussionSeconds
        );
        break;
      default:
        if (isRegisteredNewGame(room.gameType)) {
          room.gameState = createRegisteredGameState(
            room.gameType,
            room.seats,
            room.settings,
            Date.now()
          );
        }
        break;
    }

    this.scheduleNextAITurn(room);
    return {};
  }

  rematchGame(roomId: string, playerId: string): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.hostId !== playerId && room.mode !== 'ai') {
      return { error: 'Chỉ chủ phòng mới có quyền bắt đầu ván mới.' };
    }

    if (room.gameType === 'tictactoe' && room.gameState) {
      room.phase = 'PLAYING';
      room.gameState = resetTicTacToeRound(room.gameState as TicTacToeState);
      this.scheduleNextAITurn(room);
      return {};
    }

    if (room.gameType === 'connectfour' && room.gameState) {
      room.phase = 'PLAYING';
      room.gameState = resetRegisteredGameRound(
        room.gameType,
        room.gameState,
        room.seats,
        room.settings,
        Date.now()
      );
      this.scheduleNextAITurn(room);
      return {};
    }

    return this.startGame(roomId, room.hostId);
  }

  returnToLobby(roomId: string, playerId: string): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.hostId !== playerId) return { error: 'Chỉ chủ phòng mới có thể quay lại sảnh.' };
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }
    room.phase = 'WAITING';
    room.gameState = null;
    return {};
  }

  handleGameAction(
    roomId: string,
    playerId: string,
    action: Record<string, unknown>
  ): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (room.phase !== 'PLAYING' || !room.gameState) {
      return { error: 'Ván đấu chưa bắt đầu hoặc đã kết thúc.' };
    }

    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) return { error: 'Bạn không thuộc phòng này.' };

    return this.executeSeatAction(room, seat.seatIndex, seat.playerId, action);
  }

  private executeSeatAction(
    room: InternalRoom,
    seatIndex: number,
    actorId: string,
    action: Record<string, unknown>
  ): { error?: string } {
    switch (room.gameType) {
      case 'tictactoe': {
        const st = room.gameState as TicTacToeState;
        if (action.type === 'SET_BOARD_SIZE') {
          if (seatIndex !== 0) {
            return { error: 'Chỉ chủ phòng mới được đổi chế độ bàn cờ.' };
          }
          const nextSize = Number(action.boardSize) === 25 ? 25 : 3;
          room.gameState = changeTicTacToeBoardSize(st, nextSize);
          room.settings.caroBoardSize = nextSize;
        } else {
          const res = applyTicTacToeMove(st, seatIndex, Number(action.cellIndex));
          if (res.error) return { error: res.error };
          room.gameState = res.state;
        }
        break;
      }
      case 'chess': {
        const st = room.gameState as ChessGameState;
        if (action.type === 'RESIGN') {
          room.gameState = resignChessGame(st, seatIndex);
        } else if (action.type === 'DRAW_OFFER') {
          room.gameState = offerOrAcceptChessDraw(st, seatIndex, Boolean(action.accept));
        } else {
          const res = applyChessMove(st, seatIndex, {
            from: String(action.from),
            to: String(action.to),
            promotion: action.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          });
          if (res.error) return { error: res.error };
          room.gameState = res.state;
        }
        break;
      }
      case 'xiangqi': {
        const st = room.gameState as XiangqiGameState;
        if (action.type === 'RESIGN') {
          room.gameState = resignXiangqiGame(st, seatIndex);
        } else if (action.type === 'DRAW_OFFER') {
          room.gameState = offerOrAcceptXiangqiDraw(st, seatIndex, Boolean(action.accept));
        } else {
          const res = applyXiangqiMove(st, seatIndex, {
            from: action.from as XiangqiCoord,
            to: action.to as XiangqiCoord,
          });
          if (res.error) return { error: res.error };
          room.gameState = res.state;
        }
        break;
      }
      case 'monopoly': {
        const res = applyMonopolyAction(
          room.gameState as MonopolyGameState,
          seatIndex,
          action as unknown as MonopolyAction
        );
        if (res.error) return { error: res.error };
        room.gameState = res.state;
        break;
      }
      case 'cangua': {
        const st = room.gameState as CaNguaGameState;
        if (action.type === 'ROLL') {
          const res = rollCaNguaDice(
            st,
            seatIndex,
            action.forcedDice as [number, number] | undefined
          );
          if (res.error) return { error: res.error };
          room.gameState = res.state;
        } else if (action.type === 'MOVE') {
          const res = applyCaNguaMove(st, seatIndex, String(action.moveId));
          if (res.error) return { error: res.error };
          room.gameState = res.state;
        } else {
          return { error: 'Hành động Cờ Cá Ngựa không hợp lệ.' };
        }
        break;
      }
      case 'werewolf': {
        const res = applyWerewolfAction(
          room.gameState as WerewolfFullState,
          actorId,
          action as unknown as WerewolfAction
        );
        if (res.error) return { error: res.error };
        room.gameState = res.state;
        break;
      }
      default: {
        if (isRegisteredNewGame(room.gameType)) {
          const res = applyRegisteredGameAction(
            room.gameType,
            room.gameState,
            room.seats,
            seatIndex,
            actorId,
            action,
            room.settings,
            Date.now()
          );
          if (res.error) return { error: res.error };
          room.gameState = res.state;
          if (res.nextSettings) {
            room.settings = { ...room.settings, ...res.nextSettings };
          }
        }
        break;
      }
    }

    this.scheduleNextAITurn(room);
    return {};
  }

  private scheduleNextAITurn(room: InternalRoom) {
    if (room.mode !== 'ai' || room.phase !== 'PLAYING') return;
    if (room.aiTimer) {
      clearTimeout(room.aiTimer);
      room.aiTimer = null;
    }

    const aiSeat = this.findCurrentAISeat(room);
    if (!aiSeat) return;

    const delay =
      room.gameType === 'monopoly' ||
      room.gameType === 'cangua' ||
      room.gameType === 'uno' ||
      room.gameType === 'explodingkittens' ||
      room.gameType === 'splendor' ||
      room.gameType === 'catan'
        ? 650
        : 480;
    room.aiTimer = setTimeout(() => {
      room.aiTimer = null;
      if (room.phase !== 'PLAYING') return;
      const activeAI = this.findCurrentAISeat(room);
      if (!activeAI) return;

      const diff = room.settings.aiDifficulty;
      let action: Record<string, unknown> | null = null;

      if (room.gameType === 'tictactoe') {
        const cellIndex = pickTicTacToeAIMove(room.gameState as TicTacToeState, activeAI.seatIndex, diff);
        if (cellIndex >= 0) action = { cellIndex };
      } else if (room.gameType === 'chess') {
        const move = pickChessAIMove(room.gameState as ChessGameState, activeAI.seatIndex, diff);
        if (move) action = move;
      } else if (room.gameType === 'xiangqi') {
        const move = pickXiangqiAIMove(room.gameState as XiangqiGameState, activeAI.seatIndex, diff);
        if (move) action = move;
      } else if (room.gameType === 'monopoly') {
        const mAction = pickMonopolyAIAction(room.gameState as MonopolyGameState, activeAI.seatIndex, diff);
        if (mAction) action = mAction as unknown as Record<string, unknown>;
      } else if (room.gameType === 'cangua') {
        const cAction = pickCaNguaAIMove(room.gameState as CaNguaGameState, activeAI.seatIndex, diff);
        if (cAction) action = cAction as unknown as Record<string, unknown>;
      } else if (isRegisteredNewGame(room.gameType)) {
        action = pickRegisteredAIAction(room.gameType, room.gameState, activeAI.seatIndex, diff);
      }

      if (action) {
        this.executeSeatAction(room, activeAI.seatIndex, activeAI.playerId, action);
        this.onRoomUpdated?.(room.roomId);
      }
    }, delay);
  }

  private findCurrentAISeat(room: InternalRoom): PlayerSeat | null {
    if (room.gameType === 'tictactoe') {
      const st = room.gameState as TicTacToeState;
      if (!st || st.winner) return null;
      const seatIdx = st.turn === 'X' ? 0 : 1;
      const seat = room.seats[seatIdx];
      return seat?.isBot ? seat : null;
    }
    if (room.gameType === 'chess') {
      const st = room.gameState as ChessGameState;
      if (!st || st.winnerSeat !== null) return null;
      const seatIdx = st.turn === 'w' ? 0 : 1;
      const seat = room.seats[seatIdx];
      return seat?.isBot ? seat : null;
    }
    if (room.gameType === 'xiangqi') {
      const st = room.gameState as XiangqiGameState;
      if (!st || st.winnerSeat !== null) return null;
      const seatIdx = st.turn === 'red' ? 0 : 1;
      const seat = room.seats[seatIdx];
      return seat?.isBot ? seat : null;
    }
    if (room.gameType === 'monopoly') {
      const st = room.gameState as MonopolyGameState;
      if (!st || st.turnPhase === 'GAME_OVER') return null;
      const seat = room.seats.find((s) => s.seatIndex === st.currentSeat);
      return seat?.isBot ? seat : null;
    }
    if (room.gameType === 'cangua') {
      const st = room.gameState as CaNguaGameState;
      if (!st || st.turnPhase === 'GAME_OVER') return null;
      const seat = room.seats.find((s) => s.seatIndex === st.currentSeat);
      return seat?.isBot ? seat : null;
    }
    if (isRegisteredNewGame(room.gameType)) {
      return findRegisteredActiveAISeat(room.gameType, room.gameState, room.seats);
    }
    return null;
  }

  tickWerewolfRooms(now = Date.now()): string[] {
    const updatedRooms: string[] = [];
    for (const room of this.rooms.values()) {
      if (room.phase !== 'PLAYING' || !room.gameState) continue;
      if (room.gameType === 'werewolf') {
        const wf = room.gameState as WerewolfFullState;
        if (wf.phase === 'GAME_OVER') continue;
        if (wf.phaseDeadline > 0 && now >= wf.phaseDeadline) {
          room.gameState = advanceWerewolfPhase(wf, now);
          updatedRooms.push(room.roomId);
        }
      } else if (isRegisteredNewGame(room.gameType)) {
        const next = tickRegisteredGameState(room.gameType, room.gameState, now);
        if (next) {
          room.gameState = next;
          updatedRooms.push(room.roomId);
          this.scheduleNextAITurn(room);
        }
      }
    }
    return updatedRooms;
  }

  sendChatMessage(
    roomId: string,
    playerId: string,
    text: string,
    channel: ChatChannel = 'ALL'
  ): { message?: ChatMessage; error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    const meta = GAME_CATALOG[room.gameType];
    if (!meta.supportsChat) return { error: 'Trò chơi này không bật khung chat.' };

    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) return { error: 'Bạn không thuộc phòng này.' };
    const cleanText = text.trim().slice(0, 400);
    if (!cleanText) return { error: 'Tin nhắn trống.' };

    let resolvedChannel: ChatChannel = channel;
    if (room.gameType === 'werewolf' && room.phase === 'PLAYING' && room.gameState) {
      const wf = room.gameState as WerewolfFullState;
      const wfPlayer = wf.players.find((p) => p.playerId === playerId);
      if (wfPlayer && wf.phase !== 'GAME_OVER') {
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
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: seat.playerId,
      senderName: seat.name,
      channel: resolvedChannel,
      text: cleanText,
      timestamp: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 150) room.chat = room.chat.slice(-150);
    return { message: msg };
  }

  joinVoice(roomId: string, playerId: string, muted = false, deafened = false): { error?: string } {
    const room = this.getRoom(roomId);
    if (!room) return { error: 'Phòng không tồn tại.' };
    if (!GAME_CATALOG[room.gameType].supportsVoice) {
      return { error: 'Trò chơi này không bật đàm thoại.' };
    }
    const seat = room.seats.find((s) => s.playerId === playerId);
    if (!seat) return { error: 'Bạn không thuộc phòng này.' };

    const existing = room.voiceParticipants.find((v) => v.playerId === playerId);
    if (existing) {
      existing.muted = muted;
      existing.deafened = deafened;
    } else {
      room.voiceParticipants.push({
        playerId: seat.playerId,
        name: seat.name,
        muted,
        deafened,
      });
    }
    return {};
  }

  leaveVoice(roomId: string, playerId: string) {
    const room = this.getRoom(roomId);
    if (!room) return;
    room.voiceParticipants = room.voiceParticipants.filter((v) => v.playerId !== playerId);
  }

  updateVoiceState(roomId: string, playerId: string, muted: boolean, deafened: boolean) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const p = room.voiceParticipants.find((v) => v.playerId === playerId);
    if (p) {
      p.muted = muted;
      p.deafened = deafened;
    }
  }

  getPublicRoomState(roomId: string, viewerId: string | null): PublicRoomState | null {
    const room = this.getRoom(roomId);
    if (!room) return null;
    const meta = GAME_CATALOG[room.gameType];

    let gameState = room.gameState;
    let filteredChat = room.chat;

    if (room.gameType === 'werewolf' && room.gameState) {
      const wf = room.gameState as WerewolfFullState;
      gameState = sanitizeWerewolfStateForPlayer(wf, viewerId);

      const viewer = wf.players.find((p) => p.playerId === viewerId);
      filteredChat = room.chat.filter((m) => {
        if (wf.phase === 'GAME_OVER' || m.channel === 'ALL') return true;
        if (m.channel === 'WOLF') return viewer?.role === 'WEREWOLF';
        if (m.channel === 'GHOST') return viewer ? !viewer.alive : false;
        return false;
      });
    } else if (isRegisteredNewGame(room.gameType) && room.gameState) {
      gameState = sanitizeRegisteredGameState(room.gameType, room.gameState, viewerId);
    }

    return {
      roomId: room.roomId,
      gameType: room.gameType,
      mode: room.mode,
      phase: room.phase,
      hostId: room.hostId,
      seats: room.seats.map((s) => ({ ...s })),
      minPlayers: meta.minPlayers,
      maxPlayers: meta.maxPlayers,
      supportsChat: meta.supportsChat,
      supportsVoice: meta.supportsVoice,
      settings: { ...room.settings },
      gameState,
      chat: filteredChat,
      voiceParticipants: room.voiceParticipants.map((v) => ({ ...v })),
      createdAt: room.createdAt,
    };
  }
}
