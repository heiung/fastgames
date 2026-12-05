import type { CSSProperties } from 'react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square, type PieceSymbol, type Color } from 'chess.js';
import { Box, Flag, Grid2X2, Handshake, History, RotateCcw, Trophy, X } from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import type { ChessGameState } from '@shared/games/chess';
import {
  playCaptureSfx,
  playCheckAlertSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

const Chess3DCanvas = lazy(() =>
  import('./Chess3DCanvas').then((m) => ({ default: m.Chess3DCanvas }))
);

interface Props {
  room: PublicRoomState;
  mySeatIndex: number;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const BLACK_PIECE_UNICODE: Record<PieceSymbol, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

const WHITE_PIECE_UNICODE: Record<PieceSymbol, string> = {
  k: '♔',
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
};

function ChessPieceSVG({ type, color }: { type: PieceSymbol; color: Color }) {
  const fill = color === 'w' ? '#FFFDF7' : '#1E293B';
  const stroke = color === 'w' ? '#1E293B' : '#F8FAFC';
  const detail = color === 'w' ? '#475569' : '#94A3B8';

  return (
    <svg viewBox="0 0 45 45" className="w-[82%] h-[82%] drop-shadow-md select-none" aria-hidden="true">
      {type === 'p' && (
        <path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {type === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
        </g>
      )}
      {type === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          <circle cx="15" cy="15.5" r="1" fill={detail} />
        </g>
      )}
      {type === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" stroke={detail} fill="none" />
        </g>
      )}
      {type === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinejoin="round">
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="14" cy="9" r="2.5" />
          <circle cx="22.5" cy="8" r="2.5" />
          <circle cx="31" cy="9" r="2.5" />
          <circle cx="39" cy="12" r="2.5" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
        </g>
      )}
      {type === 'k' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" stroke={detail} fill="none" />
        </g>
      )}
    </svg>
  );
}

export function Chess2DView({ room, mySeatIndex, onAction, onRematch }: Props) {
  const st = room.gameState as ChessGameState;
  const chess = useMemo(() => new Chess(st.fen), [st.fen]);
  const [selectedSq, setSelectedSq] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [historyOpen, setHistoryOpen] = useState(false);
  const prevLenRef = useRef(st.history.length);
  const prevWinnerRef = useRef<number | null>(st.winnerSeat);
  const handleWebglFallback = useCallback(() => setViewMode('2d'), []);

  useEffect(() => {
    const winnerJustSet = st.winnerSeat !== null && prevWinnerRef.current === null;
    const moveJustHappened = st.history.length > prevLenRef.current;

    if (winnerJustSet) {
      if (mySeatIndex >= 0 && st.winnerSeat === mySeatIndex) {
        playWinSfx();
      } else if (st.winnerSeat !== -1) {
        playLoseSfx();
      } else {
        playMoveSfx();
      }
    } else if (moveJustHappened) {
      const lastRecord = st.history[st.history.length - 1];
      if (lastRecord?.captured) {
        playCaptureSfx(lastRecord.captured === 'q' || lastRecord.captured === 'r');
      } else if (!st.inCheck) {
        playMoveSfx();
      }
      if (st.inCheck) {
        if (lastRecord?.captured) {
          window.setTimeout(() => playCheckAlertSfx(), 90);
        } else {
          playCheckAlertSfx();
        }
      }
    }

    prevLenRef.current = st.history.length;
    prevWinnerRef.current = st.winnerSeat;
    setSelectedSq(null);
  }, [st.history, st.inCheck, st.winnerSeat, mySeatIndex]);

  const myColor: Color = mySeatIndex === 1 ? 'b' : 'w';
  const isMyTurn = st.winnerSeat === null && st.turn === myColor;
  const flipped = mySeatIndex === 1;

  const legalMovesFromSelected = useMemo(() => {
    if (!selectedSq || !isMyTurn) return [];
    return chess.moves({ square: selectedSq, verbose: true });
  }, [chess, isMyTurn, selectedSq]);

  const legalTargets = useMemo(() => {
    const map = new Map<string, typeof legalMovesFromSelected>();
    for (const m of legalMovesFromSelected) {
      const list = map.get(m.to) ?? [];
      list.push(m);
      map.set(m.to, list);
    }
    return map;
  }, [legalMovesFromSelected]);

  const legalTargetKeys = useMemo(() => new Set(legalTargets.keys()), [legalTargets]);

  const handleSquareClick = (sq: Square) => {
    if (st.winnerSeat !== null || !isMyTurn) return;

    const matchingMoves = legalTargets.get(sq);
    if (selectedSq && matchingMoves && matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.promotion)) {
        setPendingPromo({ from: selectedSq, to: sq });
        return;
      }
      onAction({ from: selectedSq, to: sq });
      setSelectedSq(null);
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === myColor) {
      setSelectedSq(selectedSq === sq ? null : sq);
    } else {
      setSelectedSq(null);
    }
  };

  const displayRanks = useMemo(() => (flipped ? [...RANKS].reverse() : RANKS), [flipped]);
  const displayFiles = useMemo(() => (flipped ? [...FILES].reverse() : FILES), [flipped]);
  const seat0 = room.seats[0];
  const seat1 = room.seats[1];

  // Compute smooth 2D glide vectors for the last moved piece (plus castled Rook if King moved 2 files)
  const glideOffsets = useMemo(() => {
    const map = new Map<string, { fromX: string; fromY: string }>();
    if (!st.lastMove || st.history.length === 0) return map;

    const addGlide = (fromSq: string, toSq: string) => {
      const fromCol = displayFiles.indexOf(fromSq[0]);
      const fromRow = displayRanks.indexOf(fromSq[1]);
      const toCol = displayFiles.indexOf(toSq[0]);
      const toRow = displayRanks.indexOf(toSq[1]);
      if (fromCol < 0 || fromRow < 0 || toCol < 0 || toRow < 0) return;
      map.set(toSq, {
        fromX: `${(fromCol - toCol) * 100}%`,
        fromY: `${(fromRow - toRow) * 100}%`,
      });
    };

    addGlide(st.lastMove.from, st.lastMove.to);

    const lastRecord = st.history[st.history.length - 1];
    const movedPiece = lastRecord?.piece ?? chess.get(st.lastMove.to as Square)?.type;
    if (movedPiece === 'k') {
      const fromF = FILES.indexOf(st.lastMove.from[0]);
      const toF = FILES.indexOf(st.lastMove.to[0]);
      if (Math.abs(fromF - toF) === 2) {
        const rank = st.lastMove.from[1];
        const rookFrom = `${toF > fromF ? 'h' : 'a'}${rank}`;
        const rookTo = `${toF > fromF ? 'f' : 'd'}${rank}`;
        addGlide(rookFrom, rookTo);
      }
    }

    return map;
  }, [chess, displayFiles, displayRanks, st.history, st.lastMove]);

  const capturedSummary = useMemo(() => {
    const sortDesc = (arr: PieceSymbol[]) =>
      [...arr].sort((a, b) => PIECE_VALUES[b] - PIECE_VALUES[a]);
    const whiteCaptured = sortDesc(st.capturedByWhite);
    const blackCaptured = sortDesc(st.capturedByBlack);
    const whitePts = whiteCaptured.reduce((acc, p) => acc + PIECE_VALUES[p], 0);
    const blackPts = blackCaptured.reduce((acc, p) => acc + PIECE_VALUES[p], 0);
    return {
      whiteSymbols: whiteCaptured.map((p) => BLACK_PIECE_UNICODE[p]).join(''),
      blackSymbols: blackCaptured.map((p) => WHITE_PIECE_UNICODE[p]).join(''),
      whiteDiff: whitePts - blackPts,
      blackDiff: blackPts - whitePts,
    };
  }, [st.capturedByWhite, st.capturedByBlack]);

  return (
    <div className="relative h-[470px] sm:h-[620px] w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#0E1626] shadow-xl">
      {/* FULL-SCREEN INTERACTIVE BOARD (3D Staunton OR 2D Classic) */}
      {viewMode === '3d' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0E1626] text-xs text-white">
              Đang khởi tạo bàn Cờ Vua 3D Staunton...
            </div>
          }
        >
          <Chess3DCanvas
            fen={st.fen}
            flipped={flipped}
            selectedSq={selectedSq}
            legalTargets={legalTargetKeys}
            lastMove={st.lastMove}
            inCheck={st.inCheck}
            turn={st.turn}
            onSquareClick={handleSquareClick}
            onWebglError={handleWebglFallback}
          />
        </Suspense>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#141B2D] p-3 pt-16 pb-14">
          <div className="h-full max-h-[480px] aspect-square max-w-full border-[6px] border-[#4B2613] bg-[#3B1D0E] p-1.5 sm:p-2 rounded-xl shadow-2xl">
            <div className="h-full w-full rounded-md overflow-hidden ring-1 ring-[#D97706]/45 grid grid-cols-8 grid-rows-8">
              {displayRanks.map((rank, rIdx) =>
                displayFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}` as Square;
                  const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
                  const piece = chess.get(sq);
                  const isSelected = selectedSq === sq;
                  const isLast = st.lastMove?.from === sq || st.lastMove?.to === sq;
                  const isTarget = legalTargets.has(sq);
                  const isKingInCheck = st.inCheck && piece?.type === 'k' && piece.color === st.turn;
                  const glide = glideOffsets.get(sq);

                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleSquareClick(sq)}
                      aria-label={`Ô ${sq}${piece ? ` có quân ${piece.type}` : ''}`}
                      className={`relative flex items-center justify-center transition-colors cursor-pointer ${
                        isKingInCheck
                          ? 'bg-[#DC2626] animate-pulse ring-2 ring-inset ring-red-300'
                          : isSelected
                          ? 'bg-[#FDE047]'
                          : isLast
                          ? isLight
                            ? 'bg-[#FDE68A]'
                            : 'bg-[#D97706]'
                          : isLight
                          ? 'bg-[#F2DEC0]'
                          : 'bg-[#9E6B43]'
                      }`}
                    >
                      {fIdx === 0 && (
                        <span
                          className={`pointer-events-none absolute left-1 top-0.5 text-[10px] font-extrabold leading-none ${
                            isKingInCheck
                              ? 'text-red-100'
                              : isLight
                              ? 'text-[#7A4E2D]'
                              : 'text-[#F2DEC0]'
                          }`}
                        >
                          {rank}
                        </span>
                      )}
                      {rIdx === 7 && (
                        <span
                          className={`pointer-events-none absolute right-1 bottom-0.5 text-[10px] font-extrabold leading-none ${
                            isKingInCheck
                              ? 'text-red-100'
                              : isLight
                              ? 'text-[#7A4E2D]'
                              : 'text-[#F2DEC0]'
                          }`}
                        >
                          {file}
                        </span>
                      )}
                      {piece && (
                        <div
                          key={glide ? `${sq}-${st.history.length}` : sq}
                          style={
                            glide
                              ? ({
                                  '--from-x': glide.fromX,
                                  '--from-y': glide.fromY,
                                } as CSSProperties)
                              : undefined
                          }
                          className={`flex h-full w-full items-center justify-center ${
                            glide ? 'relative z-10 animate-fg-piece-glide' : ''
                          }`}
                        >
                          <ChessPieceSVG type={piece.type} color={piece.color} />
                        </div>
                      )}
                      {isTarget && !piece && (
                        <span className="h-3.5 w-3.5 rounded-full bg-emerald-600/85 ring-2 ring-white animate-fg-pop" />
                      )}
                      {isTarget && piece && (
                        <span className="absolute inset-1 rounded-full border-[3px] border-[#DC2626] pointer-events-none animate-pulse" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TOP IN-SCREEN HUD (Single flex-wrap bar so narrow 360px mobile never overlaps) */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 sm:inset-x-3 sm:top-3 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-xl border px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-md ${
              st.turn === 'w'
                ? 'border-white/30 bg-white/95 text-[#171717]'
                : 'border-white/15 bg-black/80 text-white'
            }`}
          >
            Lượt: {st.turn === 'w' ? `Trắng (${seat0?.name})` : `Đen (${seat1?.name})`}
          </span>
          {st.inCheck && st.winnerSeat === null && (
            <span className="inline-flex items-center rounded-xl bg-[#DC2626] px-2.5 py-1.5 text-[11px] font-extrabold text-white shadow-md animate-pulse">
              Chiếu!
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-white/15 bg-black/75 p-0.5 backdrop-blur-md">
            <button
              type="button"
              aria-label="Xem bàn Cờ Vua 3D"
              onClick={() => setViewMode('3d')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '3d' ? 'bg-[#DC2626] text-white' : 'text-neutral-300 hover:text-white'
              }`}
            >
              <Box className="h-3 w-3" />
              3D
            </button>
            <button
              type="button"
              aria-label="Xem bàn Cờ Vua 2D"
              onClick={() => setViewMode('2d')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d' ? 'bg-[#DC2626] text-white' : 'text-neutral-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3 w-3" />
              2D
            </button>
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            aria-label="Xem biên bản nước đi"
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md cursor-pointer ${
              historyOpen
                ? 'border-[#DC2626] bg-[#DC2626] text-white'
                : 'border-white/15 bg-black/75 text-white hover:bg-black/90'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>{st.history.length}</span>
          </button>

          {st.winnerSeat === null && room.mode === 'friends' && (
            <button
              type="button"
              onClick={() => onAction({ type: 'DRAW_OFFER', accept: false })}
              aria-label="Cầu hòa"
              title="Cầu hòa"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
            >
              <Handshake className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden md:inline">Hòa</span>
            </button>
          )}

          {st.winnerSeat === null && (
            <button
              type="button"
              onClick={() => onAction({ type: 'RESIGN' })}
              aria-label="Xin thua"
              title="Xin thua"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-red-500/40 bg-red-950/80 px-2.5 py-1 text-[11px] font-bold text-red-200 hover:bg-red-900 backdrop-blur-md cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Xin thua</span>
            </button>
          )}
        </div>
      </div>

      {/* IN-SCREEN COLLAPSIBLE MOVE HISTORY & CAPTURED DRAWER */}
      {historyOpen && (
        <div className="absolute right-2.5 top-14 sm:right-3 sm:top-14 z-20 w-[calc(100%-20px)] max-w-[280px] rounded-2xl border border-white/20 bg-white/95 p-3 text-[#171717] shadow-2xl backdrop-blur-md animate-fg-scale-in">
          <div className="flex items-center justify-between pb-2 border-b border-neutral-200">
            <span className="text-xs font-extrabold">Biên bản ({st.history.length} nước)</span>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              aria-label="Đóng biên bản"
              className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] p-2 text-[11px] flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-[#737373]">
              <span className="shrink-0">Trắng ăn:</span>
              <span className="flex items-center gap-1.5 min-w-0">
                <strong className="text-sm leading-none tracking-tight text-[#171717] truncate">
                  {capturedSummary.whiteSymbols || '—'}
                </strong>
                {capturedSummary.whiteDiff > 0 && (
                  <span className="rounded bg-emerald-100 px-1 py-0.5 font-mono-code text-[10px] font-bold text-emerald-700">
                    +{capturedSummary.whiteDiff}
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[#737373]">
              <span className="shrink-0">Đen ăn:</span>
              <span className="flex items-center gap-1.5 min-w-0">
                <strong className="text-sm leading-none tracking-tight text-[#DC2626] truncate">
                  {capturedSummary.blackSymbols || '—'}
                </strong>
                {capturedSummary.blackDiff > 0 && (
                  <span className="rounded bg-red-100 px-1 py-0.5 font-mono-code text-[10px] font-bold text-[#B91C1C]">
                    +{capturedSummary.blackDiff}
                  </span>
                )}
              </span>
            </div>
          </div>
          <div className="mt-2 max-h-[190px] overflow-y-auto grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-mono-code">
            {st.history.length === 0 ? (
              <p className="col-span-2 text-[#737373] font-sans text-[11px]">Chưa có nước đi.</p>
            ) : (
              st.history.map((m, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="text-[#737373] w-5">
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}.` : ''}
                  </span>
                  <span className={m.color === 'w' ? 'font-bold text-[#171717]' : 'font-semibold text-[#DC2626]'}>
                    {m.san}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* IN-SCREEN DRAW OFFER BANNER */}
      {st.drawOfferBySeat !== null && st.drawOfferBySeat !== mySeatIndex && st.winnerSeat === null && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-white/95 px-3 py-2 text-xs text-[#991B1B] shadow-xl">
          <span className="font-bold">Đối thủ đề nghị hòa cờ</span>
          <Button size="sm" variant="primary" className="h-7 px-2.5 text-[11px]" onClick={() => onAction({ type: 'DRAW_OFFER', accept: true })}>
            Đồng ý
          </Button>
          <Button size="sm" variant="outline" className="h-7 px-2.5 text-[11px]" onClick={() => onAction({ type: 'DRAW_OFFER', accept: false })}>
            Từ chối
          </Button>
        </div>
      )}

      {/* IN-SCREEN PAWN PROMOTION OVERLAY */}
      {pendingPromo && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs rounded-2xl border border-white/20 bg-white p-4 shadow-2xl animate-fg-scale-in">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-[#171717]">Chọn quân Phong cấp</span>
              <button
                type="button"
                onClick={() => setPendingPromo(null)}
                aria-label="Hủy phong cấp"
                className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    onAction({ ...pendingPromo, promotion: promo });
                    setPendingPromo(null);
                    setSelectedSq(null);
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-2 hover:border-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <div className="w-9 h-9 flex items-center justify-center">
                    <ChessPieceSVG type={promo} color={myColor} />
                  </div>
                  <span className="text-[11px] font-bold text-[#171717]">
                    {promo === 'q' ? 'Hậu' : promo === 'r' ? 'Xe' : promo === 'b' ? 'Tượng' : 'Mã'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* IN-SCREEN GAME OVER BANNER */}
      {st.winnerSeat !== null && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-[#DC2626] bg-white/95 px-4 py-3 text-[#171717] shadow-2xl animate-fg-scale-in">
          <Trophy className="h-5 w-5 text-[#DC2626] shrink-0" />
          <div className="text-xs">
            <p className="font-extrabold">
              {st.winnerSeat === -1
                ? st.drawReason ?? 'Hòa cờ!'
                : `${st.winnerSeat === 0 ? seat0?.name : seat1?.name} chiến thắng!`}
            </p>
            {(st.isCheckmate || st.resignedBySeat !== null) && (
              <p className="text-[11px] text-[#B91C1C]">
                {st.isCheckmate ? 'Chiếu bí (Checkmate)!' : 'Đối thủ đã xin thua.'}
              </p>
            )}
          </div>
          <Button variant="primary" size="sm" onClick={onRematch}>
            <RotateCcw className="h-3.5 w-3.5" />
            Đấu lại
          </Button>
        </div>
      )}

      <VictoryCelebration active={mySeatIndex >= 0 && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
