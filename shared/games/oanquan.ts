import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export interface OAnQuanPit {
  dan: number;
  quan: number;
}

export interface OAnQuanStep {
  kind: 'PICKUP' | 'DROP' | 'RELAY_PICKUP' | 'CAPTURE' | 'RESEED';
  pit: number;
  handAfter: number;
  pitsSnapshot: OAnQuanPit[];
  capturedPointsDelta: number;
  capturedQuanDelta: number;
}

export interface OAnQuanState {
  pits: OAnQuanPit[];
  turnSeat: 0 | 1;
  capturedDan: [number, number];
  capturedQuan: [number, number];
  borrowed: [number, number];
  lastMove: {
    seat: 0 | 1;
    pit: number;
    dir: 1 | -1;
    path: number[];
    capturedPoints: number;
    steps?: OAnQuanStep[];
  } | null;
  lastNotice: string | null;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const SEAT_PITS: readonly [readonly number[], readonly number[]] = [
  [0, 1, 2, 3, 4],
  [6, 7, 8, 9, 10],
];

function isQuanPit(idx: number): boolean {
  return idx === 5 || idx === 11;
}

function isPitEmpty(pit: OAnQuanPit): boolean {
  return pit.dan === 0 && pit.quan === 0;
}

function stepPit(idx: number, dir: 1 | -1): number {
  return (idx + dir + 12) % 12;
}

export function getOAnQuanNetScore(state: OAnQuanState, seat: 0 | 1): number {
  const opp: 0 | 1 = seat === 0 ? 1 : 0;
  return (
    state.capturedQuan[seat] * 10 +
    state.capturedDan[seat] -
    state.borrowed[seat] +
    state.borrowed[opp]
  );
}

export function createOAnQuanState(
  _seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): OAnQuanState {
  const pits: OAnQuanPit[] = Array.from({ length: 12 }, (_, idx) =>
    isQuanPit(idx) ? { dan: 0, quan: 1 } : { dan: 5, quan: 0 }
  );

  return {
    pits,
    turnSeat: 0,
    capturedDan: [0, 0],
    capturedQuan: [0, 0],
    borrowed: [0, 0],
    lastMove: null,
    lastNotice: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

function clonePits(pits: OAnQuanPit[]): OAnQuanPit[] {
  return pits.map((p) => ({ dan: p.dan, quan: p.quan }));
}

const MAX_RECORDED_STEPS = 80;

function simulateSow(
  state: OAnQuanState,
  seat: 0 | 1,
  pit: number,
  dir: 1 | -1,
  recordSteps = true
): OAnQuanState {
  const pits = clonePits(state.pits);
  const capturedDan: [number, number] = [state.capturedDan[0], state.capturedDan[1]];
  const capturedQuan: [number, number] = [state.capturedQuan[0], state.capturedQuan[1]];
  const borrowed: [number, number] = [state.borrowed[0], state.borrowed[1]];

  const steps: OAnQuanStep[] = [];
  const pushStep = (
    kind: OAnQuanStep['kind'],
    targetPit: number,
    handAfter: number,
    capturedPointsDelta = 0,
    capturedQuanDelta = 0
  ) => {
    if (!recordSteps) return;
    const step: OAnQuanStep = {
      kind,
      pit: targetPit,
      handAfter,
      pitsSnapshot: clonePits(pits),
      capturedPointsDelta,
      capturedQuanDelta,
    };
    if (steps.length < MAX_RECORDED_STEPS) {
      steps.push(step);
    } else {
      steps[MAX_RECORDED_STEPS - 1] = step;
    }
  };

  let cur = pit;
  let hand = pits[cur].dan;
  pits[cur].dan = 0;
  pushStep('PICKUP', pit, hand);

  const path: number[] = [pit];
  let capturedPoints = 0;
  let guard = 0;

  while (hand > 0 && guard < 400) {
    guard++;
    while (hand > 0) {
      cur = stepPit(cur, dir);
      pits[cur].dan += 1;
      hand -= 1;
      path.push(cur);
      pushStep('DROP', cur, hand);
    }

    let next = stepPit(cur, dir);
    if (!isQuanPit(next) && pits[next].dan > 0) {
      // Relay sowing from the next non-empty Dan pit
      hand = pits[next].dan;
      pits[next].dan = 0;
      cur = next;
      pushStep('RELAY_PICKUP', next, hand);
      continue;
    }

    if (isPitEmpty(pits[next])) {
      // Empty pit followed by non-empty pit -> capture (including chain captures)
      let beyond = stepPit(next, dir);
      while (isPitEmpty(pits[next]) && !isPitEmpty(pits[beyond])) {
        const gDan = pits[beyond].dan;
        const gQuan = pits[beyond].quan;
        const pts = gDan + gQuan * 10;
        capturedDan[seat] += gDan;
        capturedQuan[seat] += gQuan;
        capturedPoints += pts;
        pits[beyond].dan = 0;
        pits[beyond].quan = 0;
        pushStep('CAPTURE', beyond, 0, pts, gQuan);

        next = stepPit(beyond, dir);
        beyond = stepPit(next, dir);
      }
      break;
    }

    // Stopped at a non-empty Quan pit (cannot relay out of a Quan pit)
    break;
  }

  let lastNotice: string | null = null;
  let winnerSeat: number | null = null;
  let winReason: string | null = null;
  const nextTurn: 0 | 1 = seat === 0 ? 1 : 0;

  // Check endgame: "Hết Quan, Tàn Dân"
  if (isPitEmpty(pits[5]) && isPitEmpty(pits[11])) {
    for (const i of SEAT_PITS[0]) {
      capturedDan[0] += pits[i].dan;
      pits[i].dan = 0;
    }
    for (const i of SEAT_PITS[1]) {
      capturedDan[1] += pits[i].dan;
      pits[i].dan = 0;
    }
    pushStep('RESEED', -1, 0);

    const score0 = capturedQuan[0] * 10 + capturedDan[0] - borrowed[0] + borrowed[1];
    const score1 = capturedQuan[1] * 10 + capturedDan[1] - borrowed[1] + borrowed[0];

    if (score0 > score1) {
      winnerSeat = 0;
      winReason = `Hết Quan tàn dân: Người chơi 1 thắng ${score0} - ${score1} điểm.`;
    } else if (score1 > score0) {
      winnerSeat = 1;
      winReason = `Hết Quan tàn dân: Người chơi 2 thắng ${score1} - ${score0} điểm.`;
    } else {
      winnerSeat = -1;
      winReason = `Hết Quan tàn dân: Hòa điểm ${score0} - ${score1}!`;
    }
    lastNotice = 'Hết Quan, tàn dân — thu quân hai bên để tổng kết điểm!';
  } else {
    // Mandatory re-seed if all 5 Dan pits of nextTurn are empty
    const nextSidePits = SEAT_PITS[nextTurn];
    const nextSideEmpty = nextSidePits.every((idx) => pits[idx].dan === 0);
    if (nextSideEmpty) {
      const oppOfNext: 0 | 1 = nextTurn === 0 ? 1 : 0;
      const own = Math.max(0, Math.min(5, capturedDan[nextTurn]));
      const need = 5 - own;
      capturedDan[nextTurn] -= own;
      if (need > 0) {
        capturedDan[oppOfNext] -= need;
        borrowed[nextTurn] += need;
      }
      for (const idx of nextSidePits) {
        pits[idx].dan = 1;
      }
      pushStep('RESEED', -1, 0);
      const sideLabel = nextTurn === 0 ? 'Bên 1' : 'Bên 2';
      lastNotice =
        need > 0
          ? `${sideLabel} hết dân: tự động rải 5 quân (vay ${need} dân từ đối thủ).`
          : `${sideLabel} hết dân: tự động lấy 5 quân trong kho rải lại.`;
    }
  }

  return {
    pits,
    turnSeat: nextTurn,
    capturedDan,
    capturedQuan,
    borrowed,
    lastMove: {
      seat,
      pit,
      dir,
      path,
      capturedPoints,
      steps: recordSteps ? steps : [],
    },
    lastNotice,
    moveCount: state.moveCount + 1,
    winnerSeat,
    winReason,
  };
}

export function applyOAnQuanAction(
  state: OAnQuanState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: OAnQuanState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  if (seatIndex !== 0 && seatIndex !== 1) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  const actionType = typeof action.type === 'string' ? action.type : 'SOW';

  if (actionType === 'RESIGN') {
    const winnerSeat = seatIndex === 0 ? 1 : 0;
    return {
      state: {
        ...state,
        winnerSeat,
        winReason: `Người chơi ${seatIndex + 1} đầu hàng.`,
      },
    };
  }

  if (actionType !== 'SOW') {
    return { state, error: 'Hành động không được hỗ trợ.' };
  }

  if (seatIndex !== state.turnSeat) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const pit = Number(action.pit);
  const dir = Number(action.dir);
  const validPits = SEAT_PITS[seatIndex];

  if (!Number.isInteger(pit) || !validPits.includes(pit)) {
    return { state, error: 'Hãy chọn một ô dân hợp lệ thuộc bên của bạn.' };
  }
  if (dir !== 1 && dir !== -1) {
    return { state, error: 'Chiều rải không hợp lệ (chọn Trái hoặc Phải).' };
  }
  if (state.pits[pit].dan <= 0) {
    return { state, error: 'Ô này đang trống, không thể bốc quân.' };
  }

  return {
    state: simulateSow(state, seatIndex, pit, dir),
  };
}

export function getOAnQuanActiveSeat(state: OAnQuanState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.turnSeat;
}

function getLegalMoves(state: OAnQuanState, seat: 0 | 1): Array<{ pit: number; dir: 1 | -1 }> {
  const moves: Array<{ pit: number; dir: 1 | -1 }> = [];
  const pits = SEAT_PITS[seat];
  for (let i = 0; i < pits.length; i++) {
    const p = pits[i];
    if (state.pits[p].dan > 0) {
      moves.push({ pit: p, dir: 1 });
      moves.push({ pit: p, dir: -1 });
    }
  }
  return moves;
}

function evaluateOAnQuan(state: OAnQuanState, aiSeat: 0 | 1): number {
  const oppSeat: 0 | 1 = aiSeat === 0 ? 1 : 0;
  const myScore = getOAnQuanNetScore(state, aiSeat);
  const oppScore = getOAnQuanNetScore(state, oppSeat);

  if (state.winnerSeat !== null) {
    if (state.winnerSeat === aiSeat) return 10000 + (myScore - oppScore) * 20;
    if (state.winnerSeat === oppSeat) return -10000 + (myScore - oppScore) * 20;
    return 0;
  }

  let myBoardDan = 0;
  let oppBoardDan = 0;
  for (const idx of SEAT_PITS[aiSeat]) myBoardDan += state.pits[idx].dan;
  for (const idx of SEAT_PITS[oppSeat]) oppBoardDan += state.pits[idx].dan;

  return (myScore - oppScore) * 14 + (myBoardDan - oppBoardDan) * 1.6;
}

function minimaxOAnQuan(
  state: OAnQuanState,
  depth: number,
  alpha: number,
  beta: number,
  aiSeat: 0 | 1
): number {
  if (depth === 0 || state.winnerSeat !== null) {
    return evaluateOAnQuan(state, aiSeat);
  }

  const moves = getLegalMoves(state, state.turnSeat);
  if (moves.length === 0) {
    return evaluateOAnQuan(state, aiSeat);
  }

  const maximizing = state.turnSeat === aiSeat;
  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < moves.length; i++) {
      const nextState = simulateSow(state, state.turnSeat, moves[i].pit, moves[i].dir, false);
      const val = minimaxOAnQuan(nextState, depth - 1, alpha, beta, aiSeat);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < moves.length; i++) {
      const nextState = simulateSow(state, state.turnSeat, moves[i].pit, moves[i].dir, false);
      const val = minimaxOAnQuan(nextState, depth - 1, alpha, beta, aiSeat);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickOAnQuanAIAction(
  state: OAnQuanState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null) return null;
  if (seatIndex !== 0 && seatIndex !== 1) return null;
  if (state.turnSeat !== seatIndex) return null;

  const moves = getLegalMoves(state, seatIndex);
  if (moves.length === 0) return null;
  if (moves.length === 1) {
    return { type: 'SOW', pit: moves[0].pit, dir: moves[0].dir };
  }

  const depth = difficulty === 'hard' ? 3 : difficulty === 'medium' ? 2 : 1;
  const scored: Array<{ pit: number; dir: 1 | -1; score: number }> = [];

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const nextState = simulateSow(state, seatIndex, m.pit, m.dir, false);
    const val = minimaxOAnQuan(nextState, depth - 1, -Infinity, Infinity, seatIndex);
    scored.push({ pit: m.pit, dir: m.dir, score: val });
  }

  scored.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(3, scored.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { type: 'SOW', pit: pick.pit, dir: pick.dir };
  }

  return { type: 'SOW', pit: scored[0].pit, dir: scored[0].dir };
}
