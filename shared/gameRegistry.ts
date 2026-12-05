import type {
  AIDifficulty,
  EngineSeat,
  GameType,
  GoBoardSize,
  PlayerSeat,
  RoomSettings,
} from './types';
import {
  applyOthelloAction,
  createOthelloState,
  getOthelloActiveSeat,
  pickOthelloAIAction,
  type OthelloState,
} from './games/othello';
import {
  applyOAnQuanAction,
  createOAnQuanState,
  getOAnQuanActiveSeat,
  pickOAnQuanAIAction,
  type OAnQuanState,
} from './games/oanquan';
import {
  applyConnectFourAction,
  createConnectFourState,
  getConnectFourActiveSeat,
  pickConnectFourAIAction,
  resetConnectFourRound,
  type ConnectFourState,
} from './games/connectfour';
import {
  applyGoAction,
  createGoState,
  getGoActiveSeat,
  pickGoAIAction,
  type GoState,
} from './games/go';
import {
  applyBattleshipAction,
  createBattleshipState,
  getBattleshipActiveSeat,
  pickBattleshipAIAction,
  sanitizeBattleshipState,
  type BattleshipState,
} from './games/battleship';
import {
  applyUnoAction,
  createUnoState,
  getUnoActiveSeat,
  pickUnoAIAction,
  sanitizeUnoState,
  type UnoState,
} from './games/uno';
import {
  applyExplodingKittensAction,
  createExplodingKittensState,
  getExplodingKittensActiveSeat,
  pickExplodingKittensAIAction,
  sanitizeExplodingKittensState,
  tickExplodingKittensState,
  type EKState,
} from './games/explodingkittens';
import {
  applyDominoesAction,
  createDominoesState,
  getDominoesActiveSeat,
  pickDominoesAIAction,
  sanitizeDominoesState,
  type DominoesState,
} from './games/dominoes';
import {
  applySplendorAction,
  createSplendorState,
  getSplendorActiveSeat,
  pickSplendorAIAction,
  sanitizeSplendorState,
  type SplendorState,
} from './games/splendor';
import {
  applyCatanAction,
  createCatanState,
  getCatanActiveSeat,
  pickCatanAIAction,
  sanitizeCatanState,
  type CatanState,
} from './games/catan';
import {
  applyCodenamesAction,
  createCodenamesState,
  sanitizeCodenamesState,
  type CodenamesState,
} from './games/codenames';
import {
  applySpyfallAction,
  createSpyfallState,
  sanitizeSpyfallState,
  tickSpyfallState,
  type SpyfallState,
} from './games/spyfall';
import {
  applyAvalonAction,
  createAvalonState,
  sanitizeAvalonState,
  type AvalonState,
} from './games/avalon';

const REGISTERED_NEW_GAMES = new Set<GameType>([
  'othello',
  'oanquan',
  'connectfour',
  'go',
  'battleship',
  'uno',
  'explodingkittens',
  'dominoes',
  'splendor',
  'catan',
  'codenames',
  'spyfall',
  'avalon',
]);

export function isRegisteredNewGame(gameType: GameType): boolean {
  return REGISTERED_NEW_GAMES.has(gameType);
}

export function isTimedGame(gameType: GameType): boolean {
  return gameType === 'werewolf' || gameType === 'explodingkittens' || gameType === 'spyfall';
}

export function getRecommendedAIDelayMs(gameType: GameType, state: unknown): number {
  if (gameType === 'oanquan') {
    const st = state as { lastMove?: { steps?: unknown[]; path?: unknown[] } | null } | null;
    const stepCount = st?.lastMove?.steps?.length ?? st?.lastMove?.path?.length ?? 6;
    const perStep = stepCount > 18 ? 105 : 160;
    return Math.min(4200, Math.max(1500, stepCount * perStep + 550));
  }
  if (gameType === 'cangua' || gameType === 'monopoly') {
    return 1050;
  }
  if (
    gameType === 'othello' ||
    gameType === 'connectfour' ||
    gameType === 'chess' ||
    gameType === 'xiangqi' ||
    gameType === 'battleship' ||
    gameType === 'dominoes' ||
    gameType === 'uno' ||
    gameType === 'explodingkittens' ||
    gameType === 'splendor' ||
    gameType === 'catan'
  ) {
    return 820;
  }
  return 650;
}

function toEngineSeats(seats: PlayerSeat[]): EngineSeat[] {
  return seats.map((s) => ({
    seatIndex: s.seatIndex,
    playerId: s.playerId,
    name: s.name,
    color: s.color,
    isBot: s.isBot,
  }));
}

export function createRegisteredGameState(
  gameType: GameType,
  seats: PlayerSeat[],
  settings: Partial<RoomSettings> | undefined,
  now = Date.now()
): unknown {
  const es = toEngineSeats(seats);
  switch (gameType) {
    case 'othello':
      return createOthelloState(es, settings, now);
    case 'oanquan':
      return createOAnQuanState(es, settings, now);
    case 'connectfour':
      return createConnectFourState(es, settings, now);
    case 'go':
      return createGoState(es, settings, now);
    case 'battleship':
      return createBattleshipState(es, settings, now);
    case 'uno':
      return createUnoState(es, settings, now);
    case 'explodingkittens':
      return createExplodingKittensState(es, settings, now);
    case 'dominoes':
      return createDominoesState(es, settings, now);
    case 'splendor':
      return createSplendorState(es, settings, now);
    case 'catan':
      return createCatanState(es, settings, now);
    case 'codenames':
      return createCodenamesState(es, settings, now);
    case 'spyfall':
      return createSpyfallState(es, settings, now);
    case 'avalon':
      return createAvalonState(es, settings, now);
    default:
      return null;
  }
}

export function resetRegisteredGameRound(
  gameType: GameType,
  prevState: unknown,
  seats: PlayerSeat[],
  settings: Partial<RoomSettings> | undefined,
  now = Date.now()
): unknown {
  if (gameType === 'connectfour' && prevState) {
    return resetConnectFourRound(prevState as ConnectFourState);
  }
  return createRegisteredGameState(gameType, seats, settings, now);
}

export function applyRegisteredGameAction(
  gameType: GameType,
  state: unknown,
  _seats: PlayerSeat[],
  seatIndex: number,
  actorId: string,
  action: Record<string, unknown>,
  _settings: Partial<RoomSettings> | undefined,
  now = Date.now()
): { state: unknown; error?: string; nextSettings?: Partial<RoomSettings> } {
  switch (gameType) {
    case 'othello':
      return applyOthelloAction(state as OthelloState, seatIndex, actorId, action, now);
    case 'oanquan':
      return applyOAnQuanAction(state as OAnQuanState, seatIndex, actorId, action, now);
    case 'connectfour':
      return applyConnectFourAction(state as ConnectFourState, seatIndex, actorId, action, now);
    case 'go': {
      const res = applyGoAction(state as GoState, seatIndex, actorId, action, now);
      if (res.error) return res;
      if (action.type === 'SET_BOARD_SIZE') {
        const sz = res.state.boardSize as GoBoardSize;
        return { state: res.state, nextSettings: { goBoardSize: sz } };
      }
      return res;
    }
    case 'battleship':
      return applyBattleshipAction(state as BattleshipState, seatIndex, actorId, action, now);
    case 'uno':
      return applyUnoAction(state as UnoState, seatIndex, actorId, action, now);
    case 'explodingkittens':
      return applyExplodingKittensAction(state as EKState, seatIndex, actorId, action, now);
    case 'dominoes':
      return applyDominoesAction(state as DominoesState, seatIndex, actorId, action, now);
    case 'splendor':
      return applySplendorAction(state as SplendorState, seatIndex, actorId, action, now);
    case 'catan':
      return applyCatanAction(state as CatanState, seatIndex, actorId, action, now);
    case 'codenames':
      return applyCodenamesAction(state as CodenamesState, seatIndex, actorId, action, now);
    case 'spyfall':
      return applySpyfallAction(state as SpyfallState, seatIndex, actorId, action, now);
    case 'avalon':
      return applyAvalonAction(state as AvalonState, seatIndex, actorId, action, now);
    default:
      return { state, error: 'Trò chơi chưa được hỗ trợ.' };
  }
}

export function findRegisteredActiveAISeat(
  gameType: GameType,
  state: unknown,
  seats: PlayerSeat[]
): PlayerSeat | null {
  if (!state) return null;

  // Battleship SETUP: let any unready AI bot immediately ready its fleet in parallel
  if (gameType === 'battleship') {
    const bs = state as BattleshipState;
    if (bs.phase === 'SETUP') {
      const unreadyBot = seats.find(
        (s) => s.isBot && (s.seatIndex === 0 || s.seatIndex === 1) && !bs.ready[s.seatIndex]
      );
      if (unreadyBot) return unreadyBot;
    }
  }

  let activeSeatIndex: number | null = null;
  switch (gameType) {
    case 'othello':
      activeSeatIndex = getOthelloActiveSeat(state as OthelloState);
      break;
    case 'oanquan':
      activeSeatIndex = getOAnQuanActiveSeat(state as OAnQuanState);
      break;
    case 'connectfour':
      activeSeatIndex = getConnectFourActiveSeat(state as ConnectFourState);
      break;
    case 'go':
      activeSeatIndex = getGoActiveSeat(state as GoState);
      break;
    case 'battleship':
      activeSeatIndex = getBattleshipActiveSeat(state as BattleshipState);
      break;
    case 'uno':
      activeSeatIndex = getUnoActiveSeat(state as UnoState);
      break;
    case 'explodingkittens':
      activeSeatIndex = getExplodingKittensActiveSeat(state as EKState);
      break;
    case 'dominoes':
      activeSeatIndex = getDominoesActiveSeat(state as DominoesState);
      break;
    case 'splendor':
      activeSeatIndex = getSplendorActiveSeat(state as SplendorState);
      break;
    case 'catan':
      activeSeatIndex = getCatanActiveSeat(state as CatanState);
      break;
    default:
      return null;
  }

  if (activeSeatIndex === null) return null;
  const seat = seats.find((s) => s.seatIndex === activeSeatIndex);
  return seat?.isBot ? seat : null;
}

export function pickRegisteredAIAction(
  gameType: GameType,
  state: unknown,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (!state) return null;
  switch (gameType) {
    case 'othello':
      return pickOthelloAIAction(state as OthelloState, seatIndex, difficulty);
    case 'oanquan':
      return pickOAnQuanAIAction(state as OAnQuanState, seatIndex, difficulty);
    case 'connectfour':
      return pickConnectFourAIAction(state as ConnectFourState, seatIndex, difficulty);
    case 'go':
      return pickGoAIAction(state as GoState, seatIndex, difficulty);
    case 'battleship':
      return pickBattleshipAIAction(state as BattleshipState, seatIndex, difficulty);
    case 'uno':
      return pickUnoAIAction(state as UnoState, seatIndex, difficulty);
    case 'explodingkittens':
      return pickExplodingKittensAIAction(state as EKState, seatIndex, difficulty);
    case 'dominoes':
      return pickDominoesAIAction(state as DominoesState, seatIndex, difficulty);
    case 'splendor':
      return pickSplendorAIAction(state as SplendorState, seatIndex, difficulty);
    case 'catan':
      return pickCatanAIAction(state as CatanState, seatIndex, difficulty);
    default:
      return null;
  }
}

export function tickRegisteredGameState(
  gameType: GameType,
  state: unknown,
  now = Date.now()
): unknown | null {
  if (!state) return null;
  if (gameType === 'explodingkittens') {
    return tickExplodingKittensState(state as EKState, now);
  }
  if (gameType === 'spyfall') {
    return tickSpyfallState(state as SpyfallState, now);
  }
  return null;
}

export function sanitizeRegisteredGameState(
  gameType: GameType,
  state: unknown,
  viewerId: string | null
): unknown {
  if (!state) return state;
  switch (gameType) {
    case 'battleship':
      return sanitizeBattleshipState(state as BattleshipState, viewerId);
    case 'uno':
      return sanitizeUnoState(state as UnoState, viewerId);
    case 'explodingkittens':
      return sanitizeExplodingKittensState(state as EKState, viewerId);
    case 'dominoes':
      return sanitizeDominoesState(state as DominoesState, viewerId);
    case 'splendor':
      return sanitizeSplendorState(state as SplendorState, viewerId);
    case 'catan':
      return sanitizeCatanState(state as CatanState, viewerId);
    case 'codenames':
      return sanitizeCodenamesState(state as CodenamesState, viewerId);
    case 'spyfall':
      return sanitizeSpyfallState(state as SpyfallState, viewerId);
    case 'avalon':
      return sanitizeAvalonState(state as AvalonState, viewerId);
    default:
      return state;
  }
}
