import type { AIDifficulty, TicTacToeBoardSize } from '../types';

export type TicTacToeMark = 'X' | 'O' | null;

export interface TicTacToeState {
  boardSize: TicTacToeBoardSize;
  winLength: 3 | 5;
  board: TicTacToeMark[];
  turn: 'X' | 'O';
  startingTurn: 'X' | 'O';
  winner: 'X' | 'O' | 'DRAW' | null;
  winLine: number[] | null;
  scores: { X: number; O: number; DRAW: number };
  moveCount: number;
  lastMoveIndex: number | null;
}

const DIRECTIONS: readonly [number, number][] = [
  [0, 1],  // Horizontal
  [1, 0],  // Vertical
  [1, 1],  // Main diagonal
  [1, -1], // Anti-diagonal
];

export function resolveBoardSize(board: TicTacToeMark[], explicit?: TicTacToeBoardSize): TicTacToeBoardSize {
  if (explicit === 25 || explicit === 3) return explicit;
  return board.length === 625 ? 25 : 3;
}

export function resolveWinLength(boardSize: TicTacToeBoardSize, explicit?: number): 3 | 5 {
  if (explicit === 5) return 5;
  if (explicit === 3) return 3;
  return boardSize === 25 ? 5 : 3;
}

export function createTicTacToeState(
  startingTurn: 'X' | 'O' = 'X',
  boardSize: TicTacToeBoardSize = 3
): TicTacToeState {
  const size: TicTacToeBoardSize = boardSize === 25 ? 25 : 3;
  const winLength: 3 | 5 = size === 25 ? 5 : 3;
  return {
    boardSize: size,
    winLength,
    board: Array<TicTacToeMark>(size * size).fill(null),
    turn: startingTurn,
    startingTurn,
    winner: null,
    winLine: null,
    scores: { X: 0, O: 0, DRAW: 0 },
    moveCount: 0,
    lastMoveIndex: null,
  };
}

export function evaluateTicTacToeBoard(
  board: TicTacToeMark[],
  boardSize?: TicTacToeBoardSize,
  winLength?: number
): {
  winner: 'X' | 'O' | 'DRAW' | null;
  winLine: number[] | null;
} {
  const size = resolveBoardSize(board, boardSize);
  const targetLen = resolveWinLength(size, winLength);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      const mark = board[idx];
      if (!mark) continue;

      for (const [dr, dc] of DIRECTIONS) {
        const pr = r - dr;
        const pc = c - dc;
        if (pr >= 0 && pr < size && pc >= 0 && pc < size && board[pr * size + pc] === mark) {
          continue; // Already evaluated from the start of this contiguous line
        }

        const line: number[] = [idx];
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === mark) {
          line.push(nr * size + nc);
          nr += dr;
          nc += dc;
        }

        if (line.length >= targetLen) {
          return { winner: mark, winLine: line };
        }
      }
    }
  }

  if (board.every((cell) => cell !== null)) {
    return { winner: 'DRAW', winLine: null };
  }
  return { winner: null, winLine: null };
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  seatIndex: number,
  cellIndex: number
): { state: TicTacToeState; error?: string } {
  if (state.winner) {
    return { state, error: 'Ván đấu đã kết thúc.' };
  }
  const expectedMark: 'X' | 'O' = seatIndex === 0 ? 'X' : 'O';
  if (state.turn !== expectedMark) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }
  const size = resolveBoardSize(state.board, state.boardSize);
  const winLength = resolveWinLength(size, state.winLength);
  const totalCells = size * size;

  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= totalCells) {
    return { state, error: 'Ô không hợp lệ.' };
  }
  if (state.board[cellIndex] !== null) {
    return { state, error: 'Ô này đã được đánh dấu.' };
  }

  const nextBoard = [...state.board];
  nextBoard[cellIndex] = expectedMark;
  const evalResult = evaluateTicTacToeBoard(nextBoard, size, winLength);
  const nextScores = { ...state.scores };
  if (evalResult.winner === 'X') nextScores.X += 1;
  else if (evalResult.winner === 'O') nextScores.O += 1;
  else if (evalResult.winner === 'DRAW') nextScores.DRAW += 1;

  return {
    state: {
      ...state,
      boardSize: size,
      winLength,
      board: nextBoard,
      turn: expectedMark === 'X' ? 'O' : 'X',
      winner: evalResult.winner,
      winLine: evalResult.winLine,
      scores: nextScores,
      moveCount: state.moveCount + 1,
      lastMoveIndex: cellIndex,
    },
  };
}

export function resetTicTacToeRound(state: TicTacToeState): TicTacToeState {
  const size = resolveBoardSize(state.board, state.boardSize);
  const winLength = resolveWinLength(size, state.winLength);
  const nextStarting: 'X' | 'O' = state.startingTurn === 'X' ? 'O' : 'X';
  return {
    boardSize: size,
    winLength,
    board: Array<TicTacToeMark>(size * size).fill(null),
    turn: nextStarting,
    startingTurn: nextStarting,
    winner: null,
    winLine: null,
    scores: { ...state.scores },
    moveCount: 0,
    lastMoveIndex: null,
  };
}

export function changeTicTacToeBoardSize(
  _state: TicTacToeState,
  boardSize: TicTacToeBoardSize
): TicTacToeState {
  return createTicTacToeState('X', boardSize === 25 ? 25 : 3);
}

/* ============================================================================
 * 3×3 Exact Minimax AI
 * ============================================================================ */
function minimax3x3(
  board: TicTacToeMark[],
  currentMark: 'X' | 'O',
  aiMark: 'X' | 'O',
  depth: number
): { score: number; index: number } {
  const { winner } = evaluateTicTacToeBoard(board, 3, 3);
  if (winner === aiMark) return { score: 10 - depth, index: -1 };
  if (winner === 'DRAW') return { score: 0, index: -1 };
  if (winner !== null) return { score: depth - 10, index: -1 };

  const isMax = currentMark === aiMark;
  const nextMark: 'X' | 'O' = currentMark === 'X' ? 'O' : 'X';
  let bestScore = isMax ? -Infinity : Infinity;
  let bestIndices: number[] = [];

  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = currentMark;
    const res = minimax3x3(board, nextMark, aiMark, depth + 1);
    board[i] = null;

    if (isMax) {
      if (res.score > bestScore) {
        bestScore = res.score;
        bestIndices = [i];
      } else if (res.score === bestScore) {
        bestIndices.push(i);
      }
    } else {
      if (res.score < bestScore) {
        bestScore = res.score;
        bestIndices = [i];
      } else if (res.score === bestScore) {
        bestIndices.push(i);
      }
    }
  }

  const chosen = bestIndices[Math.floor(Math.random() * bestIndices.length)] ?? -1;
  return { score: bestScore, index: chosen };
}

/* ============================================================================
 * 25×25 Tactical Gomoku (5-in-a-row) AI — Fast < 2ms Window & Threat Evaluator
 * ============================================================================ */
const ATTACK_WINDOW_WEIGHTS = [0, 15, 180, 2800, 45000, 10_000_000];
const DEFENSE_WINDOW_WEIGHTS = [0, 12, 160, 3200, 52000, 2_000_000];

function evaluateCellForMark25(
  board: TicTacToeMark[],
  r: number,
  c: number,
  mark: 'X' | 'O',
  isAttack: boolean
): number {
  const size = 25;
  const opp: 'X' | 'O' = mark === 'X' ? 'O' : 'X';
  const weights = isAttack ? ATTACK_WINDOW_WEIGHTS : DEFENSE_WINDOW_WEIGHTS;
  let score = 0;
  let openThrees = 0;

  for (const [dr, dc] of DIRECTIONS) {
    // 1. Score all 5-cell windows containing (r, c)
    for (let offset = -4; offset <= 0; offset++) {
      const sr = r + offset * dr;
      const sc = c + offset * dc;
      const er = sr + 4 * dr;
      const ec = sc + 4 * dc;
      if (sr < 0 || sr >= size || sc < 0 || sc >= size) continue;
      if (er < 0 || er >= size || ec < 0 || ec >= size) continue;

      let count = 0;
      let blocked = false;
      for (let k = 0; k < 5; k++) {
        const cr = sr + k * dr;
        const cc = sc + k * dc;
        const cell = cr === r && cc === c ? mark : board[cr * size + cc];
        if (cell === opp) {
          blocked = true;
          break;
        }
        if (cell === mark) count += 1;
      }
      if (!blocked && count > 0) {
        score += weights[count] ?? 0;
      }
    }

    // 2. Contiguous line & open-ends bonus (Open Four / Open Three)
    let forward = 0;
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === mark) {
      forward += 1;
      nr += dr;
      nc += dc;
    }
    const forwardOpen = nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === null;

    let backward = 0;
    let br = r - dr;
    let bc = c - dc;
    while (br >= 0 && br < size && bc >= 0 && bc < size && board[br * size + bc] === mark) {
      backward += 1;
      br -= dr;
      bc -= dc;
    }
    const backwardOpen = br >= 0 && br < size && bc >= 0 && bc < size && board[br * size + bc] === null;

    const totalRun = 1 + forward + backward;
    if (totalRun >= 5) {
      score += isAttack ? 10_000_000 : 2_000_000;
    } else if (totalRun === 4 && forwardOpen && backwardOpen) {
      score += isAttack ? 180_000 : 160_000;
    } else if (totalRun === 3 && forwardOpen && backwardOpen) {
      openThrees += 1;
      score += isAttack ? 14_000 : 15_000;
    }
  }

  // Double open-three fork bonus
  if (openThrees >= 2) {
    score += isAttack ? 90_000 : 80_000;
  }

  return score;
}

function pickCaro25AIMove(
  state: TicTacToeState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): number {
  const size = 25;
  const aiMark: 'X' | 'O' = aiSeatIndex === 0 ? 'X' : 'O';
  const humanMark: 'X' | 'O' = aiMark === 'X' ? 'O' : 'X';
  const board = state.board;

  if (state.moveCount === 0) {
    if (difficulty === 'easy') {
      const r = 11 + Math.floor(Math.random() * 3);
      const c = 11 + Math.floor(Math.random() * 3);
      return r * size + c;
    }
    return 12 * size + 12; // Center (12, 12) = 312
  }

  // Gather candidate empty cells within Chebyshev distance 2 of any existing stone
  const candidateSet = new Set<number>();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r * size + c] === null) continue;
      const rMin = Math.max(0, r - 2);
      const rMax = Math.min(size - 1, r + 2);
      const cMin = Math.max(0, c - 2);
      const cMax = Math.min(size - 1, c + 2);
      for (let nr = rMin; nr <= rMax; nr++) {
        for (let nc = cMin; nc <= cMax; nc++) {
          const idx = nr * size + nc;
          if (board[idx] === null) candidateSet.add(idx);
        }
      }
    }
  }

  if (candidateSet.size === 0) {
    const firstEmpty = board.findIndex((cell) => cell === null);
    return firstEmpty;
  }

  const scored: { index: number; score: number }[] = [];
  for (const idx of candidateSet) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const attack = evaluateCellForMark25(board, r, c, aiMark, true);
    const defense = evaluateCellForMark25(board, r, c, humanMark, false);
    const centerBias = 12 - Math.max(Math.abs(r - 12), Math.abs(c - 12));
    scored.push({ index: idx, score: attack + defense + centerBias });
  }

  scored.sort((a, b) => b.score - a.score);
  const bestScore = scored[0].score;

  if (difficulty === 'easy') {
    if (bestScore >= 2_000_000 && Math.random() < 0.6) {
      return scored[0].index;
    }
    const pool = scored.slice(0, Math.min(8, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].index;
  }

  if (difficulty === 'medium' && bestScore < 40_000) {
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].index;
  }

  const topTied = scored.filter((item) => item.score >= bestScore - 5);
  return topTied[Math.floor(Math.random() * topTied.length)].index;
}

export function pickTicTacToeAIMove(
  state: TicTacToeState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): number {
  const size = resolveBoardSize(state.board, state.boardSize);
  if (size === 25) {
    return pickCaro25AIMove(state, aiSeatIndex, difficulty);
  }

  const emptyIndices = state.board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i !== -1);
  if (emptyIndices.length === 0) return -1;

  if (difficulty === 'easy') {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }
  if (difficulty === 'medium' && Math.random() < 0.4) {
    return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
  }

  const aiMark: 'X' | 'O' = aiSeatIndex === 0 ? 'X' : 'O';
  if (state.moveCount === 0) {
    const openings = [0, 2, 4, 6, 8];
    return openings[Math.floor(Math.random() * openings.length)];
  }
  const copy = [...state.board];
  return minimax3x3(copy, aiMark, aiMark, 0).index;
}
