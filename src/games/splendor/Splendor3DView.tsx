import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Gem,
  Layers,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  canPlayerAffordCard,
  computeCardPayment,
  GEM_COLORS,
  GEM_LABELS,
  getPlayerBonuses,
  getPlayerTokenTotal,
  TOKEN_COLORS,
  type GemColor,
  type SplendorCard,
  type SplendorNoble,
  type SplendorViewState,
  type TokenColor,
} from '@shared/games/splendor';
import { playCardSfx, playFlipTickSfx, playLoseSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
import {
  createBadgeTexture,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';
import {
  createFlutedMarbleColumn,
  createJewelPedestal,
  createMarbleCheckerTexture,
  createSeatProp,
  createSkyDomeMesh,
  createStandingCandelabra,
  createTableUnderframe,
} from '../sceneryBuilders';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

const GEM_HEX: Record<TokenColor, string> = {
  diamond: '#F8FAFC',
  sapphire: '#2563EB',
  emerald: '#10B981',
  ruby: '#E11D48',
  onyx: '#1E293B',
  gold: '#F59E0B',
};

const GEM_ACCENT: Record<TokenColor, string> = {
  diamond: '#94A3B8',
  sapphire: '#60A5FA',
  emerald: '#34D399',
  ruby: '#FB7185',
  onyx: '#64748B',
  gold: '#FDE047',
};

const GEM_PILL_CLASS: Record<TokenColor, string> = {
  diamond: 'bg-slate-100 text-slate-900 border-slate-300',
  sapphire: 'bg-blue-600 text-white border-blue-400',
  emerald: 'bg-emerald-600 text-white border-emerald-400',
  ruby: 'bg-rose-600 text-white border-rose-400',
  onyx: 'bg-zinc-800 text-zinc-100 border-zinc-500',
  gold: 'bg-amber-500 text-slate-950 border-amber-300',
};

const TIER_STYLES: Record<1 | 2 | 3, { label: string; badge: string; border: string }> = {
  1: { label: 'Cấp I', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', border: 'border-emerald-500/30' },
  2: { label: 'Cấp II', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40', border: 'border-amber-500/30' },
  3: { label: 'Cấp III', badge: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40', border: 'border-indigo-500/30' },
};

function GemIconSvg({ color, className = 'h-3.5 w-3.5' }: { color: TokenColor; className?: string }) {
  const fill = GEM_HEX[color];
  const stroke = color === 'diamond' ? '#475569' : '#FFFFFF';
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {color === 'gold' ? (
        <>
          <circle cx="12" cy="12" r="9.5" fill={fill} stroke="#78350F" strokeWidth="1.8" />
          <polygon points="12,5.5 14,9.8 18.6,10.4 15.2,13.6 16.1,18.2 12,16 7.9,18.2 8.8,13.6 5.4,10.4 10,9.8" fill="#FEF3C7" />
        </>
      ) : (
        <>
          <polygon
            points="12,2.2 20.5,8.5 17.3,20.8 6.7,20.8 3.5,8.5"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon
            points="12,2.2 15.8,9 12,19.2 8.2,9"
            fill={GEM_ACCENT[color]}
            fillOpacity="0.45"
          />
        </>
      )}
    </svg>
  );
}

function createGemChipTexture(color: TokenColor): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const base = GEM_HEX[color];
  const accent = GEM_ACCENT[color];

  // Outer ivory/metallic casino rim
  ctx.fillStyle = color === 'gold' ? '#78350F' : color === 'onyx' ? '#CBD5E1' : '#F8FAFC';
  ctx.fillRect(0, 0, 256, 256);

  // Radial alternating notches around rim
  for (let i = 0; i < 12; i++) {
    const start = (i * Math.PI * 2) / 12;
    const end = start + Math.PI / 12;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.arc(128, 128, 126, start, end);
    ctx.closePath();
    ctx.fillStyle =
      i % 2 === 0
        ? base
        : color === 'diamond'
        ? '#CBD5E1'
        : color === 'onyx'
        ? '#E2E8F0'
        : '#E2E8F0';
    ctx.fill();
  }

  // Crisp metallic outer edge ring for Onyx visibility
  if (color === 'onyx') {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Inner medallion body
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = color === 'diamond' ? '#64748B' : '#FEF3C7';
  ctx.stroke();

  // Subtle metallic highlight gradient
  const grad = ctx.createRadialGradient(104, 96, 12, 128, 128, 94);
  grad.addColorStop(0, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Center faceted gem emblem
  ctx.save();
  ctx.translate(128, 128);
  if (color === 'gold') {
    ctx.fillStyle = '#FEF3C7';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 52 : 24;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = accent;
    ctx.strokeStyle = color === 'diamond' ? '#334155' : '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(50, -14);
    ctx.lineTo(32, 52);
    ctx.lineTo(-32, 52);
    ctx.lineTo(-50, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(22, -12);
    ctx.lineTo(0, 44);
    ctx.lineTo(-22, -12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createNobleCrestTexture(noble: SplendorNoble): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Royal parchment + gilded frame
  const grad = ctx.createLinearGradient(0, 0, 384, 384);
  grad.addColorStop(0, '#1E1B4B');
  grad.addColorStop(0.5, '#312E81');
  grad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 384, 384);

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 364, 364);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 336, 336);

  // Top-left 3 VP crest
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(74, 74, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('3', 74, 76);

  // Crown silhouette top-right
  ctx.fillStyle = '#FDE047';
  ctx.beginPath();
  ctx.moveTo(260, 92);
  ctx.lineTo(270, 52);
  ctx.lineTo(294, 74);
  ctx.lineTo(312, 46);
  ctx.lineTo(330, 74);
  ctx.lineTo(350, 52);
  ctx.lineTo(344, 92);
  ctx.closePath();
  ctx.fill();

  // Noble title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = noble.name.split(' ');
  const mid = Math.ceil(words.length / 2);
  const line1 = words.slice(0, mid).join(' ');
  const line2 = words.slice(mid).join(' ');
  ctx.fillText(line1, 192, 162);
  if (line2) ctx.fillText(line2, 192, 202);

  // Requirement gem badges at bottom
  const reqEntries = GEM_COLORS.filter((c) => noble.req[c] > 0);
  const spacing = 84;
  const startX = 192 - ((reqEntries.length - 1) * spacing) / 2;
  reqEntries.forEach((c, idx) => {
    const cx = startX + idx * spacing;
    const cy = 296;
    ctx.fillStyle = GEM_HEX[c];
    ctx.strokeStyle = c === 'diamond' ? '#334155' : '#FEF3C7';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(cx - 30, cy - 34, 60, 68, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c === 'diamond' ? '#0F172A' : '#FFFFFF';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.fillText(String(noble.req[c]), cx, cy + 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDeckTopTexture(tier: 1 | 2 | 3, count: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  const palette: Record<1 | 2 | 3, [string, string, string]> = {
    1: ['#064E3B', '#10B981', 'I'],
    2: ['#78350F', '#F59E0B', 'II'],
    3: ['#1E1B4B', '#6366F1', 'III'],
  };
  const [bg, accent, roman] = palette[tier];

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 360);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 236, 340);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(128, 155, 70, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roman, 128, 158);

  ctx.fillStyle = accent;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`CÒN ${count}`, 128, 290);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createMarketCardTexture(card: SplendorCard, affordable: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 304;
  const ctx = canvas.getContext('2d')!;

  const tierPalette: Record<1 | 2 | 3, { bgTop: string; bgBot: string; accent: string; roman: string }> = {
    1: { bgTop: '#064E3B', bgBot: '#022C22', accent: '#34D399', roman: 'I' },
    2: { bgTop: '#78350F', bgBot: '#451A03', accent: '#FBBF24', roman: 'II' },
    3: { bgTop: '#312E81', bgBot: '#1E1B4B', accent: '#818CF8', roman: 'III' },
  };
  const pal = tierPalette[card.tier];

  // Rich royal gradient card body
  const bg = ctx.createLinearGradient(0, 0, 0, 304);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(1, pal.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 304);

  // Subtle decorative parchment inner panel
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.roundRect(14, 90, 228, 198, 14);
  ctx.fill();

  // Top header ribbon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(10, 10, 236, 74);

  // Outer frame (gleaming gold when affordable, tier accent otherwise)
  ctx.strokeStyle = affordable ? '#FACC15' : pal.accent;
  ctx.lineWidth = affordable ? 14 : 10;
  ctx.strokeRect(7, 7, 242, 290);

  // Subtle tier watermark
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.font = '900 72px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pal.roman, 128, 152);

  // VP points (top-left)
  if (card.points > 0) {
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 56px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.points), 28, 50);
  } else {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Cấp ${pal.roman}`, 26, 48);
  }

  // Bonus gem emblem (top-right)
  ctx.save();
  ctx.translate(206, 48);
  ctx.fillStyle = GEM_HEX[card.bonus];
  ctx.strokeStyle = card.bonus === 'diamond' ? '#334155' : '#FEF3C7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(23, -6);
  ctx.lineTo(15, 23);
  ctx.lineTo(-15, 23);
  ctx.lineTo(-23, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(10, -5);
  ctx.lineTo(0, 19);
  ctx.lineTo(-10, -5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Cost gem circles in clean 2-row bottom layout
  const costs = GEM_COLORS.filter((c) => card.cost[c] > 0);
  const cols = Math.min(3, Math.max(1, costs.length));
  const rowCount = Math.ceil(costs.length / cols);
  costs.forEach((c, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const inThisRow = row === rowCount - 1 ? costs.length - row * cols : cols;
    const spacingX = 66;
    const startX = 128 - ((inThisRow - 1) * spacingX) / 2;
    const cx = startX + col * spacingX;
    const cy = rowCount === 1 ? 236 : row === 0 ? 186 : 246;

    ctx.fillStyle = GEM_HEX[c];
    ctx.strokeStyle = c === 'diamond' ? '#334155' : c === 'onyx' ? '#E2E8F0' : '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c === 'diamond' ? '#0F172A' : '#FFFFFF';
    ctx.font = '900 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.cost[c]), cx, cy + 1);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function Splendor3DView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const view = room.gameState as SplendorViewState | null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [marketOpen, setMarketOpen] = useState(false);
  const [selectedTableCardId, setSelectedTableCardId] = useState<string | null>(null);
  const [selectedGems, setSelectedGems] = useState<GemColor[]>([]);
  const [takeDoubleColor, setTakeDoubleColor] = useState<GemColor | null>(null);
  const [vpToast, setVpToast] = useState<{ text: string; isNoble: boolean; key: number } | null>(
    null
  );
  const [discardSelection, setDiscardSelection] = useState<Record<TokenColor, number>>({
    diamond: 0,
    sapphire: 0,
    emerald: 0,
    ruby: 0,
    onyx: 0,
    gold: 0,
  });
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const chipInteractiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const deckInteractiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const cardInteractiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const hoveredKeyRef = useRef<string | null>(null);
  const selectedTableCardIdRef = useRef<string | null>(selectedTableCardId);
  selectedTableCardIdRef.current = selectedTableCardId;
  const selectedGemsRef = useRef<GemColor[]>(selectedGems);
  selectedGemsRef.current = selectedGems;
  const takeDoubleColorRef = useRef<GemColor | null>(takeDoubleColor);
  takeDoubleColorRef.current = takeDoubleColor;

  const myPlayer = useMemo(() => {
    if (!view) return null;
    if (mySeatIndex >= 0 && view.players[mySeatIndex]) return view.players[mySeatIndex];
    return view.players.find((p) => p.playerId === myPlayerId) ?? null;
  }, [view, myPlayerId, mySeatIndex]);

  const effectiveMySeat = myPlayer?.seatIndex ?? mySeatIndex;
  const isMyTurn = Boolean(view && view.winnerSeat === null && view.currentSeat === effectiveMySeat);
  const myBonuses = useMemo(
    () => (myPlayer ? getPlayerBonuses(myPlayer) : { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0 }),
    [myPlayer]
  );
  const myTokenTotal = myPlayer ? getPlayerTokenTotal(myPlayer) : 0;
  const discardNeeded = view?.pendingDiscard && isMyTurn ? Math.max(0, myTokenTotal - 10) : 0;
  const discardSelectedSum = TOKEN_COLORS.reduce((s, c) => s + discardSelection[c], 0);

  // Sound effects + floating +VP / Noble celebration toast on move & win
  const prevMoveRef = useRef<number>(-1);
  const prevWinnerRef = useRef<number | null>(null);
  const prevPlayersMetaRef = useRef<
    Record<number, { points: number; purchased: number; reserved: number; nobles: number }>
  >({});
  const vpToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (vpToastTimerRef.current !== null) window.clearTimeout(vpToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!view) return;

    if (prevMoveRef.current > view.moveCount) {
      prevMoveRef.current = view.moveCount;
      prevWinnerRef.current = view.winnerSeat;
      prevPlayersMetaRef.current = {};
      for (const p of view.players) {
        prevPlayersMetaRef.current[p.seatIndex] = {
          points: p.points,
          purchased: p.purchased.length,
          reserved: p.reserved.length,
          nobles: p.nobles.length,
        };
      }
      setVpToast(null);
      return;
    }

    if (prevMoveRef.current >= 0 && view.moveCount > prevMoveRef.current) {
      let cardAction = false;
      let nobleVisitorName: string | null = null;
      let vpGainInfo: { name: string; delta: number } | null = null;

      for (const p of view.players) {
        const prev = prevPlayersMetaRef.current[p.seatIndex];
        if (prev) {
          if (p.purchased.length > prev.purchased || p.reserved.length > prev.reserved) {
            cardAction = true;
          }
          if (p.nobles.length > prev.nobles) {
            nobleVisitorName = p.name;
          } else if (p.points > prev.points) {
            vpGainInfo = { name: p.name, delta: p.points - prev.points };
          }
        }
      }

      if (cardAction) playCardSfx();
      else playMoveSfx();

      if (nobleVisitorName) {
        setVpToast({
          text: `${nobleVisitorName} · Quý tộc ghé thăm (+3đ)`,
          isNoble: true,
          key: Date.now(),
        });
        if (vpToastTimerRef.current !== null) window.clearTimeout(vpToastTimerRef.current);
        vpToastTimerRef.current = window.setTimeout(() => setVpToast(null), 2500);
      } else if (vpGainInfo) {
        setVpToast({
          text: `${vpGainInfo.name} +${vpGainInfo.delta} VP`,
          isNoble: false,
          key: Date.now(),
        });
        if (vpToastTimerRef.current !== null) window.clearTimeout(vpToastTimerRef.current);
        vpToastTimerRef.current = window.setTimeout(() => setVpToast(null), 2100);
      }
    }

    for (const p of view.players) {
      prevPlayersMetaRef.current[p.seatIndex] = {
        points: p.points,
        purchased: p.purchased.length,
        reserved: p.reserved.length,
        nobles: p.nobles.length,
      };
    }
    prevMoveRef.current = view.moveCount;

    if (prevWinnerRef.current === null && view.winnerSeat !== null) {
      if (view.winnerSeat === mySeatIndex) playWinSfx();
      else if (mySeatIndex >= 0) playLoseSfx();
    }
    prevWinnerRef.current = view.winnerSeat;
  }, [view?.moveCount, view?.winnerSeat, view?.players, mySeatIndex]);

  // Clear local selection when turn changes
  useEffect(() => {
    setSelectedGems([]);
    setTakeDoubleColor(null);
    setSelectedTableCardId(null);
    setDiscardSelection({ diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 0 });
  }, [view?.currentSeat, view?.moveCount, view?.pendingDiscard]);

  const dispatchAction = useCallback(
    async (action: Record<string, unknown>) => {
      if (busy) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const err = await onAction(action);
        if (err) setErrorMsg(err);
      } finally {
        setBusy(false);
      }
    },
    [busy, onAction]
  );

  // Toggle gem chip selection (called by both 3D raycast clicks and HUD pills)
  const handleGemChipClick = useCallback(
    (color: TokenColor) => {
      if (!view || !isMyTurn || view.pendingDiscard || busy) return;
      if (color === 'gold') {
        setErrorMsg('Chip Vàng chỉ nhận được khi Giữ chỗ (Reserve) 1 thẻ bài.');
        return;
      }
      if (view.bank[color] <= 0) {
        setErrorMsg(`Ngân hàng đã hết ${GEM_LABELS[color]}.`);
        return;
      }
      setErrorMsg(null);

      // If currently in double-color mode
      if (takeDoubleColor === color) {
        playFlipTickSfx(0);
        setTakeDoubleColor(null);
        return;
      }
      if (takeDoubleColor !== null) {
        playFlipTickSfx(1);
        setTakeDoubleColor(null);
        setSelectedGems([color]);
        return;
      }

      // Clicking the single selected color again switches to Take 2 Same (if bank >= 4)
      if (selectedGems.length === 1 && selectedGems[0] === color) {
        if (view.bank[color] >= 4) {
          playFlipTickSfx(3);
          setSelectedGems([]);
          setTakeDoubleColor(color);
        } else {
          playFlipTickSfx(0);
          setSelectedGems([]);
        }
        return;
      }

      if (selectedGems.includes(color)) {
        playFlipTickSfx(Math.max(0, selectedGems.length - 1));
        setSelectedGems((prev) => prev.filter((c) => c !== color));
        return;
      }

      if (selectedGems.length >= 3) {
        playFlipTickSfx(2);
        setSelectedGems((prev) => [...prev.slice(1), color]);
        return;
      }

      playFlipTickSfx(selectedGems.length + 1);
      setSelectedGems((prev) => [...prev, color]);
    },
    [view, isMyTurn, busy, selectedGems, takeDoubleColor]
  );

  const handleBlindReserveTier = useCallback(
    (tier: 1 | 2 | 3) => {
      if (!view || !isMyTurn || view.pendingDiscard || busy) return;
      if (!myPlayer || myPlayer.reserved.length >= 3) {
        setErrorMsg('Bạn đã giữ tối đa 3 thẻ.');
        return;
      }
      if (view.deckCounts[tier] <= 0) {
        setErrorMsg(`Chồng bài Cấp ${tier} đã hết.`);
        return;
      }
      void dispatchAction({ type: 'RESERVE_CARD', tier });
    },
    [view, isMyTurn, busy, myPlayer, dispatchAction]
  );

  const handleTableCardClick = useCallback((cardId: string) => {
    playFlipTickSfx(1);
    setMarketOpen(false);
    setSelectedTableCardId((prev) => (prev === cardId ? null : cardId));
  }, []);

  // Latest callbacks ref for Three.js click handler
  const handlersRef = useRef({
    onGemClick: handleGemChipClick,
    onDeckClick: handleBlindReserveTier,
    onCardClick: handleTableCardClick,
  });
  handlersRef.current = {
    onGemClick: handleGemChipClick,
    onDeckClick: handleBlindReserveTier,
    onCardClick: handleTableCardClick,
  };

  // Initialize Three.js 3D Royal Velvet Tabletop (skipped in 2D mode)
  useEffect(() => {
    if (viewMode === '2d' || webglFailed) return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#160F28');
    scene.fog = new THREE.Fog('#160F28', 22, 58);

    const camera = new THREE.PerspectiveCamera(45, 16 / 10, 0.1, 165);
    camera.position.set(0, 6.8, 11.4);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.25, -0.25);
    controls.minDistance = 6.5;
    controls.maxDistance = 14.8;
    controls.maxPolarAngle = Math.PI / 2.18;
    controls.minPolarAngle = 0.3;
    controlsRef.current = controls;

    let userOrbited = false;
    const onStartOrbit = () => {
      userOrbited = true;
    };
    controls.addEventListener('start', onStartOrbit);

    // Warm Renaissance jewel-gallery lighting
    const hemi = new THREE.HemisphereLight('#E0E7FF', '#1E1B4B', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(6, 14, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#A855F7', 1.2, 24);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    const goldLight = new THREE.PointLight('#F59E0B', 1.0, 22);
    goldLight.position.set(7, 5, -5);
    scene.add(goldLight);

    // Static Royal Mahogany Table + Velvet Felt Surface
    const woodTex = createWoodTexture('#451A03', '#271002', 2, 77);
    const feltTex = createFeltTexture('#14253D', '#0B1628', 2);
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.45,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.28,
      metalness: 0.82,
    });

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(7.9, 8.2, 0.72, 48),
      woodMat
    );
    tableBase.position.y = -0.36;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    // Gilded brass inlay trim ring
    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(7.35, 0.08, 12, 64),
      new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.28, metalness: 0.82 })
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.03;
    scene.add(trimRing);

    const velvetTop = new THREE.Mesh(
      new THREE.CylinderGeometry(7.28, 7.28, 0.06, 48),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.88, metalness: 0.02 })
    );
    velvetTop.position.y = 0.01;
    velvetTop.receiveShadow = true;
    scene.add(velvetTop);

    // Subtle engraved centerpiece emblem on velvet (lifted cleanly above velvet top + depthWrite off)
    const centerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.25, 48),
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.y = 0.048;
    scene.add(centerRing);

    // -------------------------------------------------------------------------
    // Renaissance Royal Gem-Merchant Guild Hall (Đại Sảnh Thương Hội Đá Quý)
    // Strictly isolated inside `sceneryGroup` (never raycasted; disposed with scene)
    // -------------------------------------------------------------------------
    const sceneryGroup = new THREE.Group();
    const FLOOR_Y = -2.55;

    // Opulent royal twilight vault dome
    sceneryGroup.add(createSkyDomeMesh('#0D081D', '#1F143B', '#341E52', 84));

    // Sculpted gilded walnut pedestal base supporting the round jewel table
    const pedestal = createTableUnderframe({
      width: 13.5,
      depth: 13.5,
      topY: -0.72,
      floorY: FLOOR_Y,
      mat: woodMat,
      style: 'pedestal',
    });
    const pedUpperCollar = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.11, 10, 32),
      goldMat
    );
    pedUpperCollar.rotation.x = Math.PI / 2;
    pedUpperCollar.position.y = -0.84;
    const pedFootRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.85, 0.14, 10, 36),
      goldMat
    );
    pedFootRing.rotation.x = Math.PI / 2;
    pedFootRing.position.y = FLOOR_Y + 0.14;
    pedestal.add(pedUpperCollar, pedFootRing);
    sceneryGroup.add(pedestal);

    // Refined Royal Honed Porphyry/Slate Marble Floor (r = 34 at Y = -2.55, zero glare)
    const marbleTex = createMarbleCheckerTexture('#352A4A', '#261D38', '#D4AF37', 6);
    const guildFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 34, 0.2, 64),
      new THREE.MeshStandardMaterial({
        map: marbleTex,
        roughness: 0.52,
        metalness: 0.05,
      })
    );
    guildFloor.position.y = FLOOR_Y - 0.1;
    guildFloor.receiveShadow = true;
    sceneryGroup.add(guildFloor);

    // Ornate inlaid brass floor border rings framing the dais and colonnade
    for (const [innerR, outerR] of [
      [10.4, 10.75],
      [15.8, 16.15],
    ]) {
      const brassInlay = new THREE.Mesh(
        new THREE.RingGeometry(innerR, outerR, 64),
        goldMat
      );
      brassInlay.rotation.x = -Math.PI / 2;
      brassInlay.position.y = FLOOR_Y + 0.015;
      sceneryGroup.add(brassInlay);
    }

    // 4 Royal velvet guild stools around r = 9.4
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const stool = createSeatProp('velvet-stool', '#581C87');
      stool.position.set(Math.sin(ang) * 9.4, FLOOR_Y, Math.cos(ang) * 9.4);
      const trim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 20), goldMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.68;
      stool.add(trim);
      sceneryGroup.add(stool);
    }

    // Outer Renaissance Guild Hall (r = 16.5..19.2, framing upper viewport & outside maxDistance = 14.8)
    const colRadius = 17.6;
    const colHeight = 9.2;
    const colCount = 8;
    const friezeStoneMat = new THREE.MeshStandardMaterial({ color: '#DCD4C6', roughness: 0.48 });
    const galleryWallMat = new THREE.MeshStandardMaterial({ color: '#201536', roughness: 0.78 });
    const stainedGlassMats = [
      new THREE.MeshStandardMaterial({
        color: '#6366F1',
        emissive: '#4338CA',
        emissiveIntensity: 0.65,
        roughness: 0.22,
      }),
      new THREE.MeshStandardMaterial({
        color: '#A855F7',
        emissive: '#7E22CE',
        emissiveIntensity: 0.6,
        roughness: 0.22,
      }),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#B45309',
        emissiveIntensity: 0.65,
        roughness: 0.22,
      }),
    ];
    const crimsonVelvetMat = new THREE.MeshStandardMaterial({
      color: '#7F1D1D',
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const royalPurpleVelvetMat = new THREE.MeshStandardMaterial({
      color: '#4C1D95',
      roughness: 0.82,
      side: THREE.DoubleSide,
    });

    // Flat triangular tapestry banner tip geometry in XY plane (zero 45° shear twist!)
    const bannerW = 2.65;
    const bannerTipShape = new THREE.Shape();
    bannerTipShape.moveTo(-bannerW / 2, 0);
    bannerTipShape.lineTo(bannerW / 2, 0);
    bannerTipShape.lineTo(0, -1.1);
    bannerTipShape.closePath();
    const bannerTipGeo = new THREE.ShapeGeometry(bannerTipShape);

    // 8 Fluted Marble Columns + Golden Frieze Arches + Royal Tapestry Banners
    const spanLen = 2 * colRadius * Math.sin(Math.PI / colCount);
    const archRad = spanLen * 0.44;
    for (let i = 0; i < colCount; i++) {
      const ang = (i / colCount) * Math.PI * 2;
      const col = createFlutedMarbleColumn(colHeight);
      col.position.set(Math.sin(ang) * colRadius, FLOOR_Y, Math.cos(ang) * colRadius);
      sceneryGroup.add(col);

      // Mid-angle between column i and column i+1
      const midAng = ((i + 0.5) / colCount) * Math.PI * 2;
      const chordRadius = colRadius * Math.cos(Math.PI / colCount);

      // Golden frieze arch spanning between adjacent columns
      const archGroup = new THREE.Group();
      archGroup.position.set(
        Math.sin(midAng) * chordRadius,
        FLOOR_Y + colHeight - 0.9,
        Math.cos(midAng) * chordRadius
      );
      archGroup.rotation.y = midAng + Math.PI;

      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(archRad * 0.5, 0.2, 10, 24, Math.PI),
        goldMat
      );
      archRing.position.y = -0.35;
      archGroup.add(archRing);

      // Upper marble & gold entablature beam linking column capitals
      const entablature = new THREE.Mesh(
        new THREE.BoxGeometry(spanLen + 0.8, 0.95, 1.35),
        friezeStoneMat
      );
      entablature.position.y = 1.25;
      const goldMold = new THREE.Mesh(
        new THREE.BoxGeometry(spanLen + 0.9, 0.22, 1.48),
        goldMat
      );
      goldMold.position.y = 0.72;
      const goldCornice = new THREE.Mesh(
        new THREE.BoxGeometry(spanLen + 1.0, 0.26, 1.62),
        goldMat
      );
      goldCornice.position.y = 1.78;
      archGroup.add(entablature, goldMold, goldCornice);
      sceneryGroup.add(archGroup);

      // Outer Renaissance hall wall panel + arched stained-glass clerestory window (r = 19.2)
      const wallRadius = 19.2;
      const wallGroup = new THREE.Group();
      wallGroup.position.set(
        Math.sin(midAng) * wallRadius,
        FLOOR_Y,
        Math.cos(midAng) * wallRadius
      );
      wallGroup.rotation.y = midAng + Math.PI;
      const wallSpan = 2 * wallRadius * Math.tan(Math.PI / colCount) + 0.4;
      const wallPanel = new THREE.Mesh(
        new THREE.BoxGeometry(wallSpan, colHeight + 3.0, 0.9),
        galleryWallMat
      );
      wallPanel.position.y = (colHeight + 3.0) / 2;
      wallGroup.add(wallPanel);

      // Stained-glass lancet window glowing in jewel twilight
      const glassMat = stainedGlassMats[i % stainedGlassMats.length];
      const windowBody = new THREE.Mesh(new THREE.BoxGeometry(2.9, 4.4, 0.2), glassMat);
      windowBody.position.set(0, 5.2, 0.48);
      const windowArch = new THREE.Mesh(
        new THREE.CircleGeometry(1.45, 18, 0, Math.PI),
        glassMat
      );
      windowArch.position.set(0, 7.4, 0.59);
      const windowMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.9, 0.24), goldMat);
      windowMullionV.position.set(0, 6.0, 0.52);
      const windowMullionH = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.16, 0.24), goldMat);
      windowMullionH.position.set(0, 5.6, 0.52);
      wallGroup.add(windowBody, windowArch, windowMullionV, windowMullionH);
      sceneryGroup.add(wallGroup);

      // Crimson / Imperial-Purple Royal Tapestry Banner hanging cleanly flat between columns (r = 18.2)
      const bannerGroup = new THREE.Group();
      bannerGroup.position.set(
        Math.sin(midAng) * 18.2,
        FLOOR_Y + 5.6,
        Math.cos(midAng) * 18.2
      );
      bannerGroup.rotation.y = midAng + Math.PI;

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, bannerW + 0.65, 10), goldMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.y = 2.6;
      const drapeMat = i % 2 === 0 ? crimsonVelvetMat : royalPurpleVelvetMat;
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(bannerW, 4.9, 0.08), drapeMat);
      const pointTip = new THREE.Mesh(bannerTipGeo, drapeMat);
      pointTip.position.set(0, -2.45, 0);
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), goldMat);
      crest.scale.set(1, 1.3, 0.18);
      crest.position.set(0, 0.35, 0.08);
      const trimTop = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.1, 0.16, 0.12), goldMat);
      trimTop.position.y = 2.38;
      const trimBot = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.1, 0.16, 0.12), goldMat);
      trimBot.position.y = -2.38;
      bannerGroup.add(rod, cloth, pointTip, crest, trimTop, trimBot);
      sceneryGroup.add(bannerGroup);
    }

    // 4 Standing Golden Candelabras (r = 16.5, diagonal angles) with animated candle flames
    const candleFlames: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const { group: candGroup, flames } = createStandingCandelabra();
      candGroup.position.set(Math.sin(ang) * 16.5, FLOOR_Y, Math.cos(ang) * 16.5);
      candGroup.rotation.y = ang + Math.PI;
      candGroup.scale.setScalar(1.15);
      sceneryGroup.add(candGroup);
      candleFlames.push(...flames);
    }

    // 4 Illuminated Jewel Display Pedestals (Ruby, Sapphire, Emerald, Diamond) at r = 16.6
    const pedestalGems: THREE.Mesh[] = [];
    const displayGemHexes = ['#EF4444', '#3B82F6', '#10B981', '#E2E8F0'];
    const vitrineMat = new THREE.MeshStandardMaterial({
      color: '#E0E7FF',
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const { group: pedGroup, gem } = createJewelPedestal(displayGemHexes[i]);
      pedGroup.position.set(Math.sin(ang) * 16.6, FLOOR_Y, Math.cos(ang) * 16.6);
      pedGroup.rotation.y = ang + Math.PI;
      pedGroup.scale.setScalar(1.12);

      // Museum glass vitrine bell dome & gilded collar around the oversized jewel
      const vitrineRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 8, 20), goldMat);
      vitrineRim.rotation.x = Math.PI / 2;
      vitrineRim.position.y = 2.68;
      const vitrineGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.66, 1.55, 16, 1, true),
        vitrineMat
      );
      vitrineGlass.position.y = 3.45;
      const vitrineTop = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.04, 8, 20), goldMat);
      vitrineTop.rotation.x = Math.PI / 2;
      vitrineTop.position.y = 4.22;
      pedGroup.add(vitrineRim, vitrineGlass, vitrineTop);

      sceneryGroup.add(pedGroup);
      pedestalGems.push(gem);
    }

    scene.add(sceneryGroup);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Raycaster + < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHitTarget = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const allInteractables = [
        ...chipInteractiveMeshesRef.current,
        ...deckInteractiveMeshesRef.current,
        ...cardInteractiveMeshesRef.current,
      ];
      const hits = raycaster.intersectObjects(allInteractables, true);
      if (hits.length === 0) return null;
      let curr: THREE.Object3D | null = hits[0].object;
      while (curr) {
        if (
          curr.userData?.kind === 'gemStack' ||
          curr.userData?.kind === 'tierDeck' ||
          curr.userData?.kind === 'marketCard'
        ) {
          return curr.userData as
            | { kind: 'gemStack'; color: TokenColor }
            | { kind: 'tierDeck'; tier: 1 | 2 | 3 }
            | { kind: 'marketCard'; cardId: string; tier: 1 | 2 | 3 };
        }
        curr = curr.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = getHitTarget(e.clientX, e.clientY);
      hoveredKeyRef.current = hit
        ? hit.kind === 'gemStack'
          ? `gem_${hit.color}`
          : hit.kind === 'tierDeck'
          ? `deck_${hit.tier}`
          : `card_${hit.cardId}`
        : null;
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
      const hit = getHitTarget(e.clientX, e.clientY);
      if (!hit) return;
      if (hit.kind === 'gemStack') {
        handlersRef.current.onGemClick(hit.color);
      } else if (hit.kind === 'tierDeck') {
        handlersRef.current.onDeckClick(hit.tier);
      } else if (hit.kind === 'marketCard') {
        handlersRef.current.onCardClick(hit.cardId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver immediate sync render with portrait aspect scaling
    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      const aspect = w / h;
      const pScale = aspect < 1.1 ? Math.min(1.34, 1.1 / Math.max(0.62, aspect)) : 1;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(66, 45 / Math.pow(aspect, 0.55)) : 45;
      camera.updateProjectionMatrix();
      if (!userOrbited) {
        camera.position.set(0, 6.8 * pScale, 11.4 * pScale);
        controls.target.set(0, 0.25, aspect < 1 ? -0.1 : -0.25);
        controls.update();
      }
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.render(scene, camera);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      controls.update();

      // Subtle hover float and live selection lift/halo on 3D chip stacks (zero CanvasTexture rebuild!)
      const selGems = selectedGemsRef.current;
      const doubleColor = takeDoubleColorRef.current;
      for (const obj of chipInteractiveMeshesRef.current) {
        const color = obj.userData.color as TokenColor;
        const key = `gem_${color}`;
        const isHovered = hoveredKeyRef.current === key;
        const isDouble = color !== 'gold' && doubleColor === color;
        const isSelected = color !== 'gold' && (selGems.includes(color) || isDouble);
        const targetY = isHovered ? 0.16 : isSelected ? 0.12 : 0;
        obj.position.y += (targetY - obj.position.y) * 0.18;

        const halo = obj.getObjectByName('selectionHalo') as THREE.Mesh | undefined;
        if (halo) {
          halo.visible = isSelected;
          if (isSelected) {
            (halo.material as THREE.MeshBasicMaterial).color.set(isDouble ? '#F59E0B' : '#38BDF8');
            halo.rotation.z = t * 0.9;
            const pulse = 1 + Math.sin(t * 4) * 0.05;
            halo.scale.set(pulse, pulse, 1);
          }
        }
      }

      // Smooth hover/selection lift for clickable 3D Development Cards on velvet table
      const selCardId = selectedTableCardIdRef.current;
      for (const cardObj of cardInteractiveMeshesRef.current) {
        const cId = cardObj.userData.cardId as string;
        const isCardHovered = hoveredKeyRef.current === `card_${cId}`;
        const isCardSelected = selCardId === cId;
        const targetY = isCardSelected ? 0.2 : isCardHovered ? 0.14 : 0.05;
        cardObj.position.y += (targetY - cardObj.position.y) * 0.2;
      }

      // Subtle guild hall ambiance: flickering candelabra flames & slowly rotating display gems
      for (let i = 0; i < candleFlames.length; i++) {
        const f = candleFlames[i];
        const flicker = 0.88 + Math.sin(t * 7.5 + i * 1.9) * 0.14 + Math.cos(t * 13.0 + i) * 0.06;
        f.scale.set(0.92 + Math.sin(t * 9 + i) * 0.08, flicker, 0.92 + Math.cos(t * 8 + i) * 0.08);
      }
      for (let i = 0; i < pedestalGems.length; i++) {
        const g = pedestalGems[i];
        g.rotation.y = t * 0.72 + i * 1.57;
        g.position.y = 3.35 + Math.sin(t * 1.9 + i * 1.2) * 0.09;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onStartOrbit);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      dynamicGroupRef.current = null;
      chipInteractiveMeshesRef.current = [];
      deckInteractiveMeshesRef.current = [];
      cardInteractiveMeshesRef.current = [];
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [viewMode, webglFailed]);

  // Rebuild dynamic 3D tabletop meshes (6 Gem Stacks, Noble Easels, Tier Decks, Player Badges)
  // Decoupled from selectedGems / takeDoubleColor so clicking gems never disposes CanvasTextures!
  useEffect(() => {
    if (viewMode === '2d' || webglFailed) return;
    const group = dynamicGroupRef.current;
    if (!group || !view) return;

    disposeSceneResources(group);
    group.clear();
    chipInteractiveMeshesRef.current = [];
    deckInteractiveMeshesRef.current = [];
    cardInteractiveMeshesRef.current = [];

    const coasterBrassMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.28,
      metalness: 0.85,
    });
    const onyxPlatinumRimMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.22,
      metalness: 0.85,
    });

    // 1. Six 3D Gem Chip Stacks arranged cleanly along the foreground arc around z ≈ +2.45
    TOKEN_COLORS.forEach((color, idx) => {
      const count = view.bank[color];
      const norm = (idx - 2.5) / 2.5;
      const x = (idx - 2.5) * 1.48;
      const z = 2.62 - norm * norm * 0.36;

      const stackGroup = new THREE.Group();
      stackGroup.position.set(x, 0, z);
      stackGroup.userData = { kind: 'gemStack', color };

      // Recessed velvet coaster tray (Onyx gets a gleaming brushed brass rim for high contrast)
      const tray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.72, 0.06, 28),
        new THREE.MeshStandardMaterial({
          color: '#0F172A',
          roughness: 0.7,
          metalness: 0.25,
        })
      );
      tray.position.y = 0.05;
      tray.receiveShadow = true;
      stackGroup.add(tray);

      if (color === 'onyx') {
        const brassCoasterRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.69, 0.042, 10, 28),
          coasterBrassMat
        );
        brassCoasterRim.rotation.x = Math.PI / 2;
        brassCoasterRim.position.y = 0.078;
        stackGroup.add(brassCoasterRim);
      }

      // Persistent selection halo ring (toggled cleanly inside requestAnimationFrame)
      if (color !== 'gold') {
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.74, 0.9, 32),
          new THREE.MeshBasicMaterial({
            color: '#38BDF8',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.9,
          })
        );
        halo.name = 'selectionHalo';
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.09;
        halo.visible = false;
        stackGroup.add(halo);
      }

      // Stack individual 3D beveled gem tokens
      const topTex = createGemChipTexture(color);
      const sideMat = new THREE.MeshStandardMaterial({
        color: color === 'onyx' ? '#334155' : GEM_HEX[color],
        roughness: color === 'gold' ? 0.25 : 0.35,
        metalness: color === 'gold' ? 0.75 : color === 'onyx' ? 0.42 : 0.18,
      });
      const faceMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.28,
        metalness: color === 'gold' ? 0.55 : 0.12,
      });

      const chipGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.14, 28);
      const onyxRimGeo = color === 'onyx' ? new THREE.TorusGeometry(0.555, 0.024, 8, 28) : null;
      for (let c = 0; c < count; c++) {
        const ox = Math.sin(c * 2.1 + idx) * 0.02;
        const oy = 0.14 + c * 0.145;
        const oz = Math.cos(c * 1.7 + idx) * 0.02;
        const chip = new THREE.Mesh(chipGeo, [sideMat, faceMat, sideMat]);
        chip.position.set(ox, oy, oz);
        chip.rotation.y = c * 0.45;
        chip.castShadow = true;
        chip.receiveShadow = true;
        stackGroup.add(chip);

        // Crisp silver-platinum chamfered rim on Onyx chips so they pop against dark navy velvet
        if (onyxRimGeo) {
          const rim = new THREE.Mesh(onyxRimGeo, onyxPlatinumRimMat);
          rim.rotation.x = Math.PI / 2;
          rim.position.set(ox, oy + 0.055, oz);
          stackGroup.add(rim);
        }
      }

      // Count badge floating in front of stack
      const badgeTex = createBadgeTexture(
        `${GEM_LABELS[color].split(' ')[0]} · ${count}`,
        count > 0 ? '#0F172A' : '#334155',
        count > 0 ? '#F8FAFC' : '#94A3B8'
      );
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.42),
        new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true })
      );
      badge.position.set(0, 0.14, 0.92);
      badge.rotation.x = -Math.PI / 3.2;
      stackGroup.add(badge);

      group.add(stackGroup);
      chipInteractiveMeshesRef.current.push(stackGroup);
    });

    // 2. Sculpted 3D Noble Tiles on gilded display stands across the back arc (z = -3.45)
    const nobleCount = view.nobles.length;
    view.nobles.forEach((noble, idx) => {
      const span = 1.65;
      const x = (idx - (nobleCount - 1) / 2) * span;
      const z = -3.45 + Math.abs(idx - (nobleCount - 1) / 2) * 0.22;

      const nobleGroup = new THREE.Group();
      nobleGroup.position.set(x, 0.04, z);
      nobleGroup.rotation.y = -(idx - (nobleCount - 1) / 2) * 0.09;

      // Gilded wooden pedestal stand
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(1.24, 0.12, 0.42),
        new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.35, metalness: 0.65 })
      );
      stand.position.y = 0.06;
      stand.castShadow = true;
      nobleGroup.add(stand);

      // Upright Noble crest plaque
      const crestTex = createNobleCrestTexture(noble);
      const plaqueSide = new THREE.MeshStandardMaterial({
        color: '#D97706',
        roughness: 0.3,
        metalness: 0.72,
      });
      const plaqueFace = new THREE.MeshStandardMaterial({
        map: crestTex,
        roughness: 0.4,
        metalness: 0.12,
      });
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.28, 0.1), [
        plaqueSide,
        plaqueSide,
        plaqueSide,
        plaqueSide,
        plaqueFace,
        plaqueSide,
      ]);
      plaque.position.set(0, 0.72, -0.02);
      plaque.rotation.x = -0.22;
      plaque.castShadow = true;
      plaque.receiveShadow = true;
      nobleGroup.add(plaque);

      group.add(nobleGroup);
    });

    // 3. Twelve Face-Up 3D Development Cards (3 tiers x 4 cards) directly on the velvet table
    const tierRowZ: Record<1 | 2 | 3, number> = { 3: -1.75, 2: -0.55, 1: 0.65 };
    const cardGeo = new THREE.BoxGeometry(0.94, 0.045, 1.06);
    const cardEdgeMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.32,
      metalness: 0.68,
    });
    const currentMyPlayer =
      (mySeatIndex >= 0 ? view.players[mySeatIndex] : null) ??
      view.players.find((p) => p.playerId === myPlayerId) ??
      null;

    ([3, 2, 1] as const).forEach((tier) => {
      const rowZ = tierRowZ[tier];
      view.market[tier].forEach((card, slotIdx) => {
        if (!card) return;
        const cardX = (slotIdx - 1.5) * 1.18;
        const affordable = Boolean(currentMyPlayer && canPlayerAffordCard(currentMyPlayer, card));
        const cardGroup = new THREE.Group();
        cardGroup.position.set(cardX, 0.05, rowZ);
        cardGroup.userData = { kind: 'marketCard', cardId: card.id, tier };

        const faceTex = createMarketCardTexture(card, affordable);
        const topMat = new THREE.MeshStandardMaterial({
          map: faceTex,
          roughness: 0.36,
          metalness: 0.08,
        });
        const cardMesh = new THREE.Mesh(cardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          topMat,
          cardEdgeMat,
          cardEdgeMat,
          cardEdgeMat,
        ]);
        cardMesh.position.y = 0.0225;
        cardMesh.castShadow = true;
        cardMesh.receiveShadow = true;
        cardGroup.add(cardMesh);

        group.add(cardGroup);
        cardInteractiveMeshesRef.current.push(cardGroup);
      });
    });

    // 4. Three 3D Tier Development Decks on left wing aligned with the 3 card rows (clickable for blind reserve)
    ([3, 2, 1] as const).forEach((tier) => {
      const deckCount = view.deckCounts[tier];
      const deckGroup = new THREE.Group();
      deckGroup.position.set(-4.35, 0.04, tierRowZ[tier]);
      deckGroup.rotation.y = 0.14;
      deckGroup.userData = { kind: 'tierDeck', tier };

      const height = Math.max(0.08, Math.min(0.62, deckCount * 0.018));
      const topTex = createDeckTopTexture(tier, deckCount);
      const sideMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.7 });
      const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.45 });

      const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, height, 1.12), [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      deckMesh.position.y = height / 2;
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      deckGroup.add(deckMesh);

      group.add(deckGroup);
      deckInteractiveMeshesRef.current.push(deckGroup);
    });

    // 5. Player prestige badges on right wing
    view.players.forEach((p, idx) => {
      const badgeTex = createBadgeTexture(
        `${p.name.slice(0, 9)} · ${p.points}đ`,
        p.seatIndex === view.currentSeat ? '#7C3AED' : '#1E293B',
        '#FFFFFF'
      );
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.85, 0.54),
        new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true })
      );
      plaque.position.set(4.55, 0.18, -1.65 + idx * 0.92);
      plaque.rotation.x = -Math.PI / 3.4;
      plaque.rotation.y = -0.22;
      group.add(plaque);
    });
  }, [view, viewMode, webglFailed, myPlayerId, mySeatIndex]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const el = mountRef.current;
    const aspect = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 16 / 10;
    const pScale = aspect < 1.1 ? Math.min(1.34, 1.1 / Math.max(0.62, aspect)) : 1;
    cameraRef.current.position.set(0, 6.8 * pScale, 11.4 * pScale);
    controlsRef.current.target.set(0, 0.25, aspect < 1 ? -0.1 : -0.25);
    controlsRef.current.update();
  };

  if (!view) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300">
        Đang khởi tạo bàn Đá Quý Hoàng Gia...
      </div>
    );
  }

  const availableBankColors = GEM_COLORS.filter((c) => view.bank[c] > 0);
  const requiredDistinct = Math.min(3, availableBankColors.length);
  const canConfirmTake3 =
    isMyTurn &&
    !view.pendingDiscard &&
    takeDoubleColor === null &&
    requiredDistinct > 0 &&
    selectedGems.length === requiredDistinct;
  const canConfirmTake2 =
    isMyTurn &&
    !view.pendingDiscard &&
    takeDoubleColor !== null &&
    view.bank[takeDoubleColor] >= 4;

  const confirmGemAction = () => {
    if (canConfirmTake2 && takeDoubleColor) {
      void dispatchAction({ type: 'TAKE_2_SAME_GEMS', color: takeDoubleColor });
      setTakeDoubleColor(null);
    } else if (canConfirmTake3) {
      void dispatchAction({ type: 'TAKE_3_GEMS', colors: selectedGems });
      setSelectedGems([]);
    }
  };

  const renderCardTile = (card: SplendorCard | null, tier: 1 | 2 | 3, slotIdx: number, fromReserved = false) => {
    if (!card) {
      return (
        <div
          key={`empty_${tier}_${slotIdx}`}
          className="flex h-[82px] items-center justify-center rounded-lg border border-dashed border-white/10 bg-slate-900/40 text-[10px] text-slate-500"
        >
          Trống
        </div>
      );
    }
    const payment = myPlayer ? computeCardPayment(myPlayer, card) : { affordable: false, goldNeeded: 0 };
    const canBuy = isMyTurn && !view.pendingDiscard && payment.affordable;
    const canReserve =
      !fromReserved &&
      isMyTurn &&
      !view.pendingDiscard &&
      Boolean(myPlayer && myPlayer.reserved.length < 3);
    const nonZeroCosts = GEM_COLORS.filter((c) => card.cost[c] > 0);

    return (
      <div
        key={card.id}
        className={`group relative flex flex-col justify-between rounded-lg border p-1.5 transition-all ${
          canBuy
            ? 'border-amber-400/70 bg-slate-900/90 shadow-[0_0_12px_rgba(245,158,11,0.22)]'
            : 'border-white/10 bg-slate-900/80'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1">
            <span
              className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${GEM_PILL_CLASS[card.bonus]}`}
              title={`Thưởng vĩnh viễn: ${GEM_LABELS[card.bonus]}`}
            >
              <GemIconSvg color={card.bonus} className="h-3 w-3" />
            </span>
            {card.points > 0 ? (
              <span className="text-xs font-black text-amber-300">{card.points}đ</span>
            ) : (
              <span className="text-[10px] font-semibold text-slate-500">0đ</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {canBuy && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void dispatchAction({ type: 'BUY_CARD', cardId: card.id, fromReserved })}
                className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                Mua
              </button>
            )}
            {canReserve && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void dispatchAction({ type: 'RESERVE_CARD', cardId: card.id })}
                title="Giữ chỗ thẻ (+1 Vàng nếu còn)"
                className="rounded border border-white/15 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                Giữ
              </button>
            )}
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {nonZeroCosts.map((c) => {
            const eff = Math.max(0, card.cost[c] - myBonuses[c]);
            const have = myPlayer?.tokens[c] ?? 0;
            const met = have >= eff;
            return (
              <span
                key={c}
                className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold leading-none ${GEM_PILL_CLASS[c]} ${
                  eff === 0 ? 'opacity-50 line-through' : met ? 'ring-1 ring-emerald-400/70' : ''
                }`}
                title={`${GEM_LABELS[c]}: giá gốc ${card.cost[c]}, cần trả ${eff}`}
              >
                <span>{card.cost[c]}</span>
              </span>
            );
          })}
        </div>
      </div>
    );
  };

  const effective2D = viewMode === '2d' || webglFailed;
  const marketCardCount = ([3, 2, 1] as const).reduce(
    (sum, t) => sum + view.market[t].filter(Boolean).length,
    0
  );
  const selectedTableCard: SplendorCard | null = (() => {
    if (!selectedTableCardId) return null;
    for (const t of [3, 2, 1] as const) {
      const found = view.market[t].find((c) => c?.id === selectedTableCardId);
      if (found) return found;
    }
    return null;
  })();

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl select-none">
      {/* 3D Tabletop Canvas or Full Crisp Dark-Slate 2D Splendor Table */}
      {effective2D ? (
        <div
          key="splendor-2d"
          className="h-full w-full overflow-y-auto bg-gradient-to-b from-[#0F172A] via-[#111827] to-[#0B1220] px-2.5 pb-[185px] pt-[74px] sm:px-4 sm:pb-[170px] sm:pt-[78px]"
        >
          <div className="mx-auto max-w-[860px] space-y-2.5">
            {/* 2D Nobles Row */}
            <div className="rounded-xl border border-amber-400/25 bg-slate-900/80 p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Crown className="h-3.5 w-3.5" />
                  Quý Tộc ({view.nobles.length})
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                  <Gem className="h-3 w-3 text-purple-400" />
                  Bàn 2D Đá Quý Hoàng Gia
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {view.nobles.length === 0 ? (
                  <span className="text-[11px] text-slate-500">Tất cả Quý tộc đã được chiêu mộ.</span>
                ) : (
                  view.nobles.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-indigo-950/75 px-2.5 py-1.5 shadow-sm"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">
                        +3
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-bold text-slate-100">{n.name}</div>
                        <div className="mt-0.5 flex items-center gap-1">
                          {GEM_COLORS.filter((c) => n.req[c] > 0).map((c) => (
                            <span
                              key={c}
                              className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded border px-1 text-[9px] font-extrabold ${GEM_PILL_CLASS[c]}`}
                            >
                              {n.req[c]}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 2D 3 Market Tiers x 4 Cards */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950/65 p-2.5">
              {([3, 2, 1] as const).map((tier) => (
                <div key={tier} className="grid grid-cols-[66px_repeat(4,minmax(0,1fr))] gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    disabled={
                      !isMyTurn ||
                      view.pendingDiscard ||
                      busy ||
                      view.deckCounts[tier] <= 0 ||
                      (myPlayer?.reserved.length ?? 3) >= 3
                    }
                    onClick={() => handleBlindReserveTier(tier)}
                    title={`Giữ chỗ úp 1 thẻ từ chồng ${TIER_STYLES[tier].label} (+1 Vàng)`}
                    className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition hover:brightness-110 disabled:opacity-55 ${TIER_STYLES[tier].badge}`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-extrabold">{TIER_STYLES[tier].label}</span>
                    <span className="text-[9px] opacity-85">{view.deckCounts[tier]} lá</span>
                  </button>
                  {view.market[tier].map((card, idx) => renderCardTile(card, tier, idx, false))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div key="splendor-3d" ref={mountRef} className="h-full w-full" />
      )}

      {/* Floating +VP / Noble Visitor Celebration Toast */}
      {vpToast && (
        <div
          key={vpToast.key}
          className="pointer-events-none absolute inset-x-0 top-[68px] z-30 flex justify-center px-3"
        >
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-extrabold shadow-2xl backdrop-blur-md animate-fg-scale-in ${
              vpToast.isNoble
                ? 'border-amber-300 bg-gradient-to-r from-amber-500/95 to-yellow-400/95 text-slate-950'
                : 'border-purple-400/70 bg-slate-900/95 text-amber-300'
            }`}
          >
            {vpToast.isNoble ? <Crown className="h-4 w-4" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>{vpToast.text}</span>
          </div>
        </div>
      )}

      {/* Top HUD: Players & Status */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {view.players.map((p) => {
            const active = view.winnerSeat === null && p.seatIndex === view.currentSeat;
            const isMe = p.seatIndex === effectiveMySeat;
            const pTotal = getPlayerTokenTotal(p);
            const pBonuses = getPlayerBonuses(p);
            const nonZeroBonuses = GEM_COLORS.filter((c) => pBonuses[c] > 0);
            return (
              <div
                key={p.seatIndex}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 backdrop-blur-md transition-all ${
                  active
                    ? 'border-amber-400/80 bg-slate-900/90 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                    : 'border-white/10 bg-slate-950/75'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
                    <span className="max-w-[74px] truncate">{p.name}</span>
                    {isMe && <span className="text-[9px] text-amber-300">(Bạn)</span>}
                    <span className="font-extrabold text-amber-300">{p.points}đ</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-300">{pTotal}/10</span>
                    {nonZeroBonuses.length > 0 ? (
                      <div className="flex items-center gap-0.5">
                        {nonZeroBonuses.map((c) => (
                          <span
                            key={c}
                            title={`${GEM_LABELS[c]}: +${pBonuses[c]} mỏ vĩnh viễn`}
                            className={`inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full border px-1 text-[8px] font-black leading-none ${GEM_PILL_CLASS[c]}`}
                          >
                            {pBonuses[c]}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span>{p.purchased.length} thẻ</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {view.finalRound && view.winnerSeat === null && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-950/85 px-2.5 py-1 text-[11px] font-bold text-rose-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Vòng Cuối
            </span>
          )}
          {/* [3D | 2D] View Mode Toggle */}
          <div className="inline-flex items-center rounded-lg border border-white/15 bg-slate-950/85 p-0.5 text-[11px] font-bold backdrop-blur-md">
            <button
              type="button"
              disabled={webglFailed}
              onClick={() => setViewMode('3d')}
              className={`rounded-md px-2 py-1 transition disabled:opacity-40 ${
                !effective2D ? 'bg-purple-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`rounded-md px-2 py-1 transition ${
                effective2D ? 'bg-purple-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              2D
            </button>
          </div>
          {!effective2D && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedTableCardId(null);
                  setMarketOpen((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-gradient-to-r from-amber-500/25 via-purple-600/35 to-violet-600/30 px-2.5 py-1.5 text-xs font-bold text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.32)] backdrop-blur-md transition hover:brightness-115"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
                <span>Chợ Thẻ ({marketCardCount})</span>
                {marketOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={resetCamera}
                title="Đặt lại góc nhìn 3D"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/85 text-slate-200 backdrop-blur-md hover:bg-slate-800"
              >
                <Compass className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Collapsible 3x4 Development Market Overlay (3D mode only; 2D mode displays directly on board) */}
      {!effective2D && marketOpen && (
        <div className="pointer-events-auto absolute left-2.5 right-2.5 top-[66px] z-10 mx-auto max-h-[255px] sm:max-h-[345px] max-w-[780px] overflow-y-auto rounded-xl border border-white/15 bg-slate-950/82 p-2.5 shadow-2xl backdrop-blur-md">
          {/* Nobles strip */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 border-b border-white/10 pb-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
              <Crown className="h-3.5 w-3.5" />
              <span>Quý Tộc ({view.nobles.length})</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {view.nobles.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center gap-1 rounded-md border border-amber-400/35 bg-indigo-950/80 px-2 py-0.5 text-[10px]"
                  title={`${n.name} (+3 điểm Uy tín)`}
                >
                  <span className="font-bold text-amber-300">+3</span>
                  {GEM_COLORS.filter((c) => n.req[c] > 0).map((c) => (
                    <span
                      key={c}
                      className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded border px-1 text-[9px] font-extrabold ${GEM_PILL_CLASS[c]}`}
                    >
                      {n.req[c]}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* 3 Tiers x 4 Cards */}
          <div className="space-y-1.5">
            {([3, 2, 1] as const).map((tier) => (
              <div key={tier} className="grid grid-cols-[62px_repeat(4,minmax(0,1fr))] gap-1.5">
                <button
                  type="button"
                  disabled={!isMyTurn || view.pendingDiscard || busy || view.deckCounts[tier] <= 0 || (myPlayer?.reserved.length ?? 3) >= 3}
                  onClick={() => handleBlindReserveTier(tier)}
                  title={`Giữ chỗ úp 1 thẻ từ chồng ${TIER_STYLES[tier].label} (+1 Vàng)`}
                  className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1 text-center transition hover:brightness-110 disabled:opacity-55 ${TIER_STYLES[tier].badge}`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span className="text-[10px] font-extrabold">{TIER_STYLES[tier].label}</span>
                  <span className="text-[9px] opacity-85">{view.deckCounts[tier]} lá</span>
                </button>
                {view.market[tier].map((card, idx) => renderCardTile(card, tier, idx, false))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sleek Compact 3D Card Action Popover (when clicking a face-up 3D card on the velvet table) */}
      {!effective2D && !marketOpen && selectedTableCard && (() => {
        const payment = myPlayer
          ? computeCardPayment(myPlayer, selectedTableCard)
          : { affordable: false, goldNeeded: 0 };
        const canBuy = isMyTurn && !view.pendingDiscard && payment.affordable;
        const canReserve =
          isMyTurn && !view.pendingDiscard && Boolean(myPlayer && myPlayer.reserved.length < 3);
        const nonZeroCosts = GEM_COLORS.filter((c) => selectedTableCard.cost[c] > 0);
        return (
          <div className="pointer-events-auto absolute bottom-[126px] left-3 right-3 z-20 mx-auto max-w-sm rounded-xl border border-amber-400/50 bg-slate-950/92 p-3 shadow-2xl backdrop-blur-md animate-fg-scale-in">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border ${GEM_PILL_CLASS[selectedTableCard.bonus]}`}
                >
                  <GemIconSvg color={selectedTableCard.bonus} className="h-3.5 w-3.5" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] ${TIER_STYLES[selectedTableCard.tier].badge}`}>
                      {TIER_STYLES[selectedTableCard.tier].label}
                    </span>
                    <span className="text-amber-300">
                      {selectedTableCard.points > 0 ? `+${selectedTableCard.points}đ Uy tín` : 'Thẻ mỏ đá'}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {nonZeroCosts.map((c) => {
                      const eff = Math.max(0, selectedTableCard.cost[c] - myBonuses[c]);
                      const have = myPlayer?.tokens[c] ?? 0;
                      const met = have >= eff;
                      return (
                        <span
                          key={c}
                          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-bold leading-none ${GEM_PILL_CLASS[c]} ${
                            eff === 0 ? 'opacity-50 line-through' : met ? 'ring-1 ring-emerald-400/80' : ''
                          }`}
                        >
                          <span>{selectedTableCard.cost[c]}</span>
                          <span className="text-[9px] opacity-85">{GEM_LABELS[c].split(' ')[0]}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableCardId(null)}
                title="Đóng"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center gap-1.5">
              <Button
                size="sm"
                disabled={busy || !canBuy}
                onClick={() => {
                  const id = selectedTableCard.id;
                  setSelectedTableCardId(null);
                  void dispatchAction({ type: 'BUY_CARD', cardId: id, fromReserved: false });
                }}
                className="h-8 flex-1 bg-amber-500 px-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                Mua thẻ{payment.goldNeeded > 0 ? ` (${payment.goldNeeded} Vàng)` : ''}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !canReserve}
                onClick={() => {
                  const id = selectedTableCard.id;
                  setSelectedTableCardId(null);
                  void dispatchAction({ type: 'RESERVE_CARD', cardId: id });
                }}
                className="h-8 flex-1 border-purple-400/45 bg-purple-950/60 px-2.5 text-xs font-bold text-purple-100 hover:bg-purple-900/70 disabled:opacity-40"
              >
                <Bookmark className="mr-1 h-3.5 w-3.5" />
                Giữ chỗ{view.bank.gold > 0 ? ' (+1 Vàng)' : ''}
              </Button>
              <button
                type="button"
                onClick={() => setSelectedTableCardId(null)}
                className="h-8 rounded-lg border border-white/15 bg-slate-900 px-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                Đóng
              </button>
            </div>
          </div>
        );
      })()}

      {/* Bottom Interactive Gem Bank + My Hand Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-2.5 sm:p-3">
        <div className="pointer-events-auto mx-auto max-w-[860px] rounded-xl border border-white/15 bg-slate-950/88 p-2.5 shadow-2xl backdrop-blur-md">
          {/* Status / Error banner */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-medium text-slate-300">
              {errorMsg ? (
                <span className="font-semibold text-rose-400">{errorMsg}</span>
              ) : (
                view.lastActionText
              )}
            </span>
            {myPlayer && (
              <span className="shrink-0 font-semibold text-slate-400">
                Trên tay: <strong className="text-slate-100">{myTokenTotal}/10</strong> chip ·{' '}
                Giữ chỗ: <strong className="text-slate-100">{myPlayer.reserved.length}/3</strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Clickable Gem Bank Strip (synced with 3D chip stacks!) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {TOKEN_COLORS.map((c) => {
                const count = view.bank[c];
                const isSel3 = c !== 'gold' && selectedGems.includes(c);
                const isSel2 = c !== 'gold' && takeDoubleColor === c;
                const myQty = myPlayer?.tokens[c] ?? 0;
                const myBonus = c !== 'gold' ? myBonuses[c] : 0;

                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!isMyTurn || view.pendingDiscard || busy || c === 'gold' || count <= 0}
                    onClick={() => handleGemChipClick(c)}
                    title={`${GEM_LABELS[c]} — Ngân hàng: ${count} | Bạn có: ${myQty} chip${c !== 'gold' ? `, +${myBonus} mỏ` : ''}`}
                    className={`relative flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-bold transition-all disabled:cursor-default ${
                      isSel2
                        ? 'border-amber-400 bg-amber-500/25 text-amber-200 ring-2 ring-amber-400/70'
                        : isSel3
                        ? 'border-sky-400 bg-sky-500/25 text-sky-100 ring-2 ring-sky-400/70'
                        : 'border-white/15 bg-slate-900/90 text-slate-200 hover:border-white/35'
                    }`}
                  >
                    <GemIconSvg color={c} className="h-4 w-4 shrink-0" />
                    <div className="flex flex-col items-start leading-none">
                      <span className="text-[11px] font-extrabold">{count}</span>
                      <span className="text-[9px] font-normal text-slate-400">
                        {myQty}
                        {c !== 'gold' && myBonus > 0 ? `+${myBonus}` : ''}
                      </span>
                    </div>
                    {isSel2 && (
                      <span className="ml-0.5 rounded bg-amber-400 px-1 text-[9px] font-black text-slate-950">
                        ×2
                      </span>
                    )}
                    {isSel3 && (
                      <span className="ml-0.5 rounded bg-sky-400 px-1 text-[9px] font-black text-slate-950">
                        +1
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Confirm Gem Take Controls + Compact Market Toggle */}
            <div className="flex items-center gap-1.5">
              {!effective2D && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTableCardId(null);
                    setMarketOpen((v) => !v);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
                  <span>{marketOpen ? 'Ẩn Chợ Thẻ' : 'Mở Chợ Thẻ'}</span>
                </button>
              )}
              {(selectedGems.length > 0 || takeDoubleColor !== null) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGems([]);
                    setTakeDoubleColor(null);
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-300 hover:bg-slate-700"
                  title="Bỏ chọn đá quý"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <Button
                size="sm"
                disabled={busy || (!canConfirmTake3 && !canConfirmTake2)}
                onClick={confirmGemAction}
                className="h-8 bg-purple-600 px-3 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-40"
              >
                <Check className="mr-1 h-3.5 w-3.5" />
                {canConfirmTake2 && takeDoubleColor
                  ? `Lấy 2 ${GEM_LABELS[takeDoubleColor]}`
                  : `Lấy ${selectedGems.length}/${requiredDistinct || 3} Đá`}
              </Button>
            </div>
          </div>

          {/* My Reserved Cards strip (if any) */}
          {myPlayer && myPlayer.reserved.length > 0 && (
            <div className="mt-2 border-t border-white/10 pt-2">
              <div className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Bookmark className="h-3 w-3" />
                <span>Thẻ Đang Giữ Chỗ ({myPlayer.reserved.length}/3)</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {myPlayer.reserved.map((card, i) => renderCardTile(card, card.tier, i, true))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pending Discard Modal (> 10 tokens) */}
      {view.pendingDiscard && isMyTurn && myPlayer && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-slate-900 p-4 shadow-2xl">
            <h3 className="text-sm font-bold text-amber-300">
              Vượt giới hạn 10 chip — Cần trả lại {discardNeeded} chip
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Chọn đúng {discardNeeded} chip đá quý để hoàn về ngân hàng (đã chọn: {discardSelectedSum}/{discardNeeded}).
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {TOKEN_COLORS.map((c) => {
                const owned = myPlayer.tokens[c];
                const picked = discardSelection[c];
                return (
                  <div
                    key={c}
                    className="flex flex-col items-center rounded-xl border border-white/10 bg-slate-950/80 p-2"
                  >
                    <div className="flex items-center gap-1 text-xs font-bold text-slate-200">
                      <GemIconSvg color={c} className="h-4 w-4" />
                      <span>{GEM_LABELS[c].split(' ')[0]}</span>
                    </div>
                    <span className="mt-0.5 text-[10px] text-slate-400">Có: {owned}</span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={picked <= 0}
                        onClick={() =>
                          setDiscardSelection((prev) => ({ ...prev, [c]: Math.max(0, prev[c] - 1) }))
                        }
                        className="h-6 w-6 rounded bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                      >
                        -
                      </button>
                      <span className="w-4 text-center text-xs font-extrabold text-amber-300">
                        {picked}
                      </span>
                      <button
                        type="button"
                        disabled={picked >= owned || discardSelectedSum >= discardNeeded}
                        onClick={() =>
                          setDiscardSelection((prev) => ({ ...prev, [c]: prev[c] + 1 }))
                        }
                        className="h-6 w-6 rounded bg-slate-800 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <Button
              disabled={busy || discardSelectedSum !== discardNeeded}
              onClick={() => void dispatchAction({ type: 'DISCARD_GEMS', tokens: discardSelection })}
              className="mt-4 w-full bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
              Xác nhận trả {discardSelectedSum} chip
            </Button>
          </div>
        </div>
      )}

      {/* Victory Overlay */}
      {view.winnerSeat !== null && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-slate-900/95 p-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-white">Kết Thúc Ván Splendor</h3>
            <p className="mt-1 text-sm text-amber-300">{view.winReason}</p>
            <div className="mt-3 space-y-1.5 text-left">
              {view.players
                .slice()
                .sort((a, b) => b.points - a.points || a.purchased.length - b.purchased.length)
                .map((p, i) => (
                  <div
                    key={p.seatIndex}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs"
                  >
                    <span className="font-bold text-slate-100">
                      #{i + 1} {p.name}
                    </span>
                    <span className="text-slate-300">
                      <strong className="text-amber-300">{p.points}đ</strong> · {p.purchased.length} thẻ · {p.nobles.length} Quý tộc
                    </span>
                  </div>
                ))}
            </div>
            <Button
              onClick={() => void onRematch()}
              className="mt-4 w-full bg-purple-600 text-xs font-bold text-white hover:bg-purple-500"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Chơi Ván Mới
            </Button>
          </div>
        </div>
      )}

      <VictoryCelebration active={view.winnerSeat !== null && view.winnerSeat === mySeatIndex} />
    </div>
  );
}
