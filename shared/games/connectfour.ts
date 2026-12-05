import type { AIDifficulty, EngineSeat, RoomSettings } from '../types';

export type ConnectFourDisc = 'R' | 'Y' | null;

export interface ConnectFourState {
  rows: 6;
  cols: 7;
  board: ConnectFourDisc[];
  turn: 'R' | 'Y';
  starter: 'R' | 'Y';
  scores: { R: number; Y: number; DRAW: number };
  lastMove: { row: number; col: number } | null;
  winCells: number[] | null;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const ROWS = 6;
const COLS = 7;
const COL_ORDER: readonly number[] = [3, 2, 4, 1, 5, 0, 6];
const AXES: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

function findDropRow(board: ConnectFourDisc[], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r * COLS + col] === null) return r;
  }
  return -1;
}

function findWinCellsAt(
  board: ConnectFourDisc[],
  row: number,
  col: number,
  disc: 'R' | 'Y'
): number[] | null {
  const winning: number[] = [];

  for (let a = 0; a < AXES.length; a++) {
    const [dr, dc] = AXES[a];
    const line: number[] = [row * COLS + col];

    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === disc) {
      line.push(r * COLS + c);
      r += dr;
      c += dc;
    }

    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === disc) {
      line.unshift(r * COLS + c);
      r -= dr;
      c -= dc;
    }

    if (line.length >= 4) {
      for (let i = 0; i < line.length; i++) {
        if (!winning.includes(line[i])) winning.push(line[i]);
      }
    }
  }

  return winning.length >= 4 ? winning : null;
}

export function createConnectFourState(
  _seats: EngineSeat[],
  _settings?: Partial<RoomSettings>,
  _now?: number
): ConnectFourState {
  return {
    rows: 6,
    cols: 7,
    board: Array<ConnectFourDisc>(ROWS * COLS).fill(null),
    turn: 'R',
    starter: 'R',
    scores: { R: 0, Y: 0, DRAW: 0 },
    lastMove: null,
    winCells: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function resetConnectFourRound(prev: ConnectFourState): ConnectFourState {
  const nextStarter: 'R' | 'Y' = prev.starter === 'R' ? 'Y' : 'R';
  return {
    rows: 6,
    cols: 7,
    board: Array<ConnectFourDisc>(ROWS * COLS).fill(null),
    turn: nextStarter,
    starter: nextStarter,
    scores: { ...prev.scores },
    lastMove: null,
    winCells: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function applyConnectFourAction(
  state: ConnectFourState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: ConnectFourState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  if (seatIndex !== 0 && seatIndex !== 1) {
    return { state, error: 'Người chơi không hợp lệ.' };
  }

  const actionType = typeof action.type === 'string' ? action.type : 'DROP';

  if (actionType === 'RESIGN') {
    const winnerSeat = seatIndex === 0 ? 1 : 0;
    const winnerDisc: 'R' | 'Y' = winnerSeat === 0 ? 'R' : 'Y';
    const loserLabel = seatIndex === 0 ? 'Đỏ' : 'Vàng';
    return {
      state: {
        ...state,
        scores: {
          ...state.scores,
          [winnerDisc]: state.scores[winnerDisc] + 1,
        },
        winnerSeat,
        winReason: `Đĩa ${loserLabel} đầu hàng.`,
      },
    };
  }

  if (actionType !== 'DROP') {
    return { state, error: 'Hành động không được hỗ trợ.' };
  }

  const expectedSeat = state.turn === 'R' ? 0 : 1;
  if (seatIndex !== expectedSeat) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const col = Number(action.col);
  if (!Number.isInteger(col) || col < 0 || col >= COLS) {
    return { state, error: 'Cột thả đĩa không hợp lệ.' };
  }

  const row = findDropRow(state.board, col);
  if (row === -1) {
    return { state, error: 'Cột này đã đầy.' };
  }

  const nextBoard = state.board.slice();
  const disc = state.turn;
  nextBoard[row * COLS + col] = disc;
  const moveCount = state.moveCount + 1;

  const winCells = findWinCellsAt(nextBoard, row, col, disc);
  const nextScores = { ...state.scores };
  let winnerSeat: number | null = null;
  let winReason: string | null = null;
  const nextTurn: 'R' | 'Y' = disc === 'R' ? 'Y' : 'R';

  if (winCells) {
    winnerSeat = disc === 'R' ? 0 : 1;
    nextScores[disc] += 1;
    winReason = `${disc === 'R' ? 'Đĩa Đỏ' : 'Đĩa Vàng'} nối đủ 4 hàng liên tiếp!`;
  } else if (moveCount >= ROWS * COLS || nextBoard.every((cell) => cell !== null)) {
    winnerSeat = -1;
    nextScores.DRAW += 1;
    winReason = 'Hòa cờ — Đầy bảng 42 đĩa!';
  }

  return {
    state: {
      rows: 6,
      cols: 7,
      board: nextBoard,
      turn: nextTurn,
      starter: state.starter,
      scores: nextScores,
      lastMove: { row, col },
      winCells,
      moveCount,
      winnerSeat,
      winReason,
    },
  };
}

export function getConnectFourActiveSeat(state: ConnectFourState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.turn === 'R' ? 0 : 1;
}

function scoreWindow(
  c0: ConnectFourDisc,
  c1: ConnectFourDisc,
  c2: ConnectFourDisc,
  c3: ConnectFourDisc,
  aiDisc: 'R' | 'Y',
  oppDisc: 'R' | 'Y'
): number {
  let aiCount = 0;
  let oppCount = 0;
  let emptyCount = 0;

  if (c0 === aiDisc) aiCount++;
  else if (c0 === oppDisc) oppCount++;
  else emptyCount++;

  if (c1 === aiDisc) aiCount++;
  else if (c1 === oppDisc) oppCount++;
  else emptyCount++;

  if (c2 === aiDisc) aiCount++;
  else if (c2 === oppDisc) oppCount++;
  else emptyCount++;

  if (c3 === aiDisc) aiCount++;
  else if (c3 === oppDisc) oppCount++;
  else emptyCount++;

  if (aiCount === 4) return 10000;
  if (oppCount === 4) return -10000;
  if (aiCount === 3 && emptyCount === 1) return 14;
  if (aiCount === 2 && emptyCount === 2) return 4;
  if (oppCount === 3 && emptyCount === 1) return -16;
  if (oppCount === 2 && emptyCount === 2) return -4;
  return 0;
}

function evaluateConnectFour(board: ConnectFourDisc[], aiDisc: 'R' | 'Y'): number {
  const oppDisc: 'R' | 'Y' = aiDisc === 'R' ? 'Y' : 'R';
  let score = 0;

  // Center column preference
  for (let r = 0; r < ROWS; r++) {
    const center = board[r * COLS + 3];
    if (center === aiDisc) score += 6;
    else if (center === oppDisc) score -= 6;

    const leftMid = board[r * COLS + 2];
    if (leftMid === aiDisc) score += 3;
    else if (leftMid === oppDisc) score -= 3;

    const rightMid = board[r * COLS + 4];
    if (rightMid === aiDisc) score += 3;
    else if (rightMid === oppDisc) score -= 3;
  }

  // Horizontal 4-windows
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[rowOff + c],
        board[rowOff + c + 1],
        board[rowOff + c + 2],
        board[rowOff + c + 3],
        aiDisc,
        oppDisc
      );
    }
  }

  // Vertical 4-windows
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 4; r++) {
      score += scoreWindow(
        board[r * COLS + c],
        board[(r + 1) * COLS + c],
        board[(r + 2) * COLS + c],
        board[(r + 3) * COLS + c],
        aiDisc,
        oppDisc
      );
    }
  }

  // Diagonal down-right
  for (let r = 0; r <= ROWS - 4; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[r * COLS + c],
        board[(r + 1) * COLS + c + 1],
        board[(r + 2) * COLS + c + 2],
        board[(r + 3) * COLS + c + 3],
        aiDisc,
        oppDisc
      );
    }
  }

  // Diagonal up-right
  for (let r = 3; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 4; c++) {
      score += scoreWindow(
        board[r * COLS + c],
        board[(r - 1) * COLS + c + 1],
        board[(r - 2) * COLS + c + 2],
        board[(r - 3) * COLS + c + 3],
        aiDisc,
        oppDisc
      );
    }
  }

  return score;
}

function getValidColumns(board: ConnectFourDisc[]): number[] {
  const cols: number[] = [];
  for (let i = 0; i < COL_ORDER.length; i++) {
    const c = COL_ORDER[i];
    if (board[c] === null) cols.push(c);
  }
  return cols;
}

function minimaxC4(
  board: ConnectFourDisc[],
  depth: number,
  alpha: number,
  beta: number,
  turn: 'R' | 'Y',
  aiDisc: 'R' | 'Y'
): number {
  const validCols = getValidColumns(board);
  if (validCols.length === 0) return 0;
  if (depth === 0) return evaluateConnectFour(board, aiDisc);

  const opp: 'R' | 'Y' = turn === 'R' ? 'Y' : 'R';
  const maximizing = turn === aiDisc;

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < validCols.length; i++) {
      const col = validCols[i];
      const row = findDropRow(board, col);
      board[row * COLS + col] = turn;
      let val: number;
      if (findWinCellsAt(board, row, col, turn)) {
        val = 100000 + depth * 100;
      } else {
        val = minimaxC4(board, depth - 1, alpha, beta, opp, aiDisc);
      }
      board[row * COLS + col] = null;

      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < validCols.length; i++) {
      const col = validCols[i];
      const row = findDropRow(board, col);
      board[row * COLS + col] = turn;
      let val: number;
      if (findWinCellsAt(board, row, col, turn)) {
        val = -100000 - depth * 100;
      } else {
        val = minimaxC4(board, depth - 1, alpha, beta, opp, aiDisc);
      }
      board[row * COLS + col] = null;

      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickConnectFourAIAction(
  state: ConnectFourState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null) return null;
  const aiDisc: 'R' | 'Y' = seatIndex === 0 ? 'R' : 'Y';
  if (state.turn !== aiDisc) return null;

  const validCols = getValidColumns(state.board);
  if (validCols.length === 0) return null;
  if (validCols.length === 1) return { type: 'DROP', col: validCols[0] };

  const boardCopy = state.board.slice();
  const oppDisc: 'R' | 'Y' = aiDisc === 'R' ? 'Y' : 'R';

  // 1. Immediate winning drop
  for (let i = 0; i < validCols.length; i++) {
    const col = validCols[i];
    const row = findDropRow(boardCopy, col);
    boardCopy[row * COLS + col] = aiDisc;
    const wins = findWinCellsAt(boardCopy, row, col, aiDisc) !== null;
    boardCopy[row * COLS + col] = null;
    if (wins) return { type: 'DROP', col };
  }

  // 2. Immediate threat block (medium / hard)
  if (difficulty !== 'easy') {
    for (let i = 0; i < validCols.length; i++) {
      const col = validCols[i];
      const row = findDropRow(boardCopy, col);
      boardCopy[row * COLS + col] = oppDisc;
      const oppWins = findWinCellsAt(boardCopy, row, col, oppDisc) !== null;
      boardCopy[row * COLS + col] = null;
      if (oppWins) return { type: 'DROP', col };
    }
  }

  const depth = difficulty === 'hard' ? 5 : difficulty === 'medium' ? 4 : 2;
  const scored: Array<{ col: number; score: number }> = [];
  let alpha = -Infinity;

  for (let i = 0; i < validCols.length; i++) {
    const col = validCols[i];
    const row = findDropRow(boardCopy, col);
    boardCopy[row * COLS + col] = aiDisc;
    const val = minimaxC4(boardCopy, depth - 1, alpha, Infinity, oppDisc, aiDisc);
    boardCopy[row * COLS + col] = null;
    scored.push({ col, score: val });
    if (val > alpha) alpha = val;
  }

  scored.sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && scored.length > 1) {
    const pool = scored.slice(0, Math.min(3, scored.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return { type: 'DROP', col: pick.col };
  }

  return { type: 'DROP', col: scored[0].col };
}
