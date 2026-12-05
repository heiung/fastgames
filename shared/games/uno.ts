import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type UnoColor = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE';
export type UnoValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'SKIP'
  | 'REVERSE'
  | 'DRAW_TWO'
  | 'WILD'
  | 'WILD_DRAW_FOUR';

export interface UnoCard {
  id: string;
  color: UnoColor | 'WILD';
  value: UnoValue;
}

export interface UnoPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  hand: UnoCard[];
  saidUno: boolean;
}

export interface UnoPendingWild4 {
  offenderSeat: number;
  victimSeat: number;
  prevColor: UnoColor;
  chosenColor: UnoColor;
  wasIllegal: boolean;
}

export interface UnoLastEvent {
  seq: number;
  type: 'PLAY' | 'DRAW' | 'PENALTY' | 'UNO' | 'CAUGHT_UNO';
  actorSeat: number;
  targetSeat: number | null;
  card: UnoCard | null;
  count: number;
}

export interface UnoState {
  players: UnoPlayer[];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  currentSeat: number;
  direction: 1 | -1;
  drawnCardId: string | null;
  pendingWild4: UnoPendingWild4 | null;
  unoVulnerableSeat: number | null;
  lastEvent: UnoLastEvent | null;
  logs: string[];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

export interface UnoViewState {
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    handCount: number;
    saidUno: boolean;
  }>;
  myHand: UnoCard[];
  mySeat: number;
  topDiscard: UnoCard;
  drawPileCount: number;
  activeColor: UnoColor;
  currentSeat: number;
  direction: 1 | -1;
  drawnCardId: string | null;
  pendingWild4: {
    offenderSeat: number;
    victimSeat: number;
    prevColor: UnoColor;
    chosenColor: UnoColor;
  } | null;
  unoVulnerableSeat: number | null;
  lastEvent: UnoLastEvent | null;
  logs: string[];
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const UNO_COLORS: UnoColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];
const NUMBER_VALUES: UnoValue[] = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const DUPLICATED_COLOR_VALUES: UnoValue[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'SKIP',
  'REVERSE',
  'DRAW_TWO',
];

const COLOR_LABEL_VI: Record<UnoColor, string> = {
  RED: 'Đỏ',
  YELLOW: 'Vàng',
  GREEN: 'Xanh lá',
  BLUE: 'Xanh dương',
};

const VALUE_LABEL_VI: Record<UnoValue, string> = {
  '0': '0',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  SKIP: 'Cấm lượt',
  REVERSE: 'Đảo chiều',
  DRAW_TWO: '+2',
  WILD: 'Đổi màu',
  WILD_DRAW_FOUR: 'Đổi màu +4',
};

function isUnoColor(value: unknown): value is UnoColor {
  return value === 'RED' || value === 'YELLOW' || value === 'GREEN' || value === 'BLUE';
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildOfficial108Deck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 1;

  for (const color of UNO_COLORS) {
    deck.push({ id: `uno-${seq++}-${color}-0`, color, value: '0' });
    for (const val of DUPLICATED_COLOR_VALUES) {
      deck.push({ id: `uno-${seq++}-${color}-${val}-a`, color, value: val });
      deck.push({ id: `uno-${seq++}-${color}-${val}-b`, color, value: val });
    }
  }

  for (let i = 0; i < 4; i++) {
    deck.push({ id: `uno-${seq++}-WILD-${i}`, color: 'WILD', value: 'WILD' });
    deck.push({ id: `uno-${seq++}-WD4-${i}`, color: 'WILD', value: 'WILD_DRAW_FOUR' });
  }

  return shuffleArray(deck);
}

function cloneUnoState(state: UnoState): UnoState {
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((c) => ({ ...c })),
    })),
    drawPile: state.drawPile.map((c) => ({ ...c })),
    discardPile: state.discardPile.map((c) => ({ ...c })),
    pendingWild4: state.pendingWild4 ? { ...state.pendingWild4 } : null,
    lastEvent: state.lastEvent
      ? {
          ...state.lastEvent,
          card: state.lastEvent.card ? { ...state.lastEvent.card } : null,
        }
      : null,
    logs: [...state.logs],
  };
}

function setLastEvent(state: UnoState, ev: Omit<UnoLastEvent, 'seq'>): void {
  const prevSeq = state.lastEvent?.seq ?? 0;
  state.lastEvent = {
    seq: prevSeq + 1,
    type: ev.type,
    actorSeat: ev.actorSeat,
    targetSeat: ev.targetSeat,
    card: ev.card ? { ...ev.card } : null,
    count: ev.count,
  };
}

function pushLog(state: UnoState, message: string): void {
  state.logs.push(message);
  if (state.logs.length > 24) {
    state.logs = state.logs.slice(-24);
  }
}

function getSeatPosition(players: UnoPlayer[], seatIndex: number): number {
  return players.findIndex((p) => p.seatIndex === seatIndex);
}

function stepSeat(
  players: UnoPlayer[],
  fromSeat: number,
  direction: 1 | -1,
  steps = 1
): number {
  const n = players.length;
  if (n === 0) return fromSeat;
  const idx = getSeatPosition(players, fromSeat);
  const start = idx >= 0 ? idx : 0;
  const nextIdx = (((start + direction * steps) % n) + n) % n;
  return players[nextIdx].seatIndex;
}

function drawFromPile(state: UnoState, count: number): UnoCard[] {
  const drawn: UnoCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) {
        break;
      }
      const top = state.discardPile[state.discardPile.length - 1];
      const recyclable = state.discardPile.slice(0, -1);
      state.drawPile = shuffleArray(recyclable);
      state.discardPile = [top];
      pushLog(state, 'Xáo lại chồng bài bỏ vào cọc rút.');
    }
    const card = state.drawPile.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

export function isUnoCardPlayable(
  card: UnoCard,
  topDiscard: UnoCard,
  activeColor: UnoColor
): boolean {
  if (card.color === 'WILD') return true;
  if (card.color === activeColor) return true;
  if (card.value === topDiscard.value) return true;
  return false;
}

function formatCardName(card: UnoCard): string {
  if (card.color === 'WILD') return VALUE_LABEL_VI[card.value];
  return `${VALUE_LABEL_VI[card.value]} ${COLOR_LABEL_VI[card.color]}`;
}

export function createUnoState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): UnoState {
  const deck = buildOfficial108Deck();
  const players: UnoPlayer[] = seats.map((s) => ({
    seatIndex: s.seatIndex,
    playerId: s.playerId,
    name: s.name,
    color: s.color,
    hand: [],
    saidUno: false,
  }));

  // Official Mattel deal: 7 cards per player
  for (let r = 0; r < 7; r++) {
    for (const p of players) {
      const card = deck.pop();
      if (card) p.hand.push(card);
    }
  }

  // Flip top number card (0..9) to start discard pile
  let startIdx = -1;
  for (let i = deck.length - 1; i >= 0; i--) {
    if (deck[i].color !== 'WILD' && NUMBER_VALUES.includes(deck[i].value)) {
      startIdx = i;
      break;
    }
  }
  if (startIdx < 0) {
    startIdx = deck.findIndex((c) => c.color !== 'WILD');
  }
  if (startIdx < 0) startIdx = deck.length - 1;

  const [firstCard] = deck.splice(startIdx, 1);
  const activeColor: UnoColor =
    firstCard.color === 'WILD' ? 'RED' : firstCard.color;
  const firstSeat = players[0]?.seatIndex ?? 0;

  return {
    players,
    drawPile: deck,
    discardPile: [firstCard],
    activeColor,
    currentSeat: firstSeat,
    direction: 1,
    drawnCardId: null,
    pendingWild4: null,
    unoVulnerableSeat: null,
    lastEvent: null,
    logs: [
      `Ván UNO 108 lá bắt đầu! Lá mở đầu: ${formatCardName(firstCard)}.`,
    ],
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function getUnoActiveSeat(state: UnoState): number | null {
  if (state.winnerSeat !== null) return null;
  if (state.pendingWild4 !== null) return state.pendingWild4.victimSeat;
  return state.currentSeat;
}

export function applyUnoAction(
  state: UnoState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: UnoState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';
  const actorPos = getSeatPosition(state.players, seatIndex);
  if (actorPos < 0) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  // Out-of-turn UNO calls & catches
  if (type === 'CALL_UNO') {
    const actor = state.players[actorPos];
    if (actor.hand.length === 0 || actor.hand.length > 2) {
      return { state, error: 'Chỉ có thể hô UNO khi còn 1 hoặc 2 lá bài.' };
    }
    if (actor.saidUno && state.unoVulnerableSeat !== seatIndex) {
      return { state, error: 'Bạn đã hô UNO rồi.' };
    }
    const next = cloneUnoState(state);
    next.players[actorPos].saidUno = true;
    if (next.unoVulnerableSeat === seatIndex) {
      next.unoVulnerableSeat = null;
    }
    next.moveCount += 1;
    setLastEvent(next, {
      type: 'UNO',
      actorSeat: seatIndex,
      targetSeat: null,
      card: null,
      count: 0,
    });
    pushLog(next, `${actor.name} hô lớn: UNO!`);
    return { state: next };
  }

  if (type === 'CATCH_UNO') {
    if (state.unoVulnerableSeat === null) {
      return { state, error: 'Không có ai quên hô UNO lúc này.' };
    }
    if (state.unoVulnerableSeat === seatIndex) {
      return { state, error: 'Bạn không thể tự bắt lỗi chính mình.' };
    }
    const targetPos = getSeatPosition(state.players, state.unoVulnerableSeat);
    if (targetPos < 0) {
      return { state, error: 'Không tìm thấy người chơi bị bắt lỗi.' };
    }
    const next = cloneUnoState(state);
    const drawn = drawFromPile(next, 2);
    next.players[targetPos].hand.push(...drawn);
    next.players[targetPos].saidUno = false;
    next.unoVulnerableSeat = null;
    next.moveCount += 1;
    setLastEvent(next, {
      type: 'CAUGHT_UNO',
      actorSeat: seatIndex,
      targetSeat: next.players[targetPos].seatIndex,
      card: null,
      count: drawn.length,
    });
    pushLog(
      next,
      `${next.players[actorPos].name} bắt lỗi quên hô UNO! ${next.players[targetPos].name} phải rút phạt +${drawn.length} lá.`
    );
    return { state: next };
  }

  // Pending Wild Draw Four resolution
  if (state.pendingWild4 !== null) {
    if (seatIndex !== state.pendingWild4.victimSeat) {
      return { state, error: 'Đang chờ nạn nhân xử lý lá Đổi màu +4.' };
    }
    if (type !== 'ACCEPT_WD4' && type !== 'CHALLENGE_WD4') {
      return { state, error: 'Bạn phải chọn Chấp nhận +4 hoặc Khiếu nại.' };
    }

    const next = cloneUnoState(state);
    const pending = next.pendingWild4!;
    const offenderPos = getSeatPosition(next.players, pending.offenderSeat);
    const victimPos = getSeatPosition(next.players, pending.victimSeat);

    if (type === 'ACCEPT_WD4') {
      const drawn = drawFromPile(next, 4);
      next.players[victimPos].hand.push(...drawn);
      next.players[victimPos].saidUno = false;
      next.pendingWild4 = null;
      next.currentSeat = stepSeat(next.players, pending.victimSeat, next.direction, 1);
      next.moveCount += 1;
      setLastEvent(next, {
        type: 'PENALTY',
        actorSeat: pending.offenderSeat,
        targetSeat: pending.victimSeat,
        card: null,
        count: drawn.length,
      });
      pushLog(
        next,
        `${next.players[victimPos].name} chấp nhận rút +${drawn.length} lá và mất lượt.`
      );
      return { state: next };
    }

    // CHALLENGE_WD4
    if (pending.wasIllegal) {
      const drawn = drawFromPile(next, 4);
      next.players[offenderPos].hand.push(...drawn);
      next.players[offenderPos].saidUno = false;
      if (next.unoVulnerableSeat === pending.offenderSeat) {
        next.unoVulnerableSeat = null;
      }
      next.pendingWild4 = null;
      next.currentSeat = pending.victimSeat;
      next.moveCount += 1;
      setLastEvent(next, {
        type: 'PENALTY',
        actorSeat: pending.victimSeat,
        targetSeat: pending.offenderSeat,
        card: null,
        count: drawn.length,
      });
      pushLog(
        next,
        `Khiếu nại thành công! ${next.players[offenderPos].name} đánh +4 trái luật (vẫn có màu ${COLOR_LABEL_VI[pending.prevColor]}) nên phải rút +${drawn.length} lá; ${next.players[victimPos].name} được đi lượt.`
      );
      return { state: next };
    } else {
      const drawn = drawFromPile(next, 6);
      next.players[victimPos].hand.push(...drawn);
      next.players[victimPos].saidUno = false;
      next.pendingWild4 = null;
      next.currentSeat = stepSeat(next.players, pending.victimSeat, next.direction, 1);
      next.moveCount += 1;
      setLastEvent(next, {
        type: 'PENALTY',
        actorSeat: pending.offenderSeat,
        targetSeat: pending.victimSeat,
        card: null,
        count: drawn.length,
      });
      pushLog(
        next,
        `Khiếu nại thất bại! Lá +4 hợp lệ — ${next.players[victimPos].name} phải rút phạt +${drawn.length} lá và mất lượt.`
      );
      return { state: next };
    }
  }

  // Regular turn actions
  if (state.currentSeat !== seatIndex) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const topDiscard = state.discardPile[state.discardPile.length - 1];

  if (type === 'DRAW_CARD') {
    if (state.drawnCardId !== null) {
      return { state, error: 'Bạn đã rút bài trong lượt này. Hãy đánh lá vừa rút hoặc bỏ qua.' };
    }
    const next = cloneUnoState(state);
    next.unoVulnerableSeat = null;
    const drawn = drawFromPile(next, 1);
    next.moveCount += 1;

    if (drawn.length === 0) {
      next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 1);
      pushLog(next, `Hết bài để rút. ${next.players[actorPos].name} chuyển lượt.`);
      return { state: next };
    }

    const card = drawn[0];
    next.players[actorPos].hand.push(card);
    next.players[actorPos].saidUno = false;
    setLastEvent(next, {
      type: 'DRAW',
      actorSeat: seatIndex,
      targetSeat: null,
      card: null,
      count: drawn.length,
    });

    if (isUnoCardPlayable(card, topDiscard, next.activeColor)) {
      next.drawnCardId = card.id;
      pushLog(next, `${next.players[actorPos].name} rút 1 lá có thể đánh ngay.`);
    } else {
      next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 1);
      pushLog(next, `${next.players[actorPos].name} rút 1 lá và kết thúc lượt.`);
    }
    return { state: next };
  }

  if (type === 'PASS_AFTER_DRAW') {
    if (state.drawnCardId === null) {
      return { state, error: 'Bạn chỉ có thể bỏ qua sau khi đã rút 1 lá.' };
    }
    const next = cloneUnoState(state);
    next.drawnCardId = null;
    next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 1);
    next.moveCount += 1;
    pushLog(next, `${next.players[actorPos].name} giữ lá vừa rút và nhường lượt.`);
    return { state: next };
  }

  if (type === 'PLAY_CARD') {
    const cardId = typeof action.cardId === 'string' ? action.cardId : '';
    const actor = state.players[actorPos];
    const cardIdx = actor.hand.findIndex((c) => c.id === cardId);
    if (cardIdx < 0) {
      return { state, error: 'Lá bài không có trên tay bạn.' };
    }
    if (state.drawnCardId !== null && cardId !== state.drawnCardId) {
      return { state, error: 'Sau khi rút, bạn chỉ được đánh đúng lá vừa rút hoặc Bỏ qua.' };
    }

    const card = actor.hand[cardIdx];
    if (!isUnoCardPlayable(card, topDiscard, state.activeColor)) {
      return { state, error: 'Lá bài không khớp màu, số hoặc ký hiệu trên bàn.' };
    }

    let chosenColor: UnoColor = card.color === 'WILD' ? 'RED' : card.color;
    if (card.color === 'WILD') {
      if (!isUnoColor(action.chosenColor)) {
        return { state, error: 'Cần chọn màu hợp lệ khi đánh lá Đổi màu.' };
      }
      chosenColor = action.chosenColor;
    }

    // Check official Mattel WD4 legality BEFORE removing card
    const prevColor = state.activeColor;
    const wasIllegalWild4 =
      card.value === 'WILD_DRAW_FOUR' &&
      actor.hand.some((c) => c.id !== card.id && c.color === prevColor);

    const next = cloneUnoState(state);
    const nextActor = next.players[actorPos];
    nextActor.hand.splice(cardIdx, 1);
    next.discardPile.push(card);
    next.drawnCardId = null;
    next.unoVulnerableSeat = null;
    next.moveCount += 1;

    const remaining = nextActor.hand.length;
    if (remaining === 0) {
      next.activeColor = chosenColor;
      next.winnerSeat = seatIndex;
      next.winReason = `${nextActor.name} đã đánh hết bài và thắng ván UNO!`;
      setLastEvent(next, {
        type: 'PLAY',
        actorSeat: seatIndex,
        targetSeat: null,
        card,
        count: 1,
      });
      pushLog(next, `${nextActor.name} đánh lá cuối ${formatCardName(card)} và chiến thắng!`);
      return { state: next };
    }

    if (remaining === 1) {
      const calledNow = Boolean(action.callUno) || nextActor.saidUno;
      if (calledNow) {
        nextActor.saidUno = true;
        next.unoVulnerableSeat = null;
      } else {
        nextActor.saidUno = false;
        next.unoVulnerableSeat = seatIndex;
      }
    } else {
      nextActor.saidUno = false;
    }

    next.activeColor = chosenColor;

    if (card.value === 'REVERSE') {
      next.direction = next.direction === 1 ? -1 : 1;
      setLastEvent(next, {
        type: 'PLAY',
        actorSeat: seatIndex,
        targetSeat: null,
        card,
        count: 1,
      });
      if (next.players.length === 2) {
        // Official 2-player Mattel rule: Reverse acts identically to Skip
        next.currentSeat = seatIndex;
        pushLog(
          next,
          `${nextActor.name} đánh ${formatCardName(card)} (luật 2 người: như Cấm lượt, được đi tiếp).`
        );
      } else {
        next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 1);
        pushLog(
          next,
          `${nextActor.name} đánh ${formatCardName(card)} — đảo chiều vòng đánh!`
        );
      }
      return { state: next };
    }

    if (card.value === 'SKIP') {
      const skippedSeat = stepSeat(next.players, seatIndex, next.direction, 1);
      const skippedPlayer = next.players[getSeatPosition(next.players, skippedSeat)];
      next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 2);
      setLastEvent(next, {
        type: 'PLAY',
        actorSeat: seatIndex,
        targetSeat: skippedSeat,
        card,
        count: 1,
      });
      pushLog(
        next,
        `${nextActor.name} đánh ${formatCardName(card)} — ${skippedPlayer.name} bị mất lượt.`
      );
      return { state: next };
    }

    if (card.value === 'DRAW_TWO') {
      const victimSeat = stepSeat(next.players, seatIndex, next.direction, 1);
      const victimPos = getSeatPosition(next.players, victimSeat);
      const drawn = drawFromPile(next, 2);
      next.players[victimPos].hand.push(...drawn);
      next.players[victimPos].saidUno = false;
      next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 2);
      setLastEvent(next, {
        type: 'PLAY',
        actorSeat: seatIndex,
        targetSeat: victimSeat,
        card,
        count: drawn.length,
      });
      pushLog(
        next,
        `${nextActor.name} đánh ${formatCardName(card)} — ${next.players[victimPos].name} rút +${drawn.length} lá và mất lượt.`
      );
      return { state: next };
    }

    if (card.value === 'WILD_DRAW_FOUR') {
      const victimSeat = stepSeat(next.players, seatIndex, next.direction, 1);
      const victimPlayer = next.players[getSeatPosition(next.players, victimSeat)];
      next.pendingWild4 = {
        offenderSeat: seatIndex,
        victimSeat,
        prevColor,
        chosenColor,
        wasIllegal: wasIllegalWild4,
      };
      next.currentSeat = victimSeat;
      setLastEvent(next, {
        type: 'PLAY',
        actorSeat: seatIndex,
        targetSeat: victimSeat,
        card,
        count: 4,
      });
      pushLog(
        next,
        `${nextActor.name} đánh Đổi màu +4 (chọn màu ${COLOR_LABEL_VI[chosenColor]}) vào ${victimPlayer.name}! Chờ chấp nhận hoặc khiếu nại.`
      );
      return { state: next };
    }

    // Number or standard WILD
    next.currentSeat = stepSeat(next.players, seatIndex, next.direction, 1);
    setLastEvent(next, {
      type: 'PLAY',
      actorSeat: seatIndex,
      targetSeat: null,
      card,
      count: 1,
    });
    const suffix =
      card.color === 'WILD' ? ` (đổi sang màu ${COLOR_LABEL_VI[chosenColor]})` : '';
    pushLog(next, `${nextActor.name} đánh ${formatCardName(card)}${suffix}.`);
    return { state: next };
  }

  return { state, error: `Hành động không được hỗ trợ: ${type}` };
}

function chooseBestColorForHand(hand: UnoCard[], excludeCardId?: string): UnoColor {
  const counts: Record<UnoColor, number> = {
    RED: 0,
    YELLOW: 0,
    GREEN: 0,
    BLUE: 0,
  };
  for (const c of hand) {
    if (c.id === excludeCardId) continue;
    if (c.color !== 'WILD') {
      counts[c.color] += 1;
    }
  }
  let best: UnoColor = 'RED';
  let bestCount = -1;
  for (const col of UNO_COLORS) {
    if (counts[col] > bestCount) {
      bestCount = counts[col];
      best = col;
    }
  }
  return best;
}

export function pickUnoAIAction(
  state: UnoState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null) return null;

  // Catch vulnerable opponent if possible (medium/hard)
  if (
    state.unoVulnerableSeat !== null &&
    state.unoVulnerableSeat !== seatIndex &&
    difficulty !== 'easy'
  ) {
    if (difficulty === 'hard' || Math.random() < 0.7) {
      return { type: 'CATCH_UNO' };
    }
  }

  // Handle pending Wild +4 decision
  if (state.pendingWild4 !== null) {
    if (state.pendingWild4.victimSeat !== seatIndex) return null;
    const offender = state.players.find((p) => p.seatIndex === state.pendingWild4!.offenderSeat);
    const offenderCards = offender?.hand.length ?? 4;
    let challengeChance = 0.25;
    if (difficulty === 'medium') challengeChance = offenderCards >= 4 ? 0.45 : 0.25;
    if (difficulty === 'hard') {
      // Statistically, with >= 5 cards an opponent very likely held the active color
      challengeChance = offenderCards >= 5 ? 0.65 : offenderCards >= 3 ? 0.35 : 0.15;
    }
    return {
      type: Math.random() < challengeChance ? 'CHALLENGE_WD4' : 'ACCEPT_WD4',
    };
  }

  if (state.currentSeat !== seatIndex) return null;

  const actor = state.players.find((p) => p.seatIndex === seatIndex);
  if (!actor) return null;

  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const willBeOneCard = actor.hand.length === 2;
  const shouldCallUno =
    willBeOneCard &&
    (difficulty === 'hard'
      ? true
      : difficulty === 'medium'
      ? Math.random() < 0.85
      : Math.random() < 0.55);

  // If we just drew a playable card
  if (state.drawnCardId !== null) {
    const drawnCard = actor.hand.find((c) => c.id === state.drawnCardId);
    if (drawnCard && isUnoCardPlayable(drawnCard, topDiscard, state.activeColor)) {
      // On hard, avoid playing illegal WD4 if we don't need to
      const hasActiveColor = actor.hand.some(
        (c) => c.id !== drawnCard.id && c.color === state.activeColor
      );
      if (
        difficulty === 'hard' &&
        drawnCard.value === 'WILD_DRAW_FOUR' &&
        hasActiveColor &&
        actor.hand.length > 2
      ) {
        return { type: 'PASS_AFTER_DRAW' };
      }
      return {
        type: 'PLAY_CARD',
        cardId: drawnCard.id,
        ...(drawnCard.color === 'WILD'
          ? { chosenColor: chooseBestColorForHand(actor.hand, drawnCard.id) }
          : {}),
        callUno: shouldCallUno,
      };
    }
    return { type: 'PASS_AFTER_DRAW' };
  }

  const playable = actor.hand.filter((c) =>
    isUnoCardPlayable(c, topDiscard, state.activeColor)
  );
  if (playable.length === 0) {
    return { type: 'DRAW_CARD' };
  }

  let chosen: UnoCard;
  if (difficulty === 'easy') {
    chosen = playable[Math.floor(Math.random() * playable.length)];
  } else {
    const nextSeat = stepSeat(state.players, seatIndex, state.direction, 1);
    const nextPlayer = state.players.find((p) => p.seatIndex === nextSeat);
    const nextDanger = (nextPlayer?.hand.length ?? 7) <= 2;
    const hasActiveColor = actor.hand.some((c) => c.color === state.activeColor);

    const scored = playable.map((card) => {
      let score = 0;
      if (card.color !== 'WILD') {
        score += 30;
        if (card.value === 'DRAW_TWO') score += nextDanger ? 45 : 16;
        else if (card.value === 'SKIP') score += nextDanger ? 35 : 14;
        else if (card.value === 'REVERSE') {
          score += state.players.length === 2 ? 28 : nextDanger ? 26 : 10;
        } else {
          // Shed higher number cards first
          score += Number(card.value) || 0;
        }
        // Prefer keeping cards in our dominant color or switching into dominant color
        const sameColorCount = actor.hand.filter(
          (h) => h.id !== card.id && h.color === card.color
        ).length;
        score += sameColorCount * 3;
      } else if (card.value === 'WILD') {
        score += actor.hand.length <= 2 ? 32 : 8;
      } else {
        // WILD_DRAW_FOUR
        if (hasActiveColor && difficulty === 'hard') {
          score -= 40; // Avoid getting caught illegally
        } else {
          score += nextDanger ? 42 : 12;
        }
      }
      return { card, score };
    });

    scored.sort((a, b) => b.score - a.score);
    chosen = scored[0].card;
  }

  return {
    type: 'PLAY_CARD',
    cardId: chosen.id,
    ...(chosen.color === 'WILD'
      ? { chosenColor: chooseBestColorForHand(actor.hand, chosen.id) }
      : {}),
    callUno: shouldCallUno,
  };
}

export function sanitizeUnoState(
  state: UnoState,
  viewerId: string | null
): UnoViewState {
  const viewer = viewerId
    ? state.players.find((p) => p.playerId === viewerId)
    : undefined;
  const topDiscard = state.discardPile[state.discardPile.length - 1];

  return {
    players: state.players.map((p) => ({
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      handCount: p.hand.length,
      saidUno: p.saidUno,
    })),
    myHand: viewer ? viewer.hand.map((c) => ({ ...c })) : [],
    mySeat: viewer ? viewer.seatIndex : -1,
    topDiscard: { ...topDiscard },
    drawPileCount: state.drawPile.length,
    activeColor: state.activeColor,
    currentSeat: state.currentSeat,
    direction: state.direction,
    drawnCardId: viewer && state.currentSeat === viewer.seatIndex ? state.drawnCardId : null,
    pendingWild4: state.pendingWild4
      ? {
          offenderSeat: state.pendingWild4.offenderSeat,
          victimSeat: state.pendingWild4.victimSeat,
          prevColor: state.pendingWild4.prevColor,
          chosenColor: state.pendingWild4.chosenColor,
        }
      : null,
    unoVulnerableSeat: state.unoVulnerableSeat,
    lastEvent: state.lastEvent
      ? {
          ...state.lastEvent,
          card: state.lastEvent.card ? { ...state.lastEvent.card } : null,
        }
      : null,
    logs: [...state.logs],
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}
