import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export interface DominoTile {
  id: string;
  a: number;
  b: number;
}

export interface PlacedDomino {
  id: string;
  leftPip: number;
  rightPip: number;
  isDouble: boolean;
}

export interface DominoesPlayer {
  seatIndex: number;
  playerId: string;
  name: string;
  color: string;
  hand: DominoTile[];
}

export interface DominoesState {
  players: DominoesPlayer[];
  boneyard: DominoTile[];
  chain: PlacedDomino[];
  leftEnd: number | null;
  rightEnd: number | null;
  currentSeat: number;
  consecutivePasses: number;
  lastActionText: string;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

export interface DominoesViewState {
  players: Array<{
    seatIndex: number;
    playerId: string;
    name: string;
    color: string;
    handCount: number;
    revealedHand?: DominoTile[];
  }>;
  mySeat: number;
  myHand: DominoTile[];
  boneyardCount: number;
  chain: PlacedDomino[];
  leftEnd: number | null;
  rightEnd: number | null;
  currentSeat: number;
  lastActionText: string;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildDoubleSixSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `dom-${a}-${b}`, a, b });
    }
  }
  return shuffleArray(tiles);
}

function cloneDominoesState(state: DominoesState): DominoesState {
  return {
    ...state,
    players: state.players.map((p) => ({
      ...p,
      hand: p.hand.map((t) => ({ ...t })),
    })),
    boneyard: state.boneyard.map((t) => ({ ...t })),
    chain: state.chain.map((c) => ({ ...c })),
  };
}

function getNextSeat(players: DominoesPlayer[], currentSeat: number): number {
  const idx = players.findIndex((p) => p.seatIndex === currentSeat);
  if (idx < 0 || players.length === 0) return currentSeat;
  return players[(idx + 1) % players.length].seatIndex;
}

export function canTilePlayOnSide(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null,
  side: 'LEFT' | 'RIGHT'
): boolean {
  if (leftEnd === null || rightEnd === null) return true;
  const target = side === 'LEFT' ? leftEnd : rightEnd;
  return tile.a === target || tile.b === target;
}

export function getPlayableDominoMoves(
  hand: DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null
): Array<{ tile: DominoTile; side: 'LEFT' | 'RIGHT' }> {
  const moves: Array<{ tile: DominoTile; side: 'LEFT' | 'RIGHT' }> = [];
  if (leftEnd === null || rightEnd === null) {
    for (const tile of hand) {
      moves.push({ tile, side: 'RIGHT' });
    }
    return moves;
  }

  for (const tile of hand) {
    const canLeft = tile.a === leftEnd || tile.b === leftEnd;
    const canRight = tile.a === rightEnd || tile.b === rightEnd;
    if (canLeft) moves.push({ tile, side: 'LEFT' });
    if (canRight) moves.push({ tile, side: 'RIGHT' });
  }
  return moves;
}

function sumHandPips(hand: DominoTile[]): number {
  return hand.reduce((acc, t) => acc + t.a + t.b, 0);
}

export function createDominoesState(
  seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): DominoesState {
  const allTiles = buildDoubleSixSet();
  const handSize = seats.length <= 2 ? 7 : 5;

  const players: DominoesPlayer[] = seats.map((s) => ({
    seatIndex: s.seatIndex,
    playerId: s.playerId,
    name: s.name,
    color: s.color,
    hand: [],
  }));

  for (let i = 0; i < handSize; i++) {
    for (const p of players) {
      const tile = allTiles.pop();
      if (tile) p.hand.push(tile);
    }
  }

  // Highest double holder starts; fallback to highest pip sum tile
  let startSeat = players[0]?.seatIndex ?? 0;
  let bestDouble = -1;
  for (const p of players) {
    for (const t of p.hand) {
      if (t.a === t.b && t.a > bestDouble) {
        bestDouble = t.a;
        startSeat = p.seatIndex;
      }
    }
  }

  let startReason = '';
  if (bestDouble >= 0) {
    const starter = players.find((p) => p.seatIndex === startSeat);
    startReason = `${starter?.name ?? 'Người chơi'} giữ quân đôi lớn nhất [${bestDouble}|${bestDouble}] nên đi trước.`;
  } else {
    let bestSum = -1;
    let bestHigh = -1;
    for (const p of players) {
      for (const t of p.hand) {
        const s = t.a + t.b;
        const hi = Math.max(t.a, t.b);
        if (s > bestSum || (s === bestSum && hi > bestHigh)) {
          bestSum = s;
          bestHigh = hi;
          startSeat = p.seatIndex;
        }
      }
    }
    const starter = players.find((p) => p.seatIndex === startSeat);
    startReason = `${starter?.name ?? 'Người chơi'} giữ quân điểm cao nhất nên đi trước.`;
  }

  return {
    players,
    boneyard: allTiles,
    chain: [],
    leftEnd: null,
    rightEnd: null,
    currentSeat: startSeat,
    consecutivePasses: 0,
    lastActionText: `Ván Dominoes 28 quân bắt đầu! ${startReason}`,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function getDominoesActiveSeat(state: DominoesState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.currentSeat;
}

export function applyDominoesAction(
  state: DominoesState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: DominoesState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván Dominoes đã kết thúc.' };
  }
  if (state.currentSeat !== seatIndex) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const actorIdx = state.players.findIndex((p) => p.seatIndex === seatIndex);
  if (actorIdx < 0) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  const actor = state.players[actorIdx];
  const type = typeof action.type === 'string' ? action.type : '';

  if (type === 'PLAY_TILE') {
    const tileId = typeof action.tileId === 'string' ? action.tileId : '';
    const side = action.side === 'LEFT' ? 'LEFT' : action.side === 'RIGHT' ? 'RIGHT' : null;
    if (!side) {
      return { state, error: 'Cần chọn đầu ghép LEFT hoặc RIGHT.' };
    }
    const tileIdx = actor.hand.findIndex((t) => t.id === tileId);
    if (tileIdx < 0) {
      return { state, error: 'Quân Domino không có trên giá bài của bạn.' };
    }

    const tile = actor.hand[tileIdx];
    const next = cloneDominoesState(state);
    const nextActor = next.players[actorIdx];

    if (next.chain.length === 0) {
      const placed: PlacedDomino = {
        id: tile.id,
        leftPip: tile.a,
        rightPip: tile.b,
        isDouble: tile.a === tile.b,
      };
      next.chain.push(placed);
      next.leftEnd = tile.a;
      next.rightEnd = tile.b;
    } else if (side === 'LEFT') {
      const target = next.leftEnd!;
      if (tile.a !== target && tile.b !== target) {
        return { state, error: `Quân [${tile.a}|${tile.b}] không khớp đầu trái (${target}).` };
      }
      const placed: PlacedDomino =
        tile.b === target
          ? { id: tile.id, leftPip: tile.a, rightPip: tile.b, isDouble: tile.a === tile.b }
          : { id: tile.id, leftPip: tile.b, rightPip: tile.a, isDouble: tile.a === tile.b };
      next.chain.unshift(placed);
      next.leftEnd = placed.leftPip;
    } else {
      const target = next.rightEnd!;
      if (tile.a !== target && tile.b !== target) {
        return { state, error: `Quân [${tile.a}|${tile.b}] không khớp đầu phải (${target}).` };
      }
      const placed: PlacedDomino =
        tile.a === target
          ? { id: tile.id, leftPip: tile.a, rightPip: tile.b, isDouble: tile.a === tile.b }
          : { id: tile.id, leftPip: tile.b, rightPip: tile.a, isDouble: tile.a === tile.b };
      next.chain.push(placed);
      next.rightEnd = placed.rightPip;
    }

    nextActor.hand.splice(tileIdx, 1);
    next.consecutivePasses = 0;
    next.moveCount += 1;

    const sideLabel =
      state.chain.length === 0
        ? 'khởi đầu bàn'
        : side === 'LEFT'
        ? 'đầu trái'
        : 'đầu phải';

    if (nextActor.hand.length === 0) {
      next.winnerSeat = seatIndex;
      next.winReason = `${nextActor.name} đánh hết quân Domino trước và chiến thắng!`;
      next.lastActionText = `${nextActor.name} đặt quân cuối [${tile.a}|${tile.b}] (${sideLabel}) — Chiến thắng!`;
      return { state: next };
    }

    next.currentSeat = getNextSeat(next.players, seatIndex);
    next.lastActionText = `${nextActor.name} đặt [${tile.a}|${tile.b}] vào ${sideLabel}.`;
    return { state: next };
  }

  if (type === 'DRAW_TILE') {
    const playable = getPlayableDominoMoves(actor.hand, state.leftEnd, state.rightEnd);
    if (playable.length > 0) {
      return { state, error: 'Bạn vẫn còn quân hợp lệ, không được bốc Nọc.' };
    }
    if (state.boneyard.length === 0) {
      return { state, error: 'Nọc đã hết quân. Hãy chọn Bỏ lượt.' };
    }

    const next = cloneDominoesState(state);
    const drawn = next.boneyard.pop()!;
    next.players[actorIdx].hand.push(drawn);
    next.moveCount += 1;
    next.lastActionText = `${next.players[actorIdx].name} bốc 1 quân từ Nọc (còn ${next.boneyard.length} quân).`;
    return { state: next };
  }

  if (type === 'PASS_TURN') {
    const playable = getPlayableDominoMoves(actor.hand, state.leftEnd, state.rightEnd);
    if (playable.length > 0) {
      return { state, error: 'Bạn vẫn còn quân có thể đặt, không được bỏ lượt.' };
    }
    if (state.boneyard.length > 0) {
      return { state, error: 'Nọc vẫn còn quân, bạn phải bốc Nọc trước khi bỏ lượt.' };
    }

    const next = cloneDominoesState(state);
    next.consecutivePasses += 1;
    next.moveCount += 1;

    if (next.consecutivePasses >= next.players.length) {
      // Blocked game: lowest total remaining pip count wins (-1 on tie)
      const scores = next.players.map((p) => ({
        seatIndex: p.seatIndex,
        name: p.name,
        pips: sumHandPips(p.hand),
      }));
      scores.sort((a, b) => a.pips - b.pips);
      const minPips = scores[0].pips;
      const tied = scores.filter((s) => s.pips === minPips);
      const breakdown = scores.map((s) => `${s.name}: ${s.pips} nút`).join(' · ');

      if (tied.length > 1) {
        next.winnerSeat = -1;
        next.winReason = `Khóa bàn! Hòa điểm thấp nhất (${minPips} nút) — ${breakdown}.`;
        next.lastActionText = `Bàn bị khóa! Hai bên hòa ${minPips} nút.`;
      } else {
        next.winnerSeat = scores[0].seatIndex;
        next.winReason = `Khóa bàn! ${scores[0].name} thắng với ít nút nhất (${minPips} nút) — ${breakdown}.`;
        next.lastActionText = `Bàn bị khóa! ${scores[0].name} thắng với ${minPips} nút.`;
      }
      return { state: next };
    }

    next.currentSeat = getNextSeat(next.players, seatIndex);
    next.lastActionText = `${next.players[actorIdx].name} bí nước (hết Nọc) và bỏ lượt.`;
    return { state: next };
  }

  return { state, error: `Hành động không hợp lệ: ${type}` };
}

export function pickDominoesAIAction(
  state: DominoesState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null || state.currentSeat !== seatIndex) return null;

  const actor = state.players.find((p) => p.seatIndex === seatIndex);
  if (!actor) return null;

  const moves = getPlayableDominoMoves(actor.hand, state.leftEnd, state.rightEnd);
  if (moves.length === 0) {
    return state.boneyard.length > 0 ? { type: 'DRAW_TILE' } : { type: 'PASS_TURN' };
  }

  if (difficulty === 'easy') {
    const pick = moves[Math.floor(Math.random() * moves.length)];
    return { type: 'PLAY_TILE', tileId: pick.tile.id, side: pick.side };
  }

  // Medium & Hard heuristic scoring
  const scored = moves.map((m) => {
    const pipSum = m.tile.a + m.tile.b;
    const isDouble = m.tile.a === m.tile.b;
    let score = pipSum * 2.2 + (isDouble ? 6 : 0);

    if (difficulty === 'hard') {
      // Simulate resulting ends and favor ends that match remaining hand tiles
      let newLeft = state.leftEnd;
      let newRight = state.rightEnd;
      if (newLeft === null || newRight === null) {
        newLeft = m.tile.a;
        newRight = m.tile.b;
      } else if (m.side === 'LEFT') {
        newLeft = m.tile.b === newLeft ? m.tile.a : m.tile.b;
      } else {
        newRight = m.tile.a === newRight ? m.tile.b : m.tile.a;
      }

      let followUps = 0;
      for (const other of actor.hand) {
        if (other.id === m.tile.id) continue;
        if (
          other.a === newLeft ||
          other.b === newLeft ||
          other.a === newRight ||
          other.b === newRight
        ) {
          followUps += 1;
        }
      }
      score += followUps * 4.5;
      if (newLeft === newRight) {
        // Creating identical ends is strong if we hold that suit
        const suitCount = actor.hand.filter(
          (t) => t.id !== m.tile.id && (t.a === newLeft || t.b === newLeft)
        ).length;
        score += suitCount > 0 ? 5 : -4;
      }
    }

    return { move: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].move;
  return { type: 'PLAY_TILE', tileId: best.tile.id, side: best.side };
}

export function sanitizeDominoesState(
  state: DominoesState,
  viewerId: string | null
): DominoesViewState {
  const viewer = viewerId
    ? state.players.find((p) => p.playerId === viewerId)
    : undefined;
  const revealAll = state.winnerSeat !== null;

  return {
    players: state.players.map((p) => ({
      seatIndex: p.seatIndex,
      playerId: p.playerId,
      name: p.name,
      color: p.color,
      handCount: p.hand.length,
      ...(revealAll ? { revealedHand: p.hand.map((t) => ({ ...t })) } : {}),
    })),
    mySeat: viewer ? viewer.seatIndex : -1,
    myHand: viewer ? viewer.hand.map((t) => ({ ...t })) : [],
    boneyardCount: state.boneyard.length,
    chain: state.chain.map((c) => ({ ...c })),
    leftEnd: state.leftEnd,
    rightEnd: state.rightEnd,
    currentSeat: state.currentSeat,
    lastActionText: state.lastActionText,
    moveCount: state.moveCount,
    winnerSeat: state.winnerSeat,
    winReason: state.winReason,
  };
}
