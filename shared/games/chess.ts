import { Chess, type Move, type PieceSymbol, type Color } from 'chess.js';
import type { AIDifficulty } from '../types';

export interface ChessMoveRecord {
  san: string;
  from: string;
  to: string;
  color: Color;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
}

export interface ChessGameState {
  fen: string;
  turn: Color;
  inCheck: boolean;
  isCheckmate: boolean;
  isStalemate: boolean;
  isDraw: boolean;
  drawReason: string | null;
  winnerSeat: number | null; // 0 = White, 1 = Black, -1 = Draw, null = ongoing
  resignedBySeat: number | null;
  drawOfferBySeat: number | null;
  lastMove: { from: string; to: string } | null;
  history: ChessMoveRecord[];
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
}

export function createChessState(): ChessGameState {
  const chess = new Chess();
  return buildChessState(chess, [], null, null, null);
}

function buildChessState(
  chess: Chess,
  history: ChessMoveRecord[],
  lastMove: { from: string; to: string } | null,
  resignedBySeat: number | null,
  drawOfferBySeat: number | null
): ChessGameState {
  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  for (const h of history) {
    if (h.captured) {
      if (h.color === 'w') capturedByWhite.push(h.captured);
      else capturedByBlack.push(h.captured);
    }
  }

  const isCheckmate = chess.isCheckmate();
  const isStalemate = chess.isStalemate();
  const isThreefold = chess.isThreefoldRepetition();
  const isInsufficient = chess.isInsufficientMaterial();
  const isDraw = chess.isDraw();

  let drawReason: string | null = null;
  if (isStalemate) {
    drawReason = 'Hòa cờ — Thế pat (Stalemate: hết nước đi hợp lệ khi không bị chiếu, Điều 5.2.1 FIDE)';
  } else if (isThreefold) {
    drawReason = 'Hòa cờ — Lặp lại thế cờ 3 lần (Điều 9.2 FIDE)';
  } else if (isInsufficient) {
    drawReason = 'Hòa cờ — Không đủ lực lượng chiếu bí (Điều 5.2.2 FIDE)';
  } else if (isDraw) {
    drawReason = 'Hòa cờ — Luật 50 nước không đi Tốt và không ăn quân (Điều 9.3 FIDE)';
  }

  let winnerSeat: number | null = null;
  if (resignedBySeat !== null) {
    winnerSeat = resignedBySeat === 0 ? 1 : 0;
  } else if (isCheckmate) {
    winnerSeat = chess.turn() === 'w' ? 1 : 0;
  } else if (isDraw) {
    winnerSeat = -1;
  }

  return {
    fen: chess.fen(),
    turn: chess.turn(),
    inCheck: chess.inCheck(),
    isCheckmate,
    isStalemate,
    isDraw,
    drawReason,
    winnerSeat,
    resignedBySeat,
    drawOfferBySeat,
    lastMove,
    history,
    capturedByWhite,
    capturedByBlack,
  };
}

function reconstructChessInstance(state: ChessGameState): Chess {
  if (state.history.length > 0) {
    const replay = new Chess();
    let ok = true;
    for (const h of state.history) {
      try {
        replay.move({ from: h.from, to: h.to, promotion: h.promotion });
      } catch {
        ok = false;
        break;
      }
    }
    if (ok && replay.fen() === state.fen) {
      return replay;
    }
  }
  return new Chess(state.fen);
}

export function applyChessMove(
  state: ChessGameState,
  seatIndex: number,
  payload: { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' }
): { state: ChessGameState; error?: string } {
  if (state.winnerSeat !== null) {
    return { state, error: 'Ván cờ đã kết thúc.' };
  }
  const expectedColor: Color = seatIndex === 0 ? 'w' : 'b';
  if (state.turn !== expectedColor) {
    return { state, error: 'Chưa đến lượt của bạn.' };
  }

  const chess = reconstructChessInstance(state);
  let move: Move;
  try {
    move = chess.move({
      from: payload.from,
      to: payload.to,
      promotion: payload.promotion ?? 'q',
    });
  } catch {
    return { state, error: 'Nước đi không hợp lệ theo luật FIDE.' };
  }

  const nextHistory: ChessMoveRecord[] = [
    ...state.history,
    {
      san: move.san,
      from: move.from,
      to: move.to,
      color: move.color,
      piece: move.piece,
      captured: move.captured,
      promotion: move.promotion,
    },
  ];

  return {
    state: buildChessState(
      chess,
      nextHistory,
      { from: move.from, to: move.to },
      null,
      null
    ),
  };
}

export function resignChessGame(state: ChessGameState, seatIndex: number): ChessGameState {
  if (state.winnerSeat !== null) return state;
  return {
    ...state,
    resignedBySeat: seatIndex,
    winnerSeat: seatIndex === 0 ? 1 : 0,
    drawOfferBySeat: null,
  };
}

export function offerOrAcceptChessDraw(
  state: ChessGameState,
  seatIndex: number,
  accept: boolean
): ChessGameState {
  if (state.winnerSeat !== null) return state;
  if (accept && state.drawOfferBySeat !== null && state.drawOfferBySeat !== seatIndex) {
    return {
      ...state,
      isDraw: true,
      drawReason: 'Hai bên đồng ý hòa cờ',
      winnerSeat: -1,
      drawOfferBySeat: null,
    };
  }
  if (!accept) {
    if (state.drawOfferBySeat !== null && state.drawOfferBySeat !== seatIndex) {
      return { ...state, drawOfferBySeat: null };
    }
    return { ...state, drawOfferBySeat: seatIndex };
  }
  return state;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 25, 25, 10, 5, 5,
  0, 0, 0, 20, 20, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

function evaluateChessBoard(chess: Chess, aiColor: Color): number {
  if (chess.isCheckmate()) {
    return chess.turn() === aiColor ? -99999 : 99999;
  }
  if (chess.isDraw()) return 0;

  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      let val = PIECE_VALUES[sq.type];
      const idx = sq.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      if (sq.type === 'p') val += PAWN_PST[idx];
      else if (sq.type === 'n') val += KNIGHT_PST[idx];
      score += sq.color === aiColor ? val : -val;
    }
  }
  return score;
}

function alphaBetaChess(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  aiColor: Color
): number {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateChessBoard(chess, aiColor);
  }
  const moves = chess.moves({ verbose: true });
  // Order captures first for better pruning
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  if (maximizing) {
    let value = -Infinity;
    for (const m of moves) {
      chess.move(m);
      value = Math.max(value, alphaBetaChess(chess, depth - 1, alpha, beta, false, aiColor));
      chess.undo();
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const m of moves) {
      chess.move(m);
      value = Math.min(value, alphaBetaChess(chess, depth - 1, alpha, beta, true, aiColor));
      chess.undo();
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return value;
  }
}

export function pickChessAIMove(
  state: ChessGameState,
  aiSeatIndex: number,
  difficulty: AIDifficulty
): { from: string; to: string; promotion?: 'q' | 'r' | 'b' | 'n' } | null {
  const chess = reconstructChessInstance(state);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    const pick = moves[Math.floor(Math.random() * moves.length)];
    return {
      from: pick.from,
      to: pick.to,
      promotion: (pick.promotion as 'q' | 'r' | 'b' | 'n' | undefined) ?? undefined,
    };
  }

  const aiColor: Color = aiSeatIndex === 0 ? 'w' : 'b';
  const depth = difficulty === 'hard' ? 2 : 1;

  let bestScore = -Infinity;
  let bestMoves: Move[] = [];
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  for (const m of moves) {
    chess.move(m);
    const score = alphaBetaChess(chess, depth, -Infinity, Infinity, false, aiColor);
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }

  const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
  return {
    from: chosen.from,
    to: chosen.to,
    promotion: (chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined) ?? undefined,
  };
}
