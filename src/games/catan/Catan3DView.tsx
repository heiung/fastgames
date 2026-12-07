import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ArrowLeftRight,
  Building2,
  Check,
  Compass,
  Crown,
  Dices,
  HandCoins,
  Home,
  RotateCcw,
  Route,
  ScrollText,
  Shield,
  SkipForward,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  CATAN_DEV_LABELS,
  CATAN_HEX_RADIUS,
  CATAN_RESOURCE_LABELS,
  CATAN_RESOURCES,
  getPlayerBankTradeRatio,
  getRobberStealCandidates,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  type CatanDevType,
  type CatanResource,
  type CatanTerrain,
  type CatanViewState,
} from '@shared/games/catan';
import { playCaptureSfx, playDiceSfx, playLoseSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
import {
  createBadgeTexture,
  createBeveledDieMesh,
  createDieMaterials,
  createWoodTexture,
  disposeSceneResources,
  rotationForDieTop,
} from '../threeHelpers';
import {
  createCoastalLighthouse,
  createLowPolyCloud,
  createSailingCaravel,
  createSkyDomeMesh,
} from '../sceneryBuilders';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

type BuildMode = 'NONE' | 'ROAD' | 'SETTLEMENT' | 'CITY';
type PopoverMode = 'NONE' | 'BANK' | 'TRADE' | 'DEV';

const TERRAIN_COLORS: Record<CatanTerrain, string> = {
  wood: '#166534',
  brick: '#B45309',
  wool: '#65A30D',
  grain: '#CA8A04',
  ore: '#475569',
  desert: '#D6B889',
};

const RESOURCE_BADGE_COLORS: Record<CatanResource, string> = {
  wood: 'bg-emerald-900/90 border-emerald-500/50 text-emerald-200',
  brick: 'bg-amber-900/90 border-orange-500/50 text-orange-200',
  wool: 'bg-lime-900/90 border-lime-500/50 text-lime-200',
  grain: 'bg-yellow-900/90 border-yellow-500/50 text-yellow-200',
  ore: 'bg-slate-800/90 border-slate-400/50 text-slate-200',
};

const NUMBER_PIPS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

function ResourceIconSvg({ resource, className = 'h-3.5 w-3.5' }: { resource: CatanResource; className?: string }) {
  if (resource === 'wood') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <polygon points="12,2 4,14 9,14 5,20 19,20 15,14 20,14" fill="#22C55E" />
        <rect x="10.5" y="19" width="3" height="3.5" fill="#78350F" />
      </svg>
    );
  }
  if (resource === 'brick') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <rect x="2" y="5" width="9" height="5" rx="1" fill="#EA580C" />
        <rect x="13" y="5" width="9" height="5" rx="1" fill="#C2410C" />
        <rect x="6" y="12" width="12" height="5" rx="1" fill="#F97316" />
        <rect x="2" y="18" width="9" height="4" rx="1" fill="#C2410C" />
        <rect x="13" y="18" width="9" height="4" rx="1" fill="#EA580C" />
      </svg>
    );
  }
  if (resource === 'wool') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <circle cx="9" cy="11" r="4.5" fill="#F8FAFC" />
        <circle cx="15" cy="10" r="4.5" fill="#F1F5F9" />
        <circle cx="12" cy="14" r="4.5" fill="#E2E8F0" />
        <circle cx="6.5" cy="14" r="3" fill="#E2E8F0" />
        <circle cx="17.5" cy="14" r="3" fill="#CBD5E1" />
      </svg>
    );
  }
  if (resource === 'grain') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path d="M12 22V4" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
        <ellipse cx="9" cy="8" rx="2.5" ry="1.4" transform="rotate(-30 9 8)" fill="#FDE047" />
        <ellipse cx="15" cy="8" rx="2.5" ry="1.4" transform="rotate(30 15 8)" fill="#FDE047" />
        <ellipse cx="9" cy="13" rx="2.5" ry="1.4" transform="rotate(-30 9 13)" fill="#EAB308" />
        <ellipse cx="15" cy="13" rx="2.5" ry="1.4" transform="rotate(30 15 13)" fill="#EAB308" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon points="3,20 9,6 15,20" fill="#94A3B8" />
      <polygon points="10,20 16,8 22,20" fill="#64748B" />
      <polygon points="9,6 7,10.5 11,10.5" fill="#F8FAFC" />
    </svg>
  );
}

function createNumberDiscTexture(num: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const isRed = num === 6 || num === 8;

  // Warm parchment chit disc
  ctx.fillStyle = '#FEF9EC';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isRed ? '#DC2626' : '#78350F';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(120, 53, 15, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();

  // Bold number
  ctx.fillStyle = isRed ? '#DC2626' : '#0F172A';
  ctx.font = '900 108px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 128, 114);

  // Probability pips
  const pips = NUMBER_PIPS[num] ?? 1;
  const gap = 22;
  const startX = 128 - ((pips - 1) * gap) / 2;
  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * gap, 188, 7.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createOceanRippleTexture(repeat = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Sunlit Mediterranean azure base
  ctx.fillStyle = '#0284C7';
  ctx.fillRect(0, 0, 512, 512);

  // Soft seamless caustic cells & deeper azure swells
  for (let i = 0; i < 42; i++) {
    const a = (i * 137.5 * Math.PI) / 180;
    const cx = ((Math.sin(a * 1.7 + i) * 0.5 + 0.5) * 512) % 512;
    const cy = ((Math.cos(a * 1.3 + i * 2) * 0.5 + 0.5) * 512) % 512;
    const rx = 38 + (i % 5) * 14;
    const ry = 18 + (i % 4) * 9;
    const isLight = i % 2 === 0;
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -rx || px > 512 + rx || py < -ry || py > 512 + ry) continue;
        const grad = ctx.createRadialGradient(px, py, 2, px, py, rx);
        if (isLight) {
          grad.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
          grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
          grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
        } else {
          grad.addColorStop(0, 'rgba(3, 105, 161, 0.28)');
          grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
        }
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.28);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Subtle sunlit wave crest ripples
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.22)';
  ctx.lineWidth = 2.5;
  for (let row = 0; row < 16; row++) {
    const baseY = row * 32 + 12;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = baseY + Math.sin((x / 512) * Math.PI * 4 + row * 1.1) * 5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

function createTerrainProps(terrain: CatanTerrain, hexId: number): THREE.Group {
  const g = new THREE.Group();
  const seed = hexId * 37 + 11;
  const pseudo = (n: number) => {
    const x = Math.sin(seed + n * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  if (terrain === 'wood') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.8 });
    const leafHi = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78 });
    const offsets: Array<[number, number]> = [
      [-0.65, -0.45],
      [0.62, -0.35],
      [-0.55, 0.52],
      [0.58, 0.48],
      [0.08, -0.78],
    ];
    offsets.forEach(([ox, oz], i) => {
      const h = 0.42 + pseudo(i) * 0.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.18, 6), trunkMat);
      trunk.position.set(ox, 0.09, oz);
      trunk.castShadow = true;
      g.add(trunk);

      const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, h, 7), i % 2 === 0 ? leafMat : leafHi);
      cone1.position.set(ox, 0.18 + h * 0.45, oz);
      cone1.castShadow = true;
      g.add(cone1);

      const cone2 = new THREE.Mesh(new THREE.ConeGeometry(0.15, h * 0.7, 7), leafHi);
      cone2.position.set(ox, 0.18 + h * 0.85, oz);
      cone2.castShadow = true;
      g.add(cone2);
    });
  } else if (terrain === 'ore') {
    const rockMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.85, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.65 });
    // Inner edges strictly >= 0.467 from center (zero clipping of r = 0.42 number disc)
    const peaks: Array<[number, number, number, number]> = [
      [-0.68, -0.44, 0.30, 0.72],
      [0.70, -0.26, 0.28, 0.62],
      [0.06, 0.76, 0.28, 0.54],
    ];
    peaks.forEach(([px, pz, rad, h]) => {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 5), rockMat);
      peak.position.set(px, h / 2, pz);
      peak.rotation.y = px * 2;
      peak.castShadow = true;
      g.add(peak);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.4, h * 0.34, 5), snowMat);
      cap.position.set(px, h * 0.84, pz);
      cap.rotation.y = px * 2;
      g.add(cap);
    });
  } else if (terrain === 'brick') {
    const clayMat = new THREE.MeshStandardMaterial({ color: '#C2410C', roughness: 0.85 });
    const brickMat = new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.8 });
    // Inner edges strictly >= 0.498 from center (zero clipping of r = 0.42 number disc)
    const hills: Array<[number, number, number]> = [
      [-0.68, -0.40, 0.26],
      [0.66, 0.46, 0.25],
      [0.48, -0.62, 0.22],
    ];
    hills.forEach(([hx, hz, r]) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), clayMat);
      mound.position.set(hx, 0, hz);
      mound.scale.set(1.12, 0.72, 1);
      mound.castShadow = true;
      g.add(mound);
    });
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.16), brickMat);
    stack.position.set(-0.56, 0.07, 0.58);
    stack.rotation.y = 0.4;
    stack.castShadow = true;
    g.add(stack);
  } else if (terrain === 'grain') {
    const wheatMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.75 });
    const bandMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.8 });
    const sheaves: Array<[number, number]> = [
      [-0.6, -0.36],
      [0.62, -0.3],
      [-0.5, 0.54],
      [0.55, 0.5],
    ];
    sheaves.forEach(([sx, sz]) => {
      const bundle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.32, 8), wheatMat);
      bundle.position.set(sx, 0.16, sz);
      bundle.castShadow = true;
      g.add(bundle);
      const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.05, 8), bandMat);
      tie.position.set(sx, 0.14, sz);
      g.add(tie);
    });
  } else if (terrain === 'wool') {
    const sheepMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.9 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });
    const flocks: Array<[number, number]> = [
      [-0.56, -0.36],
      [0.6, 0.32],
      [-0.44, 0.52],
    ];
    flocks.forEach(([fx, fz], i) => {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), sheepMat);
      body.position.set(fx, 0.12, fz);
      body.scale.set(1.25, 0.9, 0.95);
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), headMat);
      head.position.set(fx + (i % 2 === 0 ? 0.17 : -0.17), 0.14, fz);
      g.add(head);
    });
  } else {
    // Desert dunes
    const sandMat = new THREE.MeshStandardMaterial({ color: '#E3C796', roughness: 0.92 });
    const dune1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sandMat);
    dune1.position.set(-0.46, 0, -0.34);
    dune1.scale.set(1.4, 0.42, 0.9);
    g.add(dune1);
    const dune2 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sandMat);
    dune2.position.set(0.45, 0, 0.42);
    dune2.scale.set(1.3, 0.36, 0.95);
    g.add(dune2);
  }

  return g;
}

function createSettlementMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.12 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.5 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.3), mat);
  base.position.y = 0.12;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.22, 4), mat);
  roof.position.y = 0.35;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.31), trimMat);
  door.position.y = 0.08;
  g.add(door);

  return g;
}

function createCityMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.7 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.34), mat);
  hall.position.set(0, 0.13, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.26), mat);
  tower.position.set(-0.11, 0.26, 0);
  tower.castShadow = true;
  g.add(tower);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 4), goldMat);
  spire.position.set(-0.11, 0.65, 0);
  spire.rotation.y = Math.PI / 4;
  spire.castShadow = true;
  g.add(spire);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 4), mat);
  roof.position.set(0.13, 0.35, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  return g;
}

function createRobberMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.32, metalness: 0.35 });
  const ringMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.4, metalness: 0.2 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.23, 0.12, 16), mat);
  base.position.y = 0.06;
  base.castShadow = true;
  g.add(base);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), ringMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.52;
  g.add(collar);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.44, 16), mat);
  torso.position.y = 0.32;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat);
  head.position.y = 0.66;
  head.castShadow = true;
  g.add(head);

  return g;
}

export function Catan3DView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const view = room.gameState as CatanViewState | null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [buildMode, setBuildMode] = useState<BuildMode>('NONE');
  const [popover, setPopover] = useState<PopoverMode>('NONE');
  const [bankGive, setBankGive] = useState<CatanResource>('wood');
  const [bankWant, setBankWant] = useState<CatanResource>('brick');
  const [tradeGive, setTradeGive] = useState<Record<CatanResource, number>>({
    wood: 0,
    brick: 0,
    wool: 0,
    grain: 0,
    ore: 0,
  });
  const [tradeWant, setTradeWant] = useState<Record<CatanResource, number>>({
    wood: 0,
    brick: 0,
    wool: 0,
    grain: 0,
    ore: 0,
  });
  const [yopRes1, setYopRes1] = useState<CatanResource>('wood');
  const [yopRes2, setYopRes2] = useState<CatanResource>('brick');
  const [monoRes, setMonoRes] = useState<CatanResource>('ore');
  const [robberVictimChoice, setRobberVictimChoice] = useState<{
    hexId: number;
    victims: number[];
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastHarvestText, setLastHarvestText] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const boardGroupRef = useRef<THREE.Group | null>(null);
  const piecesGroupRef = useRef<THREE.Group | null>(null);
  const beaconsGroupRef = useRef<THREE.Group | null>(null);
  const harvestGroupRef = useRef<THREE.Group | null>(null);
  const diceTrayGroupRef = useRef<THREE.Group | null>(null);
  const diceTrayCueRef = useRef<THREE.Mesh | null>(null);
  const canRollRef = useRef<boolean>(false);
  const interactiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const harvestPulsesRef = useRef<Array<{ mesh: THREE.Mesh; startTime: number; duration: number }>>([]);
  const seenRoadsRef = useRef<Set<number>>(new Set());
  const seenBuildingsRef = useRef<Map<number, 'SETTLEMENT' | 'CITY'>>(new Map());
  const pieceSpawnTimesRef = useRef<Map<string, number>>(new Map());
  const piecesInitializedRef = useRef<boolean>(false);
  const prevRobberHexIdRef = useRef<number | null>(null);
  const robberMeshRef = useRef<THREE.Group | null>(null);
  const robberAnimRef = useRef<{
    from: THREE.Vector3;
    to: THREE.Vector3;
    startTime: number;
    duration: number;
  } | null>(null);
  const diceRef = useRef<{
    d1: THREE.Mesh;
    d2: THREE.Mesh;
    spinUntil: number;
    target1: [number, number, number];
    target2: [number, number, number];
  } | null>(null);
  const boardBuiltKeyRef = useRef<string>('');

  const effectiveMySeat = useMemo(() => {
    if (!view) return mySeatIndex;
    if (view.mySeat >= 0) return view.mySeat;
    const found = view.players.find((p) => p.playerId === myPlayerId);
    return found ? found.seatIndex : mySeatIndex;
  }, [view, myPlayerId, mySeatIndex]);

  const myPlayer = useMemo(() => {
    if (!view || effectiveMySeat < 0) return null;
    return view.players[effectiveMySeat] ?? null;
  }, [view, effectiveMySeat]);

  const myRes = myPlayer?.myResources ?? { wood: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
  const isMyTurn = Boolean(view && view.winnerSeat === null && view.currentSeat === effectiveMySeat);
  const canRoll = Boolean(isMyTurn && view?.phase === 'ROLL' && !busy);
  canRollRef.current = canRoll;

  // Auto-select road build mode when Road Building free roads are active
  useEffect(() => {
    if (!view || !isMyTurn) {
      setBuildMode('NONE');
      return;
    }
    if (view.phase === 'MAIN' && view.freeRoadsLeft > 0) {
      setBuildMode('ROAD');
    } else if (view.phase !== 'MAIN') {
      setBuildMode('NONE');
    }
  }, [view?.phase, view?.freeRoadsLeft, isMyTurn]);

  // Dice sound & spin animation + harvest production pulse + move/robber/win SFX
  const prevPhaseRef = useRef<CatanViewState['phase'] | null>(null);
  const prevDiceValRef = useRef<string>('');
  const prevMoveRef = useRef<number>(-1);
  const prevRobberForSfxRef = useRef<number | null>(null);
  const prevWinnerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!view) return;

    if (prevMoveRef.current > view.moveCount) {
      // New match / rematch reset
      prevPhaseRef.current = view.phase;
      prevDiceValRef.current = `${view.dice[0]}_${view.dice[1]}`;
      prevMoveRef.current = view.moveCount;
      prevRobberForSfxRef.current = view.robberHexId;
      prevWinnerRef.current = view.winnerSeat;
      setLastHarvestText(null);
      return;
    }

    const hasDice = view.dice[0] > 0 && view.dice[1] > 0;
    const diceValKey = `${view.dice[0]}_${view.dice[1]}`;

    if (prevMoveRef.current < 0) {
      if (hasDice && diceRef.current) {
        diceRef.current.target1 = rotationForDieTop(view.dice[0]);
        diceRef.current.target2 = rotationForDieTop(view.dice[1]);
      }
      prevPhaseRef.current = view.phase;
      prevDiceValRef.current = diceValKey;
      prevMoveRef.current = view.moveCount;
      prevRobberForSfxRef.current = view.robberHexId;
      prevWinnerRef.current = view.winnerSeat;
      return;
    }

    const rolledIntoRobber = view.phase === 'MOVE_ROBBER' && !view.playedDevThisTurn;
    const justRolled =
      hasDice &&
      view.moveCount > prevMoveRef.current &&
      ((prevPhaseRef.current === 'ROLL' && (view.phase === 'MAIN' || rolledIntoRobber)) ||
        (prevPhaseRef.current !== 'MAIN' &&
          view.phase === 'MAIN' &&
          diceValKey !== prevDiceValRef.current));

    const robberMoved =
      prevRobberForSfxRef.current !== null && prevRobberForSfxRef.current !== view.robberHexId;

    if (justRolled) {
      playDiceSfx();
      if (diceRef.current) {
        diceRef.current.target1 = rotationForDieTop(view.dice[0]);
        diceRef.current.target2 = rotationForDieTop(view.dice[1]);
        diceRef.current.spinUntil = performance.now() + 650;
      }

      const sum = view.dice[0] + view.dice[1];
      if (sum !== 7) {
        const producing = view.hexes.filter(
          (hex) =>
            hex.numberToken === sum &&
            hex.id !== view.robberHexId &&
            hex.terrain !== 'desert'
        );
        const hGroup = harvestGroupRef.current;
        if (hGroup) {
          for (const old of harvestPulsesRef.current) {
            hGroup.remove(old.mesh);
            old.mesh.geometry.dispose();
            (old.mesh.material as THREE.Material).dispose();
          }
          harvestPulsesRef.current = [];
          const nowTs = performance.now();
          for (const hex of producing) {
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(CATAN_HEX_RADIUS * 0.62, CATAN_HEX_RADIUS * 0.94, 6),
              new THREE.MeshBasicMaterial({
                color: '#FACC15',
                transparent: true,
                opacity: 0.92,
                side: THREE.DoubleSide,
              })
            );
            ring.position.set(hex.x, 0.25, hex.z);
            ring.rotation.x = -Math.PI / 2;
            ring.rotation.z = Math.PI / 6;
            hGroup.add(ring);
            harvestPulsesRef.current.push({ mesh: ring, startTime: nowTs, duration: 1100 });
          }
        }
        if (producing.length > 0) {
          const uniqueRes = Array.from(
            new Set(producing.map((h) => CATAN_RESOURCE_LABELS[h.terrain as CatanResource]))
          );
          setLastHarvestText(`Tung ${sum} · Thu hoạch: ${uniqueRes.join(', ')}`);
        } else {
          setLastHarvestText(`Tung ${sum} · Không có ô sản xuất`);
        }
      } else {
        setLastHarvestText('Tung 7 · Tướng Cướp xuất hiện!');
      }
    } else if (robberMoved) {
      playCaptureSfx(true);
    } else if (view.moveCount > prevMoveRef.current) {
      playMoveSfx();
    }

    if (prevWinnerRef.current === null && view.winnerSeat !== null) {
      if (view.winnerSeat === mySeatIndex) playWinSfx();
      else if (mySeatIndex >= 0) playLoseSfx();
    }

    prevPhaseRef.current = view.phase;
    prevDiceValRef.current = diceValKey;
    prevMoveRef.current = view.moveCount;
    prevRobberForSfxRef.current = view.robberHexId;
    prevWinnerRef.current = view.winnerSeat;
  }, [
    view?.dice,
    view?.phase,
    view?.moveCount,
    view?.winnerSeat,
    view?.robberHexId,
    view?.playedDevThisTurn,
    view?.hexes,
    mySeatIndex,
  ]);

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

  // Compute context-sensitive valid 3D click targets
  const validTargets = useMemo(() => {
    if (!view || !isMyTurn) {
      return { vertices: [] as number[], edges: [] as number[], hexes: [] as number[], mode: 'NONE' as string };
    }
    if (view.phase === 'SETUP_SETTLEMENT') {
      return {
        vertices: getValidSettlementVertices(view, effectiveMySeat),
        edges: [],
        hexes: [],
        mode: 'PLACE_SETTLEMENT',
      };
    }
    if (view.phase === 'SETUP_ROAD') {
      return {
        vertices: [],
        edges: getValidRoadEdges(view, effectiveMySeat),
        hexes: [],
        mode: 'PLACE_ROAD',
      };
    }
    if (view.phase === 'MOVE_ROBBER') {
      return {
        vertices: [],
        edges: [],
        hexes: view.hexes.filter((h) => h.id !== view.robberHexId).map((h) => h.id),
        mode: 'MOVE_ROBBER',
      };
    }
    if (view.phase === 'MAIN') {
      if (buildMode === 'ROAD') {
        return {
          vertices: [],
          edges: getValidRoadEdges(view, effectiveMySeat),
          hexes: [],
          mode: 'BUILD_ROAD',
        };
      }
      if (buildMode === 'SETTLEMENT') {
        return {
          vertices: getValidSettlementVertices(view, effectiveMySeat),
          edges: [],
          hexes: [],
          mode: 'BUILD_SETTLEMENT',
        };
      }
      if (buildMode === 'CITY') {
        return {
          vertices: getValidCityVertices(view, effectiveMySeat),
          edges: [],
          hexes: [],
          mode: 'BUILD_CITY',
        };
      }
    }
    return { vertices: [], edges: [], hexes: [], mode: 'NONE' };
  }, [view, isMyTurn, effectiveMySeat, buildMode]);

  const handle3DHit = useCallback(
    (userData: { kind: string; id: number }) => {
      if (!view || !isMyTurn || busy) return;
      if (userData.kind === 'diceTray' && view.phase === 'ROLL') {
        void dispatchAction({ type: 'ROLL_DICE' });
        return;
      }
      if (userData.kind === 'vertex') {
        if (view.phase === 'SETUP_SETTLEMENT') {
          void dispatchAction({ type: 'PLACE_SETTLEMENT', vertexId: userData.id });
        } else if (view.phase === 'MAIN' && buildMode === 'SETTLEMENT') {
          void dispatchAction({ type: 'BUILD_SETTLEMENT', vertexId: userData.id });
          setBuildMode('NONE');
        } else if (view.phase === 'MAIN' && buildMode === 'CITY') {
          void dispatchAction({ type: 'BUILD_CITY', vertexId: userData.id });
          setBuildMode('NONE');
        }
      } else if (userData.kind === 'edge') {
        if (view.phase === 'SETUP_ROAD') {
          void dispatchAction({ type: 'PLACE_ROAD', edgeId: userData.id });
        } else if (view.phase === 'MAIN' && buildMode === 'ROAD') {
          void dispatchAction({ type: 'BUILD_ROAD', edgeId: userData.id });
          if (view.freeRoadsLeft <= 1) setBuildMode('NONE');
        }
      } else if (userData.kind === 'hex' && view.phase === 'MOVE_ROBBER') {
        const counts = view.players.map((p) => p.resourceCount);
        const victims = getRobberStealCandidates(view, userData.id, effectiveMySeat, counts);
        if (victims.length > 1) {
          setRobberVictimChoice({ hexId: userData.id, victims });
        } else {
          void dispatchAction({
            type: 'MOVE_ROBBER',
            hexId: userData.id,
            stealSeat: victims[0],
          });
        }
      }
    },
    [view, isMyTurn, busy, buildMode, effectiveMySeat, dispatchAction]
  );

  const hitHandlerRef = useRef(handle3DHit);
  hitHandlerRef.current = handle3DHit;

  // Initialize Three.js 3D Ocean + Island Diorama Scene
  useEffect(() => {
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
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#38BDF8');
    scene.fog = new THREE.Fog('#BAE6FD', 32, 86);

    const camera = new THREE.PerspectiveCamera(46, 16 / 10, 0.1, 200);
    camera.position.set(0, 8.8, 14.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.15, -0.1);
    controls.minDistance = 7.5;
    controls.maxDistance = 19.2;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minPolarAngle = 0.25;
    controlsRef.current = controls;

    let userOrbited = false;
    const onStartOrbit = () => {
      userOrbited = true;
    };
    controls.addEventListener('start', onStartOrbit);

    // Bright sunlit Mediterranean archipelago lighting
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#0C4A6E', 1.05);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFFBEB', 1.55);
    sun.position.set(8, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#38BDF8', 0.55);
    rim.position.set(-10, 6, -10);
    scene.add(rim);

    // Wide shimmering sunlit sea plane with procedural caustic/ripple texture (r = 62, top at Y = -0.150)
    const oceanTex = createOceanRippleTexture(10);
    const ocean = new THREE.Mesh(
      new THREE.CylinderGeometry(62, 62, 0.4, 64),
      new THREE.MeshStandardMaterial({
        map: oceanTex,
        color: '#E0F2FE',
        roughness: 0.26,
        metalness: 0.18,
      })
    );
    ocean.position.y = -0.35;
    ocean.receiveShadow = true;
    scene.add(ocean);

    // Subtle decorative sea foam ring around the island
    const foamRing = new THREE.Mesh(
      new THREE.RingGeometry(7.35, 7.65, 48),
      new THREE.MeshBasicMaterial({
        color: '#7DD3FC',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.y = -0.12;
    scene.add(foamRing);

    // -------------------------------------------------------------------------
    // Sunlit Maritime Archipelago, Sailing Galleons & Lighthouse Environment
    // Strictly isolated inside `sceneryGroup` (never raycasted; disposed with scene)
    // -------------------------------------------------------------------------
    const sceneryGroup = new THREE.Group();

    // Bright Sunlit Azure Maritime Sky Dome
    sceneryGroup.add(createSkyDomeMesh('#0369A1', '#38BDF8', '#E0F2FE', 112));

    // 2 Animated concentric subtle wave/foam rings (r = 9.2 and r = 12.8)
    const waveRing1Mat = new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waveRing1 = new THREE.Mesh(new THREE.RingGeometry(9.08, 9.32, 64), waveRing1Mat);
    waveRing1.rotation.x = -Math.PI / 2;
    waveRing1.position.y = -0.135;
    sceneryGroup.add(waveRing1);

    const waveRing2Mat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const waveRing2 = new THREE.Mesh(new THREE.RingGeometry(12.66, 12.94, 72), waveRing2Mat);
    waveRing2.rotation.x = -Math.PI / 2;
    waveRing2.position.y = -0.138;
    sceneryGroup.add(waveRing2);

    // Faint brass nautical compass rose ring on the sea horizon
    const compassMat = new THREE.MeshBasicMaterial({
      color: '#FCD34D',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const compassGroup = new THREE.Group();
    compassGroup.position.y = -0.132;
    const compassOuter = new THREE.Mesh(new THREE.RingGeometry(16.9, 17.2, 80), compassMat);
    compassOuter.rotation.x = -Math.PI / 2;
    const compassInner = new THREE.Mesh(new THREE.RingGeometry(16.4, 16.52, 80), compassMat);
    compassInner.rotation.x = -Math.PI / 2;
    compassGroup.add(compassOuter, compassInner);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const isCardinal = i % 4 === 0;
      const isIntercardinal = i % 2 === 0;
      const tickLen = isCardinal ? 1.45 : isIntercardinal ? 0.92 : 0.45;
      const tickW = isCardinal ? 0.3 : 0.15;
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(tickW, tickLen), compassMat);
      tick.rotation.x = -Math.PI / 2;
      tick.rotation.z = -ang;
      const tr = 17.2 + tickLen * 0.52;
      tick.position.set(Math.sin(ang) * tr, 0.002, Math.cos(ang) * tr);
      compassGroup.add(tick);
    }
    sceneryGroup.add(compassGroup);

    // Mid-sea trade lanes (r = 10.6 and r = 11.8, cleanly clearing island & dice pontoon at (6.9, 4.6))
    const caravelConfigs: Array<{
      mesh: THREE.Group;
      radius: number;
      speed: number;
      phase: number;
      bobPhase: number;
    }> = [];

    const redCaravel = createSailingCaravel('#DC2626');
    redCaravel.scale.setScalar(0.84);
    const redWake = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.95, 20),
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    redWake.rotation.x = -Math.PI / 2;
    redWake.position.set(0, 0.04, -0.65);
    redCaravel.add(redWake);
    sceneryGroup.add(redCaravel);
    caravelConfigs.push({
      mesh: redCaravel,
      radius: 10.6,
      speed: 0.095,
      phase: -2.25,
      bobPhase: 0,
    });

    const blueCaravel = createSailingCaravel('#2563EB');
    blueCaravel.scale.setScalar(0.88);
    const blueWake = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.0, 20),
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    blueWake.rotation.x = -Math.PI / 2;
    blueWake.position.set(0, 0.04, -0.65);
    blueCaravel.add(blueWake);
    sceneryGroup.add(blueCaravel);
    caravelConfigs.push({
      mesh: blueCaravel,
      radius: 11.8,
      speed: -0.078,
      phase: -0.78,
      bobPhase: 2.1,
    });

    // Outer Archipelago Horizon (r = 21.0..24.0, strictly outside maxDistance = 19.2 & visible on load!)
    // 1. Coastal Lighthouse perched on a rocky promontory at (-16.5, -0.25, -14.5) (r = 21.97)
    const { group: lighthouseGroup, beamGroup: lighthouseBeam } = createCoastalLighthouse();
    lighthouseGroup.position.set(-16.5, -0.25, -14.5);
    lighthouseGroup.scale.setScalar(1.08);
    const lhShelf = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.1, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9, flatShading: true })
    );
    lhShelf.position.y = 0.25;
    const lhSurf = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 4.65, 24),
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    lhSurf.rotation.x = -Math.PI / 2;
    lhSurf.position.y = 0.15;
    lighthouseGroup.add(lhShelf, lhSurf);
    sceneryGroup.add(lighthouseGroup);

    // 2. Four sculpted multi-tiered rocky crag islets with grounded coastal pines (r = 21.0..24.0)
    const volcanicRockMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.9,
      flatShading: true,
    });
    const darkBasaltMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.92,
      flatShading: true,
    });
    const emeraldGrassMat = new THREE.MeshStandardMaterial({
      color: '#15803D',
      roughness: 0.82,
      flatShading: true,
    });
    const brightMeadowMat = new THREE.MeshStandardMaterial({
      color: '#22C55E',
      roughness: 0.8,
      flatShading: true,
    });
    const sandShoreMat = new THREE.MeshStandardMaterial({ color: '#E9D5A1', roughness: 0.9 });
    const pineTrunkMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.9 });
    const pineLeafMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.8 });
    const pineLeafHiMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.78 });
    const isletFoamMat = new THREE.MeshBasicMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const isletSpecs: Array<{
      x: number;
      z: number;
      baseR: number;
      peakH: number;
      volcanic: boolean;
      rotY: number;
    }> = [
      { x: 16.5, z: -15.5, baseR: 4.6, peakH: 4.9, volcanic: true, rotY: 0.5 },
      { x: 2.0, z: -23.5, baseR: 5.2, peakH: 5.4, volcanic: false, rotY: 4.8 },
      { x: 18.5, z: 12.5, baseR: 4.5, peakH: 3.8, volcanic: false, rotY: 1.9 },
      { x: -18.5, z: 12.0, baseR: 4.3, peakH: 4.8, volcanic: true, rotY: 3.4 },
    ];

    for (const spec of isletSpecs) {
      const islet = new THREE.Group();
      islet.position.set(spec.x, -0.25, spec.z);
      islet.rotation.y = spec.rotY;

      // Surf ring & sandy shoal
      const surf = new THREE.Mesh(
        new THREE.RingGeometry(spec.baseR * 0.98, spec.baseR * 1.18, 28),
        isletFoamMat
      );
      surf.rotation.x = -Math.PI / 2;
      surf.position.y = 0.14;
      const shoal = new THREE.Mesh(
        new THREE.CylinderGeometry(spec.baseR * 0.86, spec.baseR, 0.7, 10),
        sandShoreMat
      );
      shoal.position.y = 0.35;
      islet.add(surf, shoal);

      // Multi-tiered sculpted rocky crags (DodecahedronGeometry instead of sharp cones)
      const cragMat = spec.volcanic ? darkBasaltMat : volcanicRockMat;
      const baseCrag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(spec.baseR * 0.62, 1),
        cragMat
      );
      baseCrag.scale.set(1.15, 0.68, 1.02);
      baseCrag.position.set(-spec.baseR * 0.08, spec.peakH * 0.28, -spec.baseR * 0.06);

      const midCrag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(spec.baseR * 0.44, 0),
        volcanicRockMat
      );
      midCrag.scale.set(1.05, 0.95, 0.92);
      midCrag.position.set(spec.baseR * 0.28, spec.peakH * 0.46, spec.baseR * 0.14);
      midCrag.rotation.set(0.25, 0.7, -0.18);

      const summitCrag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(spec.baseR * 0.32, 0),
        cragMat
      );
      summitCrag.scale.set(0.95, 1.18, 0.88);
      summitCrag.position.set(-spec.baseR * 0.06, spec.peakH * 0.66, -spec.baseR * 0.04);
      summitCrag.rotation.set(-0.15, 1.2, 0.2);
      islet.add(baseCrag, midCrag, summitCrag);

      // Emerald turf terrace resting smoothly across the lower shoulder
      const turf = new THREE.Mesh(
        new THREE.DodecahedronGeometry(spec.baseR * 0.54, 1),
        spec.volcanic ? emeraldGrassMat : brightMeadowMat
      );
      turf.scale.set(1.28, 0.42, 1.18);
      turf.position.set(0, 1.05, 0);
      islet.add(turf);

      // Grounded coastal pines with brown wooden trunks rooted firmly into the turf
      for (let tIdx = 0; tIdx < 4; tIdx++) {
        const ta = (tIdx / 4) * Math.PI * 2 + 0.45;
        const tx = Math.cos(ta) * spec.baseR * 0.44;
        const tz = Math.sin(ta) * spec.baseR * 0.44;
        const scaleH = 1 + (tIdx % 2) * 0.2;

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.16, 0.76 * scaleH, 6),
          pineTrunkMat
        );
        trunk.position.set(tx, 1.18 + 0.22 * scaleH, tz);

        const lowerCrown = new THREE.Mesh(
          new THREE.ConeGeometry(0.56 + (tIdx % 2) * 0.12, 1.35 * scaleH, 6),
          pineLeafMat
        );
        lowerCrown.position.set(tx, 1.65 + 0.55 * scaleH, tz);

        const upperCrown = new THREE.Mesh(
          new THREE.ConeGeometry(0.38 + (tIdx % 2) * 0.08, 1.05 * scaleH, 6),
          pineLeafHiMat
        );
        upperCrown.position.set(tx, 2.25 + 0.72 * scaleH, tz);

        islet.add(trunk, lowerCrown, upperCrown);
      }

      sceneryGroup.add(islet);
    }

    // 3. Five fluffy low-poly clouds drifting slowly across the upper sky (Y = 6.2..8.2, r = 19..24)
    const cloudConfigs: Array<{
      mesh: THREE.Group;
      radius: number;
      height: number;
      angle: number;
      speed: number;
    }> = [];
    const cloudDefs: Array<[number, number, number, number, number]> = [
      [19.5, 6.4, -2.4, 0.016, 1.55],
      [22.5, 7.6, -1.65, 0.012, 1.85],
      [20.0, 6.8, -0.85, 0.018, 1.45],
      [23.8, 8.1, 1.2, 0.011, 1.9],
      [21.2, 7.1, 3.6, 0.014, 1.6],
    ];
    for (const [radius, height, angle, speed, scale] of cloudDefs) {
      const cloud = createLowPolyCloud(scale);
      cloud.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      sceneryGroup.add(cloud);
      cloudConfigs.push({ mesh: cloud, radius, height, angle, speed });
    }

    // 4. Six circling white seagull V-wings soaring over the archipelago (Y = 5.0..6.8, r = 13.5..17.5)
    const gullMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });
    const gullWingGeo = new THREE.BoxGeometry(0.52, 0.04, 0.16);
    const seagullConfigs: Array<{
      group: THREE.Group;
      leftWing: THREE.Mesh;
      rightWing: THREE.Mesh;
      radius: number;
      height: number;
      speed: number;
      phase: number;
    }> = [];
    for (let i = 0; i < 6; i++) {
      const gull = new THREE.Group();
      const leftWing = new THREE.Mesh(gullWingGeo, gullMat);
      leftWing.position.set(-0.24, 0, 0);
      const rightWing = new THREE.Mesh(gullWingGeo, gullMat);
      rightWing.position.set(0.24, 0, 0);
      gull.add(leftWing, rightWing);
      sceneryGroup.add(gull);

      seagullConfigs.push({
        group: gull,
        leftWing,
        rightWing,
        radius: 13.5 + (i % 3) * 2.0,
        height: 5.0 + (i % 3) * 0.9,
        speed: (i % 2 === 0 ? 1 : -1) * (0.22 + i * 0.02),
        phase: (i / 6) * Math.PI * 2,
      });
    }

    scene.add(sceneryGroup);

    // Grounded wooden pontoon dice tray to bottom-right of island (clickable when canRoll)
    const woodTex = createWoodTexture('#78350F', '#451A03', 1, 31);
    const trayWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.5 });
    const trayRimMat = new THREE.MeshStandardMaterial({ color: '#5C240E', roughness: 0.48 });
    const pontoonMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.72 });
    const trayGroup = new THREE.Group();
    trayGroup.position.set(6.9, -0.02, 4.6);
    trayGroup.rotation.y = -0.35;
    trayGroup.userData = { kind: 'diceTray', id: 0 };

    const trayBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.45), trayWoodMat);
    trayBase.receiveShadow = true;
    trayBase.castShadow = true;
    trayGroup.add(trayBase);

    // 4 raised wooden tray rim walls (h = 0.24) framing the dice rolling surface
    const rimNSGeo = new THREE.BoxGeometry(2.4, 0.24, 0.1);
    for (const sz of [-0.725, 0.725]) {
      const rimWall = new THREE.Mesh(rimNSGeo, trayRimMat);
      rimWall.position.set(0, 0.12, sz);
      rimWall.castShadow = true;
      rimWall.receiveShadow = true;
      trayGroup.add(rimWall);
    }
    const rimEWGeo = new THREE.BoxGeometry(0.1, 0.24, 1.35);
    for (const sx of [-1.15, 1.15]) {
      const rimWall = new THREE.Mesh(rimEWGeo, trayRimMat);
      rimWall.position.set(sx, 0.12, 0);
      rimWall.castShadow = true;
      rimWall.receiveShadow = true;
      trayGroup.add(rimWall);
    }

    // 4 wooden pontoon pilings extending down into the ocean (world Y <= -0.25) + 2 float logs
    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.34, 10);
    for (const sx of [-0.95, 0.95]) {
      for (const sz of [-0.55, 0.55]) {
        const piling = new THREE.Mesh(pilingGeo, pontoonMat);
        piling.position.set(sx, -0.18, sz);
        trayGroup.add(piling);
      }
    }
    const pontoonLogGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.38, 10);
    for (const sz of [-0.56, 0.56]) {
      const log = new THREE.Mesh(pontoonLogGeo, pontoonMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, -0.12, sz);
      trayGroup.add(log);
    }

    // Subtle white foam wake ring on the water surface (world Y = -0.138 -> local y = -0.118)
    const trayWakeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.32, 1.62, 32),
      new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    trayWakeRing.rotation.x = -Math.PI / 2;
    trayWakeRing.scale.set(1.16, 0.84, 1);
    trayWakeRing.position.y = -0.118;
    trayGroup.add(trayWakeRing);

    const trayHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.1, 1.8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    trayHitbox.position.y = 0.45;
    trayGroup.add(trayHitbox);

    const trayCueRing = new THREE.Mesh(
      new THREE.RingGeometry(1.44, 1.68, 32),
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    trayCueRing.rotation.x = -Math.PI / 2;
    trayCueRing.position.y = -0.07;
    trayGroup.add(trayCueRing);
    diceTrayCueRef.current = trayCueRing;

    const dieMats = createDieMaterials();
    const d1 = createBeveledDieMesh(0.58, dieMats);
    d1.position.set(-0.46, 0.37, 0);
    const d2 = createBeveledDieMesh(0.58, dieMats);
    d2.position.set(0.46, 0.37, 0);
    trayGroup.add(d1, d2);
    scene.add(trayGroup);
    diceTrayGroupRef.current = trayGroup;

    diceRef.current = {
      d1,
      d2,
      spinUntil: 0,
      target1: rotationForDieTop(1),
      target2: rotationForDieTop(6),
    };

    const boardGroup = new THREE.Group();
    const piecesGroup = new THREE.Group();
    const beaconsGroup = new THREE.Group();
    const harvestGroup = new THREE.Group();
    scene.add(boardGroup, piecesGroup, beaconsGroup, harvestGroup);
    boardGroupRef.current = boardGroup;
    piecesGroupRef.current = piecesGroup;
    beaconsGroupRef.current = beaconsGroup;
    harvestGroupRef.current = harvestGroup;

    // Raycaster + < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets: THREE.Object3D[] = [...interactiveMeshesRef.current];
      if (canRollRef.current && diceTrayGroupRef.current) {
        targets.push(diceTrayGroupRef.current);
      }
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return null;
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj) {
        if (obj.userData?.kind && typeof obj.userData?.id === 'number') {
          return obj.userData as { kind: string; id: number };
        }
        obj = obj.parent;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      const hit = getHit(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
      const hit = getHit(e.clientX, e.clientY);
      if (hit) hitHandlerRef.current(hit);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      const aspect = w / h;
      const pScale = aspect < 1.15 ? Math.min(1.36, 1.15 / Math.max(0.64, aspect)) : 1;
      camera.aspect = aspect;
      camera.fov = aspect < 1.15 ? Math.min(60, 46 / Math.pow(aspect, 0.62)) : 46;
      camera.updateProjectionMatrix();
      if (!userOrbited) {
        camera.position.set(0, 8.8 * pScale, 14.2 * pScale);
        controls.target.set(0, 0.15, aspect < 1 ? 0.15 : -0.1);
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

      // Gentle ocean caustic drift, foam & concentric wave pulses
      oceanTex.offset.set(t * 0.008, t * 0.005);
      foamRing.scale.setScalar(1 + Math.sin(t * 1.4) * 0.015);
      waveRing1.scale.setScalar(1 + Math.sin(t * 1.15 + 0.8) * 0.022);
      waveRing1Mat.opacity = 0.16 + Math.sin(t * 1.15 + 0.8) * 0.06;
      waveRing2.scale.setScalar(1 + Math.sin(t * 0.9 + 2.1) * 0.025);
      waveRing2Mat.opacity = 0.12 + Math.sin(t * 0.9 + 2.1) * 0.05;

      // Sailing wooden caravels gliding along mid-sea trade routes & pitching on waves
      for (const ship of caravelConfigs) {
        const theta = ship.phase + t * ship.speed;
        const sx = Math.cos(theta) * ship.radius;
        const sz = Math.sin(theta) * ship.radius;
        const vx = -Math.sin(theta) * ship.speed;
        const vz = Math.cos(theta) * ship.speed;
        ship.mesh.position.set(sx, -0.17 + Math.sin(t * 1.9 + ship.bobPhase) * 0.055, sz);
        ship.mesh.rotation.y = Math.atan2(vx, vz);
        ship.mesh.rotation.x = Math.sin(t * 1.6 + ship.bobPhase) * 0.055;
        ship.mesh.rotation.z = Math.cos(t * 1.3 + ship.bobPhase) * 0.07;
      }

      // Coastal lighthouse golden light beam sweeping continuously
      lighthouseBeam.rotation.y = t * 0.55;

      // Fluffy clouds drifting slowly across the azure sky
      for (const c of cloudConfigs) {
        const ang = c.angle + t * c.speed;
        c.mesh.position.set(
          Math.cos(ang) * c.radius,
          c.height + Math.sin(t * 0.4 + c.angle) * 0.28,
          Math.sin(ang) * c.radius
        );
      }

      // Circling white seagull V-wings gently flapping high over the archipelago
      for (const g of seagullConfigs) {
        const ang = g.phase + t * g.speed;
        const gx = Math.cos(ang) * g.radius;
        const gz = Math.sin(ang) * g.radius;
        const vx = -Math.sin(ang) * g.speed;
        const vz = Math.cos(ang) * g.speed;
        g.group.position.set(gx, g.height + Math.sin(t * 1.4 + g.phase) * 0.45, gz);
        g.group.rotation.y = Math.atan2(vx, vz);
        const flap = 0.34 + Math.sin(t * 5.8 + g.phase * 3) * 0.32;
        g.leftWing.rotation.z = flap;
        g.rightWing.rotation.z = -flap;
      }

      // Pulse interactive beacons
      for (const b of interactiveMeshesRef.current) {
        const s = 1 + Math.sin(t * 4.5) * 0.1;
        if (b.userData.kind === 'vertex') {
          b.scale.set(s, s, s);
        } else if (b.userData.kind === 'hex') {
          b.scale.set(s, s, 1);
        }
      }

      const now = performance.now();

      // Golden dice-tray roll cue pulse when it's player's ROLL phase
      if (diceTrayCueRef.current) {
        const cueMat = diceTrayCueRef.current.material as THREE.MeshBasicMaterial;
        if (canRollRef.current) {
          cueMat.opacity = 0.45 + 0.4 * Math.sin(t * 5.2);
          const sc = 0.96 + 0.06 * Math.sin(t * 5.2);
          diceTrayCueRef.current.scale.set(sc, sc, 1);
        } else {
          cueMat.opacity = 0;
        }
      }

      // Hex Resource Production golden pulse rings (1100ms)
      if (harvestPulsesRef.current.length > 0 && harvestGroupRef.current) {
        const alive: typeof harvestPulsesRef.current = [];
        for (const p of harvestPulsesRef.current) {
          const prog = Math.min(1, Math.max(0, (now - p.startTime) / p.duration));
          const sc = 0.92 + Math.sin(prog * Math.PI * 3) * 0.08 + prog * 0.12;
          p.mesh.scale.set(sc, sc, 1);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - prog * prog);
          if (prog < 1) {
            alive.push(p);
          } else {
            harvestGroupRef.current.remove(p.mesh);
            p.mesh.geometry.dispose();
            (p.mesh.material as THREE.Material).dispose();
          }
        }
        harvestPulsesRef.current = alive;
      }

      // Elastic pop-in animation (360ms, 0.08 -> 1.0) for newly placed structures
      if (piecesGroupRef.current && pieceSpawnTimesRef.current.size > 0) {
        piecesGroupRef.current.children.forEach((child) => {
          const spawnKey = child.userData?.spawnKey as string | undefined;
          if (!spawnKey) return;
          const startedAt = pieceSpawnTimesRef.current.get(spawnKey);
          if (startedAt === undefined) return;
          const rawT = Math.min(1, Math.max(0, (now - startedAt) / 360));
          const c1 = 1.70158;
          const c3 = c1 + 1;
          const easeOutBack = 1 + c3 * Math.pow(rawT - 1, 3) + c1 * Math.pow(rawT - 1, 2);
          const sc = rawT >= 1 ? 1 : Math.max(0.08, 0.08 + 0.92 * easeOutBack);
          child.scale.setScalar(sc);
        });
        pieceSpawnTimesRef.current.forEach((startedAt, spawnKey) => {
          if (now - startedAt >= 380) pieceSpawnTimesRef.current.delete(spawnKey);
        });
      }

      // Smooth 420ms Robber arc flight between hexes
      if (robberAnimRef.current && robberMeshRef.current) {
        const anim = robberAnimRef.current;
        const prog = Math.min(1, Math.max(0, (now - anim.startTime) / anim.duration));
        const ease = prog < 0.5 ? 2 * prog * prog : 1 - Math.pow(-2 * prog + 2, 2) / 2;
        robberMeshRef.current.position.lerpVectors(anim.from, anim.to, ease);
        robberMeshRef.current.position.y += Math.sin(prog * Math.PI) * 1.35;
        if (prog >= 1) {
          robberMeshRef.current.position.copy(anim.to);
          robberAnimRef.current = null;
        }
      }

      // Dice tumble & settle animation
      const dState = diceRef.current;
      if (dState) {
        if (now < dState.spinUntil) {
          dState.d1.rotation.x += 0.28;
          dState.d1.rotation.y += 0.22;
          dState.d2.rotation.x -= 0.25;
          dState.d2.rotation.z += 0.24;
          const hop = Math.abs(Math.sin(t * 18)) * 0.35;
          dState.d1.position.y = 0.37 + hop;
          dState.d2.position.y = 0.37 + hop * 0.85;
        } else {
          dState.d1.position.y += (0.37 - dState.d1.position.y) * 0.25;
          dState.d2.position.y += (0.37 - dState.d2.position.y) * 0.25;
          dState.d1.rotation.x += (dState.target1[0] - dState.d1.rotation.x) * 0.22;
          dState.d1.rotation.y += (dState.target1[1] - dState.d1.rotation.y) * 0.22;
          dState.d1.rotation.z += (dState.target1[2] - dState.d1.rotation.z) * 0.22;
          dState.d2.rotation.x += (dState.target2[0] - dState.d2.rotation.x) * 0.22;
          dState.d2.rotation.y += (dState.target2[1] - dState.d2.rotation.y) * 0.22;
          dState.d2.rotation.z += (dState.target2[2] - dState.d2.rotation.z) * 0.22;
        }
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
      harvestPulsesRef.current = [];
      pieceSpawnTimesRef.current.clear();
      robberAnimRef.current = null;
      robberMeshRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, []);

  // Build static 19-hex sculpted island + 9 coastal port piers (rebuilds only on new map)
  useEffect(() => {
    const boardGroup = boardGroupRef.current;
    if (!boardGroup || !view) return;
    const mapKey = view.hexes.map((h) => `${h.terrain}:${h.numberToken ?? 'd'}`).join('|');
    if (boardBuiltKeyRef.current === mapKey) return;
    boardBuiltKeyRef.current = mapKey;

    disposeSceneResources(boardGroup);
    boardGroup.clear();

    const borderMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.72 });

    // 19 Hex Tiles
    for (const hex of view.hexes) {
      const hexGroup = new THREE.Group();
      hexGroup.position.set(hex.x, 0, hex.z);

      // Sandy coastline bevel under hex (bottom = -0.165 < ocean -0.150, zero coplanar Z-fight)
      const coast = new THREE.Mesh(
        new THREE.CylinderGeometry(CATAN_HEX_RADIUS * 0.99, CATAN_HEX_RADIUS * 1.04, 0.22, 6),
        borderMat
      );
      coast.position.y = -0.055;
      coast.receiveShadow = true;
      hexGroup.add(coast);

      // Main colored terrain hex tile
      const tile = new THREE.Mesh(
        new THREE.CylinderGeometry(CATAN_HEX_RADIUS * 0.94, CATAN_HEX_RADIUS * 0.96, 0.26, 6),
        new THREE.MeshStandardMaterial({
          color: TERRAIN_COLORS[hex.terrain],
          roughness: 0.82,
          metalness: 0.04,
        })
      );
      tile.position.y = 0.05;
      tile.receiveShadow = true;
      tile.castShadow = true;
      hexGroup.add(tile);

      // Sculpted 3D terrain decorations
      const props = createTerrainProps(hex.terrain, hex.id);
      props.position.y = 0.18;
      hexGroup.add(props);

      // Crisp CanvasTexture Number Disc on non-desert hexes (bottom = +0.185 > tile +0.180, zero Z-fight)
      if (hex.numberToken !== null) {
        const discTex = createNumberDiscTexture(hex.numberToken);
        const sideMat = new THREE.MeshStandardMaterial({ color: '#E7DCC4', roughness: 0.65 });
        const topMat = new THREE.MeshStandardMaterial({ map: discTex, roughness: 0.45 });
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), [
          sideMat,
          topMat,
          sideMat,
        ]);
        disc.position.set(0, 0.215, 0);
        disc.castShadow = true;
        disc.receiveShadow = true;
        hexGroup.add(disc);
      }

      boardGroup.add(hexGroup);
    }

    // 9 Coastal Harbor Piers & Floating Badges (aligned along true outward hex edge normal)
    const pierMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.78 });
    const pierPostMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.85 });
    const pierPostGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.34, 8);
    const drawnPortPairs = new Set<string>();
    for (const edge of view.edges) {
      const v1 = view.vertices[edge.v1];
      const v2 = view.vertices[edge.v2];
      if (!v1.port || v1.port !== v2.port) continue;
      // Ensure coastal edge (only 1 shared hex)
      const shared = v1.hexIds.filter((id) => v2.hexIds.includes(id));
      if (shared.length !== 1) continue;
      const key = `${edge.v1}_${edge.v2}`;
      if (drawnPortPairs.has(key)) continue;
      drawnPortPairs.add(key);

      const coastalHex = view.hexes[shared[0]];
      const dx = coastalHex ? edge.x - coastalHex.x : edge.x;
      const dz = coastalHex ? edge.z - coastalHex.z : edge.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len;
      const nz = dz / len;
      const px = edge.x + nx * 0.98;
      const pz = edge.z + nz * 0.98;

      // Wooden dock raised clearly above coast (+0.055) and aligned perpendicular to hex edge
      const dock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.92), pierMat);
      dock.position.set(edge.x + nx * 0.48, 0.12, edge.z + nz * 0.48);
      dock.rotation.y = Math.atan2(nx, nz);
      dock.castShadow = true;
      boardGroup.add(dock);

      for (const distAlong of [0.35, 0.78]) {
        const post = new THREE.Mesh(pierPostGeo, pierPostMat);
        post.position.set(edge.x + nx * distAlong, -0.05, edge.z + nz * distAlong);
        boardGroup.add(post);
      }

      const label = v1.port === 'ANY' ? '3:1 BẤT KỲ' : `2:1 ${CATAN_RESOURCE_LABELS[v1.port].toUpperCase()}`;
      const badgeTex = createBadgeTexture(
        label,
        v1.port === 'ANY' ? '#1E293B' : TERRAIN_COLORS[v1.port],
        '#FFFFFF'
      );
      const badge = new THREE.Mesh(
        new THREE.PlaneGeometry(1.38, 0.46),
        new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true, side: THREE.DoubleSide })
      );
      badge.position.set(px, 0.25, pz);
      badge.rotation.x = -Math.PI / 3.2;
      boardGroup.add(badge);
    }
  }, [view]);

  // Update dynamic 3D pieces (Roads, Settlements, Cities, Robber) with elastic pop-in & Robber arc
  useEffect(() => {
    const piecesGroup = piecesGroupRef.current;
    if (!piecesGroup || !view) return;

    disposeSceneResources(piecesGroup);
    piecesGroup.clear();
    robberMeshRef.current = null;

    const nowTs = performance.now();
    const isFreshMatch = view.moveCount === 0 && seenRoadsRef.current.size > 0;
    if (!piecesInitializedRef.current || isFreshMatch) {
      seenRoadsRef.current.clear();
      seenBuildingsRef.current.clear();
      pieceSpawnTimesRef.current.clear();
      robberAnimRef.current = null;
      for (const edge of view.edges) {
        if (edge.ownerSeat !== null) seenRoadsRef.current.add(edge.id);
      }
      for (const v of view.vertices) {
        if (v.ownerSeat !== null && v.building) seenBuildingsRef.current.set(v.id, v.building);
      }
      prevRobberHexIdRef.current = view.robberHexId;
      piecesInitializedRef.current = true;
    }

    // 1. Roads
    for (const edge of view.edges) {
      if (edge.ownerSeat === null) continue;
      const spawnKey = `road-${edge.id}`;
      if (!seenRoadsRef.current.has(edge.id)) {
        seenRoadsRef.current.add(edge.id);
        pieceSpawnTimesRef.current.set(spawnKey, nowTs);
      }
      const colorHex = view.players[edge.ownerSeat]?.color ?? '#F59E0B';
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(CATAN_HEX_RADIUS * 0.72, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.15 })
      );
      road.position.set(edge.x, 0.23, edge.z);
      road.rotation.y = edge.rotY;
      road.castShadow = true;
      road.receiveShadow = true;
      road.userData = { spawnKey };
      if (pieceSpawnTimesRef.current.has(spawnKey)) {
        road.scale.setScalar(0.08);
      }
      piecesGroup.add(road);
    }

    // 2. Settlements & Cities
    for (const v of view.vertices) {
      if (v.ownerSeat === null || !v.building) continue;
      const spawnKey = `vtx-${v.id}`;
      if (seenBuildingsRef.current.get(v.id) !== v.building) {
        seenBuildingsRef.current.set(v.id, v.building);
        pieceSpawnTimesRef.current.set(spawnKey, nowTs);
      }
      const colorHex = view.players[v.ownerSeat]?.color ?? '#F59E0B';
      const mesh =
        v.building === 'CITY' ? createCityMesh(colorHex) : createSettlementMesh(colorHex);
      mesh.position.set(v.x, 0.19, v.z);
      mesh.userData = { spawnKey };
      if (pieceSpawnTimesRef.current.has(spawnKey)) {
        mesh.scale.setScalar(0.08);
      }
      piecesGroup.add(mesh);
    }

    // 3. Dark Robber Pawn on robberHexId (radially clear of r = 0.42 number disc, smooth 420ms arc)
    const robberHex = view.hexes[view.robberHexId];
    if (robberHex) {
      const targetPos = new THREE.Vector3(robberHex.x + 0.52, 0.19, robberHex.z - 0.44);
      if (prevRobberHexIdRef.current !== null && prevRobberHexIdRef.current !== view.robberHexId) {
        const oldHex = view.hexes[prevRobberHexIdRef.current];
        if (oldHex) {
          robberAnimRef.current = {
            from: new THREE.Vector3(oldHex.x + 0.52, 0.19, oldHex.z - 0.44),
            to: targetPos.clone(),
            startTime: nowTs,
            duration: 420,
          };
        }
      }
      prevRobberHexIdRef.current = view.robberHexId;

      const robber = createRobberMesh();
      if (robberAnimRef.current) {
        robber.position.copy(robberAnimRef.current.from);
      } else {
        robber.position.copy(targetPos);
      }
      piecesGroup.add(robber);
      robberMeshRef.current = robber;
    }
  }, [view?.edges, view?.vertices, view?.robberHexId, view?.players, view?.hexes, view?.moveCount]);

  // Update clickable glowing 3D Beacons for current phase/build mode
  useEffect(() => {
    const beaconsGroup = beaconsGroupRef.current;
    if (!beaconsGroup || !view) return;

    disposeSceneResources(beaconsGroup);
    beaconsGroup.clear();
    interactiveMeshesRef.current = [];

    // Vertex beacons (Settlement / City)
    for (const vId of validTargets.vertices) {
      const v = view.vertices[vId];
      if (!v) continue;
      const isCity = validTargets.mode === 'BUILD_CITY';
      const beacon = new THREE.Mesh(
        isCity ? new THREE.TorusGeometry(0.32, 0.06, 10, 24) : new THREE.SphereGeometry(0.22, 16, 12),
        new THREE.MeshStandardMaterial({
          color: isCity ? '#FACC15' : '#34D399',
          emissive: isCity ? '#F59E0B' : '#10B981',
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.88,
        })
      );
      beacon.position.set(v.x, isCity ? 0.56 : 0.36, v.z);
      if (isCity) beacon.rotation.x = Math.PI / 2;
      beacon.userData = { kind: 'vertex', id: vId };
      beaconsGroup.add(beacon);
      interactiveMeshesRef.current.push(beacon);
    }

    // Edge beacons (Road)
    for (const eId of validTargets.edges) {
      const e = view.edges[eId];
      if (!e) continue;
      const beacon = new THREE.Mesh(
        new THREE.BoxGeometry(CATAN_HEX_RADIUS * 0.72, 0.16, 0.24),
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: '#0284C7',
          emissiveIntensity: 0.8,
          transparent: true,
          opacity: 0.82,
        })
      );
      beacon.position.set(e.x, 0.28, e.z);
      beacon.rotation.y = e.rotY;
      beacon.userData = { kind: 'edge', id: eId };
      beaconsGroup.add(beacon);
      interactiveMeshesRef.current.push(beacon);
    }

    // Hex target rings (Move Robber)
    for (const hId of validTargets.hexes) {
      const h = view.hexes[hId];
      if (!h) continue;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.82, 6),
        new THREE.MeshBasicMaterial({
          color: '#F43F5E',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        })
      );
      ring.position.set(h.x, 0.26, h.z);
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = Math.PI / 6;
      ring.userData = { kind: 'hex', id: hId };
      beaconsGroup.add(ring);
      interactiveMeshesRef.current.push(ring);
    }
  }, [view, validTargets]);

  const resetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const el = mountRef.current;
    const aspect = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 16 / 10;
    const pScale = aspect < 1.15 ? Math.min(1.36, 1.15 / Math.max(0.64, aspect)) : 1;
    cameraRef.current.position.set(0, 8.8 * pScale, 14.2 * pScale);
    controlsRef.current.target.set(0, 0.15, aspect < 1 ? 0.15 : -0.1);
    controlsRef.current.update();
  };

  if (!view) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300">
        Đang khởi tạo bàn Đảo Định Cư...
      </div>
    );
  }

  const activePlayerName = view.players[view.currentSeat]?.name ?? 'Người chơi';
  const phasePrompt = (() => {
    if (view.winnerSeat !== null) return view.winReason ?? 'Kết thúc ván đấu';
    if (!isMyTurn) return `Đang chờ lượt của ${activePlayerName}...`;
    if (view.phase === 'SETUP_SETTLEMENT') return 'Lượt bạn: Nhấp quả cầu xanh trên đảo để đặt Làng khởi đầu';
    if (view.phase === 'SETUP_ROAD') return 'Lượt bạn: Nhấp thanh xanh dương để đặt Đường nối Làng';
    if (view.phase === 'ROLL') return 'Lượt bạn: Tung xúc xắc (hoặc kích hoạt Hiệp Sĩ trước)';
    if (view.phase === 'MOVE_ROBBER') return 'Tung ra 7 / Hiệp Sĩ: Nhấp vòng đỏ trên 1 ô lục giác để dời Tướng cướp';
    if (view.freeRoadsLeft > 0) return `Mở Đường miễn phí: Còn ${view.freeRoadsLeft} đoạn — nhấp cạnh xanh dương trên đảo`;
    if (buildMode === 'ROAD') return 'Chế độ Xây Đường: Nhấp thanh xanh dương trên bản đồ 3D';
    if (buildMode === 'SETTLEMENT') return 'Chế độ Xây Làng: Nhấp quả cầu xanh trên giao điểm hợp lệ';
    if (buildMode === 'CITY') return 'Chế độ Nâng Thành Phố: Nhấp vòng vàng quanh Làng của bạn';
    return 'Pha Chính: Xây dựng, giao dịch Cảng/Bàn, dùng thẻ Phát triển hoặc Kết thúc lượt';
  })();

  const canAffordRoad =
    view.freeRoadsLeft > 0 || (myRes.wood >= 1 && myRes.brick >= 1);
  const canAffordSettlement =
    myRes.wood >= 1 && myRes.brick >= 1 && myRes.wool >= 1 && myRes.grain >= 1;
  const canAffordCity = myRes.grain >= 2 && myRes.ore >= 3;
  const canAffordDev = myRes.wool >= 1 && myRes.grain >= 1 && myRes.ore >= 1 && view.devDeckCount > 0;
  const playableDevs = myPlayer?.myDevCards ?? [];
  const hasPlayableKnight = !view.playedDevThisTurn && playableDevs.includes('KNIGHT');
  const bankRatio = getPlayerBankTradeRatio(view, effectiveMySeat, bankGive);

  const canAcceptPendingTrade =
    Boolean(view.pendingTrade && view.pendingTrade.fromSeat !== effectiveMySeat && myPlayer) &&
    CATAN_RESOURCES.every((r) => myRes[r] >= (view.pendingTrade?.want[r] ?? 0));

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl select-none">
      {/* 3D Ocean + Island Canvas or Graceful WebGL Fallback */}
      {webglFailed ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#0C4A6E] to-[#082032] p-6 text-center">
          <Compass className="mb-2 h-8 w-8 text-amber-400" />
          <p className="text-sm font-semibold text-slate-100">
            Chế độ dự phòng (trình duyệt không khởi tạo được WebGL)
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" />
      )}

      {/* Top HUD: Scoreboard & Phase */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {view.players.map((p) => {
            const active = view.winnerSeat === null && p.seatIndex === view.currentSeat;
            const isMe = p.seatIndex === effectiveMySeat;
            const displayVp = isMe && p.myTotalVp !== undefined ? p.myTotalVp : p.publicVp;
            return (
              <div
                key={p.seatIndex}
                className={`flex items-center gap-1.5 sm:gap-2 rounded-xl border px-2 py-1 sm:px-2.5 sm:py-1.5 backdrop-blur-md transition-all ${
                  active
                    ? 'border-amber-400/80 bg-slate-900/92 shadow-[0_0_14px_rgba(245,158,11,0.3)]'
                    : 'border-white/10 bg-slate-950/75'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-slate-100">
                    <span className="max-w-[70px] truncate">{p.name}</span>
                    {isMe && <span className="text-[9px] text-amber-300">(Bạn)</span>}
                    {view.longestRoadSeat === p.seatIndex && (
                      <span title="Đường Dài Nhất (+2 VP)" className="text-sky-400">
                        <Route className="h-3 w-3" />
                      </span>
                    )}
                    {view.largestArmySeat === p.seatIndex && (
                      <span title="Đội Quân Mạnh Nhất (+2 VP)" className="text-rose-400">
                        <Shield className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="font-bold text-amber-300">{displayVp} VP</span>
                    <span>{p.resourceCount} lá</span>
                    <span>{p.knightsPlayed} HS</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {view.dice[0] > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-slate-950/85 px-2.5 py-1.5 text-xs font-extrabold text-amber-300 backdrop-blur-md">
              <Dices className="h-3.5 w-3.5" />
              <span>
                {view.dice[0]} + {view.dice[1]} = {view.dice[0] + view.dice[1]}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={resetCamera}
            title="Đặt lại góc nhìn 3D"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-slate-950/85 text-slate-200 backdrop-blur-md hover:bg-slate-800"
          >
            <Compass className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Incoming Player Trade Offer Banner */}
      {view.pendingTrade && (
        <div className="pointer-events-auto absolute left-3 right-3 top-[66px] z-10 mx-auto max-w-lg rounded-xl border border-amber-400/50 bg-slate-950/92 p-2.5 shadow-2xl backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-200">
              <strong className="text-amber-300">
                {view.players[view.pendingTrade.fromSeat]?.name}
              </strong>{' '}
              đổi{' '}
              <span className="font-bold text-emerald-300">
                {CATAN_RESOURCES.filter((r) => (view.pendingTrade?.give[r] ?? 0) > 0)
                  .map((r) => `${view.pendingTrade?.give[r]} ${CATAN_RESOURCE_LABELS[r]}`)
                  .join(', ')}
              </span>{' '}
              lấy{' '}
              <span className="font-bold text-sky-300">
                {CATAN_RESOURCES.filter((r) => (view.pendingTrade?.want[r] ?? 0) > 0)
                  .map((r) => `${view.pendingTrade?.want[r]} ${CATAN_RESOURCE_LABELS[r]}`)
                  .join(', ')}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {view.pendingTrade.fromSeat === effectiveMySeat ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void dispatchAction({ type: 'CANCEL_TRADE' })}
                  className="h-7 border-white/20 px-2.5 text-[11px]"
                >
                  Hủy chào đổi
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={busy || !canAcceptPendingTrade}
                  onClick={() => void dispatchAction({ type: 'ACCEPT_TRADE' })}
                  className="h-7 bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
                >
                  <Check className="mr-1 h-3 w-3" />
                  Chấp nhận
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Contextual Popovers: Bank/Port Trade, Player Trade, Dev Cards */}
      {popover !== 'NONE' && isMyTurn && view.phase === 'MAIN' && (
        <div className="pointer-events-auto absolute bottom-[126px] left-3 right-3 z-20 mx-auto max-w-lg rounded-xl border border-white/15 bg-slate-950/95 p-3 shadow-2xl backdrop-blur-md">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-amber-300">
              {popover === 'BANK'
                ? `Đổi Cảng / Ngân hàng (Tỷ lệ hiện tại: ${bankRatio}:1)`
                : popover === 'TRADE'
                ? 'Đề Nghị Giao Dịch Với Người Chơi Khác'
                : 'Thẻ Phát Triển Trên Tay'}
            </span>
            <button
              type="button"
              onClick={() => setPopover('NONE')}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {popover === 'BANK' && (
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                  Trả ra ({bankRatio} lá)
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {CATAN_RESOURCES.map((r) => {
                    const rRatio = getPlayerBankTradeRatio(view, effectiveMySeat, r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setBankGive(r);
                          if (bankWant === r) {
                            setBankWant(CATAN_RESOURCES.find((x) => x !== r) ?? 'wood');
                          }
                        }}
                        className={`flex flex-col items-center rounded-lg border py-1.5 text-[10px] font-bold ${
                          bankGive === r
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-white/10 bg-slate-900 text-slate-300'
                        }`}
                      >
                        <ResourceIconSvg resource={r} className="h-3.5 w-3.5" />
                        <span>{CATAN_RESOURCE_LABELS[r]}</span>
                        <span className="text-[9px] text-slate-400">{rRatio}:1</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                  Nhận về (1 lá)
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {CATAN_RESOURCES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={r === bankGive}
                      onClick={() => setBankWant(r)}
                      className={`flex flex-col items-center rounded-lg border py-1.5 text-[10px] font-bold disabled:opacity-30 ${
                        bankWant === r
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/10 bg-slate-900 text-slate-300'
                      }`}
                    >
                      <ResourceIconSvg resource={r} className="h-3.5 w-3.5" />
                      <span>{CATAN_RESOURCE_LABELS[r]}</span>
                    </button>
                  ))}
                </div>
              </div>
              <Button
                size="sm"
                disabled={busy || myRes[bankGive] < bankRatio || bankGive === bankWant}
                onClick={() => {
                  void dispatchAction({ type: 'BANK_TRADE', give: bankGive, want: bankWant });
                }}
                className="w-full bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                Đổi {bankRatio} {CATAN_RESOURCE_LABELS[bankGive]} lấy 1 {CATAN_RESOURCE_LABELS[bankWant]}
              </Button>
            </div>
          )}

          {popover === 'TRADE' && (
            <div className="space-y-2.5 text-xs">
              <div className="grid grid-cols-5 gap-1">
                {CATAN_RESOURCES.map((r) => (
                  <div key={r} className="flex flex-col items-center rounded-lg border border-white/10 bg-slate-900 p-1.5">
                    <ResourceIconSvg resource={r} className="h-3.5 w-3.5" />
                    <span className="mt-0.5 text-[10px] font-bold text-slate-200">{CATAN_RESOURCE_LABELS[r]}</span>
                    <div className="mt-1 flex items-center gap-1 text-[10px]">
                      <span className="text-rose-300">Đưa:</span>
                      <button
                        type="button"
                        onClick={() => setTradeGive((p) => ({ ...p, [r]: Math.max(0, p[r] - 1) }))}
                        className="h-4 w-4 rounded bg-slate-800 text-slate-200"
                      >
                        -
                      </button>
                      <span className="font-bold text-white">{tradeGive[r]}</span>
                      <button
                        type="button"
                        disabled={tradeGive[r] >= myRes[r]}
                        onClick={() => setTradeGive((p) => ({ ...p, [r]: p[r] + 1 }))}
                        className="h-4 w-4 rounded bg-slate-800 text-slate-200 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[10px]">
                      <span className="text-emerald-300">Cần:</span>
                      <button
                        type="button"
                        onClick={() => setTradeWant((p) => ({ ...p, [r]: Math.max(0, p[r] - 1) }))}
                        className="h-4 w-4 rounded bg-slate-800 text-slate-200"
                      >
                        -
                      </button>
                      <span className="font-bold text-white">{tradeWant[r]}</span>
                      <button
                        type="button"
                        onClick={() => setTradeWant((p) => ({ ...p, [r]: Math.min(4, p[r] + 1) }))}
                        className="h-4 w-4 rounded bg-slate-800 text-slate-200"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <Button
                size="sm"
                disabled={busy}
                onClick={() => {
                  void dispatchAction({ type: 'OFFER_TRADE', give: tradeGive, want: tradeWant });
                  setPopover('NONE');
                }}
                className="w-full bg-sky-600 text-xs font-bold text-white hover:bg-sky-500"
              >
                Gửi Đề Nghị Giao Dịch
              </Button>
            </div>
          )}

          {popover === 'DEV' && (
            <div className="space-y-2 text-xs">
              {playableDevs.length === 0 && (myPlayer?.myNewDevCards?.length ?? 0) === 0 ? (
                <p className="text-slate-400">Bạn chưa sở hữu thẻ Phát triển nào.</p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {(['KNIGHT', 'ROAD_BUILDING', 'YEAR_OF_PLENTY', 'MONOPOLY', 'VP'] as CatanDevType[]).map((dt) => {
                      const readyCount = playableDevs.filter((c) => c === dt).length;
                      const newCount = (myPlayer?.myNewDevCards ?? []).filter((c) => c === dt).length;
                      if (readyCount === 0 && newCount === 0) return null;
                      return (
                        <div
                          key={dt}
                          className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2 py-1"
                        >
                          <span className="font-bold text-slate-100">
                            {CATAN_DEV_LABELS[dt]} ({readyCount}
                            {newCount > 0 ? ` +${newCount} mới` : ''})
                          </span>
                          {dt !== 'VP' && readyCount > 0 && !view.playedDevThisTurn && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (dt === 'YEAR_OF_PLENTY') {
                                  void dispatchAction({
                                    type: 'PLAY_DEV_CARD',
                                    cardType: 'YEAR_OF_PLENTY',
                                    resource: yopRes1,
                                    resource2: yopRes2,
                                  });
                                } else if (dt === 'MONOPOLY') {
                                  void dispatchAction({
                                    type: 'PLAY_DEV_CARD',
                                    cardType: 'MONOPOLY',
                                    resource: monoRes,
                                  });
                                } else {
                                  void dispatchAction({ type: 'PLAY_DEV_CARD', cardType: dt });
                                }
                                setPopover('NONE');
                              }}
                              className="rounded bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                            >
                              Dùng
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {playableDevs.includes('YEAR_OF_PLENTY') && !view.playedDevThisTurn && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-[11px] text-slate-300">
                      <span>Năm Bội Thu chọn:</span>
                      <select
                        value={yopRes1}
                        onChange={(e) => setYopRes1(e.target.value as CatanResource)}
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-white"
                      >
                        {CATAN_RESOURCES.map((r) => (
                          <option key={r} value={r}>
                            {CATAN_RESOURCE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={yopRes2}
                        onChange={(e) => setYopRes2(e.target.value as CatanResource)}
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-white"
                      >
                        {CATAN_RESOURCES.map((r) => (
                          <option key={r} value={r}>
                            {CATAN_RESOURCE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {playableDevs.includes('MONOPOLY') && !view.playedDevThisTurn && (
                    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2 text-[11px] text-slate-300">
                      <span>Độc Quyền chọn:</span>
                      <select
                        value={monoRes}
                        onChange={(e) => setMonoRes(e.target.value as CatanResource)}
                        className="rounded border border-white/15 bg-slate-900 px-1.5 py-0.5 text-white"
                      >
                        {CATAN_RESOURCES.map((r) => (
                          <option key={r} value={r}>
                            {CATAN_RESOURCE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom Dock: Resources + Action Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-2.5 sm:p-3">
        <div className="pointer-events-auto mx-auto max-w-[900px] rounded-xl border border-white/15 bg-slate-950/90 p-2.5 shadow-2xl backdrop-blur-md">
          {/* Phase prompt / error + Mobile-visible Last Harvest Pill */}
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <span className="truncate font-semibold text-amber-200 max-w-full">
              {errorMsg ? <span className="text-rose-400">{errorMsg}</span> : phasePrompt}
            </span>
            {(lastHarvestText || view.logs[view.logs.length - 1]) && (
              <span className="inline-flex max-w-full items-center gap-1 truncate rounded-md border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-400" />
                <span className="truncate">
                  {lastHarvestText ?? view.logs[view.logs.length - 1]}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* My 5 Resource Cards */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CATAN_RESOURCES.map((r) => (
                <div
                  key={r}
                  className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold ${RESOURCE_BADGE_COLORS[r]}`}
                  title={CATAN_RESOURCE_LABELS[r]}
                >
                  <ResourceIconSvg resource={r} className="h-3.5 w-3.5" />
                  <span className="text-[11px]">{CATAN_RESOURCE_LABELS[r]}</span>
                  <span className="ml-0.5 rounded bg-black/35 px-1.5 py-0.5 text-[11px] font-black text-white">
                    {myRes[r]}
                  </span>
                </div>
              ))}
            </div>

            {/* Context-sensitive Action Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isMyTurn && view.phase === 'ROLL' && (
                <>
                  {hasPlayableKnight && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void dispatchAction({ type: 'PLAY_DEV_CARD', cardType: 'KNIGHT' })}
                      className="h-8 border-rose-400/50 bg-rose-950/60 px-2.5 text-xs font-bold text-rose-200 hover:bg-rose-900"
                    >
                      <Shield className="mr-1 h-3.5 w-3.5" />
                      Hiệp Sĩ
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void dispatchAction({ type: 'ROLL_DICE' })}
                    className="h-8 bg-amber-500 px-3.5 text-xs font-black text-slate-950 hover:bg-amber-400"
                  >
                    <Dices className="mr-1.5 h-4 w-4" />
                    Tung Xúc Xắc
                  </Button>
                </>
              )}

              {isMyTurn && view.phase === 'MAIN' && (
                <>
                  <button
                    type="button"
                    disabled={busy || !canAffordRoad || (myPlayer?.roadsLeft ?? 0) <= 0}
                    onClick={() => setBuildMode((m) => (m === 'ROAD' ? 'NONE' : 'ROAD'))}
                    title="Xây Đường: 1 Gỗ + 1 Gạch"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition disabled:opacity-35 ${
                      buildMode === 'ROAD'
                        ? 'border-sky-400 bg-sky-500/30 text-sky-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Route className="h-3.5 w-3.5" />
                    <span>Đường{view.freeRoadsLeft > 0 ? ` (${view.freeRoadsLeft})` : ''}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !canAffordSettlement || (myPlayer?.settlementsLeft ?? 0) <= 0}
                    onClick={() => setBuildMode((m) => (m === 'SETTLEMENT' ? 'NONE' : 'SETTLEMENT'))}
                    title="Xây Làng: 1 Gỗ + 1 Gạch + 1 Cừu + 1 Lúa"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition disabled:opacity-35 ${
                      buildMode === 'SETTLEMENT'
                        ? 'border-emerald-400 bg-emerald-500/30 text-emerald-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>Làng</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !canAffordCity || (myPlayer?.citiesLeft ?? 0) <= 0}
                    onClick={() => setBuildMode((m) => (m === 'CITY' ? 'NONE' : 'CITY'))}
                    title="Nâng Thành phố: 2 Lúa + 3 Quặng"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold transition disabled:opacity-35 ${
                      buildMode === 'CITY'
                        ? 'border-amber-400 bg-amber-500/30 text-amber-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>Thành phố</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !canAffordDev}
                    onClick={() => void dispatchAction({ type: 'BUY_DEV_CARD' })}
                    title={`Mua Thẻ Phát Triển: 1 Cừu + 1 Lúa + 1 Quặng (Còn ${view.devDeckCount})`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-35"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                    <span>Mua PT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPopover((p) => (p === 'DEV' ? 'NONE' : 'DEV'))}
                    title="Xem & chơi Thẻ Phát Triển"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold ${
                      popover === 'DEV'
                        ? 'border-purple-400 bg-purple-500/30 text-purple-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span>Thẻ ({myPlayer?.devCardCount ?? 0})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPopover((p) => (p === 'BANK' ? 'NONE' : 'BANK'))}
                    title="Đổi tài nguyên với Cảng / Ngân hàng"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold ${
                      popover === 'BANK'
                        ? 'border-amber-400 bg-amber-500/30 text-amber-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <HandCoins className="h-3.5 w-3.5" />
                    <span>Cảng</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPopover((p) => (p === 'TRADE' ? 'NONE' : 'TRADE'))}
                    title="Đề nghị trao đổi với người chơi khác"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-bold ${
                      popover === 'TRADE'
                        ? 'border-sky-400 bg-sky-500/30 text-sky-100'
                        : 'border-white/15 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Đổi</span>
                  </button>

                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      setBuildMode('NONE');
                      setPopover('NONE');
                      void dispatchAction({ type: 'END_TURN' });
                    }}
                    className="h-8 bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <SkipForward className="mr-1 h-3.5 w-3.5" />
                    Hết Lượt
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Robber Victim Picker Modal (when >= 2 opponents border target hex) */}
      {robberVictimChoice && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-rose-500/50 bg-slate-900 p-4 text-center shadow-2xl">
            <h3 className="text-sm font-bold text-rose-300">Chọn Đối Thủ Để Cướp 1 Tài Nguyên</h3>
            <div className="mt-3 space-y-2">
              {robberVictimChoice.victims.map((vSeat) => {
                const vp = view.players[vSeat];
                return (
                  <Button
                    key={vSeat}
                    disabled={busy}
                    onClick={() => {
                      const hexId = robberVictimChoice.hexId;
                      setRobberVictimChoice(null);
                      void dispatchAction({ type: 'MOVE_ROBBER', hexId, stealSeat: vSeat });
                    }}
                    className="w-full justify-between bg-slate-800 text-xs font-bold text-white hover:bg-rose-600"
                  >
                    <span>{vp?.name}</span>
                    <span>{vp?.resourceCount ?? 0} lá</span>
                  </Button>
                );
              })}
            </div>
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
            <h3 className="text-lg font-extrabold text-white">Chủ Nhân Đảo Catan</h3>
            <p className="mt-1 text-sm text-amber-300">{view.winReason}</p>
            <div className="mt-3 space-y-1.5 text-left">
              {view.players
                .slice()
                .sort((a, b) => (b.myTotalVp ?? b.publicVp) - (a.myTotalVp ?? a.publicVp))
                .map((p, i) => (
                  <div
                    key={p.seatIndex}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs"
                  >
                    <span className="flex items-center gap-1.5 font-bold text-slate-100">
                      <Crown className="h-3.5 w-3.5 text-amber-400" />
                      #{i + 1} {p.name}
                    </span>
                    <span className="text-slate-300">
                      <strong className="text-amber-300">{p.myTotalVp ?? p.publicVp} VP</strong> · {p.knightsPlayed} Hiệp sĩ
                    </span>
                  </div>
                ))}
            </div>
            <Button
              onClick={() => void onRematch()}
              className="mt-4 w-full bg-amber-500 text-xs font-bold text-slate-950 hover:bg-amber-400"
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
