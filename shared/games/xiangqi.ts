import type { AIDifficulty } from '../types';

export type XiangqiColor = 'red' | 'black';
export type XiangqiPieceType = 'K' | 'A' | 'E' | 'R' | 'C' | 'H' | 'P';

export interface XiangqiPiece {
  color: XiangqiColor;
  type: XiangqiPieceType;
}

export type XiangqiBoard = (XiangqiPiece | null)[][]; // 10 rows x 9 cols

export interface XiangqiCoord {
  r: number;
  c: number;
}

export interface XiangqiMoveRecord {
  from: XiangqiCoord;
  to: XiangqiCoord;
  piece: XiangqiPiece;
  captured: XiangqiPiece | null;
  notation: string;
}

export interface XiangqiGameState {
  board: XiangqiBoard;
  turn: XiangqiColor;
  inCheck: boolean;
  winnerSeat: number | null; // 0 = Red, 1 = Black, -1 = Draw, null = ongoing
  winReason: string | null;
  lastMove: { from: XiangqiCoord; to: XiangqiCoord } | null;
  history: XiangqiMoveRecord[];
  capturedByRed: XiangqiPiece[];
  capturedByBlack: XiangqiPiece[];
  halfMovesWithoutCapture?: number;
  positionCounts?: Record<string, number>;
  consecutiveChecks?: { red: number; black: number };
  drawOfferBySeat?: number | null;
}

export const XIANGQI_LABELS: Record<
  XiangqiColor,
  Record<XiangqiPieceType, { hanzi: string; vi: string }>
> = {
  red: {
    K: { hanzi: '帥', vi: 'Tướng' },
    A: { hanzi: '仕', vi: 'Sĩ' },
    E: { hanzi: '相', vi: 'Tượng' },
    R: { hanzi: '俥', vi: 'Xe' },
    C: { hanzi: '炮', vi: 'Pháo' },
    H: { hanzi: '傌', vi: 'Mã' },
    P: { hanzi: '兵', vi: 'Tốt' },
  },
  black: {
    K: { hanzi: '將', vi: 'Tướng' },
    A: { hanzi: '士', vi: 'Sĩ' },
    E: { hanzi: '象', vi: 'Tượng' },
    R: { hanzi: '車', vi: 'Xe' },
    C: { hanzi: '砲', vi: 'Pháo' },
    H: { hanzi: '馬', vi: 'Mã' },
    P: { hanzi: '卒', vi: 'Tốt' },
  },
};

export function createInitialXiangqiBoard(): XiangqiBoard {
  const board: XiangqiBoard = Array.from({ length: 10 }, () =>
    Array<XiangqiPiece | null>(9).fill(null)
  );

  const place = (r: number, c: number, color: XiangqiColor, type: XiangqiPieceType) => {
    board[r][c] = { color, type };
  };

  // Black back rank (row 0)
  const backOrder: XiangqiPieceType[] = ['R', 'H', 'E', 'A', 'K', 'A', 'E', 'H', 'R'];
  backOrder.forEach((t, c) => place(0, c, 'black', t));
  place(2, 1, 'black', 'C');
  place(2, 7, 'black', 'C');
  [0, 2, 4, 6, 8].forEach((c) => place(3, c, 'black', 'P'));

  // Red back rank (row 9)
  backOrder.forEach((t, c) => place(9, c, 'red', t));
  place(7, 1, 'red', 'C');
  place(7, 7, 'red', 'C');
  [0, 2, 4, 6, 8].forEach((c) => place(6, c, 'red', 'P'));

  return board;
}

export function cloneXiangqiBoard(board: XiangqiBoard): XiangqiBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function encodeXiangqiPosition(board: XiangqiBoard, turn: XiangqiColor): string {
  const rows: string[] = [];
  for (let r = 0; r < 10; r++) {
    let rowStr = '';
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) rowStr += '.';
      else rowStr += p.color === 'red' ? p.type : p.type.toLowerCase();
    }
    rows.push(rowStr);
  }
  return `${rows.join('/')}:${turn}`;
}

export function hasAttackingXiangqiMaterial(board: XiangqiBoard): boolean {
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p && (p.type === 'R' || p.type === 'C' || p.type === 'H' || p.type === 'P')) {
        return true;
      }
    }
  }
  return false;
}

export function createXiangqiState(): XiangqiGameState {
  const board = createInitialXiangqiBoard();
  const initialPosKey = encodeXiangqiPosition(board, 'red');
  return {
    board,
    turn: 'red',
    inCheck: false,
    winnerSeat: null,
    winReason: null,
    lastMove: null,
    history: [],
    capturedByRed: [],
    capturedByBlack: [],
    halfMovesWithoutCapture: 0,
    positionCounts: { [initialPosKey]: 1 },
    consecutiveChecks: { red: 0, black: 0 },
    drawOfferBySeat: null,
  };
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 10 && c >= 0 && c < 9;
}

function inPalace(r: number, c: number, color: XiangqiColor): boolean {
  if (c < 3 || c > 5) return false;
  return color === 'red' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

export function isKingFacingKing(board: XiangqiBoard): boolean {
  let redK: XiangqiCoord | null = null;
  let blackK: XiangqiCoord | null = null;

  for (let r = 0; r <= 2; r++) {
    for (let c = 3; c <= 5; c++) {
      if (board[r][c]?.type === 'K' && board[r][c]?.color === 'black') {
        blackK = { r, c };
      }
    }
  }
  for (let r = 7; r <= 9; r++) {
    for (let c = 3; c <= 5; c++) {
      if (board[r][c]?.type === 'K' && board[r][c]?.color === 'red') {
        redK = { r, c };
      }
    }
  }
  if (!redK || !blackK || redK.c !== blackK.c) return false;
  for (let r = blackK.r + 1; r < redK.r; r++) {
    if (board[r][redK.c] !== null) return false;
  }
  return true;
}

export function generatePseudoMovesForSquare(
  board: XiangqiBoard,
  from: XiangqiCoord
): XiangqiCoord[] {
  const piece = board[from.r]?.[from.c];
  if (!piece) return [];

  const targets: XiangqiCoord[] = [];
  const { r, c } = from;
  const { color, type } = piece;

  const canLand = (tr: number, tc: number) => {
    if (!inBounds(tr, tc)) return false;
    const dest = board[tr][tc];
    return !dest || dest.color !== color;
  };

  if (type === 'K') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      const tr = r + dr;
      const tc = c + dc;
      if (inPalace(tr, tc, color) && canLand(tr, tc)) {
        targets.push({ r: tr, c: tc });
      }
    }
  } else if (type === 'A') {
    const dirs = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    for (const [dr, dc] of dirs) {
      const tr = r + dr;
      const tc = c + dc;
      if (inPalace(tr, tc, color) && canLand(tr, tc)) {
        targets.push({ r: tr, c: tc });
      }
    }
  } else if (type === 'E') {
    // Elephant: 2 diagonally, stay on own side of river, eye must be empty
    const dirs = [
      [-2, -2],
      [-2, 2],
      [2, -2],
      [2, 2],
    ];
    for (const [dr, dc] of dirs) {
      const tr = r + dr;
      const tc = c + dc;
      const er = r + dr / 2;
      const ec = c + dc / 2;
      if (!inBounds(tr, tc)) continue;
      if (color === 'red' && tr < 5) continue;
      if (color === 'black' && tr > 4) continue;
      if (board[er][ec] !== null) continue; // Chặn mắt tượng
      if (canLand(tr, tc)) targets.push({ r: tr, c: tc });
    }
  } else if (type === 'H') {
    // Horse: L shape with leg block check
    const hops = [
      { dr: -2, dc: -1, lr: -1, lc: 0 },
      { dr: -2, dc: 1, lr: -1, lc: 0 },
      { dr: 2, dc: -1, lr: 1, lc: 0 },
      { dr: 2, dc: 1, lr: 1, lc: 0 },
      { dr: -1, dc: -2, lr: 0, lc: -1 },
      { dr: 1, dc: -2, lr: 0, lc: -1 },
      { dr: -1, dc: 2, lr: 0, lc: 1 },
      { dr: 1, dc: 2, lr: 0, lc: 1 },
    ];
    for (const h of hops) {
      const tr = r + h.dr;
      const tc = c + h.dc;
      if (!inBounds(tr, tc)) continue;
      if (board[r + h.lr][c + h.lc] !== null) continue; // Cản chân mã
      if (canLand(tr, tc)) targets.push({ r: tr, c: tc });
    }
  } else if (type === 'R') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let tr = r + dr;
      let tc = c + dc;
      while (inBounds(tr, tc)) {
        const occ = board[tr][tc];
        if (!occ) {
          targets.push({ r: tr, c: tc });
        } else {
          if (occ.color !== color) targets.push({ r: tr, c: tc });
          break;
        }
        tr += dr;
        tc += dc;
      }
    }
  } else if (type === 'C') {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, dc] of dirs) {
      let tr = r + dr;
      let tc = c + dc;
      let jumped = false;
      while (inBounds(tr, tc)) {
        const occ = board[tr][tc];
        if (!jumped) {
          if (!occ) {
            targets.push({ r: tr, c: tc });
          } else {
            jumped = true; // Ngòi pháo
          }
        } else {
          if (occ) {
            if (occ.color !== color) targets.push({ r: tr, c: tc });
            break;
          }
        }
        tr += dr;
        tc += dc;
      }
    }
  } else if (type === 'P') {
    const forward = color === 'red' ? -1 : 1;
    if (canLand(r + forward, c)) targets.push({ r: r + forward, c });
    const crossedRiver = color === 'red' ? r <= 4 : r >= 5;
    if (crossedRiver) {
      if (canLand(r, c - 1)) targets.push({ r, c: c - 1 });
      if (canLand(r, c + 1)) targets.push({ r, c: c + 1 });
    }
  }

  return targets;
}

export function findKing(board: XiangqiBoard, color: XiangqiColor): XiangqiCoord | null {
  const rMin = color === 'red' ? 7 : 0;
  const rMax = color === 'red' ? 9 : 2;
  for (let r = rMin; r <= rMax; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'K') return { r, c };
    }
  }
  return null;
}

export function isXiangqiInCheck(board: XiangqiBoard, defenderColor: XiangqiColor): boolean {
  const king = findKing(board, defenderColor);
  if (!king) return true;
  const attackerColor: XiangqiColor = defenderColor === 'red' ? 'black' : 'red';

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p || p.color !== attackerColor) continue;
      const pseudo = generatePseudoMovesForSquare(board, { r, c });
      if (pseudo.some((t) => t.r === king.r && t.c === king.c)) {
        return true;
      }
    }
  }
  return false;
}

export function getLegalXiangqiMovesForSquare(
  board: XiangqiBoard,
  from: XiangqiCoord
): XiangqiCoord[] {
  const piece = board[from.r]?.[from.c];
  if (!piece) return [];

  const pseudo = generatePseudoMovesForSquare(board, from);
  return pseudo.filter((to) => {
    const next = cloneXiangqiBoard(board);
    next[to.r][to.c] = next[from.r][from.c];
    next[from.r][from.c] = null;
    if (isKingFacingKing(next)) return false;
    if (isXiangqiInCheck(next, piece.color)) return false;
    return true;
  });
}

export function getAllLegalXiangqiMoves(
  board: XiangqiBoard,
  color: XiangqiColor
): { from: XiangqiCoord; to: XiangqiCoord }[] {
  const all: { from: XiangqiCoord; to: XiangqiCoord }[] = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (p && p.color === color) {
        const legals = getLegalXiangqiMovesForSquare(board, { r, c });
        for (const to of legals) {
          all.push({ from: { r, c }, to });
        }
      }
    }
  }
  return all;
}

function wouldTriggerForbiddenPerpetualCheck(
  state: XiangqiGameState,
  moverColor: XiangqiColor,
  nextBoard: XiangqiBoard,
  nextTurn: XiangqiColor,
  opponentInCheck: boolean
): boolean {
  if (!opponentInCheck) return false;
  const prevCounts = state.positionCounts ?? {};
  const prevChecks = state.consecutiveChecks ?? { red: 0, black: 0 };
  const posKey = encodeXiangqiPosition(nextBoard, nextTurn);
  const nextCount = (prevCounts[posKey] ?? 0) + 1;
  const nextMoverChecks = prevChecks[moverColor] + 1;
  return nextCount >= 3 && nextMoverChecks >= 3 && prevChecks[nextTurn] === 0;
}

export function applyXiangqiMove(
  state: XiangqiGameState,
  seatIndex: number,
  payload: { from: XiangqiCoord; to: XiangqiCoord }
): { state: XiangqiGameState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván cờ đã kết thúc.' };
  }
  const moverColor: XiangqiColor = seatIndex === 0 ? 'red' : 'black';
  if (state.turn !== moverColor) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const piece = state.board[payload.from.r]?.[payload.from.c];
  if (!piece || piece.color !== moverColor) {
    return { state, error: 'Quân cờ không hợp lệ.' };
  }

  const legalTargets = getLegalXiangqiMovesForSquare(state.board, payload.from);
  const isLegal = legalTargets.some((t) => t.r === payload.to.r && t.c === payload.to.c);
  if (!isLegal) {
    return { state, error: 'Nước đi vi phạm luật Cờ Tướng (hoặc phạm Lộ Mặt Tướng).' };
  }

  const nextBoard = cloneXiangqiBoard(state.board);
  const captured = nextBoard[payload.to.r][payload.to.c];
  nextBoard[payload.to.r][payload.to.c] = piece;
  nextBoard[payload.from.r][payload.from.c] = null;

  const nextTurn: XiangqiColor = moverColor === 'red' ? 'black' : 'red';
  const opponentInCheck = isXiangqiInCheck(nextBoard, nextTurn);
  const opponentMoves = getAllLegalXiangqiMoves(nextBoard, nextTurn);

  const prevCounts = state.positionCounts ?? {};
  const prevHalfMoves = state.halfMovesWithoutCapture ?? 0;
  const prevChecks = state.consecutiveChecks ?? { red: 0, black: 0 };

  const posKey = encodeXiangqiPosition(nextBoard, nextTurn);
  const nextPosCount = (prevCounts[posKey] ?? 0) + 1;
  const nextPositionCounts = { ...prevCounts, [posKey]: nextPosCount };
  const nextHalfMoves = captured ? 0 : prevHalfMoves + 1;
  const nextConsecutiveChecks = {
    red: moverColor === 'red' ? (opponentInCheck ? prevChecks.red + 1 : 0) : prevChecks.red,
    black: moverColor === 'black' ? (opponentInCheck ? prevChecks.black + 1 : 0) : prevChecks.black,
  };

  let winnerSeat: number | null = null;
  let winReason: string | null = null;

  if (opponentMoves.length === 0) {
    winnerSeat = seatIndex;
    winReason = opponentInCheck
      ? 'Chiếu bí! Đối phương không còn nước hóa giải.'
      : 'Khốn Tướng (hết nước đi hợp lệ) — Theo luật Cờ Tướng WXF bên hết nước bị xử thua.';
  } else if (
    wouldTriggerForbiddenPerpetualCheck(state, moverColor, nextBoard, nextTurn, opponentInCheck)
  ) {
    const allMoverMoves = getAllLegalXiangqiMoves(state.board, moverColor);
    const hasAlternative = allMoverMoves.some((m) => {
      if (
        m.from.r === payload.from.r &&
        m.from.c === payload.from.c &&
        m.to.r === payload.to.r &&
        m.to.c === payload.to.c
      ) {
        return false;
      }
      const altBoard = cloneXiangqiBoard(state.board);
      altBoard[m.to.r][m.to.c] = altBoard[m.from.r][m.from.c];
      altBoard[m.from.r][m.from.c] = null;
      const altCheck = isXiangqiInCheck(altBoard, nextTurn);
      return !wouldTriggerForbiddenPerpetualCheck(state, moverColor, altBoard, nextTurn, altCheck);
    });

    if (hasAlternative) {
      return {
        state,
        error:
          'Nước đi phạm luật Trường chiếu (chiếu lặp thế cờ lần thứ 3 theo luật WXF). Vui lòng đổi nước khác!',
      };
    }

    winnerSeat = seatIndex === 0 ? 1 : 0;
    winReason = 'Xử thua do phạm luật Trường chiếu (không thể đổi nước theo luật WXF).';
  } else if (!hasAttackingXiangqiMaterial(nextBoard)) {
    winnerSeat = -1;
    winReason = 'Hòa cờ — Cả hai bên không còn quân tấn công (Xe, Pháo, Mã, Tốt).';
  } else if (nextPosCount >= 3) {
    winnerSeat = -1;
    winReason = 'Hòa cờ — Lặp lại thế cờ 3 lần hợp lệ (không bên nào Trường chiếu đơn phương).';
  } else if (nextHalfMoves >= 120) {
    winnerSeat = -1;
    winReason = 'Hòa cờ — Đủ 60 hiệp (120 nước đi) liên tiếp không ăn quân theo luật WXF.';
  }

  const capturedByRed = [...state.capturedByRed];
  const capturedByBlack = [...state.capturedByBlack];
  if (captured) {
    if (moverColor === 'red') capturedByRed.push(captured);
    else capturedByBlack.push(captured);
  }

  const label = XIANGQI_LABELS[piece.color][piece.type].vi;
  const notation = `${label} (${payload.from.c + 1},${10 - payload.from.r}) → (${payload.to.c + 1},${10 - payload.to.r})`;

  return {
    state: {
      board: nextBoard,
      turn: nextTurn,
      inCheck: opponentInCheck,
      winnerSeat,
      winReason,
      lastMove: { from: payload.from, to: payload.to },
      history: [
        ...state.history,
        {
          from: payload.from,
          to: payload.to,
          piece,
          captured,
          notation,
        },
      ],
      capturedByRed,
      capturedByBlack,
      halfMovesWithoutCapture: nextHalfMoves,
      positionCounts: nextPositionCounts,
      consecutiveChecks: nextConsecutiveChecks,
      drawOfferBySeat: null,
    },
  };
}

export function offerOrAcceptXiangqiDraw(
  state: XiangqiGameState,
  seatIndex: number,
  accept: boolean
): XiangqiGameState {
  if (state.winnerSeat !== null) return state;
  const currentOffer = state.drawOfferBySeat ?? null;
  if (accept && currentOffer !== null && currentOffer !== seatIndex) {
    return {
      ...state,
      winnerSeat: -1,
      winReason: 'Hai bên đồng ý hòa cờ.',
      drawOfferBySeat: null,
    };
  }
  if (!accept) {
    if (currentOffer !== null && currentOffer !== seatIndex) {
      return { ...state, drawOfferBySeat: null };
    }
    return { ...state, drawOfferBySeat: seatIndex };
  }
  return state;
}

export function resignXiangqiGame(state: XiangqiGameState, seatIndex: number): XiangqiGameState {
  if (state.winnerSeat !== null) return state;
  return {
    ...state,
    winnerSeat: seatIndex === 0 ? 1 : 0,
    winReason: seatIndex === 0 ? 'Đỏ xin thua' : 'Đen xin thua',
    drawOfferBySeat: null,
  };
}

const XIANGQI_VALUES: Record<XiangqiPieceType, number> = {
  K: 10000,
  R: 900,
  C: 450,
  H: 400,
  E: 200,
  A: 200,
  P: 100,
};

function evaluateXiangqiBoard(board: XiangqiBoard, aiColor: XiangqiColor): number {
  let score = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = XIANGQI_VALUES[p.type];
      if (p.type === 'P') {
        const crossed = p.color === 'red' ? r <= 4 : r >= 5;
        if (crossed) val += 100;
      }
      if (p.type === 'H' || p.type === 'R') {
        // Slight central activity bonus
        if (c >= 2 && c <= 6) val += 15;
      }
      score += p.color === aiColor ? val : -val;
    }
  }
  return score;
}

function alphaBetaXiangqi(
  board: XiangqiBoard,
  turn: XiangqiColor,
  depth: number,
  alpha: number,
  beta: number,
  aiColor: XiangqiColor
): number {
  const moves = getAllLegalXiangqiMoves(board, turn);
  if (moves.length === 0) {
    return turn === aiColor ? -99999 : 99999;
  }
  if (depth === 0) {
    return evaluateXiangqiBoard(board, aiColor);
  }

  // Captures first
  moves.sort((a, b) => {
    const capB = board[b.to.r][b.to.c] ? 1 : 0;
    const capA = board[a.to.r][a.to.c] ? 1 : 0;
    return capB - capA;
  });

  const nextTurn: XiangqiColor = turn === 'red' ? 'black' : 'red';
  if (turn === aiColor) {
    let val = -Infinity;
    for (const m of moves) {
      const next = cloneXiangqiBoard(board);
      next[m.to.r][m.to.c] = next[m.from.r][m.from.c];
      next[m.from.r][m.from.c] = null;
      val = Math.max(val, alphaBetaXiangqi(next, nextTurn, depth - 1, alpha, beta, aiColor));
      alpha = Math.max(alpha, val);
      if (alpha >= beta) break;
    }
    return val;
  } else {
    let val = Infinity;
    for (const m of moves) {
      const next = cloneXiangqiBoard(board);
      next[m.to.r][m.to.c] = next[m.from.r][m.from.c];
      next[m.from.r][m.from.c] = null;
      val = Math.min(val, alphaBetaXiangqi(next, nextTurn, depth - 1, alpha, beta, aiColor));
      beta = Math.min(beta, val);
      if (alpha >= beta) break;
    }
    return val;
  }
}

export function pickXiangqiAIMove(
  state: XiangqiGameState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): { from: XiangqiCoord; to: XiangqiCoord } | null {
  const aiColor: XiangqiColor = aiSeatIndex === 0 ? 'red' : 'black';
  const nextTurn: XiangqiColor = aiColor === 'red' ? 'black' : 'red';
  const allMoves = getAllLegalXiangqiMoves(state.board, aiColor);
  if (allMoves.length === 0) return null;

  const nonPerpetual = allMoves.filter((m) => {
    const next = cloneXiangqiBoard(state.board);
    next[m.to.r][m.to.c] = next[m.from.r][m.from.c];
    next[m.from.r][m.from.c] = null;
    const chk = isXiangqiInCheck(next, nextTurn);
    return !wouldTriggerForbiddenPerpetualCheck(state, aiColor, next, nextTurn, chk);
  });
  const moves = nonPerpetual.length > 0 ? nonPerpetual : allMoves;

  if (difficulty === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const depth = difficulty === 'hard' ? 2 : 1;
  moves.sort((a, b) => {
    const capB = state.board[b.to.r][b.to.c] ? 1 : 0;
    const capA = state.board[a.to.r][a.to.c] ? 1 : 0;
    return capB - capA;
  });

  let bestScore = -Infinity;
  let bestMoves: { from: XiangqiCoord; to: XiangqiCoord }[] = [];
  for (const m of moves) {
    const next = cloneXiangqiBoard(state.board);
    next[m.to.r][m.to.c] = next[m.from.r][m.from.c];
    next[m.from.r][m.from.c] = null;
    const score = alphaBetaXiangqi(next, nextTurn, depth - 1, -Infinity, Infinity, aiColor);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
}
