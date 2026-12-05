import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type EKCardType =
  | 'EXPLODING_KITTEN'
  | 'DEFUSE'
  | 'NOPE'
  | 'ATTACK'
  | 'SKIP'
  | 'FAVOR'
  | 'SHUFFLE'
  | 'SEE_THE_FUTURE'
  | 'TACOCAT'
  | 'CATTERMELON'
  | 'POTATO_CAT'
  | 'BEARD_CAT'
  | 'RAINBOW_CAT';

export interface EKCard {
  id: string;
  type: EKCardType;
}

export interface EKPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  alive: boolean;
  hand: EKCard[];
}

export interface EKPendingAction {
  actorSeat: number;
  cardType: EKCardType | 'CAT_PAIR';
  targetSeat?: number;
  nopeCount: number;
  nopeDeadline: number;
  nopePassedSeats: number[];
}

export interface EKBombEvent {
  seq: number;
  victimSeat: number;
  defused: boolean;
}

export interface EKState {
  phase: 'PLAY' | 'PENDING_NOPE' | 'FAVOR_PICK' | 'INSERT_KITTEN' | 'GAME_OVER';
  players: EKPlayer[];
  deck: EKCard[];
  discardPile: EKCard[];
  currentSeat: number;
  turnsRemaining: number;
  pendingAction: EKPendingAction | null;
  pendingFavor: { requesterSeat: number; targetSeat: number } | null;
  pendingKittenSeat: number | null;
  futurePeek: { seatIndex: number; cards: EKCardType[] } | null;
  lastBombEvent: EKBombEvent | null;
  logs: string[];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

export interface EKViewState {
  phase: EKState['phase'];
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    alive: boolean;
    handCount: number;
  }>;
  mySeat: number;
  myHand: EKCard[];
  deckCount: number;
  topDiscard: EKCardType | null;
  currentSeat: number;
  turnsRemaining: number;
  pendingAction: EKState['pendingAction'];
  pendingFavor: EKState['pendingFavor'];
  pendingKittenSeat: number | null;
  myFutureTop3: EKCardType[] | null;
  lastBombEvent: EKBombEvent | null;
  logs: string[];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const CARD_LABEL_VI: Record<EKCardType | 'CAT_PAIR', string> = {
  EXPLODING_KITTEN: 'Mèo Nổ',
  DEFUSE: 'Gỡ Bom',
  NOPE: 'Chặn (Nope)',
  ATTACK: 'Tấn Công (+2 lượt)',
  SKIP: 'Bỏ Lượt (Skip)',
  FAVOR: 'Xin Bài (Favor)',
  SHUFFLE: 'Xáo Cọc (Shuffle)',
  SEE_THE_FUTURE: 'Soi 3 Lá',
  TACOCAT: 'Mèo Taco',
  CATTERMELON: 'Mèo Dưa Hấu',
  POTATO_CAT: 'Mèo Khoai Tây',
  BEARD_CAT: 'Mèo Râu',
  RAINBOW_CAT: 'Mèo Cầu Vồng',
  CAT_PAIR: 'Cặp Bài Trộm',
};

const PLAYABLE_SINGLE_ACTION_TYPES: EKCardType[] = [
  'SKIP',
  'ATTACK',
  'FAVOR',
  'SHUFFLE',
  'SEE_THE_FUTURE',
];

const NOPE_WINDOW_MS = 3500;
const NOPE_EXTEND_MS = 3000;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneEKState(state: EKState): EKState {
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
    })),
    deck: state.deck.map((c) => ({ ...c })),
    discardPile: state.discardPile.map((c) => ({ ...c })),
    pendingAction: state.pendingAction
      ? {
          ...state.pendingAction,
          nopePassedSeats: [...(state.pendingAction.nopePassedSeats ?? [])],
        }
      : null,
    pendingFavor: state.pendingFavor ? { ...state.pendingFavor } : null,
    futurePeek: state.futurePeek
      ? { seatIndex: state.futurePeek.seatIndex, cards: [...state.futurePeek.cards] }
      : null,
    lastBombEvent: state.lastBombEvent ? { ...state.lastBombEvent } : null,
    logs: [...state.logs],
  };
}

function pushLog(state: EKState, msg: string): void {
  state.logs.push(msg);
  if (state.logs.length > 26) {
    state.logs = state.logs.slice(-26);
  }
}

function getPlayerBySeat(state: EKState, seatIndex: number): EKPlayer | undefined {
  return state.players.find((p) => p.seatIndex === seatIndex);
}

function getNextAliveSeat(state: EKState, fromSeat: number): number {
  const n = state.players.length;
  const startIdx = state.players.findIndex((p) => p.seatIndex === fromSeat);
  const base = startIdx >= 0 ? startIdx : 0;
  for (let offset = 1; offset <= n; offset++) {
    const candidate = state.players[(base + offset) % n];
    if (candidate.alive) return candidate.seatIndex;
  }
  return fromSeat;
}

function advanceTurnOrDecrement(state: EKState): void {
  state.turnsRemaining -= 1;
  if (state.turnsRemaining <= 0) {
    state.currentSeat = getNextAliveSeat(state, state.currentSeat);
    state.turnsRemaining = 1;
  }
}

function someoneElseHasNope(state: EKState, excludeSeat: number): boolean {
  return state.players.some(
    (p) =>
      p.alive &&
      p.seatIndex !== excludeSeat &&
      p.hand.some((c) => c.type === 'NOPE')
  );
}

function executePendingEffect(state: EKState): void {
  const pending = state.pendingAction;
  if (!pending) return;

  state.pendingAction = null;
  const actor = getPlayerBySeat(state, pending.actorSeat);
  const actorName = actor?.name ?? `Ghế ${pending.actorSeat + 1}`;

  // Odd number of Nopes cancels the action!
  if (pending.nopeCount % 2 === 1) {
    state.phase = 'PLAY';
    pushLog(
      state,
      `${CARD_LABEL_VI[pending.cardType]} của ${actorName} đã bị chặn (Nope) và vô hiệu!`
    );
    return;
  }

  if (pending.cardType === 'SKIP') {
    state.phase = 'PLAY';
    advanceTurnOrDecrement(state);
    pushLog(state, `${actorName} dùng Bỏ Lượt — bỏ qua 1 lần rút bài.`);
    return;
  }

  if (pending.cardType === 'ATTACK') {
    const nextSeat = getNextAliveSeat(state, pending.actorSeat);
    const nextTurns = state.turnsRemaining > 1 ? state.turnsRemaining + 2 : 2;
    state.currentSeat = nextSeat;
    state.turnsRemaining = nextTurns;
    state.phase = 'PLAY';
    const nextPlayer = getPlayerBySeat(state, nextSeat);
    pushLog(
      state,
      `${actorName} tung Tấn Công! ${nextPlayer?.name ?? 'Kế tiếp'} phải đi ${nextTurns} lượt liên tiếp.`
    );
    return;
  }

  if (pending.cardType === 'SHUFFLE') {
    state.deck = shuffleArray(state.deck);
    state.futurePeek = null;
    state.phase = 'PLAY';
    pushLog(state, `${actorName} đã xáo trộn toàn bộ cọc bài!`);
    return;
  }

  if (pending.cardType === 'SEE_THE_FUTURE') {
    state.futurePeek = {
      seatIndex: pending.actorSeat,
      cards: state.deck.slice(0, 3).map((c) => c.type),
    };
    state.phase = 'PLAY';
    pushLog(state, `${actorName} bí mật soi 3 lá bài trên cùng của cọc bài.`);
    return;
  }

  if (pending.cardType === 'FAVOR') {
    const targetSeat = pending.targetSeat;
    const target =
      typeof targetSeat === 'number' ? getPlayerBySeat(state, targetSeat) : undefined;
    if (!target || !target.alive || target.hand.length === 0) {
      state.phase = 'PLAY';
      pushLog(state, `Lá Xin Bài của ${actorName} không có bài để lấy.`);
      return;
    }
    state.pendingFavor = {
      requesterSeat: pending.actorSeat,
      targetSeat: target.seatIndex,
    };
    state.phase = 'FAVOR_PICK';
    pushLog(
      state,
      `${actorName} yêu cầu ${target.name} chọn 1 lá bài trao nộp (Xin Bài).`
    );
    return;
  }

  if (pending.cardType === 'CAT_PAIR') {
    const targetSeat = pending.targetSeat;
    const target =
      typeof targetSeat === 'number' ? getPlayerBySeat(state, targetSeat) : undefined;
    state.phase = 'PLAY';
    if (!actor || !target || !target.alive || target.hand.length === 0) {
      pushLog(state, `Cặp bài trộm của ${actorName} không lấy được lá nào.`);
      return;
    }
    const stealIdx = Math.floor(Math.random() * target.hand.length);
    const [stolen] = target.hand.splice(stealIdx, 1);
    actor.hand.push(stolen);
    pushLog(
      state,
      `${actorName} dùng Cặp Bài Trộm và lấy ngẫu nhiên 1 lá từ ${target.name}!`
    );
    return;
  }

  state.phase = 'PLAY';
}

export function createExplodingKittensState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): EKState {
  let seq = 1;
  const makeCards = (type: EKCardType, count: number): EKCard[] => {
    const list: EKCard[] = [];
    for (let i = 0; i < count; i++) {
      list.push({ id: `ek-${seq++}-${type}`, type });
    }
    return list;
  };

  // Original Edition non-bomb / non-defuse pool (46 cards)
  const basePool = shuffleArray<EKCard>([
    ...makeCards('ATTACK', 4),
    ...makeCards('SKIP', 4),
    ...makeCards('FAVOR', 4),
    ...makeCards('SHUFFLE', 4),
    ...makeCards('SEE_THE_FUTURE', 5),
    ...makeCards('NOPE', 5),
    ...makeCards('TACOCAT', 4),
    ...makeCards('CATTERMELON', 4),
    ...makeCards('POTATO_CAT', 4),
    ...makeCards('BEARD_CAT', 4),
    ...makeCards('RAINBOW_CAT', 4),
  ]);

  const players: EKPlayer[] = seats.map((s) => ({
    seatIndex: s.seatIndex,
    playerId: s.playerId,
    name: s.name,
    color: s.color,
    alive: true,
    hand: [],
  }));

  // Deal 7 non-bomb/non-defuse cards + 1 DEFUSE to each player (8 total)
  for (const p of players) {
    for (let i = 0; i < 7; i++) {
      const card = basePool.pop();
      if (card) p.hand.push(card);
    }
    p.hand.push({ id: `ek-${seq++}-DEFUSE-init-${p.seatIndex}`, type: 'DEFUSE' });
  }

  // Insert (players.length - 1) EXPLODING_KITTEN + Math.max(2, 6 - players.length) DEFUSE
  const kittenCount = Math.max(1, players.length - 1);
  const extraDefuseCount = Math.max(2, 6 - players.length);
  const deck = shuffleArray<EKCard>([
    ...basePool,
    ...makeCards('EXPLODING_KITTEN', kittenCount),
    ...makeCards('DEFUSE', extraDefuseCount),
  ]);

  const firstSeat = players[0]?.seatIndex ?? 0;

  return {
    phase: 'PLAY',
    players,
    deck,
    discardPile: [],
    currentSeat: firstSeat,
    turnsRemaining: 1,
    pendingAction: null,
    pendingFavor: null,
    pendingKittenSeat: null,
    futurePeek: null,
    lastBombEvent: null,
    logs: [
      `Mèo Nổ bắt đầu! Mỗi người có 7 lá + 1 Gỡ Bom. Trong cọc có ${kittenCount} quả bom Mèo Nổ.`,
    ],
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function getExplodingKittensActiveSeat(state: EKState): number | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;
  if (state.phase === 'FAVOR_PICK') return state.pendingFavor?.targetSeat ?? null;
  if (state.phase === 'INSERT_KITTEN') return state.pendingKittenSeat;
  if (state.phase === 'PENDING_NOPE' && state.pendingAction) {
    const pending = state.pendingAction;
    const passed = new Set(pending.nopePassedSeats ?? []);
    if (pending.nopeCount % 2 === 0) {
      if (typeof pending.targetSeat === 'number' && !passed.has(pending.targetSeat)) {
        const target = getPlayerBySeat(state, pending.targetSeat);
        if (target && target.alive && target.hand.some((c) => c.type === 'NOPE')) {
          return target.seatIndex;
        }
      }
      const otherNoper = state.players.find(
        (p) =>
          p.alive &&
          p.seatIndex !== pending.actorSeat &&
          !passed.has(p.seatIndex) &&
          p.hand.some((c) => c.type === 'NOPE')
      );
      if (otherNoper) return otherNoper.seatIndex;
      const otherAliveUnpassed = state.players.find(
        (p) =>
          p.alive &&
          p.seatIndex !== pending.actorSeat &&
          !passed.has(p.seatIndex)
      );
      if (otherAliveUnpassed) return otherAliveUnpassed.seatIndex;
      return null;
    } else {
      // Currently Noped: give actor priority if they hold NOPE and haven't passed
      const actor = getPlayerBySeat(state, pending.actorSeat);
      if (
        actor &&
        actor.alive &&
        !passed.has(actor.seatIndex) &&
        actor.hand.some((c) => c.type === 'NOPE')
      ) {
        return actor.seatIndex;
      }
      const anyUnpassedNoper = state.players.find(
        (p) =>
          p.alive &&
          !passed.has(p.seatIndex) &&
          p.hand.some((c) => c.type === 'NOPE')
      );
      if (anyUnpassedNoper) return anyUnpassedNoper.seatIndex;
      return null;
    }
  }
  return state.currentSeat;
}

export function tickExplodingKittensState(
  state: EKState,
  now: number
): EKState | null {
  if (
    state.phase === 'PENDING_NOPE' &&
    state.pendingAction &&
    now >= state.pendingAction.nopeDeadline
  ) {
    const next = cloneEKState(state);
    executePendingEffect(next);
    return next;
  }
  return null;
}

export function applyExplodingKittensAction(
  state: EKState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  now = Date.now()
): { state: EKState; error?: string } {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) {
    return { state, error: 'Ván Mèo Nổ đã kết thúc.' };
  }

  const actor = getPlayerBySeat(state, seatIndex);
  if (!actor || !actor.alive) {
    return { state, error: 'Bạn đã bị loại hoặc không hợp lệ.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';

  // Phase: PENDING_NOPE
  if (state.phase === 'PENDING_NOPE') {
    if (!state.pendingAction) {
      return { state, error: 'Không có hành động chờ xử lý.' };
    }

    if (type === 'PLAY_NOPE') {
      const cardId = typeof action.cardId === 'string' ? action.cardId : '';
      const cardIdx = actor.hand.findIndex(
        (c) => c.type === 'NOPE' && (!cardId || c.id === cardId)
      );
      if (cardIdx < 0) {
        return { state, error: 'Bạn không có lá Chặn (Nope) trên tay.' };
      }
      const next = cloneEKState(state);
      const nextActor = getPlayerBySeat(next, seatIndex)!;
      const [nopeCard] = nextActor.hand.splice(cardIdx, 1);
      next.discardPile.push(nopeCard);
      next.pendingAction!.nopeCount += 1;
      next.pendingAction!.nopeDeadline = now + NOPE_EXTEND_MS;
      next.pendingAction!.nopePassedSeats = [];
      next.moveCount += 1;
      const isYup = next.pendingAction!.nopeCount % 2 === 0;
      pushLog(
        next,
        isYup
          ? `${nextActor.name} tung NOPE chồng ngược (YUP!) — hành động được phục hồi!`
          : `${nextActor.name} tung lá CHẶN (NOPE!) để vô hiệu hóa hành động!`
      );
      return { state: next };
    }

    if (type === 'PASS_NOPE') {
      const next = cloneEKState(state);
      const pending = next.pendingAction!;
      if (!pending.nopePassedSeats.includes(seatIndex)) {
        pending.nopePassedSeats.push(seatIndex);
      }
      const otherAliveSeats = next.players
        .filter((p) => p.alive && p.seatIndex !== pending.actorSeat)
        .map((p) => p.seatIndex);
      const allOthersPassed = otherAliveSeats.every((s) =>
        pending.nopePassedSeats.includes(s)
      );
      if (allOthersPassed) {
        executePendingEffect(next);
      }
      next.moveCount += 1;
      return { state: next };
    }

    if (type === 'RESOLVE_PENDING') {
      const next = cloneEKState(state);
      executePendingEffect(next);
      next.moveCount += 1;
      return { state: next };
    }

    return { state, error: 'Đang trong cửa sổ Chặn (Nope). Hãy tung Nope hoặc chờ giải quyết.' };
  }

  // Phase: FAVOR_PICK
  if (state.phase === 'FAVOR_PICK') {
    if (!state.pendingFavor || state.pendingFavor.targetSeat !== seatIndex) {
      return { state, error: 'Đang chờ người bị Xin Bài chọn lá trao nộp.' };
    }
    if (type !== 'GIVE_FAVOR_CARD') {
      return { state, error: 'Bạn phải chọn 1 lá bài để đưa cho người Xin Bài.' };
    }
    const cardId = typeof action.cardId === 'string' ? action.cardId : '';
    const cardIdx = actor.hand.findIndex((c) => c.id === cardId);
    if (cardIdx < 0) {
      return { state, error: 'Lá bài chọn không tồn tại trên tay bạn.' };
    }
    const next = cloneEKState(state);
    const target = getPlayerBySeat(next, seatIndex)!;
    const requester = getPlayerBySeat(next, next.pendingFavor!.requesterSeat);
    const [given] = target.hand.splice(cardIdx, 1);
    if (requester) {
      requester.hand.push(given);
    }
    next.pendingFavor = null;
    next.phase = 'PLAY';
    next.moveCount += 1;
    pushLog(
      next,
      `${target.name} đã giao 1 lá bài bí mật cho ${requester?.name ?? 'đối thủ'}.`
    );
    return { state: next };
  }

  // Phase: INSERT_KITTEN
  if (state.phase === 'INSERT_KITTEN') {
    if (state.pendingKittenSeat !== seatIndex) {
      return { state, error: 'Đang chờ người vừa Gỡ Bom gài lại Mèo Nổ vào cọc bài.' };
    }
    if (type !== 'INSERT_KITTEN') {
      return { state, error: 'Hãy chọn vị trí nhét Mèo Nổ lại vào cọc bài.' };
    }
    const rawPos = typeof action.position === 'number' ? action.position : 0;
    const next = cloneEKState(state);
    const clampedPos = Math.max(0, Math.min(next.deck.length, Math.floor(rawPos)));
    const kittenCard: EKCard = {
      id: `ek-reinsert-${next.moveCount + 1}-${clampedPos}`,
      type: 'EXPLODING_KITTEN',
    };
    next.deck.splice(clampedPos, 0, kittenCard);
    next.pendingKittenSeat = null;
    next.futurePeek = null;
    next.phase = 'PLAY';
    next.moveCount += 1;
    advanceTurnOrDecrement(next);
    pushLog(
      next,
      `${actor.name} đã gỡ bom thành công và bí mật gài Mèo Nổ trở lại cọc bài!`
    );
    return { state: next };
  }

  // Phase: PLAY
  if (state.currentSeat !== seatIndex) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  if (type === 'PLAY_CARD') {
    const cardId = typeof action.cardId === 'string' ? action.cardId : '';
    const cardIdx = actor.hand.findIndex((c) => c.id === cardId);
    if (cardIdx < 0) {
      return { state, error: 'Lá bài không có trên tay bạn.' };
    }
    const card = actor.hand[cardIdx];
    if (!PLAYABLE_SINGLE_ACTION_TYPES.includes(card.type)) {
      return {
        state,
        error: 'Lá bài này không thể đánh lẻ (hãy ghép cặp 2 lá giống nhau để trộm bài).',
      };
    }

    let targetSeat: number | undefined;
    if (card.type === 'FAVOR') {
      const requestedTarget =
        typeof action.targetSeat === 'number' ? action.targetSeat : -1;
      const target = getPlayerBySeat(state, requestedTarget);
      if (!target || !target.alive || target.seatIndex === seatIndex) {
        return { state, error: 'Cần chọn 1 đối thủ còn sống để Xin Bài.' };
      }
      if (target.hand.length === 0) {
        return { state, error: 'Đối thủ đó đã hết bài trên tay.' };
      }
      targetSeat = target.seatIndex;
    }

    const next = cloneEKState(state);
    const nextActor = getPlayerBySeat(next, seatIndex)!;
    const [played] = nextActor.hand.splice(cardIdx, 1);
    next.discardPile.push(played);
    next.moveCount += 1;
    next.pendingAction = {
      actorSeat: seatIndex,
      cardType: played.type,
      ...(typeof targetSeat === 'number' ? { targetSeat } : {}),
      nopeCount: 0,
      nopeDeadline: now + NOPE_WINDOW_MS,
      nopePassedSeats: [],
    };

    if (someoneElseHasNope(next, seatIndex)) {
      next.phase = 'PENDING_NOPE';
      pushLog(
        next,
        `${nextActor.name} đánh lá ${CARD_LABEL_VI[played.type]}! Cửa sổ Chặn (Nope) đang mở...`
      );
    } else {
      executePendingEffect(next);
    }
    return { state: next };
  }

  if (type === 'PLAY_PAIR') {
    const rawIds = Array.isArray(action.cardIds) ? action.cardIds : [];
    if (rawIds.length !== 2 || typeof rawIds[0] !== 'string' || typeof rawIds[1] !== 'string') {
      return { state, error: 'Cần chọn đúng 2 lá bài giống nhau.' };
    }
    if (rawIds[0] === rawIds[1]) {
      return { state, error: 'Hai lá bài trong cặp phải là 2 lá khác nhau.' };
    }
    const c1 = actor.hand.find((c) => c.id === rawIds[0]);
    const c2 = actor.hand.find((c) => c.id === rawIds[1]);
    if (!c1 || !c2) {
      return { state, error: 'Không tìm thấy đủ 2 lá bài trên tay bạn.' };
    }
    if (c1.type !== c2.type) {
      return { state, error: 'Cặp bài trộm phải gồm 2 lá cùng loại.' };
    }
    const requestedTarget =
      typeof action.targetSeat === 'number' ? action.targetSeat : -1;
    const target = getPlayerBySeat(state, requestedTarget);
    if (!target || !target.alive || target.seatIndex === seatIndex) {
      return { state, error: 'Cần chọn 1 đối thủ còn sống để trộm bài.' };
    }
    if (target.hand.length === 0) {
      return { state, error: 'Đối thủ này không còn bài trên tay.' };
    }

    const next = cloneEKState(state);
    const nextActor = getPlayerBySeat(next, seatIndex)!;
    const removed: EKCard[] = [];
    nextActor.hand = nextActor.hand.filter((c) => {
      if (c.id === rawIds[0] || c.id === rawIds[1]) {
        removed.push(c);
        return false;
      }
      return true;
    });
    next.discardPile.push(...removed);
    next.moveCount += 1;
    next.pendingAction = {
      actorSeat: seatIndex,
      cardType: 'CAT_PAIR',
      targetSeat: target.seatIndex,
      nopeCount: 0,
      nopeDeadline: now + NOPE_WINDOW_MS,
      nopePassedSeats: [],
    };

    if (someoneElseHasNope(next, seatIndex)) {
      next.phase = 'PENDING_NOPE';
      pushLog(
        next,
        `${nextActor.name} đánh cặp ${CARD_LABEL_VI[c1.type]} nhắm vào ${target.name}! Cửa sổ Chặn (Nope) đang mở...`
      );
    } else {
      executePendingEffect(next);
    }
    return { state: next };
  }

  if (type === 'DRAW_CARD') {
    const next = cloneEKState(state);
    const nextActor = getPlayerBySeat(next, seatIndex)!;
    next.moveCount += 1;

    if (next.deck.length === 0) {
      advanceTurnOrDecrement(next);
      pushLog(next, 'Cọc bài đã cạn. Chuyển lượt.');
      return { state: next };
    }

    const drawn = next.deck.shift()!;
    if (next.futurePeek) {
      if (next.futurePeek.cards.length > 1) {
        next.futurePeek = {
          seatIndex: next.futurePeek.seatIndex,
          cards: next.futurePeek.cards.slice(1),
        };
      } else {
        next.futurePeek = null;
      }
    }

    if (drawn.type === 'EXPLODING_KITTEN') {
      const nextBombSeq = (next.lastBombEvent?.seq ?? 0) + 1;
      const defuseIdx = nextActor.hand.findIndex((c) => c.type === 'DEFUSE');
      if (defuseIdx >= 0) {
        const [defuseCard] = nextActor.hand.splice(defuseIdx, 1);
        next.discardPile.push(defuseCard);
        next.phase = 'INSERT_KITTEN';
        next.pendingKittenSeat = seatIndex;
        next.lastBombEvent = {
          seq: nextBombSeq,
          victimSeat: seatIndex,
          defused: true,
        };
        pushLog(
          next,
          `${nextActor.name} rút trúng MÈO NỔ nhưng đã dùng lá Gỡ Bom kịp thời!`
        );
        return { state: next };
      }

      // BOOM! Player explodes
      next.discardPile.push(drawn, ...nextActor.hand);
      nextActor.hand = [];
      nextActor.alive = false;
      next.futurePeek = null;
      next.lastBombEvent = {
        seq: nextBombSeq,
        victimSeat: seatIndex,
        defused: false,
      };
      pushLog(next, `BÙM! ${nextActor.name} rút phải Mèo Nổ và không có Gỡ Bom — bị loại!`);

      const alivePlayers = next.players.filter((p) => p.alive);
      if (alivePlayers.length <= 1) {
        next.phase = 'GAME_OVER';
        const survivor = alivePlayers[0];
        next.winnerSeat = survivor ? survivor.seatIndex : -1;
        next.winReason = survivor
          ? `${survivor.name} sống sót cuối cùng và chiến thắng Mèo Nổ!`
          : 'Tất cả người chơi đều đã phát nổ.';
        return { state: next };
      }

      next.currentSeat = getNextAliveSeat(next, seatIndex);
      next.turnsRemaining = 1;
      next.phase = 'PLAY';
      return { state: next };
    }

    // Safe draw
    nextActor.hand.push(drawn);
    advanceTurnOrDecrement(next);
    if (next.currentSeat !== seatIndex) {
      // Clear peek once another player takes over if needed? Keep only if valid
    }
    pushLog(next, `${nextActor.name} rút 1 lá bài an toàn.`);
    return { state: next };
  }

  return { state, error: `Hành động không hợp lệ: ${type}` };
}

function findMatchingPair(hand: EKCard[]): [EKCard, EKCard] | null {
  const catTypes: EKCardType[] = [
    'TACOCAT',
    'CATTERMELON',
    'POTATO_CAT',
    'BEARD_CAT',
    'RAINBOW_CAT',
  ];
  for (const t of catTypes) {
    const matches = hand.filter((c) => c.type === t);
    if (matches.length >= 2) return [matches[0], matches[1]];
  }
  // Fallback: duplicate action cards except DEFUSE/NOPE
  const extraTypes: EKCardType[] = ['SHUFFLE', 'FAVOR', 'SEE_THE_FUTURE'];
  for (const t of extraTypes) {
    const matches = hand.filter((c) => c.type === t);
    if (matches.length >= 2) return [matches[0], matches[1]];
  }
  return null;
}

export function pickExplodingKittensAIAction(
  state: EKState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.phase === 'GAME_OVER' || state.winnerSeat !== null) return null;

  const actor = getPlayerBySeat(state, seatIndex);
  if (!actor || !actor.alive) return null;

  // 1. Resolve PENDING_NOPE
  if (state.phase === 'PENDING_NOPE' && state.pendingAction) {
    const pending = state.pendingAction;
    if ((pending.nopePassedSeats ?? []).includes(seatIndex)) {
      return null;
    }
    const nopeCard = actor.hand.find((c) => c.type === 'NOPE');
    const isTargeted = pending.targetSeat === seatIndex;
    const nextAfterActor = getNextAliveSeat(state, pending.actorSeat);
    const isAttackVictim = pending.cardType === 'ATTACK' && nextAfterActor === seatIndex;

    if (nopeCard) {
      if (pending.nopeCount % 2 === 0 && pending.actorSeat !== seatIndex) {
        const shouldNope =
          (isTargeted || isAttackVictim)
            ? difficulty === 'hard'
              ? 0.85
              : difficulty === 'medium'
              ? 0.65
              : 0.35
            : difficulty === 'hard' && pending.cardType === 'SKIP' && state.deck.length <= 6
            ? 0.55
            : 0.1;
        if (Math.random() < shouldNope) {
          return { type: 'PLAY_NOPE', cardId: nopeCard.id };
        }
      } else if (
        pending.nopeCount % 2 === 1 &&
        pending.actorSeat === seatIndex &&
        difficulty === 'hard' &&
        (pending.cardType === 'ATTACK' || pending.cardType === 'SKIP') &&
        Math.random() < 0.65
      ) {
        return { type: 'PLAY_NOPE', cardId: nopeCard.id };
      }
    }
    return { type: 'PASS_NOPE' };
  }

  // 2. Resolve FAVOR_PICK (give least valuable card)
  if (state.phase === 'FAVOR_PICK') {
    if (!state.pendingFavor || state.pendingFavor.targetSeat !== seatIndex) return null;
    if (actor.hand.length === 0) return null;
    const priorityOrder: EKCardType[] = [
      'TACOCAT',
      'CATTERMELON',
      'POTATO_CAT',
      'BEARD_CAT',
      'RAINBOW_CAT',
      'SHUFFLE',
      'FAVOR',
      'SEE_THE_FUTURE',
      'SKIP',
      'NOPE',
      'ATTACK',
      'DEFUSE',
    ];
    let chosen = actor.hand[0];
    if (difficulty !== 'easy') {
      let bestRank = 999;
      for (const c of actor.hand) {
        const rank = priorityOrder.indexOf(c.type);
        if (rank >= 0 && rank < bestRank) {
          bestRank = rank;
          chosen = c;
        }
      }
    }
    return { type: 'GIVE_FAVOR_CARD', cardId: chosen.id };
  }

  // 3. Resolve INSERT_KITTEN
  if (state.phase === 'INSERT_KITTEN') {
    if (state.pendingKittenSeat !== seatIndex) return null;
    let position = 0;
    if (difficulty === 'easy') {
      position = Math.floor(Math.random() * (state.deck.length + 1));
    } else if (difficulty === 'medium') {
      // Top or 2nd card to trap next player
      position = state.turnsRemaining > 1 ? Math.min(2, state.deck.length) : Math.random() < 0.65 ? 0 : Math.min(1, state.deck.length);
    } else {
      // Hard: if we still have another turn to draw (Attack), bury it; else place right on top (0) for next player!
      position = state.turnsRemaining > 1 ? state.deck.length : 0;
    }
    return { type: 'INSERT_KITTEN', position };
  }

  // 4. Phase PLAY
  if (state.currentSeat !== seatIndex) return null;

  const opponentsWithCards = state.players.filter(
    (p) => p.alive && p.seatIndex !== seatIndex && p.hand.length > 0
  );
  const topKnown =
    state.futurePeek && state.futurePeek.seatIndex === seatIndex
      ? state.futurePeek.cards[0]
      : null;

  // If we KNOW top card is EXPLODING_KITTEN, evade it immediately!
  if (topKnown === 'EXPLODING_KITTEN') {
    const attack = actor.hand.find((c) => c.type === 'ATTACK');
    if (attack) return { type: 'PLAY_CARD', cardId: attack.id };
    const skip = actor.hand.find((c) => c.type === 'SKIP');
    if (skip) return { type: 'PLAY_CARD', cardId: skip.id };
    const shuffle = actor.hand.find((c) => c.type === 'SHUFFLE');
    if (shuffle) return { type: 'PLAY_CARD', cardId: shuffle.id };
  }

  // If we know top card is SAFE, just draw! (Unless we want to play a cat pair)
  if (topKnown && topKnown !== 'EXPLODING_KITTEN') {
    if (difficulty === 'hard' && opponentsWithCards.length > 0) {
      const pair = findMatchingPair(actor.hand);
      if (pair) {
        const richest = [...opponentsWithCards].sort((a, b) => b.hand.length - a.hand.length)[0];
        return {
          type: 'PLAY_PAIR',
          cardIds: [pair[0].id, pair[1].id],
          targetSeat: richest.seatIndex,
        };
      }
    }
    return { type: 'DRAW_CARD' };
  }

  // Use See the Future when deck is getting dangerous
  const deckDanger = state.deck.length <= 16 || state.turnsRemaining > 1;
  const stf = actor.hand.find((c) => c.type === 'SEE_THE_FUTURE');
  if (stf && (deckDanger || Math.random() < 0.45)) {
    return { type: 'PLAY_CARD', cardId: stf.id };
  }

  // Play Cat Pair or Favor to build hand advantage
  if (opponentsWithCards.length > 0) {
    const target = [...opponentsWithCards].sort((a, b) => b.hand.length - a.hand.length)[0];
    const pair = findMatchingPair(actor.hand);
    if (pair && (difficulty !== 'easy' || Math.random() < 0.6)) {
      return {
        type: 'PLAY_PAIR',
        cardIds: [pair[0].id, pair[1].id],
        targetSeat: target.seatIndex,
      };
    }
    const favor = actor.hand.find((c) => c.type === 'FAVOR');
    if (favor && Math.random() < (difficulty === 'hard' ? 0.65 : 0.4)) {
      return { type: 'PLAY_CARD', cardId: favor.id, targetSeat: target.seatIndex };
    }
  }

  // Under Attack or very low deck: use Attack or Skip defensively
  const hasDefuse = actor.hand.some((c) => c.type === 'DEFUSE');
  if (state.turnsRemaining > 1 || (!hasDefuse && state.deck.length <= 8)) {
    const attack = actor.hand.find((c) => c.type === 'ATTACK');
    if (attack) return { type: 'PLAY_CARD', cardId: attack.id };
    const skip = actor.hand.find((c) => c.type === 'SKIP');
    if (skip) return { type: 'PLAY_CARD', cardId: skip.id };
  }

  return { type: 'DRAW_CARD' };
}

export function sanitizeExplodingKittensState(
  state: EKState,
  viewerId: string | null
): EKViewState {
  const viewer = viewerId
    ? state.players.find((p) => p.playerId === viewerId)
    : undefined;
  const mySeat = viewer ? viewer.seatIndex : -1;
  const topCard =
    state.discardPile.length > 0
      ? state.discardPile[state.discardPile.length - 1].type
      : null;

  return {
    phase: state.phase,
    players: state.players.map((p) => ({
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      alive: p.alive,
      handCount: p.hand.length,
    })),
    mySeat,
    myHand: viewer ? viewer.hand.map((c) => ({ ...c })) : [],
    deckCount: state.deck.length,
    topDiscard: topCard,
    currentSeat: state.currentSeat,
    turnsRemaining: state.turnsRemaining,
    pendingAction: state.pendingAction
      ? {
          ...state.pendingAction,
          nopePassedSeats: [...(state.pendingAction.nopePassedSeats ?? [])],
        }
      : null,
    pendingFavor: state.pendingFavor ? { ...state.pendingFavor } : null,
    pendingKittenSeat: state.pendingKittenSeat,
    myFutureTop3:
      state.futurePeek && state.futurePeek.seatIndex === mySeat
        ? [...state.futurePeek.cards]
        : null,
    lastBombEvent: state.lastBombEvent ? { ...state.lastBombEvent } : null,
    logs: [...state.logs],
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}
