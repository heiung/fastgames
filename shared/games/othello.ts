import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type OthelloDisc = 'B' | 'W' | null;

export interface OthelloState {
  board: OthelloDisc[];
  turn: 'B' | 'W';
  scores: { B: number; W: number };
  lastMove: number | null;
  lastFlipped: number[];
  lastPassedColor: 'B' | 'W' | null;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const DIRS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const POSITION_WEIGHTS: readonly number[] = [
  120, -24,  20,   6,   6,  20, -24, 120,
  -24, -48,  -6,  -4,  -4,  -6, -48, -24,
   20,  -6,  14,   4,   4,  14,  -6,  20,
    6,  -4,   4,   2,   2,   4,  -4,   6,
    6,  -4,   4,   2,   2,   4,  -4,   6,
   20,  -6,  14,   4,   4,  14,  -6,  20,
  -24, -48,  -6,  -4,  -4,  -6, -48, -24,
  120, -24,  20,   6,   6,  20, -24, 120,
];

const CORNER_ADJACENCY: readonly { corner: number; cells: readonly number[] }[] = [
  { corner: 0, cells: [1, 8, 9] },
  { corner: 7, cells: [6, 14, 15] },
  { corner: 56, cells: [48, 49, 57] },
  { corner: 63, cells: [54, 55, 62] },
];

function opponentOf(color: 'B' | 'W'): 'B' | 'W' {
  return color === 'B' ? 'W' : 'B';
}

function countDiscs(board: OthelloDisc[]): { B: number; W: number } {
  let B = 0;
  let W = 0;
  for (let i = 0; i < 64; i++) {
    if (board[i] === 'B') B++;
    else if (board[i] === 'W') W++;
  }
  return { B, W };
}

export function getOthelloFlips(
  board: OthelloDisc[],
  idx: number,
  color: 'B' | 'W'
): number[] {
  if (!Number.isInteger(idx) || idx < 0 || idx >= 64 || board[idx] !== null) {
    return [];
  }
  const opp = opponentOf(color);
  const r0 = Math.floor(idx / 8);
  const c0 = idx % 8;
  const flips: number[] = [];

  for (let d = 0; d < 8; d++) {
    const dr = DIRS[d][0];
    const dc = DIRS[d][1];
    let r = r0 + dr;
    let c = c0 + dc;
    const line: number[] = [];

    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const cellIdx = r * 8 + c;
      const disc = board[cellIdx];
      if (disc === opp) {
        line.push(cellIdx);
      } else if (disc === color) {
        if (line.length > 0) {
          for (let k = 0; k < line.length; k++) flips.push(line[k]);
        }
        break;
      } else {
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return flips;
}

export function getLegalOthelloMoves(
  board: OthelloDisc[],
  color: 'B' | 'W'
): number[] {
  const moves: number[] = [];
  for (let i = 0; i < 64; i++) {
    if (board[i] === null && getOthelloFlips(board, i, color).length > 0) {
      moves.push(i);
    }
  }
  return moves;
}

export function createOthelloState(
  _seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): OthelloState {
  const board: OthelloDisc[] = Array<OthelloDisc>(64).fill(null);
  // Official WOF starting cross: d4(27)=W, e4(28)=B, d5(35)=B, e5(36)=W
  board[27] = 'W';
  board[28] = 'B';
  board[35] = 'B';
  board[36] = 'W';

  return {
    board,
    turn: 'B',
    scores: { B: 2, W: 2 },
    lastMove: null,
    lastFlipped: [],
    lastPassedColor: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function applyOthelloAction(
  state: OthelloState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: OthelloState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  if (seatIndex !== 0 && seatIndex !== 1) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  const actionType = typeof action.type === 'string' ? action.type : 'MOVE';

  if (actionType === 'RESIGN') {
    const winnerSeat = seatIndex === 0 ? 1 : 0;
    const loserLabel = seatIndex === 0 ? 'Đen' : 'Trắng';
    return {
      state: {
        ...state,
        winnerSeat,
        winReason: `Quân ${loserLabel} đầu hàng.`,
      },
    };
  }

  if (actionType !== 'MOVE') {
    return { state, error: 'Hành động không được hỗ trợ.' };
  }

  const expectedSeat = state.turn === 'B' ? 0 : 1;
  if (seatIndex !== expectedSeat) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const cellIndex = Number(action.cellIndex);
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= 64) {
    return { state, error: 'Tọa độ ô không hợp lệ.' };
  }

  const flips = getOthelloFlips(state.board, cellIndex, state.turn);
  if (flips.length === 0) {
    return {
      state,
      error: 'Nước đi không hợp lệ: phải kẹp lật ít nhất 1 quân đối thủ.',
    };
  }

  const nextBoard = state.board.slice();
  nextBoard[cellIndex] = state.turn;
  for (let i = 0; i < flips.length; i++) {
    nextBoard[flips[i]] = state.turn;
  }

  const scores = countDiscs(nextBoard);
  const opp = opponentOf(state.turn);
  const oppMoves = getLegalOthelloMoves(nextBoard, opp);
  const selfMoves = getLegalOthelloMoves(nextBoard, state.turn);

  let nextTurn: 'B' | 'W' = opp;
  let lastPassedColor: 'B' | 'W' | null = null;
  let winnerSeat: number | null = null;
  let winReason: string | null = null;

  if (oppMoves.length > 0) {
    nextTurn = opp;
    lastPassedColor = null;
  } else if (selfMoves.length > 0) {
    // Official WOF mandatory forced pass
    nextTurn = state.turn;
    lastPassedColor = opp;
  } else {
    // Neither side has a legal move (or board is full) -> Game over
    nextTurn = opp;
    lastPassedColor = null;
    if (scores.B > scores.W) {
      winnerSeat = 0;
      winReason = `Đen thắng chung cuộc ${scores.B} - ${scores.W}.`;
    } else if (scores.W > scores.B) {
      winnerSeat = 1;
      winReason = `Trắng thắng chung cuộc ${scores.W} - ${scores.B}.`;
    } else {
      winnerSeat = -1;
      winReason = `Hòa cờ ${scores.B} - ${scores.W}!`;
    }
  }

  return {
    state: {
      board: nextBoard,
      turn: nextTurn,
      scores,
      lastMove: cellIndex,
      lastFlipped: flips,
      lastPassedColor,
      moveCount: state.moveCount + 1,
      winnerSeat,
      winReason,
    },
  };
}

export function getOthelloActiveSeat(state: OthelloState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.turn === 'B' ? 0 : 1;
}

function evaluateBoard(board: OthelloDisc[], aiColor: 'B' | 'W'): number {
  const oppColor = opponentOf(aiColor);
  let myCount = 0;
  let oppCount = 0;
  let posScore = 0;

  for (let i = 0; i < 64; i++) {
    const d = board[i];
    if (d === aiColor) {
      myCount++;
      posScore += POSITION_WEIGHTS[i];
    } else if (d === oppColor) {
      oppCount++;
      posScore -= POSITION_WEIGHTS[i];
    }
  }

  const emptyCount = 64 - myCount - oppCount;
  const myMoves = getLegalOthelloMoves(board, aiColor).length;
  const oppMoves = getLegalOthelloMoves(board, oppColor).length;

  // Terminal evaluation
  if (emptyCount === 0 || (myMoves === 0 && oppMoves === 0)) {
    if (myCount > oppCount) return 100000 + (myCount - oppCount) * 100;
    if (myCount < oppCount) return -100000 + (myCount - oppCount) * 100;
    return 0;
  }

  // Dynamic corner-adjacency adjustment: once a corner is occupied, its C/X squares are no longer dangerous
  for (let k = 0; k < CORNER_ADJACENCY.length; k++) {
    const { corner, cells } = CORNER_ADJACENCY[k];
    const cornerOwner = board[corner];
    if (cornerOwner !== null) {
      for (let j = 0; j < cells.length; j++) {
        const idx = cells[j];
        const disc = board[idx];
        if (disc === aiColor) {
          posScore -= POSITION_WEIGHTS[idx];
          posScore += cornerOwner === aiColor ? 24 : -4;
        } else if (disc === oppColor) {
          posScore += POSITION_WEIGHTS[idx];
          posScore -= cornerOwner === oppColor ? 24 : -4;
        }
      }
    }
  }

  const mobility = (myMoves - oppMoves) * 14;
  const discDiff = myCount - oppCount;

  // Late game prioritizes exact disc parity; early/mid game prioritizes position + mobility
  if (emptyCount <= 10) {
    return posScore * 0.4 + mobility + discDiff * 22;
  }
  return posScore + mobility + discDiff * (emptyCount <= 20 ? 4 : -1);
}

function applyVirtualMove(
  board: OthelloDisc[],
  idx: number,
  color: 'B' | 'W'
): OthelloDisc[] {
  const flips = getOthelloFlips(board, idx, color);
  const next = board.slice();
  next[idx] = color;
  for (let i = 0; i < flips.length; i++) {
    next[flips[i]] = color;
  }
  return next;
}

function orderMoves(moves: number[]): number[] {
  return moves.slice().sort((a, b) => POSITION_WEIGHTS[b] - POSITION_WEIGHTS[a]);
}

function minimax(
  board: OthelloDisc[],
  depth: number,
  alpha: number,
  beta: number,
  currentTurn: 'B' | 'W',
  aiColor: 'B' | 'W'
): number {
  if (depth === 0) {
    return evaluateBoard(board, aiColor);
  }

  const moves = getLegalOthelloMoves(board, currentTurn);
  const opp = opponentOf(currentTurn);

  if (moves.length === 0) {
    const oppMoves = getLegalOthelloMoves(board, opp);
    if (oppMoves.length === 0) {
      return evaluateBoard(board, aiColor);
    }
    // Forced pass
    return minimax(board, depth - 1, alpha, beta, opp, aiColor);
  }

  const ordered = orderMoves(moves);
  const maximizing = currentTurn === aiColor;

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < ordered.length; i++) {
      const nextBoard = applyVirtualMove(board, ordered[i], currentTurn);
      const val = minimax(nextBoard, depth - 1, alpha, beta, opp, aiColor);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < ordered.length; i++) {
      const nextBoard = applyVirtualMove(board, ordered[i], currentTurn);
      const val = minimax(nextBoard, depth - 1, alpha, beta, opp, aiColor);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickOthelloAIAction(
  state: OthelloState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null) return null;
  const aiColor: 'B' | 'W' = seatIndex === 0 ? 'B' : 'W';
  if (state.turn !== aiColor) return null;

  const moves = getLegalOthelloMoves(state.board, aiColor);
  if (moves.length === 0) return null;
  if (moves.length === 1) return { type: 'MOVE', cellIndex: moves[0] };

  const depth = difficulty === 'hard' ? 4 : difficulty === 'medium' ? 3 : 1;
  const ordered = orderMoves(moves);
  const opp = opponentOf(aiColor);

  const scored: Array<{ move: number; score: number }> = [];
  let alpha = -Infinity;
  const beta = Infinity;

  for (let i = 0; i < ordered.length; i++) {
    const move = ordered[i];
    const nextBoard = applyVirtualMove(state.board, move, aiColor);
    const val = minimax(nextBoard, depth - 1, alpha, beta, opp, aiColor);
    scored.push({ move, score: val });
    if (val > alpha) alpha = val;
  }

  scored.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && scored.length > 1) {
    // Mild variety for easy bot among top 3 candidates
    const pool = scored.slice(0, Math.min(3, scored.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { type: 'MOVE', cellIndex: pick.move };
  }

  return { type: 'MOVE', cellIndex: scored[0].move };
}
