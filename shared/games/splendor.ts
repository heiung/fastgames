import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type GemColor = 'diamond' | 'sapphire' | 'emerald' | 'ruby' | 'onyx';
export type TokenColor = GemColor | 'gold';

export interface SplendorCard {
  id: string;
  tier: 1 | 2 | 3;
  bonus: GemColor;
  points: number;
  cost: Record<GemColor, number>;
}

export interface SplendorNoble {
  id: string;
  name: string;
  points: 3;
  req: Record<GemColor, number>;
}

export interface SplendorPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  tokens: Record<TokenColor, number>;
  purchased: SplendorCard[];
  reserved: SplendorCard[];
  nobles: SplendorNoble[];
  points: number;
}

export interface SplendorState {
  bank: Record<TokenColor, number>;
  decks: { 1: SplendorCard[]; 2: SplendorCard[]; 3: SplendorCard[] };
  market: { 1: (SplendorCard | null)[]; 2: (SplendorCard | null)[]; 3: (SplendorCard | null)[] };
  nobles: SplendorNoble[];
  players: SplendorPlayer[];
  currentSeat: number;
  pendingDiscard: boolean;
  finalRound: boolean;
  lastActionText: string;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

export interface SplendorViewState extends Omit<SplendorState, 'decks'> {
  deckCounts: { 1: number; 2: number; 3: number };
}

export const GEM_COLORS: GemColor[] = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx'];
export const TOKEN_COLORS: TokenColor[] = ['diamond', 'sapphire', 'emerald', 'ruby', 'onyx', 'gold'];

export const GEM_LABELS: Record<TokenColor, string> = {
  diamond: 'Kim Cương',
  sapphire: 'Lam Ngọc',
  emerald: 'Ngọc Lục Bảo',
  ruby: 'Hồng Ngọc',
  onyx: 'Hắc Ngọc',
  gold: 'Vàng',
};

function emptyGemCost(): Record<GemColor, number> {
  return { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 };
}

function emptyTokenMap(): Record<TokenColor, number> {
  return { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 0 };
}

function makeCost(entries: Partial<Record<GemColor, number>>): Record<GemColor, number> {
  return {
    diamond: entries.diamond ?? 0,
    sapphire: entries.sapphire ?? 0,
    emerald: entries.emerald ?? 0,
    ruby: entries.ruby ?? 0,
    onyx: entries.onyx ?? 0,
  };
}

function createRng(seed: number): () => number {
  let s = (Math.floor(seed) % 2147483647 + 2147483647) % 2147483647;
  if (s === 0) s = 123456789;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shuffleWithRng<T>(items: T[], rand: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildOfficialDecks(rand: () => number): {
  1: SplendorCard[];
  2: SplendorCard[];
  3: SplendorCard[];
} {
  const tier1: SplendorCard[] = [];
  const tier2: SplendorCard[] = [];
  const tier3: SplendorCard[] = [];

  // Cyclic color wheel so all 5 bonus colors are perfectly balanced symmetrically
  // matching Asmodee's official 40 Tier-1, 30 Tier-2, 20 Tier-3 Splendor card set.
  for (let i = 0; i < 5; i++) {
    const c0 = GEM_COLORS[i]; // own bonus color
    const c1 = GEM_COLORS[(i + 1) % 5];
    const c2 = GEM_COLORS[(i + 2) % 5];
    const c3 = GEM_COLORS[(i + 3) % 5];
    const c4 = GEM_COLORS[(i + 4) % 5];

    // 8 Tier-1 cards per bonus color (40 total)
    const t1Specs: Array<{ points: number; cost: Partial<Record<GemColor, number>> }> = [
      { points: 0, cost: { [c1]: 1, [c2]: 1, [c3]: 1, [c4]: 1 } },
      { points: 0, cost: { [c1]: 2, [c2]: 1, [c3]: 1, [c4]: 1 } },
      { points: 0, cost: { [c1]: 2, [c2]: 1 } },
      { points: 0, cost: { [c2]: 2, [c3]: 2 } },
      { points: 0, cost: { [c1]: 2, [c3]: 1, [c4]: 1 } },
      { points: 0, cost: { [c3]: 3 } },
      { points: 0, cost: { [c0]: 1, [c2]: 3, [c4]: 1 } },
      { points: 1, cost: { [c4]: 4 } },
    ];
    t1Specs.forEach((spec, idx) => {
      tier1.push({
        id: `t1_${c0}_${idx}`,
        tier: 1,
        bonus: c0,
        points: spec.points,
        cost: makeCost(spec.cost),
      });
    });

    // 6 Tier-2 cards per bonus color (30 total)
    const t2Specs: Array<{ points: number; cost: Partial<Record<GemColor, number>> }> = [
      { points: 1, cost: { [c1]: 3, [c2]: 2, [c3]: 2 } },
      { points: 1, cost: { [c0]: 2, [c2]: 3, [c4]: 3 } },
      { points: 2, cost: { [c1]: 5 } },
      { points: 2, cost: { [c2]: 5, [c3]: 3 } },
      { points: 2, cost: { [c1]: 4, [c3]: 2, [c4]: 1 } },
      { points: 3, cost: { [c0]: 6 } },
    ];
    t2Specs.forEach((spec, idx) => {
      tier2.push({
        id: `t2_${c0}_${idx}`,
        tier: 2,
        bonus: c0,
        points: spec.points,
        cost: makeCost(spec.cost),
      });
    });

    // 4 Tier-3 cards per bonus color (20 total)
    const t3Specs: Array<{ points: number; cost: Partial<Record<GemColor, number>> }> = [
      { points: 3, cost: { [c1]: 5, [c2]: 3, [c3]: 3, [c4]: 3 } },
      { points: 4, cost: { [c4]: 7 } },
      { points: 4, cost: { [c0]: 3, [c3]: 3, [c4]: 6 } },
      { points: 5, cost: { [c0]: 3, [c4]: 7 } },
    ];
    t3Specs.forEach((spec, idx) => {
      tier3.push({
        id: `t3_${c0}_${idx}`,
        tier: 3,
        bonus: c0,
        points: spec.points,
        cost: makeCost(spec.cost),
      });
    });
  }

  return {
    1: shuffleWithRng(tier1, rand),
    2: shuffleWithRng(tier2, rand),
    3: shuffleWithRng(tier3, rand),
  };
}

function buildOfficialNobles(rand: () => number): SplendorNoble[] {
  const allNobles: SplendorNoble[] = [
    { id: 'noble_0', name: 'Nữ Hoàng Isabella', points: 3, req: makeCost({ diamond: 4, onyx: 4 }) },
    { id: 'noble_1', name: 'Công Tước Medici', points: 3, req: makeCost({ diamond: 4, sapphire: 4 }) },
    { id: 'noble_2', name: 'Hoàng Hậu Catherine', points: 3, req: makeCost({ sapphire: 4, emerald: 4 }) },
    { id: 'noble_3', name: 'Vua Francis I', points: 3, req: makeCost({ emerald: 4, ruby: 4 }) },
    { id: 'noble_4', name: 'Hoàng Đế Charles V', points: 3, req: makeCost({ ruby: 4, onyx: 4 }) },
    { id: 'noble_5', name: 'Nữ Bá Tước Mary', points: 3, req: makeCost({ diamond: 3, sapphire: 3, emerald: 3 }) },
    { id: 'noble_6', name: 'Vua Henry VIII', points: 3, req: makeCost({ sapphire: 3, emerald: 3, ruby: 3 }) },
    { id: 'noble_7', name: 'Công Nương Anne', points: 3, req: makeCost({ emerald: 3, ruby: 3, onyx: 3 }) },
    { id: 'noble_8', name: 'Quận Công Suleiman', points: 3, req: makeCost({ ruby: 3, onyx: 3, diamond: 3 }) },
    { id: 'noble_9', name: 'Hầu Tước Niccolo', points: 3, req: makeCost({ onyx: 3, diamond: 3, sapphire: 3 }) },
  ];
  return shuffleWithRng(allNobles, rand);
}

export function getPlayerBonuses(player: SplendorPlayer): Record<GemColor, number> {
  const bonuses = emptyGemCost();
  for (const card of player.purchased) {
    bonuses[card.bonus] += 1;
  }
  return bonuses;
}

export function getPlayerTokenTotal(player: SplendorPlayer): number {
  let sum = 0;
  for (const c of TOKEN_COLORS) {
    sum += player.tokens[c];
  }
  return sum;
}

export function computeCardPayment(
  player: SplendorPlayer,
  card: SplendorCard
): { affordable: boolean; pay: Record<TokenColor, number>; goldNeeded: number } {
  const bonuses = getPlayerBonuses(player);
  const pay = emptyTokenMap();
  let goldNeeded = 0;

  for (const c of GEM_COLORS) {
    const eff = Math.max(0, card.cost[c] - bonuses[c]);
    const paidFromColor = Math.min(player.tokens[c], eff);
    pay[c] = paidFromColor;
    goldNeeded += eff - paidFromColor;
  }

  pay.gold = goldNeeded;
  return {
    affordable: goldNeeded <= player.tokens.gold,
    pay,
    goldNeeded,
  };
}

export function canPlayerAffordCard(player: SplendorPlayer, card: SplendorCard): boolean {
  return computeCardPayment(player, card).affordable;
}

function cloneSplendorState(state: SplendorState): SplendorState {
  return {
    bank: { ...state.bank },
    decks: {
      1: state.decks[1].map((c) => ({ ...c, cost: { ...c.cost } })),
      2: state.decks[2].map((c) => ({ ...c, cost: { ...c.cost } })),
      3: state.decks[3].map((c) => ({ ...c, cost: { ...c.cost } })),
    },
    market: {
      1: state.market[1].map((c) => (c ? { ...c, cost: { ...c.cost } } : null)),
      2: state.market[2].map((c) => (c ? { ...c, cost: { ...c.cost } } : null)),
      3: state.market[3].map((c) => (c ? { ...c, cost: { ...c.cost } } : null)),
    },
    nobles: state.nobles.map((n) => ({ ...n, req: { ...n.req } })),
    players: state.players.map((p) => ({
      ...p,
      tokens: { ...p.tokens },
      purchased: p.purchased.map((c) => ({ ...c, cost: { ...c.cost } })),
      reserved: p.reserved.map((c) => ({ ...c, cost: { ...c.cost } })),
      nobles: p.nobles.map((n) => ({ ...n, req: { ...n.req } })),
    })),
    currentSeat: state.currentSeat,
    pendingDiscard: state.pendingDiscard,
    finalRound: state.finalRound,
    lastActionText: state.lastActionText,
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}

function isValidGemColor(value: unknown): value is GemColor {
  return typeof value === 'string' && (GEM_COLORS as string[]).includes(value);
}

function isValidTokenColor(value: unknown): value is TokenColor {
  return typeof value === 'string' && (TOKEN_COLORS as string[]).includes(value);
}

export function createSplendorState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  now = Date.now()
): SplendorState {
  const playerCount = Math.max(2, Math.min(4, seats.length));
  const gemCount = playerCount === 2 ? 4 : playerCount === 3 ? 5 : 7;
  const rand = createRng(now + playerCount * 997);

  const decks = buildOfficialDecks(rand);
  const market: SplendorState['market'] = { 1: [], 2: [], 3: [] };
  ([1, 2, 3] as const).forEach((tier) => {
    for (let i = 0; i < 4; i++) {
      market[tier].push(decks[tier].pop() ?? null);
    }
  });

  const allNobles = buildOfficialNobles(rand);
  const nobles = allNobles.slice(0, Math.min(10, playerCount + 1));

  const players: SplendorPlayer[] = seats.slice(0, playerCount).map((seat) => ({
    seatIndex: seat.seatIndex,
    playerId: seat.playerId,
    name: seat.name,
    color: seat.color,
    tokens: emptyTokenMap(),
    purchased: [],
    reserved: [],
    nobles: [],
    points: 0,
  }));

  return {
    bank: {
      diamond: gemCount,
      sapphire: gemCount,
      emerald: gemCount,
      ruby: gemCount,
      onyx: gemCount,
      gold: 5,
    },
    decks,
    market,
    nobles,
    players,
    currentSeat: 0,
    pendingDiscard: false,
    finalRound: false,
    lastActionText: `Bắt đầu ván Splendor (${playerCount} người chơi). Lượt của ${players[0]?.name ?? 'Người chơi 1'}.`,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

function finishSplendorTurn(next: SplendorState, actionSummary: string): void {
  const player = next.players[next.currentSeat];
  const bonuses = getPlayerBonuses(player);
  let nobleSuffix = '';

  // Official rule: automatically claim at most 1 Noble whose requirements are met
  const nobleIdx = next.nobles.findIndex((noble) =>
    GEM_COLORS.every((c) => bonuses[c] >= noble.req[c])
  );
  if (nobleIdx >= 0) {
    const [claimed] = next.nobles.splice(nobleIdx, 1);
    player.nobles.push(claimed);
    player.points += claimed.points;
    nobleSuffix = ` · Đón ${claimed.name} (+3 Uy tín)!`;
  }

  // Trigger Final Round at >= 15 Prestige Points
  let finalSuffix = '';
  if (!next.finalRound && player.points >= 15) {
    next.finalRound = true;
    finalSuffix = ' · Kích hoạt Vòng Cuối (đạt >= 15 Uy tín)!';
  }

  next.moveCount += 1;
  next.pendingDiscard = false;

  const nextSeat = (next.currentSeat + 1) % next.players.length;
  if (next.finalRound && nextSeat === 0) {
    // End of equal-turn final round -> determine winner
    let bestPoints = -1;
    for (const p of next.players) {
      if (p.points > bestPoints) bestPoints = p.points;
    }
    const topByPoints = next.players.filter((p) => p.points === bestPoints);
    let minCards = Infinity;
    for (const p of topByPoints) {
      if (p.purchased.length < minCards) minCards = p.purchased.length;
    }
    const finalists = topByPoints.filter((p) => p.purchased.length === minCards);

    if (finalists.length === 1) {
      const winner = finalists[0];
      next.winnerSeat = winner.seatIndex;
      const tieNote =
        topByPoints.length > 1
          ? ` (phá hòa nhờ mua ít thẻ hơn: ${winner.purchased.length} thẻ)`
          : '';
      next.winReason = `${winner.name} chiến thắng với ${winner.points} điểm Uy tín${tieNote}!`;
    } else {
      next.winnerSeat = -1;
      const names = finalists.map((p) => p.name).join(' & ');
      next.winReason = `Hòa chung cuộc giữa ${names} (${bestPoints} điểm, ${minCards} thẻ)!`;
    }
    next.lastActionText = `${actionSummary}${nobleSuffix} · ${next.winReason}`;
    return;
  }

  next.currentSeat = nextSeat;
  next.lastActionText = `${actionSummary}${nobleSuffix}${finalSuffix}`;
}

export function applySplendorAction(
  state: SplendorState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now = Date.now()
): { state: SplendorState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  if (seatIndex !== state.currentSeat) {
    return { state, error: 'Chưa tới lượt của bạn.' };
  }

  const type = typeof action.type === 'string' ? action.type : '';
  const next = cloneSplendorState(state);
  const player = next.players[seatIndex];
  if (!player) {
    return { state, error: 'Không tìm thấy người chơi.' };
  }

  // Handle pending token discard (> 10 tokens)
  if (next.pendingDiscard) {
    if (type !== 'DISCARD_GEMS') {
      return { state, error: 'Bạn đang cầm hơn 10 chip đá quý, hãy trả bớt về ngân hàng trước.' };
    }
    const rawTokens = action.tokens;
    if (!rawTokens || typeof rawTokens !== 'object') {
      return { state, error: 'Danh sách chip cần trả không hợp lệ.' };
    }
    const tokenObj = rawTokens as Record<string, unknown>;
    const currentTotal = getPlayerTokenTotal(player);
    const requiredDiscard = Math.max(0, currentTotal - 10);
    let discardCount = 0;

    for (const key of Object.keys(tokenObj)) {
      if (!isValidTokenColor(key)) {
        return { state, error: `Màu chip không hợp lệ: ${key}` };
      }
      const qty = Number(tokenObj[key]);
      if (!Number.isInteger(qty) || qty < 0) {
        return { state, error: 'Số lượng chip trả phải là số nguyên không âm.' };
      }
      if (qty > player.tokens[key]) {
        return { state, error: `Bạn không đủ chip ${GEM_LABELS[key]} để trả.` };
      }
      discardCount += qty;
    }

    if (discardCount <= 0) {
      return { state, error: 'Hãy chọn ít nhất 1 chip để trả lại ngân hàng.' };
    }
    if (discardCount > requiredDiscard) {
      return { state, error: `Chỉ cần trả đúng ${requiredDiscard} chip để còn tối đa 10 chip.` };
    }

    const parts: string[] = [];
    for (const c of TOKEN_COLORS) {
      const qty = Number(tokenObj[c] ?? 0);
      if (qty > 0) {
        player.tokens[c] -= qty;
        next.bank[c] += qty;
        parts.push(`${qty} ${GEM_LABELS[c]}`);
      }
    }

    const remainingTotal = getPlayerTokenTotal(player);
    if (remainingTotal > 10) {
      next.pendingDiscard = true;
      next.lastActionText = `${player.name} trả ${parts.join(', ')} (còn cần trả thêm ${remainingTotal - 10} chip).`;
      return { state: next };
    }

    finishSplendorTurn(next, `${player.name} trả ${parts.join(', ')} về ngân hàng.`);
    return { state: next };
  }

  if (type === 'TAKE_3_GEMS') {
    const rawColors = action.colors;
    if (!Array.isArray(rawColors)) {
      return { state, error: 'Vui lòng chọn các màu đá quý.' };
    }
    const uniqueColors: GemColor[] = [];
    for (const item of rawColors) {
      if (!isValidGemColor(item)) {
        return { state, error: 'Chỉ được chọn 5 loại đá quý thường (không chọn Vàng).' };
      }
      if (uniqueColors.includes(item)) {
        return { state, error: 'Phải chọn các màu đá quý khác nhau.' };
      }
      uniqueColors.push(item);
    }

    const availableColors = GEM_COLORS.filter((c) => next.bank[c] > 0);
    if (availableColors.length === 0) {
      return { state, error: 'Ngân hàng đã hết toàn bộ đá quý thường.' };
    }
    const requiredCount = Math.min(3, availableColors.length);
    if (uniqueColors.length !== requiredCount) {
      return {
        state,
        error:
          requiredCount === 3
            ? 'Phải chọn đúng 3 màu đá quý khác nhau.'
            : `Ngân hàng chỉ còn ${requiredCount} màu đá quý, hãy chọn đủ ${requiredCount} màu đó.`,
      };
    }

    for (const c of uniqueColors) {
      if (next.bank[c] < 1) {
        return { state, error: `Ngân hàng đã hết ${GEM_LABELS[c]}.` };
      }
    }

    for (const c of uniqueColors) {
      next.bank[c] -= 1;
      player.tokens[c] += 1;
    }

    const summary = `${player.name} lấy ${uniqueColors.map((c) => GEM_LABELS[c]).join(', ')}.`;
    if (getPlayerTokenTotal(player) > 10) {
      next.pendingDiscard = true;
      next.lastActionText = `${summary} Cần trả bớt ${getPlayerTokenTotal(player) - 10} chip.`;
      return { state: next };
    }

    finishSplendorTurn(next, summary);
    return { state: next };
  }

  if (type === 'TAKE_2_SAME_GEMS') {
    const color = action.color;
    if (!isValidGemColor(color)) {
      return { state, error: 'Màu đá quý không hợp lệ.' };
    }
    if (next.bank[color] < 4) {
      return {
        state,
        error: `Chỉ được lấy 2 viên cùng màu khi ngân hàng có ít nhất 4 viên ${GEM_LABELS[color]} (hiện còn ${next.bank[color]}).`,
      };
    }

    next.bank[color] -= 2;
    player.tokens[color] += 2;

    const summary = `${player.name} lấy 2 viên ${GEM_LABELS[color]}.`;
    if (getPlayerTokenTotal(player) > 10) {
      next.pendingDiscard = true;
      next.lastActionText = `${summary} Cần trả bớt ${getPlayerTokenTotal(player) - 10} chip.`;
      return { state: next };
    }

    finishSplendorTurn(next, summary);
    return { state: next };
  }

  if (type === 'RESERVE_CARD') {
    if (player.reserved.length >= 3) {
      return { state, error: 'Bạn đã giữ tối đa 3 thẻ trên tay.' };
    }

    const cardId = typeof action.cardId === 'string' ? action.cardId : undefined;
    const rawTier = action.tier;
    let reservedCard: SplendorCard | null = null;
    let sourceLabel = '';

    if (cardId) {
      for (const t of [1, 2, 3] as const) {
        const idx = next.market[t].findIndex((c) => c?.id === cardId);
        if (idx >= 0) {
          reservedCard = next.market[t][idx];
          next.market[t][idx] = next.decks[t].pop() ?? null;
          sourceLabel = `thẻ Cấp ${t} (${GEM_LABELS[reservedCard!.bonus]})`;
          break;
        }
      }
      if (!reservedCard) {
        return { state, error: 'Không tìm thấy thẻ cần giữ trên bàn.' };
      }
    } else if (rawTier === 1 || rawTier === 2 || rawTier === 3) {
      const top = next.decks[rawTier].pop() ?? null;
      if (!top) {
        return { state, error: `Chồng bài Cấp ${rawTier} đã hết thẻ.` };
      }
      reservedCard = top;
      sourceLabel = `1 thẻ úp từ chồng Cấp ${rawTier}`;
    } else {
      return { state, error: 'Vui lòng chọn thẻ hoặc chồng bài cần giữ chỗ.' };
    }

    player.reserved.push(reservedCard);
    let goldNote = '';
    if (next.bank.gold > 0) {
      next.bank.gold -= 1;
      player.tokens.gold += 1;
      goldNote = ' (+1 Vàng)';
    }

    const summary = `${player.name} giữ chỗ ${sourceLabel}${goldNote}.`;
    if (getPlayerTokenTotal(player) > 10) {
      next.pendingDiscard = true;
      next.lastActionText = `${summary} Cần trả bớt ${getPlayerTokenTotal(player) - 10} chip.`;
      return { state: next };
    }

    finishSplendorTurn(next, summary);
    return { state: next };
  }

  if (type === 'BUY_CARD') {
    const cardId = typeof action.cardId === 'string' ? action.cardId : '';
    const fromReserved = Boolean(action.fromReserved);
    if (!cardId) {
      return { state, error: 'Thiếu mã thẻ cần mua.' };
    }

    let card: SplendorCard | null = null;
    let marketLoc: { tier: 1 | 2 | 3; idx: number } | null = null;
    let reservedIdx = -1;

    if (fromReserved) {
      reservedIdx = player.reserved.findIndex((c) => c.id === cardId);
      if (reservedIdx >= 0) card = player.reserved[reservedIdx];
    } else {
      for (const t of [1, 2, 3] as const) {
        const idx = next.market[t].findIndex((c) => c?.id === cardId);
        if (idx >= 0) {
          card = next.market[t][idx];
          marketLoc = { tier: t, idx };
          break;
        }
      }
      // Graceful fallback if caller omitted fromReserved for a reserved card
      if (!card) {
        reservedIdx = player.reserved.findIndex((c) => c.id === cardId);
        if (reservedIdx >= 0) card = player.reserved[reservedIdx];
      }
    }

    if (!card) {
      return { state, error: 'Không tìm thấy thẻ để mua.' };
    }

    const payment = computeCardPayment(player, card);
    if (!payment.affordable) {
      return { state, error: 'Không đủ đá quý để mua thẻ này.' };
    }

    for (const c of TOKEN_COLORS) {
      const paid = payment.pay[c];
      if (paid > 0) {
        player.tokens[c] -= paid;
        next.bank[c] += paid;
      }
    }

    if (marketLoc) {
      next.market[marketLoc.tier][marketLoc.idx] = next.decks[marketLoc.tier].pop() ?? null;
    } else if (reservedIdx >= 0) {
      player.reserved.splice(reservedIdx, 1);
    }

    player.purchased.push(card);
    player.points += card.points;

    const ptText = card.points > 0 ? ` (+${card.points} Uy tín)` : '';
    finishSplendorTurn(
      next,
      `${player.name} mua thẻ Cấp ${card.tier} [${GEM_LABELS[card.bonus]}]${ptText}.`
    );
    return { state: next };
  }

  return { state, error: `Hành động không hỗ trợ: ${type}` };
}

export function getSplendorActiveSeat(state: SplendorState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.currentSeat;
}

function scoreCardForAI(
  state: SplendorState,
  player: SplendorPlayer,
  card: SplendorCard,
  difficulty: AIDifficulty
): number {
  const bonuses = getPlayerBonuses(player);
  let effectiveCost = 0;
  let missingGems = 0;
  for (const c of GEM_COLORS) {
    const eff = Math.max(0, card.cost[c] - bonuses[c]);
    effectiveCost += eff;
    missingGems += Math.max(0, eff - player.tokens[c]);
  }
  const missingAfterGold = Math.max(0, missingGems - player.tokens.gold);

  // Noble synergy bonus
  let nobleFit = 0;
  for (const noble of state.nobles) {
    if (noble.req[card.bonus] > bonuses[card.bonus]) {
      const remainingTotal = GEM_COLORS.reduce(
        (acc, c) => acc + Math.max(0, noble.req[c] - bonuses[c]),
        0
      );
      nobleFit += 6 / Math.max(1, remainingTotal);
    }
  }

  const winPush = player.points + card.points >= 15 ? 40 : 0;
  const efficiency = (card.points * 5 + 2.5 + nobleFit) / Math.max(1, effectiveCost + 1);
  if (difficulty === 'easy') {
    return card.points * 3 + (3 - card.tier) - missingAfterGold * 2;
  }
  return winPush + card.points * 5.2 + nobleFit * 2.2 + efficiency * 3 - missingAfterGold * 3.5;
}

export function pickSplendorAIAction(
  state: SplendorState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null || state.currentSeat !== seatIndex) return null;
  const player = state.players[seatIndex];
  if (!player) return null;

  // 1. Must discard excess tokens (> 10)
  if (state.pendingDiscard) {
    const excess = getPlayerTokenTotal(player) - 10;
    if (excess <= 0) return null;

    // Preserve tokens useful for reserved cards and gold wilds
    const needed: Record<GemColor, number> = emptyGemCost();
    const bonuses = getPlayerBonuses(player);
    for (const rc of player.reserved) {
      for (const c of GEM_COLORS) {
        needed[c] += Math.max(0, rc.cost[c] - bonuses[c]);
      }
    }

    const toDiscard: Partial<Record<TokenColor, number>> = {};
    let left = excess;
    const priorityOrder: TokenColor[] = [
      ...GEM_COLORS.slice().sort((a, b) => needed[a] - needed[b] || player.tokens[b] - player.tokens[a]),
      'gold',
    ];

    for (const c of priorityOrder) {
      if (left <= 0) break;
      const avail = player.tokens[c];
      if (avail > 0) {
        const take = Math.min(avail, left);
        toDiscard[c] = take;
        left -= take;
      }
    }
    return { type: 'DISCARD_GEMS', tokens: toDiscard };
  }

  // Gather all market & reserved cards
  const marketCards: SplendorCard[] = [];
  for (const t of [3, 2, 1] as const) {
    for (const c of state.market[t]) {
      if (c) marketCards.push(c);
    }
  }

  // 2. Check affordable cards (market + reserved)
  const affordableOptions: Array<{ card: SplendorCard; fromReserved: boolean; score: number }> = [];
  for (const c of player.reserved) {
    if (canPlayerAffordCard(player, c)) {
      affordableOptions.push({
        card: c,
        fromReserved: true,
        score: scoreCardForAI(state, player, c, difficulty) + 1.5,
      });
    }
  }
  for (const c of marketCards) {
    if (canPlayerAffordCard(player, c)) {
      affordableOptions.push({
        card: c,
        fromReserved: false,
        score: scoreCardForAI(state, player, c, difficulty),
      });
    }
  }

  if (affordableOptions.length > 0) {
    affordableOptions.sort((a, b) => b.score - a.score);
    const chosen =
      difficulty === 'easy' && affordableOptions.length > 1 && Math.random() < 0.35
        ? affordableOptions[1]
        : affordableOptions[0];
    return {
      type: 'BUY_CARD',
      cardId: chosen.card.id,
      fromReserved: chosen.fromReserved,
    };
  }

  // 3. Pick target card to build toward
  const bonuses = getPlayerBonuses(player);
  const candidateTargets = [...player.reserved, ...marketCards];
  candidateTargets.sort(
    (a, b) => scoreCardForAI(state, player, b, difficulty) - scoreCardForAI(state, player, a, difficulty)
  );
  const topTargets = candidateTargets.slice(0, 4);

  const colorDesire: Record<GemColor, number> = emptyGemCost();
  topTargets.forEach((card, idx) => {
    const weight = 4 - idx;
    for (const c of GEM_COLORS) {
      const gap = Math.max(0, card.cost[c] - bonuses[c] - player.tokens[c]);
      if (gap > 0) colorDesire[c] += gap * weight;
    }
  });

  // On hard/medium: check if taking 2 of the same color is optimal
  const primaryTarget = topTargets[0];
  if (primaryTarget && difficulty !== 'easy') {
    const doubleColor = GEM_COLORS.find(
      (c) =>
        state.bank[c] >= 4 &&
        Math.max(0, primaryTarget.cost[c] - bonuses[c] - player.tokens[c]) >= 2
    );
    if (doubleColor && getPlayerTokenTotal(player) <= 8) {
      return { type: 'TAKE_2_SAME_GEMS', color: doubleColor };
    }
  }

  // 4. Take up to 3 distinct gems aligned with desired colors
  const availableColors = GEM_COLORS.filter((c) => state.bank[c] > 0);
  if (availableColors.length > 0 && getPlayerTokenTotal(player) <= 9) {
    const sorted = availableColors
      .slice()
      .sort((a, b) => colorDesire[b] - colorDesire[a] || state.bank[b] - state.bank[a]);
    const takeCount = Math.min(3, sorted.length);
    return {
      type: 'TAKE_3_GEMS',
      colors: sorted.slice(0, takeCount),
    };
  }

  // 5. Reserve high-value card for gold wild or blocking
  if (player.reserved.length < 3) {
    if (marketCards.length > 0) {
      const bestReserve = marketCards
        .slice()
        .sort((a, b) => b.points - a.points || scoreCardForAI(state, player, b, difficulty) - scoreCardForAI(state, player, a, difficulty))[0];
      return { type: 'RESERVE_CARD', cardId: bestReserve.id };
    }
    for (const t of [2, 1, 3] as const) {
      if (state.decks[t].length > 0) {
        return { type: 'RESERVE_CARD', tier: t };
      }
    }
  }

  // 6. Fallback legal gem take
  if (availableColors.length > 0) {
    return {
      type: 'TAKE_3_GEMS',
      colors: availableColors.slice(0, Math.min(3, availableColors.length)),
    };
  }
  const doubleFallback = GEM_COLORS.find((c) => state.bank[c] >= 4);
  if (doubleFallback) {
    return { type: 'TAKE_2_SAME_GEMS', color: doubleFallback };
  }

  return null;
}

export function sanitizeSplendorState(
  state: SplendorState,
  _viewerId: string | null
): SplendorViewState {
  const { decks, ...rest } = state;
  return {
    ...rest,
    deckCounts: {
      1: decks[1].length,
      2: decks[2].length,
      3: decks[3].length,
    },
  };
}
