import type { AIDifficulty, EngineSeat, GoBoardSize, RoomSettings } from '../types';

export type GoStone = 'B' | 'W' | null;

export interface GoState {
  boardSize: GoBoardSize;
  board: GoStone[];
  turn: 'B' | 'W';
  komi: number;
  captures: { B: number; W: number };
  consecutivePasses: number;
  previousHashes: string[];
  lastMove: { index: number | null; pass: boolean; color: 'B' | 'W' } | null;
  lastCapturedIndices: number[];
  finalScores: { B: number; W: number } | null;
  moveCount: number;
  winnerSeat: number | null;
  winReason: string | null;
}

const DEFAULT_KOMI = 6.5;

function normalizeBoardSize(size: unknown): GoBoardSize {
  if (size === 19) return 19;
  if (size === 13) return 13;
  return 9;
}

function encodeBoard(board: GoStone[]): string {
  let out = '';
  for (let i = 0; i < board.length; i++) {
    const cell = board[i];
    out += cell === 'B' ? 'B' : cell === 'W' ? 'W' : '.';
  }
  return out;
}

function getNeighbors(index: number, size: number): number[] {
  const r = Math.floor(index / size);
  const c = index % size;
  const out: number[] = [];
  if (r > 0) out.push(index - size);
  if (r < size - 1) out.push(index + size);
  if (c > 0) out.push(index - 1);
  if (c < size - 1) out.push(index + 1);
  return out;
}

interface GroupInfo {
  stones: number[];
  liberties: number[];
}

function getGroupAndLiberties(board: GoStone[], startIdx: number, size: number): GroupInfo {
  const color = board[startIdx];
  if (!color) return { stones: [], liberties: [] };

  const visited = new Uint8Array(board.length);
  const libertySeen = new Uint8Array(board.length);
  const stones: number[] = [];
  const liberties: number[] = [];
  const stack: number[] = [startIdx];
  visited[startIdx] = 1;

  while (stack.length > 0) {
    const curr = stack.pop()!;
    stones.push(curr);
    const r = Math.floor(curr / size);
    const c = curr % size;

    if (r > 0) {
      const n = curr - size;
      const cell = board[n];
      if (cell === null) {
        if (!libertySeen[n]) {
          libertySeen[n] = 1;
          liberties.push(n);
        }
      } else if (cell === color && !visited[n]) {
        visited[n] = 1;
        stack.push(n);
      }
    }
    if (r < size - 1) {
      const n = curr + size;
      const cell = board[n];
      if (cell === null) {
        if (!libertySeen[n]) {
          libertySeen[n] = 1;
          liberties.push(n);
        }
      } else if (cell === color && !visited[n]) {
        visited[n] = 1;
        stack.push(n);
      }
    }
    if (c > 0) {
      const n = curr - 1;
      const cell = board[n];
      if (cell === null) {
        if (!libertySeen[n]) {
          libertySeen[n] = 1;
          liberties.push(n);
        }
      } else if (cell === color && !visited[n]) {
        visited[n] = 1;
        stack.push(n);
      }
    }
    if (c < size - 1) {
      const n = curr + 1;
      const cell = board[n];
      if (cell === null) {
        if (!libertySeen[n]) {
          libertySeen[n] = 1;
          liberties.push(n);
        }
      } else if (cell === color && !visited[n]) {
        visited[n] = 1;
        stack.push(n);
      }
    }
  }

  return { stones, liberties };
}

interface PlacementResult {
  nextBoard: GoStone[];
  capturedIndices: number[];
  hash: string;
  ownLiberties: number;
  error?: string;
}

function evaluatePlacement(
  board: GoStone[],
  boardSize: GoBoardSize,
  index: number,
  color: 'B' | 'W',
  previousHashes: string[]
): PlacementResult {
  const total = boardSize * boardSize;
  if (!Number.isInteger(index) || index < 0 || index >= total) {
    return {
      nextBoard: board,
      capturedIndices: [],
      hash: '',
      ownLiberties: 0,
      error: 'Giao điểm không hợp lệ!',
    };
  }
  if (board[index] !== null) {
    return {
      nextBoard: board,
      capturedIndices: [],
      hash: '',
      ownLiberties: 0,
      error: 'Giao điểm này đã có quân cờ!',
    };
  }

  const opp: 'B' | 'W' = color === 'B' ? 'W' : 'B';
  const nextBoard = board.slice();
  nextBoard[index] = color;

  const capturedIndices: number[] = [];
  const checkedOpp = new Uint8Array(total);

  for (const n of getNeighbors(index, boardSize)) {
    if (nextBoard[n] === opp && !checkedOpp[n]) {
      const group = getGroupAndLiberties(nextBoard, n, boardSize);
      for (const s of group.stones) checkedOpp[s] = 1;
      if (group.liberties.length === 0) {
        for (const s of group.stones) {
          nextBoard[s] = null;
          capturedIndices.push(s);
        }
      }
    }
  }

  const ownGroup = getGroupAndLiberties(nextBoard, index, boardSize);
  if (ownGroup.liberties.length === 0) {
    return {
      nextBoard: board,
      capturedIndices: [],
      hash: '',
      ownLiberties: 0,
      error: 'Nước đi tự sát không hợp lệ!',
    };
  }

  const hash = encodeBoard(nextBoard);
  if (previousHashes.includes(hash)) {
    return {
      nextBoard: board,
      capturedIndices: [],
      hash: '',
      ownLiberties: ownGroup.liberties.length,
      error: 'Vi phạm luật Ko (lặp lại hình cờ trước đó)!',
    };
  }

  return {
    nextBoard,
    capturedIndices,
    hash,
    ownLiberties: ownGroup.liberties.length,
  };
}

export function computeGoAreaScores(
  board: GoStone[],
  boardSize: GoBoardSize,
  komi: number
): { B: number; W: number } {
  const total = boardSize * boardSize;
  let blackScore = 0;
  let whiteScore = komi;
  const visited = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const cell = board[i];
    if (cell === 'B') {
      blackScore += 1;
      continue;
    }
    if (cell === 'W') {
      whiteScore += 1;
      continue;
    }
    if (visited[i]) continue;

    // Flood-fill empty region
    const stack: number[] = [i];
    visited[i] = 1;
    let regionCount = 0;
    let touchesB = false;
    let touchesW = false;

    while (stack.length > 0) {
      const curr = stack.pop()!;
      regionCount += 1;
      for (const n of getNeighbors(curr, boardSize)) {
        const nc = board[n];
        if (nc === 'B') {
          touchesB = true;
        } else if (nc === 'W') {
          touchesW = true;
        } else if (!visited[n]) {
          visited[n] = 1;
          stack.push(n);
        }
      }
    }

    if (touchesB && !touchesW) {
      blackScore += regionCount;
    } else if (touchesW && !touchesB) {
      whiteScore += regionCount;
    }
  }

  return {
    B: Math.round(blackScore * 10) / 10,
    W: Math.round(whiteScore * 10) / 10,
  };
}

export function createGoState(
  _seats: EngineSeat[],
  settings?: Partial<RoomSettings>,
  _now?: number
): GoState {
  const boardSize = normalizeBoardSize(settings?.goBoardSize);
  const board = Array<GoStone>(boardSize * boardSize).fill(null);
  return {
    boardSize,
    board,
    turn: 'B',
    komi: DEFAULT_KOMI,
    captures: { B: 0, W: 0 },
    consecutivePasses: 0,
    previousHashes: [encodeBoard(board)],
    lastMove: null,
    lastCapturedIndices: [],
    finalScores: null,
    moveCount: 0,
    winnerSeat: null,
    winReason: null,
  };
}

export function getGoActiveSeat(state: GoState): number | null {
  if (state.winnerSeat !== null) return null;
  return state.turn === 'B' ? 0 : 1;
}

export function applyGoAction(
  state: GoState,
  seatIndex: number,
  _actorId: string,
  action: Record<string, unknown>,
  _now?: number
): { state: GoState; error?: string } {
  const actionType = typeof action.type === 'string' ? action.type : 'PLACE';

  if (actionType === 'SET_BOARD_SIZE') {
    if (seatIndex !== 0) {
      return { state, error: 'Chỉ chủ phòng mới có quyền đổi kích thước bàn cờ!' };
    }
    const rawSize = action.boardSize;
    if (rawSize !== 9 && rawSize !== 13 && rawSize !== 19) {
      return { state, error: 'Kích thước bàn cờ phải là 9, 13 hoặc 19!' };
    }
    return {
      state: createGoState([], { goBoardSize: rawSize }),
    };
  }

  if (state.winnerSeat !== null) {
    return { state, error: 'Ván cờ đã kết thúc!' };
  }

  if (seatIndex !== 0 && seatIndex !== 1) {
    return { state, error: 'Bạn không phải người chơi trong ván này!' };
  }

  if (actionType === 'RESIGN') {
    const winnerSeat = seatIndex === 0 ? 1 : 0;
    const winReason =
      seatIndex === 0
        ? 'Quân Đen xin thua · Quân Trắng thắng!'
        : 'Quân Trắng xin thua · Quân Đen thắng!';
    return {
      state: {
        ...state,
        winnerSeat,
        winReason,
      },
    };
  }

  const expectedSeat = state.turn === 'B' ? 0 : 1;
  if (seatIndex !== expectedSeat) {
    return { state, error: 'Chưa đến lượt đi của bạn!' };
  }

  if (actionType === 'PASS') {
    const nextPasses = state.consecutivePasses + 1;
    const nextTurn: 'B' | 'W' = state.turn === 'B' ? 'W' : 'B';

    if (nextPasses >= 2) {
      const finalScores = computeGoAreaScores(state.board, state.boardSize, state.komi);
      const winnerSeat = finalScores.B > finalScores.W ? 0 : 1;
      const winReason =
        winnerSeat === 0
          ? `Đen thắng tính điểm khu vực (${finalScores.B} – ${finalScores.W})`
          : `Trắng thắng tính điểm khu vực (${finalScores.W} – ${finalScores.B}, gồm Komi ${state.komi})`;
      return {
        state: {
          ...state,
          turn: nextTurn,
          consecutivePasses: nextPasses,
          lastMove: { index: null, pass: true, color: state.turn },
          lastCapturedIndices: [],
          finalScores,
          moveCount: state.moveCount + 1,
          winnerSeat,
          winReason,
        },
      };
    }

    return {
      state: {
        ...state,
        turn: nextTurn,
        consecutivePasses: nextPasses,
        lastMove: { index: null, pass: true, color: state.turn },
        lastCapturedIndices: [],
        moveCount: state.moveCount + 1,
      },
    };
  }

  if (actionType === 'PLACE') {
    const index = typeof action.index === 'number' ? action.index : -1;
    const result = evaluatePlacement(
      state.board,
      state.boardSize,
      index,
      state.turn,
      state.previousHashes
    );
    if (result.error) {
      return { state, error: result.error };
    }

    const nextTurn: 'B' | 'W' = state.turn === 'B' ? 'W' : 'B';
    const nextCaptures = {
      B: state.captures.B + (state.turn === 'B' ? result.capturedIndices.length : 0),
      W: state.captures.W + (state.turn === 'W' ? result.capturedIndices.length : 0),
    };

    return {
      state: {
        ...state,
        board: result.nextBoard,
        turn: nextTurn,
        captures: nextCaptures,
        consecutivePasses: 0,
        previousHashes: [...state.previousHashes, result.hash],
        lastMove: { index, pass: false, color: state.turn },
        lastCapturedIndices: result.capturedIndices,
        moveCount: state.moveCount + 1,
      },
    };
  }

  return { state, error: 'Hành động không được hỗ trợ!' };
}

function getStarPoints(size: GoBoardSize): number[] {
  const coords =
    size === 9 ? [2, 4, 6] : size === 13 ? [3, 6, 9] : [3, 9, 15];
  const out: number[] = [];
  for (const r of coords) {
    for (const c of coords) {
      out.push(r * size + c);
    }
  }
  return out;
}

function isTrueOwnEye(
  board: GoStone[],
  index: number,
  color: 'B' | 'W',
  size: GoBoardSize
): boolean {
  const r = Math.floor(index / size);
  const c = index % size;

  // All orthogonal neighbors must be friendly
  for (const n of getNeighbors(index, size)) {
    if (board[n] !== color) return false;
  }

  // Diagonal check: on edge/corner all diagonals must be friendly; in center at least 3 of 4
  const diags: [number, number][] = [
    [r - 1, c - 1],
    [r - 1, c + 1],
    [r + 1, c - 1],
    [r + 1, c + 1],
  ];
  let totalDiag = 0;
  let friendlyDiag = 0;
  for (const [dr, dc] of diags) {
    if (dr >= 0 && dr < size && dc >= 0 && dc < size) {
      totalDiag += 1;
      if (board[dr * size + dc] === color) friendlyDiag += 1;
    }
  }
  if (totalDiag < 4) {
    return friendlyDiag === totalDiag;
  }
  return friendlyDiag >= 3;
}

export function pickGoAIAction(
  state: GoState,
  seatIndex: number,
  difficulty: AIDifficulty
): Record<string, unknown> | null {
  if (state.winnerSeat !== null) return null;
  const expectedSeat = state.turn === 'B' ? 0 : 1;
  if (seatIndex !== expectedSeat) return null;

  const size = state.boardSize;
  const total = size * size;
  const myColor = state.turn;
  const oppColor: 'B' | 'W' = myColor === 'B' ? 'W' : 'B';

  // Reasonable game-length cap so AI ends naturally once board is settled
  const moveCap = size === 9 ? 96 : size === 13 ? 190 : 340;
  if (state.moveCount >= moveCap) {
    return { type: 'PASS' };
  }

  // Precompute group IDs, sizes, and liberty counts for all stones on board
  const groupIdOf = new Int32Array(total).fill(-1);
  const groupSizes: number[] = [];
  const groupLibs: number[] = [];
  const groupColors: ('B' | 'W')[] = [];

  for (let i = 0; i < total; i++) {
    const cell = state.board[i];
    if (!cell || groupIdOf[i] !== -1) continue;
    const gId = groupSizes.length;
    const info = getGroupAndLiberties(state.board, i, size);
    for (const s of info.stones) groupIdOf[s] = gId;
    groupSizes.push(info.stones.length);
    groupLibs.push(info.liberties.length);
    groupColors.push(cell);
  }

  const starSet = new Set(getStarPoints(size));
  const lastIdx = state.lastMove && !state.lastMove.pass ? state.lastMove.index : null;
  const lastR = lastIdx !== null ? Math.floor(lastIdx / size) : -1;
  const lastC = lastIdx !== null ? lastIdx % size : -1;
  const center = (size - 1) / 2;

  const candidates: Array<{ index: number; score: number }> = [];

  for (let idx = 0; idx < total; idx++) {
    if (state.board[idx] !== null) continue;

    const neighbors = getNeighbors(idx, size);
    let canCapture = false;
    let captureEst = 0;
    let savesOwnAtari = false;
    let savedStones = 0;
    let putsOppInAtari = 0;
    let emptyAdj = 0;
    let friendlyAdj = 0;
    let oppAdj = 0;

    const seenGroups = new Set<number>();

    for (const n of neighbors) {
      const nc = state.board[n];
      if (nc === null) {
        emptyAdj += 1;
      } else {
        const gId = groupIdOf[n];
        if (nc === myColor) friendlyAdj += 1;
        else oppAdj += 1;
        if (seenGroups.has(gId)) continue;
        seenGroups.add(gId);

        if (nc === oppColor) {
          if (groupLibs[gId] === 1) {
            canCapture = true;
            captureEst += groupSizes[gId];
          } else if (groupLibs[gId] === 2) {
            putsOppInAtari += groupSizes[gId];
          }
        } else {
          if (groupLibs[gId] === 1) {
            savesOwnAtari = true;
            savedStones += groupSizes[gId];
          }
        }
      }
    }

    // Never fill own true eye unless it captures an opponent group
    if (!canCapture && isTrueOwnEye(state.board, idx, myColor, size)) {
      continue;
    }

    // Quick suicide pre-filter (if no empty neighbors, no capture, and all friendly neighbors have <= 1 lib)
    if (emptyAdj === 0 && !canCapture) {
      let hasSafeFriendly = false;
      for (const n of neighbors) {
        if (state.board[n] === myColor && groupLibs[groupIdOf[n]] >= 2) {
          hasSafeFriendly = true;
          break;
        }
      }
      if (!hasSafeFriendly) continue;
    }

    const r = Math.floor(idx / size);
    const c = idx % size;
    const edgeDist = Math.min(r, c, size - 1 - r, size - 1 - c);

    // Heuristic pre-score before full Ko/liberty validation
    let score = 0;
    if (canCapture) score += 130 + captureEst * 42;
    if (savesOwnAtari) score += 95 + savedStones * 28;
    if (putsOppInAtari > 0) score += 42 + putsOppInAtari * 9;

    // Opening star points & 3rd/4th line preference
    const openingFactor = Math.max(0, 1 - state.moveCount / (size * 2.2));
    if (starSet.has(idx)) {
      score += 22 * openingFactor + 4;
    }
    if (edgeDist === 0) {
      score -= canCapture || savesOwnAtari ? 0 : 18;
    } else if (edgeDist === 2 || edgeDist === 3) {
      score += 10 * openingFactor + 3;
    } else if (edgeDist === 1) {
      score -= 4;
    }

    // Proximity to last move for natural local response
    if (lastIdx !== null) {
      const dist = Math.abs(r - lastR) + Math.abs(c - lastC);
      if (dist === 1) score += 16;
      else if (dist === 2) score += 12;
      else if (dist === 3) score += 5;
    }

    // Shape: diagonal connections & balanced liberties
    let diagFriendly = 0;
    let diagOpp = 0;
    for (const [dr, dc] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        const cell = state.board[nr * size + nc];
        if (cell === myColor) diagFriendly += 1;
        else if (cell === oppColor) diagOpp += 1;
      }
    }

    if (friendlyAdj === 0 && diagFriendly > 0) score += 9; // Kosumi / diagonal extension
    if (friendlyAdj >= 1 && oppAdj >= 1) score += 11; // Cut or hane
    if (friendlyAdj >= 3 && oppAdj === 0 && !canCapture) score -= 18; // Avoid clumping inside own wall
    if (oppAdj >= 1 && emptyAdj >= 2) score += 8;
    if (diagOpp > 0 && emptyAdj >= 2) score += 4;

    // Slight central influence bias
    const distCenter = Math.hypot(r - center, c - center);
    score += Math.max(0, 6 - distCenter * 0.45);

    candidates.push({ index: idx, score });
  }

  if (candidates.length === 0) {
    return { type: 'PASS' };
  }

  candidates.sort((a, b) => b.score - a.score);

  // Full rule verification (No-Suicide, Superko, and self-atari check) on top candidates
  const checkLimit = Math.min(candidates.length, size === 19 ? 48 : 36);
  const verified: Array<{ index: number; score: number }> = [];

  for (let i = 0; i < checkLimit; i++) {
    const cand = candidates[i];
    const evalRes = evaluatePlacement(
      state.board,
      size,
      cand.index,
      myColor,
      state.previousHashes
    );
    if (evalRes.error) continue;

    let finalScore = cand.score;
    if (evalRes.capturedIndices.length > 0) {
      finalScore += 30 + evalRes.capturedIndices.length * 20;
    }
    // Strongly penalize self-atari (leaving own placed stone/group with 1 liberty without capturing)
    if (evalRes.ownLiberties === 1 && evalRes.capturedIndices.length === 0) {
      finalScore -= 95;
    } else if (evalRes.ownLiberties === 2 && cand.score < 35) {
      finalScore -= 4;
    }

    // Small noise based on difficulty
    const jitter =
      difficulty === 'hard'
        ? Math.random() * 2.2
        : difficulty === 'medium'
        ? Math.random() * 14
        : Math.random() * 34;

    verified.push({ index: cand.index, score: finalScore + jitter });
  }

  if (verified.length === 0) {
    return { type: 'PASS' };
  }

  verified.sort((a, b) => b.score - a.score);
  const best = verified[0];

  // If opponent just passed, pass too if we're ahead and no urgent tactical move remains
  if (state.consecutivePasses >= 1) {
    const scores = computeGoAreaScores(state.board, size, state.komi);
    const myScore = myColor === 'B' ? scores.B : scores.W;
    const oppScore = myColor === 'B' ? scores.W : scores.B;
    if ((myScore > oppScore && best.score < 38) || best.score < 4) {
      return { type: 'PASS' };
    }
  }

  // Pass gracefully if only bad/self-atari moves remain
  if (best.score < -15) {
    return { type: 'PASS' };
  }

  const pickPool =
    difficulty === 'hard' ? 1 : difficulty === 'medium' ? Math.min(3, verified.length) : Math.min(6, verified.length);
  const chosen = verified[Math.floor(Math.random() * pickPool)];

  return { type: 'PLACE', index: chosen.index };
}
