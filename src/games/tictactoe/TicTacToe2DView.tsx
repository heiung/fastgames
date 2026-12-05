import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Box, Crosshair, Grid2X2, RotateCcw, Trophy, ZoomIn, ZoomOut } from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import type { TicTacToeState } from '@shared/games/tictactoe';
import { playMoveSfx, playWinSfx } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

const TicTacToe3DCanvas = lazy(() =>
  import('./TicTacToe3DCanvas').then((m) => ({ default: m.TicTacToe3DCanvas }))
);

interface Props {
  room: PublicRoomState;
  mySeatIndex: number;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

const ZOOM_CELL_SIZES = [22, 28, 36] as const;

export function TicTacToe2DView({ room, mySeatIndex, onAction, onRematch }: Props) {
  const st = room.gameState as TicTacToeState;
  const boardSize = st.boardSize ?? (st.board.length === 625 ? 25 : 3);
  const winLength = st.winLength ?? (boardSize === 25 ? 5 : 3);
  const isCaro25 = boardSize === 25;

  const prevMoveRef = useRef(st.moveCount);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoomIdx, setZoomIdx] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const cellPx = ZOOM_CELL_SIZES[zoomIdx];
  const handleWebglFallback = useCallback(() => setViewMode('2d'), []);

  useEffect(() => {
    if (st.moveCount > prevMoveRef.current) {
      if (st.winner) playWinSfx();
      else playMoveSfx();
    }
    prevMoveRef.current = st.moveCount;
  }, [st.moveCount, st.winner]);

  const scrollToCell = useCallback(
    (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
      const vp = viewportRef.current;
      if (!vp) return;
      const r = Math.floor(targetIdx / 25);
      const c = targetIdx % 25;
      const targetX = c * cellPx + cellPx / 2 - vp.clientWidth / 2;
      const targetY = r * cellPx + cellPx / 2 - vp.clientHeight / 2;
      vp.scrollTo({
        left: Math.max(0, targetX),
        top: Math.max(0, targetY),
        behavior,
      });
    },
    [cellPx]
  );

  useEffect(() => {
    if (!isCaro25 || viewMode !== '2d' || st.moveCount !== 0) return;
    const raf = window.requestAnimationFrame(() => {
      scrollToCell(12 * 25 + 12, 'auto');
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isCaro25, viewMode, st.moveCount, scrollToCell]);

  const myMark = mySeatIndex === 0 ? 'X' : 'O';
  const isMyTurn = !st.winner && st.turn === myMark;
  const isHost = mySeatIndex === 0;
  const seat0 = room.seats[0];
  const seat1 = room.seats[1];

  const winnerName =
    st.winner === 'X'
      ? seat0?.name ?? 'X'
      : st.winner === 'O'
      ? seat1?.name ?? 'O'
      : null;

  const winSet = st.winLine ? new Set(st.winLine) : null;

  return (
    <div className="relative h-[470px] sm:h-[600px] w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#0E1626] shadow-xl">
      {/* FULL-SCREEN INTERACTIVE BOARD (3D Wooden Tabletop OR Classic 2D Grid) */}
      {viewMode === '3d' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0E1626] text-xs text-white">
              Đang khởi tạo bàn Cờ Ca-rô 3D...
            </div>
          }
        >
          <TicTacToe3DCanvas
            board={st.board}
            boardSize={boardSize}
            winLine={st.winLine}
            lastMoveIndex={st.lastMoveIndex}
            canInteract={!st.winner && isMyTurn}
            onCellClick={(idx) => void onAction({ cellIndex: idx })}
            onWebglError={handleWebglFallback}
          />
        </Suspense>
      ) : !isCaro25 ? (
        <div className="flex h-full w-full items-center justify-center bg-[#141B2D] p-4 pt-16 pb-14">
          <div className="w-full max-w-[380px] aspect-square grid grid-cols-3 grid-rows-3 gap-3 p-3 rounded-2xl bg-[#F5F5F5] border border-[#E5E5E5] shadow-2xl">
            {st.board.map((cell, idx) => {
              const isWinCell = winSet?.has(idx) ?? false;
              const isLast = st.lastMoveIndex === idx;
              const clickable = !st.winner && isMyTurn && cell === null;
              return (
                <button
                  key={idx}
                  type="button"
                  data-cell={idx}
                  disabled={!clickable}
                  onClick={() => onAction({ cellIndex: idx })}
                  aria-label={`Ô ${idx + 1}${cell ? ` (${cell})` : ' trống'}`}
                  className={`relative flex items-center justify-center rounded-xl border transition-all duration-150 ${
                    isWinCell
                      ? 'border-2 border-emerald-500 bg-emerald-50'
                      : isLast
                      ? 'border-[#DC2626] bg-white'
                      : 'border-[#E5E5E5] bg-white'
                  } ${
                    clickable
                      ? 'hover:border-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer active:scale-95'
                      : 'cursor-default'
                  }`}
                >
                  {cell === 'X' && (
                    <svg
                      viewBox="0 0 64 64"
                      className={`w-14 h-14 text-[#DC2626] ${isLast ? 'animate-fg-pop' : ''}`}
                      aria-hidden="true"
                    >
                      <path
                        d="M16 16 L48 48 M48 16 L16 48"
                        stroke="currentColor"
                        strokeWidth="7"
                        strokeLinecap="round"
                        className={isLast ? 'animate-fg-stroke' : ''}
                      />
                    </svg>
                  )}
                  {cell === 'O' && (
                    <svg
                      viewBox="0 0 64 64"
                      className={`w-14 h-14 text-[#2563EB] ${isLast ? 'animate-fg-pop' : ''}`}
                      aria-hidden="true"
                    >
                      <circle
                        cx="32"
                        cy="32"
                        r="17"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="7"
                        className={isLast ? 'animate-fg-stroke' : ''}
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="h-full w-full bg-[#141B2D] p-2.5 pt-14 pb-12">
          <div
            ref={viewportRef}
            className="h-full w-full overflow-auto rounded-xl border-2 border-[#D4D4D8] bg-[#FFFDF9] shadow-inner"
            aria-label="Bàn Cờ Ca-rô 25×25"
          >
            <div
              className="grid select-none"
              style={{
                gridTemplateColumns: `repeat(25, ${cellPx}px)`,
                gridTemplateRows: `repeat(25, ${cellPx}px)`,
                width: `${25 * cellPx}px`,
                height: `${25 * cellPx}px`,
              }}
            >
              {st.board.map((cell, idx) => {
                const r = Math.floor(idx / 25);
                const c = idx % 25;
                const isWinCell = winSet?.has(idx) ?? false;
                const isLast = st.lastMoveIndex === idx;
                const isCenter = r === 12 && c === 12;
                const clickable = !st.winner && isMyTurn && cell === null;

                return (
                  <button
                    key={idx}
                    type="button"
                    data-cell={idx}
                    disabled={!clickable}
                    onClick={() => onAction({ cellIndex: idx })}
                    aria-label={`Hàng ${r + 1} Cột ${c + 1}${cell ? ` (${cell})` : ''}`}
                    className={`relative flex items-center justify-center border-r border-b border-[#E4E4E7] transition-colors ${
                      isWinCell
                        ? 'bg-emerald-100 ring-2 ring-inset ring-emerald-500 z-10'
                        : isLast
                        ? 'bg-[#FEF2F2] ring-2 ring-inset ring-[#DC2626] z-10'
                        : clickable
                        ? 'bg-transparent hover:bg-[#FEF2F2] cursor-pointer'
                        : 'bg-transparent cursor-default'
                    }`}
                  >
                    {isCenter && !cell && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A3A3A3]" aria-hidden="true" />
                    )}
                    {cell === 'X' && (
                      <svg
                        viewBox="0 0 24 24"
                        className={`w-[72%] h-[72%] text-[#DC2626] ${isLast ? 'animate-fg-pop' : ''}`}
                        aria-hidden="true"
                      >
                        <path
                          d="M5 5 L19 19 M19 5 L5 19"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                      </svg>
                    )}
                    {cell === 'O' && (
                      <svg
                        viewBox="0 0 24 24"
                        className={`w-[72%] h-[72%] text-[#2563EB] ${isLast ? 'animate-fg-pop' : ''}`}
                        aria-hidden="true"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TOP IN-SCREEN HUD (Single flex-wrap bar so narrow 360px mobile never overlaps) */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 sm:inset-x-3 sm:top-3 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-xl border border-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md ${
              st.turn === 'X' ? 'bg-[#DC2626]/90' : 'bg-[#2563EB]/90'
            }`}
          >
            Lượt: {st.turn} ({st.turn === 'X' ? seat0?.name : seat1?.name})
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1.5 font-mono-code text-[11px] font-bold text-white backdrop-blur-md">
            <span className="text-red-400">X:{st.scores.X}</span>
            <span className="text-neutral-400">·</span>
            <span className="text-neutral-300">H:{st.scores.DRAW}</span>
            <span className="text-neutral-400">·</span>
            <span className="text-blue-400">O:{st.scores.O}</span>
          </span>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          {isHost && (
            <div className="inline-flex items-center rounded-xl border border-white/15 bg-black/75 p-0.5 backdrop-blur-md">
              {([3, 25] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    if (sz !== boardSize) void onAction({ type: 'SET_BOARD_SIZE', boardSize: sz });
                  }}
                  className={`min-h-[30px] rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                    boardSize === sz ? 'bg-[#DC2626] text-white' : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center rounded-xl border border-white/15 bg-black/75 p-0.5 backdrop-blur-md">
            <button
              type="button"
              aria-label="Xem bàn Cờ Ca-rô 3D"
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
              aria-label="Xem bàn Cờ Ca-rô 2D"
              onClick={() => setViewMode('2d')}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d' ? 'bg-[#DC2626] text-white' : 'text-neutral-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3 w-3" />
              2D
            </button>
          </div>
        </div>
      </div>

      {/* IN-SCREEN 2D 25x25 ZOOM & CENTER CONTROLS */}
      {isCaro25 && viewMode === '2d' && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1 rounded-xl border border-white/15 bg-black/80 p-1 backdrop-blur-md">
          <button
            type="button"
            aria-label="Thu nhỏ bàn cờ"
            disabled={zoomIdx === 0}
            onClick={() => setZoomIdx((z) => Math.max(0, z - 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Phóng to bàn cờ"
            disabled={zoomIdx === ZOOM_CELL_SIZES.length - 1}
            onClick={() => setZoomIdx((z) => Math.min(ZOOM_CELL_SIZES.length - 1, z + 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => scrollToCell(st.lastMoveIndex ?? 12 * 25 + 12, 'smooth')}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-bold text-white hover:bg-white/15 cursor-pointer"
          >
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
            <span>{st.lastMoveIndex !== null ? 'Nước cuối' : 'Giữa bàn'}</span>
          </button>
        </div>
      )}

      {/* IN-SCREEN WINNER BANNER */}
      {st.winner && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-[#DC2626] bg-white/95 px-4 py-3 text-[#171717] shadow-2xl animate-fg-scale-in">
          <Trophy className="h-5 w-5 text-[#DC2626] shrink-0" />
          <div className="text-xs">
            <p className="font-extrabold">
              {st.winner === 'DRAW' ? 'Ván đấu Hòa!' : `${winnerName} (${st.winner}) thắng!`}
            </p>
            <p className="text-[11px] text-[#737373]">
              {boardSize}×{boardSize} ({winLength} quân) · {st.moveCount} nước
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={onRematch}>
            <RotateCcw className="h-3.5 w-3.5" />
            Chơi ván mới
          </Button>
        </div>
      )}

      <VictoryCelebration active={Boolean(st.winner && st.winner !== 'DRAW')} />
    </div>
  );
}
