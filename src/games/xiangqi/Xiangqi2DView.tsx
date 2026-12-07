import type { CSSProperties } from 'react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flag, Grid2X2, Handshake, History, Languages, RotateCcw, Trophy, X } from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import {
  getLegalXiangqiMovesForSquare,
  XIANGQI_LABELS,
  type XiangqiCoord,
  type XiangqiGameState,
} from '@shared/games/xiangqi';
import {
  playCaptureSfx,
  playCheckAlertSfx,
  playLoseSfx,
  playStoneSnapSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

const Xiangqi3DCanvas = lazy(() =>
  import('./Xiangqi3DCanvas').then((m) => ({ default: m.Xiangqi3DCanvas }))
);

const FIDUCIAL_POINTS: [number, number][] = [
  [2, 1], [2, 7], [7, 1], [7, 7],
  [3, 0], [3, 2], [3, 4], [3, 6], [3, 8],
  [6, 0], [6, 2], [6, 4], [6, 6], [6, 8],
];

interface Props {
  room: PublicRoomState;
  mySeatIndex: number;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

export function Xiangqi2DView({ room, mySeatIndex, onAction, onRematch }: Props) {
  const st = room.gameState as XiangqiGameState;
  const [selected, setSelected] = useState<XiangqiCoord | null>(null);
  const [labelMode, setLabelMode] = useState<'hanzi' | 'vi'>('hanzi');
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
        playStoneSnapSfx();
      }
    } else if (moveJustHappened) {
      const lastRecord = st.history[st.history.length - 1];
      const wasCapture = Boolean(lastRecord?.captured);
      if (wasCapture) {
        playCaptureSfx(lastRecord.captured?.type === 'R' || lastRecord.captured?.type === 'C');
      } else if (!st.inCheck) {
        playStoneSnapSfx();
      }
      if (st.inCheck) {
        if (wasCapture) {
          window.setTimeout(() => playCheckAlertSfx(), 90);
        } else {
          playCheckAlertSfx();
        }
      }
    }

    prevLenRef.current = st.history.length;
    prevWinnerRef.current = st.winnerSeat;
    setSelected(null);
  }, [st.history, st.inCheck, st.winnerSeat, mySeatIndex]);

  const myColor = mySeatIndex === 1 ? 'black' : 'red';
  const isMyTurn = st.winnerSeat === null && st.turn === myColor;
  const flipped = mySeatIndex === 1;

  const legalTargets = useMemo(() => {
    if (!selected || !isMyTurn) return [];
    return getLegalXiangqiMovesForSquare(st.board, selected);
  }, [isMyTurn, selected, st.board]);

  const handleIntersectionClick = (r: number, c: number) => {
    if (st.winnerSeat !== null || !isMyTurn) return;

    if (selected && legalTargets.some((t) => t.r === r && t.c === c)) {
      onAction({ from: selected, to: { r, c } });
      setSelected(null);
      return;
    }

    const piece = st.board[r]?.[c];
    if (piece && piece.color === myColor) {
      if (selected && selected.r === r && selected.c === c) setSelected(null);
      else setSelected({ r, c });
    } else {
      setSelected(null);
    }
  };

  const toViewCoords = (r: number, c: number) => {
    const vr = flipped ? 9 - r : r;
    const vc = flipped ? 8 - c : c;
    return { x: 44 + vc * 56, y: 44 + vr * 56 };
  };

  const seat0 = room.seats[0];
  const seat1 = room.seats[1];

  return (
    <div className="relative h-[480px] sm:h-[620px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {/* FULL-SCREEN INTERACTIVE BOARD (3D Rosewood OR 2D Bamboo SVG) */}
      {viewMode === '3d' ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-[#0E1626] text-xs text-white">
              Đang khởi tạo bàn Cờ Tướng 3D...
            </div>
          }
        >
          <Xiangqi3DCanvas
            board={st.board}
            flipped={flipped}
            labelMode={labelMode}
            selected={selected}
            legalTargets={legalTargets}
            lastMove={st.lastMove}
            inCheck={st.inCheck}
            turn={st.turn}
            onIntersectionClick={handleIntersectionClick}
            onWebglError={handleWebglFallback}
          />
        </Suspense>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#141B2D] p-3 pt-20 sm:pt-16 pb-10">
          <svg
            viewBox="0 0 536 592"
            className="h-full max-h-[500px] w-auto max-w-full rounded-2xl border-4 border-[#78350F] bg-[#E8C58E] shadow-2xl select-none"
          >
            <defs>
              <radialGradient id="xqPuckWood" cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#FFFDF5" />
                <stop offset="72%" stopColor="#F5E4BE" />
                <stop offset="100%" stopColor="#DFC18A" />
              </radialGradient>
              <filter id="xqPuckShadow" x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="1.5" dy="2.5" stdDeviation="2.2" floodColor="#2B1204" floodOpacity="0.42" />
              </filter>
              <filter id="xqSelGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="0" stdDeviation="3.2" floodColor="#FACC15" floodOpacity="0.9" />
              </filter>
            </defs>

            {/* File numbers 1-9 along top and bottom margins */}
            {Array.from({ length: 9 }, (_, c) => {
              const x = 44 + c * 56;
              return (
                <g key={`file-num-${c}`} fill="#5C2D0C" fontSize="13" fontWeight="700" opacity="0.82">
                  <text x={x} y="21" textAnchor="middle" fontFamily="ui-monospace, monospace">
                    {c + 1}
                  </text>
                  <text x={x} y="576" textAnchor="middle" fontFamily="ui-monospace, monospace">
                    {9 - c}
                  </text>
                </g>
              );
            })}

            <rect x="34" y="34" width="468" height="524" fill="none" stroke="#5C2D0C" strokeWidth="3" />
            {Array.from({ length: 10 }, (_, i) => {
              const y = 44 + i * 56;
              return <line key={`h-${i}`} x1={44} y1={y} x2={492} y2={y} stroke="#5C2D0C" strokeWidth="1.8" />;
            })}
            {Array.from({ length: 9 }, (_, c) => {
              const x = 44 + c * 56;
              if (c === 0 || c === 8) {
                return <line key={`v-${c}`} x1={x} y1={44} x2={x} y2={548} stroke="#5C2D0C" strokeWidth="1.8" />;
              }
              return (
                <g key={`v-${c}`}>
                  <line x1={x} y1={44} x2={x} y2={268} stroke="#5C2D0C" strokeWidth="1.8" />
                  <line x1={x} y1={324} x2={x} y2={548} stroke="#5C2D0C" strokeWidth="1.8" />
                </g>
              );
            })}
            <line x1={44 + 3 * 56} y1={44} x2={44 + 5 * 56} y2={44 + 2 * 56} stroke="#5C2D0C" strokeWidth="1.8" />
            <line x1={44 + 5 * 56} y1={44} x2={44 + 3 * 56} y2={44 + 2 * 56} stroke="#5C2D0C" strokeWidth="1.8" />
            <line x1={44 + 3 * 56} y1={44 + 7 * 56} x2={44 + 5 * 56} y2={44 + 9 * 56} stroke="#5C2D0C" strokeWidth="1.8" />
            <line x1={44 + 5 * 56} y1={44 + 7 * 56} x2={44 + 3 * 56} y2={44 + 9 * 56} stroke="#5C2D0C" strokeWidth="1.8" />

            {FIDUCIAL_POINTS.map(([fr, fc]) => {
              const cx = 44 + fc * 56;
              const cy = 44 + fr * 56;
              const corners: [number, number][] = [];
              if (fc > 0) corners.push([-1, -1], [-1, 1]);
              if (fc < 8) corners.push([1, -1], [1, 1]);
              return (
                <g key={`fid-${fr}-${fc}`} stroke="#5C2D0C" strokeWidth="1.5" fill="none">
                  {corners.map(([sx, sy], idx) => (
                    <path
                      key={idx}
                      d={`M ${cx + sx * 5} ${cy + sy * 13} L ${cx + sx * 5} ${cy + sy * 5} L ${cx + sx * 13} ${cy + sy * 5}`}
                    />
                  ))}
                </g>
              );
            })}

            <text x="160" y="304" textAnchor="middle" fill="#5C2D0C" fontSize="24" fontWeight="700" opacity="0.78">
              {flipped ? '漢 界' : '楚 河'}
            </text>
            <text x="376" y="304" textAnchor="middle" fill="#5C2D0C" fontSize="24" fontWeight="700" opacity="0.78">
              {flipped ? '楚 河' : '漢 界'}
            </text>

            {st.lastMove &&
              [st.lastMove.from, st.lastMove.to].map((coord, idx) => {
                const { x, y } = toViewCoords(coord.r, coord.c);
                return (
                  <circle
                    key={`lm-${idx}`}
                    cx={x}
                    cy={y}
                    r="24"
                    fill="none"
                    stroke="#D97706"
                    strokeWidth="3"
                    strokeDasharray="6 4"
                  />
                );
              })}

            {(() => {
              const cells: Array<{ r: number; c: number; isLastTo: boolean }> = [];
              for (let r = 0; r < 10; r++) {
                for (let c = 0; c < 9; c++) {
                  const isLastTo =
                    st.lastMove !== null &&
                    st.history.length > 0 &&
                    st.lastMove.to.r === r &&
                    st.lastMove.to.c === c;
                  cells.push({ r, c, isLastTo });
                }
              }
              // Draw last-moved puck on top so it slides cleanly above intervening pieces
              cells.sort((a, b) => Number(a.isLastTo) - Number(b.isLastTo));

              const glideDelta =
                st.lastMove && st.history.length > 0
                  ? (() => {
                      const fromPt = toViewCoords(st.lastMove.from.r, st.lastMove.from.c);
                      const toPt = toViewCoords(st.lastMove.to.r, st.lastMove.to.c);
                      return { dx: fromPt.x - toPt.x, dy: fromPt.y - toPt.y };
                    })()
                  : null;

              return cells.map(({ r, c, isLastTo }) => {
                const piece = st.board[r]?.[c];
                const { x, y } = toViewCoords(r, c);
                const isSel = selected?.r === r && selected?.c === c;
                const isTarget = legalTargets.some((t) => t.r === r && t.c === c);
                const isCheckedGeneral =
                  st.inCheck && piece?.type === 'K' && piece.color === st.turn;

                return (
                  <g
                    key={`${r}-${c}`}
                    onClick={() => handleIntersectionClick(r, c)}
                    style={{ cursor: isMyTurn ? 'pointer' : 'default' }}
                  >
                    <circle cx={x} cy={y} r="25" fill="transparent" />
                    {isCheckedGeneral && (
                      <g className="animate-pulse">
                        <circle
                          cx={x}
                          cy={y}
                          r="28"
                          fill="rgba(220, 38, 38, 0.24)"
                          stroke="#DC2626"
                          strokeWidth="3.5"
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r="24.5"
                          fill="none"
                          stroke="#FCA5A5"
                          strokeWidth="1.5"
                          opacity="0.85"
                        />
                      </g>
                    )}
                    {piece && (
                      <g
                        key={isLastTo ? `${r}-${c}-${st.history.length}` : `${r}-${c}`}
                        className={isLastTo ? 'animate-fg-piece-glide' : ''}
                        style={
                          isLastTo && glideDelta
                            ? ({
                                transformOrigin: `${x}px ${y}px`,
                                '--from-x': `${glideDelta.dx}px`,
                                '--from-y': `${glideDelta.dy}px`,
                              } as CSSProperties)
                            : { transformOrigin: `${x}px ${y}px` }
                        }
                      >
                        {isSel && (
                          <circle
                            cx={x}
                            cy={y}
                            r="25.5"
                            fill="none"
                            stroke="#FACC15"
                            strokeWidth="4"
                            filter="url(#xqSelGlow)"
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r="22"
                          fill="url(#xqPuckWood)"
                          stroke={piece.color === 'red' ? '#B91C1C' : '#0F172A'}
                          strokeWidth="2.5"
                          filter="url(#xqPuckShadow)"
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r="18"
                          fill="none"
                          stroke={piece.color === 'red' ? '#DC2626' : '#334155'}
                          strokeWidth="1"
                          opacity="0.6"
                        />
                        <text
                          x={x}
                          y={y + (labelMode === 'hanzi' ? 7 : 4)}
                          textAnchor="middle"
                          fill={piece.color === 'red' ? '#B91C1C' : '#0F172A'}
                          fontSize={labelMode === 'hanzi' ? '21' : '11'}
                          fontWeight="800"
                        >
                          {XIANGQI_LABELS[piece.color][piece.type][labelMode]}
                        </text>
                      </g>
                    )}
                    {isTarget && !piece && <circle cx={x} cy={y} r="8" fill="#16A34A" opacity="0.9" />}
                    {isTarget && piece && (
                      <circle cx={x} cy={y} r="24" fill="none" stroke="#DC2626" strokeWidth="3.5" />
                    )}
                  </g>
                );
              });
            })()}
          </svg>
        </div>
      )}

      {/* TOP IN-SCREEN HUD (Single flex-wrap bar so narrow 360px mobile wraps cleanly with zero overlap) */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 sm:inset-x-3 sm:top-3 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center rounded-xl border border-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white backdrop-blur-md ${
              st.turn === 'red' ? 'bg-[#DC2626]/90' : 'bg-black/80'
            }`}
          >
            Lượt: {st.turn === 'red' ? `Đỏ (${seat0?.name})` : `Đen (${seat1?.name})`}
          </span>
          {st.inCheck && st.winnerSeat === null && (
            <span className="inline-flex items-center rounded-xl bg-amber-500 px-2 py-1 text-[11px] font-extrabold text-black shadow-md animate-pulse">
              Chiếu Tướng!
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setLabelMode((m) => (m === 'hanzi' ? 'vi' : 'hanzi'))}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-amber-300" />
            <span>{labelMode === 'hanzi' ? 'Chữ Hán' : 'Chữ Việt'}</span>
          </button>

          <div className="inline-flex items-center rounded-xl border border-white/15 bg-black/75 p-0.5 backdrop-blur-md">
            <button
              type="button"
              aria-label="Xem bàn Cờ Tướng 3D"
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
              aria-label="Xem bàn Cờ Tướng 2D"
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
            aria-label="Xem biên bản Cờ Tướng"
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
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/75 px-2 py-1 text-[11px] font-bold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
            >
              <Handshake className="h-3.5 w-3.5 text-amber-300" />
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

      {/* IN-SCREEN COLLAPSIBLE HISTORY DRAWER */}
      {historyOpen && (
        <div className="absolute right-2.5 top-14 sm:right-3 sm:top-14 z-20 w-[calc(100%-20px)] max-w-[290px] rounded-2xl border border-white/20 bg-white/95 p-3 text-[#0f172a] shadow-2xl backdrop-blur-md animate-fg-scale-in">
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
          <div className="mt-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2 text-[11px] flex flex-col gap-1 text-[#475569]">
            <div>
              Đỏ ăn: <strong className="text-[#0f172a]">{st.capturedByRed.map((p) => XIANGQI_LABELS[p.color][p.type].vi).join(', ') || '—'}</strong>
            </div>
            <div>
              Đen ăn: <strong className="text-[#DC2626]">{st.capturedByBlack.map((p) => XIANGQI_LABELS[p.color][p.type].vi).join(', ') || '—'}</strong>
            </div>
          </div>
          <div className="mt-2 max-h-[190px] overflow-y-auto flex flex-col gap-1 text-xs">
            {st.history.length === 0 ? (
              <p className="text-[11px] text-[#64748b]">Chưa có nước đi.</p>
            ) : (
              st.history.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[#64748b] w-5 font-mono-code">{i + 1}.</span>
                  <span className={m.piece.color === 'red' ? 'text-[#DC2626] font-semibold' : 'text-[#0f172a] font-semibold'}>
                    {m.notation}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* IN-SCREEN DRAW OFFER */}
      {st.drawOfferBySeat != null && st.drawOfferBySeat !== mySeatIndex && st.winnerSeat === null && (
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

      {/* IN-SCREEN GAME OVER BANNER */}
      {st.winnerSeat !== null && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-[#DC2626] bg-white/95 px-4 py-3 text-[#0f172a] shadow-2xl animate-fg-scale-in">
          <Trophy className="h-5 w-5 text-[#DC2626] shrink-0" />
          <div className="text-xs">
            <p className="font-extrabold">
              {st.winnerSeat === -1
                ? 'Ván cờ Hòa!'
                : `${st.winnerSeat === 0 ? seat0?.name : seat1?.name} chiến thắng!`}
            </p>
            {st.winReason && <p className="text-[11px] text-[#B91C1C]">{st.winReason}</p>}
          </div>
          <Button variant="primary" size="sm" onClick={onRematch}>
            <RotateCcw className="h-3.5 w-3.5" />
            Chơi ván mới
          </Button>
        </div>
      )}

      <VictoryCelebration active={mySeatIndex >= 0 && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
