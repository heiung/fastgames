import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Box, Crosshair, Grid2X2, RotateCcw, Trophy, ZoomIn, ZoomOut } from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import type { TicTacToeState } from '@shared/games/tictactoe';
import { playLoseSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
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

  const myMark = mySeatIndex === 0 ? 'X' : mySeatIndex === 1 ? 'O' : null;

  useEffect(() => {
    if (st.moveCount > prevMoveRef.current) {
      if (st.winner) {
        if (st.winner === 'DRAW') playMoveSfx();
        else if (myMark && st.winner === myMark) playWinSfx();
        else playLoseSfx();
      } else {
        playMoveSfx();
      }
    }
    prevMoveRef.current = st.moveCount;
  }, [st.moveCount, st.winner, myMark]);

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

  const isMyTurn = !st.winner && myMark !== null && st.turn === myMark;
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
        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_35%,#1A2742_0%,#0E1626_75%)] p-4 pt-16 pb-14">
          <div className="relative w-full max-w-[396px] aspect-square rounded-[24px] border-2 border-[#7A4924] bg-gradient-to-br from-[#5A2D14] via-[#401E0C] to-[#261106] p-3.5 sm:p-4 shadow-[0_24px_56px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,220,170,0.22)]">
            {/* Subtle walnut wood-grain sheen & brass corner rivets */}
            <div
              className="pointer-events-none absolute inset-0 rounded-[22px] opacity-25"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(12deg, rgba(255,224,180,0.12) 0px, rgba(255,224,180,0.12) 2px, transparent 2px, transparent 10px)',
              }}
            />
            <span className="pointer-events-none absolute left-2 top-2 h-2 w-2 rounded-full bg-gradient-to-br from-amber-200 to-amber-600 shadow-xs" />
            <span className="pointer-events-none absolute right-2 top-2 h-2 w-2 rounded-full bg-gradient-to-br from-amber-200 to-amber-600 shadow-xs" />
            <span className="pointer-events-none absolute left-2 bottom-2 h-2 w-2 rounded-full bg-gradient-to-br from-amber-200 to-amber-600 shadow-xs" />
            <span className="pointer-events-none absolute right-2 bottom-2 h-2 w-2 rounded-full bg-gradient-to-br from-amber-200 to-amber-600 shadow-xs" />

            <div className="relative grid h-full w-full grid-cols-3 grid-rows-3 gap-2.5 sm:gap-3 rounded-2xl bg-[#2E1508]/90 p-2 shadow-[inset_0_3px_10px_rgba(0,0,0,0.65)]">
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
                    className={`group relative flex items-center justify-center rounded-xl border transition-all duration-150 ${
                      isWinCell
                        ? 'border-emerald-400 bg-gradient-to-br from-[#D1FAE5] via-[#A7F3D0] to-[#6EE7B7] shadow-[inset_0_2px_6px_rgba(6,95,70,0.22),0_0_18px_rgba(16,185,129,0.45)]'
                        : isLast
                        ? 'border-amber-400 bg-gradient-to-br from-[#FFF4D6] via-[#F5DFB0] to-[#E6C58D] ring-2 ring-amber-400/80 shadow-[inset_0_2px_7px_rgba(74,37,17,0.24)]'
                        : 'border-[#9F6F3D]/70 bg-gradient-to-br from-[#F4E1BE] via-[#E9CCA0] to-[#D9B47E] shadow-[inset_0_3px_8px_rgba(68,34,12,0.28)]'
                    } ${
                      clickable
                        ? 'hover:border-amber-300 hover:from-[#FFF5DC] hover:to-[#E8C996] cursor-pointer active:scale-95'
                        : 'cursor-default'
                    }`}
                  >
                    {/* Faint ghost hover preview on playable empty cells */}
                    {clickable && myMark === 'X' && (
                      <svg
                        viewBox="0 0 64 64"
                        className="pointer-events-none w-12 h-12 sm:w-14 sm:h-14 text-[#DC2626] opacity-0 group-hover:opacity-25 transition-opacity duration-150"
                        aria-hidden="true"
                      >
                        <path
                          d="M16 16 L48 48 M48 16 L16 48"
                          stroke="currentColor"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    {clickable && myMark === 'O' && (
                      <svg
                        viewBox="0 0 64 64"
                        className="pointer-events-none w-12 h-12 sm:w-14 sm:h-14 text-[#2563EB] opacity-0 group-hover:opacity-25 transition-opacity duration-150"
                        aria-hidden="true"
                      >
                        <circle
                          cx="32"
                          cy="32"
                          r="17"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="7"
                        />
                      </svg>
                    )}
                    {cell === 'X' && (
                      <svg
                        viewBox="0 0 64 64"
                        className={`w-14 h-14 sm:w-16 sm:h-16 text-[#DC2626] drop-shadow-[0_3px_4px_rgba(68,18,12,0.35)] ${
                          isLast ? 'animate-fg-pop' : ''
                        }`}
                        aria-hidden="true"
                      >
                        <path
                          d="M16 16 L48 48 M48 16 L16 48"
                          stroke="currentColor"
                          strokeWidth="8"
                          strokeLinecap="round"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                        <path
                          d="M16 16 L48 48 M48 16 L16 48"
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    {cell === 'O' && (
                      <svg
                        viewBox="0 0 64 64"
                        className={`w-14 h-14 sm:w-16 sm:h-16 text-[#2563EB] drop-shadow-[0_3px_4px_rgba(15,23,66,0.35)] ${
                          isLast ? 'animate-fg-pop' : ''
                        }`}
                        aria-hidden="true"
                      >
                        <circle
                          cx="32"
                          cy="32"
                          r="17"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="8"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="17"
                          fill="none"
                          stroke="rgba(255,255,255,0.28)"
                          strokeWidth="2"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}

              {/* Animated Glowing Emerald Winning Strike Beam */}
              {st.winLine && st.winLine.length >= 2 && (() => {
                const sIdx = st.winLine[0];
                const eIdx = st.winLine[st.winLine.length - 1];
                const x1 = (sIdx % 3) * 100 + 50;
                const y1 = Math.floor(sIdx / 3) * 100 + 50;
                const x2 = (eIdx % 3) * 100 + 50;
                const y2 = Math.floor(eIdx / 3) * 100 + 50;
                return (
                  <svg
                    viewBox="0 0 300 300"
                    className="pointer-events-none absolute inset-2 h-[calc(100%-16px)] w-[calc(100%-16px)] z-10"
                    aria-hidden="true"
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="rgba(16,185,129,0.45)"
                      strokeWidth="18"
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#10B981"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray="420"
                      className="animate-fg-stroke"
                    />
                  </svg>
                );
              })()}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_30%,#1A2742_0%,#0E1626_80%)] p-2.5 pt-14 pb-12">
          <div
            ref={viewportRef}
            className="h-full max-w-full overflow-auto rounded-xl border-4 border-[#4A2511] bg-[#EED6A5] shadow-[inset_0_2px_10px_rgba(58,28,10,0.32),0_18px_40px_rgba(0,0,0,0.5)]"
            style={{ width: `${25 * cellPx + 8}px` }}
            aria-label="Bàn Cờ Ca-rô 25×25"
          >
            <div
              className="relative grid select-none"
              style={{
                gridTemplateColumns: `repeat(25, ${cellPx}px)`,
                gridTemplateRows: `repeat(25, ${cellPx}px)`,
                width: `${25 * cellPx}px`,
                height: `${25 * cellPx}px`,
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(139,90,43,0.06) 0px, rgba(139,90,43,0.06) 3px, rgba(255,250,235,0.04) 3px, rgba(255,250,235,0.04) 11px)',
              }}
            >
              {st.board.map((cell, idx) => {
                const r = Math.floor(idx / 25);
                const c = idx % 25;
                const isWinCell = winSet?.has(idx) ?? false;
                const isLast = st.lastMoveIndex === idx;
                const isCenter = r === 12 && c === 12;
                const isHoshi =
                  (r === 4 || r === 12 || r === 20) && (c === 4 || c === 12 || c === 20);
                const clickable = !st.winner && isMyTurn && cell === null;

                return (
                  <button
                    key={idx}
                    type="button"
                    data-cell={idx}
                    disabled={!clickable}
                    onClick={() => onAction({ cellIndex: idx })}
                    aria-label={`Hàng ${r + 1} Cột ${c + 1}${cell ? ` (${cell})` : ''}`}
                    className={`relative flex items-center justify-center border-r border-b border-[#5C3A1E]/40 transition-colors ${
                      isWinCell
                        ? 'bg-emerald-200/80 ring-2 ring-inset ring-emerald-500 z-10'
                        : isLast
                        ? 'bg-amber-200/75 ring-2 ring-inset ring-amber-500 z-10'
                        : clickable
                        ? 'bg-transparent hover:bg-amber-100/60 cursor-pointer'
                        : 'bg-transparent cursor-default'
                    }`}
                  >
                    {isHoshi && !cell && (
                      <span
                        className={`rounded-full bg-[#4A2511] ${isCenter ? 'h-2 w-2' : 'h-1.5 w-1.5 opacity-80'}`}
                        aria-hidden="true"
                      />
                    )}
                    {cell === 'X' && (
                      <svg
                        viewBox="0 0 24 24"
                        className={`w-[74%] h-[74%] text-[#DC2626] drop-shadow-[0_1px_1px_rgba(68,18,12,0.3)] ${
                          isLast ? 'animate-fg-pop' : ''
                        }`}
                        aria-hidden="true"
                      >
                        <path
                          d="M5 5 L19 19 M19 5 L5 19"
                          stroke="currentColor"
                          strokeWidth="3.3"
                          strokeLinecap="round"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                      </svg>
                    )}
                    {cell === 'O' && (
                      <svg
                        viewBox="0 0 24 24"
                        className={`w-[74%] h-[74%] text-[#2563EB] drop-shadow-[0_1px_1px_rgba(15,23,66,0.3)] ${
                          isLast ? 'animate-fg-pop' : ''
                        }`}
                        aria-hidden="true"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="7"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.2"
                          className={isLast ? 'animate-fg-stroke' : ''}
                        />
                      </svg>
                    )}
                  </button>
                );
              })}

              {/* Animated Glowing Emerald Winning Strike Beam on 25x25 */}
              {st.winLine && st.winLine.length >= 2 && (() => {
                const sIdx = st.winLine[0];
                const eIdx = st.winLine[st.winLine.length - 1];
                const x1 = (sIdx % 25 + 0.5) * cellPx;
                const y1 = (Math.floor(sIdx / 25) + 0.5) * cellPx;
                const x2 = (eIdx % 25 + 0.5) * cellPx;
                const y2 = (Math.floor(eIdx / 25) + 0.5) * cellPx;
                return (
                  <svg
                    className="pointer-events-none absolute inset-0 z-20"
                    width={25 * cellPx}
                    height={25 * cellPx}
                    aria-hidden="true"
                  >
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="rgba(16,185,129,0.45)"
                      strokeWidth={Math.max(8, cellPx * 0.34)}
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#10B981"
                      strokeWidth={Math.max(4, cellPx * 0.16)}
                      strokeLinecap="round"
                      className="animate-fg-stroke"
                    />
                  </svg>
                );
              })()}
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

      <VictoryCelebration active={Boolean(myMark && st.winner === myMark)} />
    </div>
  );
}
