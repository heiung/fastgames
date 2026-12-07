import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AlertTriangle,
  Bomb,
  Cat,
  Compass,
  Eye,
  Flame,
  Gift,
  Hand,
  Layers,
  Shield,
  ShieldOff,
  Shuffle,
  SkipForward,
  Skull,
  Swords,
  Trophy,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import type { EKCard, EKCardType, EKViewState } from '@shared/games/explodingkittens';
import {
  playCardSfx,
  playCheckAlertSfx,
  playExplosionSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createBadgeTexture,
  createFeltTexture,
  disposeSceneResources,
} from '../threeHelpers';
import {
  createBunkerVaultDoor,
  createHazardConcreteTexture,
  createSeatProp,
  createSkyDomeMesh,
  createStrobeBeacon,
  createTableUnderframe,
} from '../sceneryBuilders';

interface CardMeta {
  title: string;
  short: string;
  bgHex: string;
  accentHex: string;
  playableSingle: boolean;
  needsTarget?: boolean;
}

const CARD_META: Record<EKCardType, CardMeta> = {
  EXPLODING_KITTEN: {
    title: 'Mèo Nổ',
    short: 'BÙM',
    bgHex: '#991B1B',
    accentHex: '#EF4444',
    playableSingle: false,
  },
  DEFUSE: {
    title: 'Gỡ Bom',
    short: 'GỠ',
    bgHex: '#065F46',
    accentHex: '#10B981',
    playableSingle: false,
  },
  NOPE: {
    title: 'Chặn (Nope)',
    short: 'NOPE',
    bgHex: '#881337',
    accentHex: '#F43F5E',
    playableSingle: false,
  },
  ATTACK: {
    title: 'Tấn Công',
    short: '+2 LƯỢT',
    bgHex: '#9A3412',
    accentHex: '#F97316',
    playableSingle: true,
  },
  SKIP: {
    title: 'Bỏ Lượt',
    short: 'SKIP',
    bgHex: '#075985',
    accentHex: '#38BDF8',
    playableSingle: true,
  },
  FAVOR: {
    title: 'Xin Bài',
    short: 'FAVOR',
    bgHex: '#115E59',
    accentHex: '#14B8A6',
    playableSingle: true,
    needsTarget: true,
  },
  SHUFFLE: {
    title: 'Xáo Cọc',
    short: 'XÁO',
    bgHex: '#854D0E',
    accentHex: '#EAB308',
    playableSingle: true,
  },
  SEE_THE_FUTURE: {
    title: 'Soi 3 Lá',
    short: 'SOI 3',
    bgHex: '#5B21B6',
    accentHex: '#A855F7',
    playableSingle: true,
  },
  TACOCAT: {
    title: 'Mèo Taco',
    short: 'CẶP',
    bgHex: '#713F12',
    accentHex: '#F59E0B',
    playableSingle: false,
  },
  CATTERMELON: {
    title: 'Mèo Dưa Hấu',
    short: 'CẶP',
    bgHex: '#14532D',
    accentHex: '#22C55E',
    playableSingle: false,
  },
  POTATO_CAT: {
    title: 'Mèo Khoai',
    short: 'CẶP',
    bgHex: '#78350F',
    accentHex: '#D97706',
    playableSingle: false,
  },
  BEARD_CAT: {
    title: 'Mèo Râu',
    short: 'CẶP',
    bgHex: '#334155',
    accentHex: '#94A3B8',
    playableSingle: false,
  },
  RAINBOW_CAT: {
    title: 'Mèo Cầu Vồng',
    short: 'CẶP',
    bgHex: '#701A75',
    accentHex: '#E879F9',
    playableSingle: false,
  },
};

function renderEKIcon(type: EKCardType, className = 'h-5 w-5') {
  switch (type) {
    case 'EXPLODING_KITTEN':
      return <Bomb className={className} />;
    case 'DEFUSE':
      return <Shield className={className} />;
    case 'NOPE':
      return <ShieldOff className={className} />;
    case 'ATTACK':
      return <Swords className={className} />;
    case 'SKIP':
      return <SkipForward className={className} />;
    case 'FAVOR':
      return <Gift className={className} />;
    case 'SHUFFLE':
      return <Shuffle className={className} />;
    case 'SEE_THE_FUTURE':
      return <Eye className={className} />;
    default:
      return <Cat className={className} />;
  }
}

function createEKCardTexture(type: EKCardType | 'BACK'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  if (type === 'BACK') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(0, 0, 320, 460, 24);
    ctx.fill();

    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 12;
    ctx.strokeRect(18, 18, 284, 424);

    // Hazard diagonal stripes at top and bottom
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(160, 220, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(160, 220, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F97316';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MÈO NỔ', 160, 220);

    ctx.fillStyle = '#FCA5A5';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('BUNKER DECK', 160, 352);
  } else {
    const meta = CARD_META[type];
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(0, 0, 320, 460, 24);
    ctx.fill();

    ctx.fillStyle = meta.bgHex;
    ctx.beginPath();
    ctx.roundRect(14, 14, 292, 432, 16);
    ctx.fill();

    ctx.strokeStyle = meta.accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, 272, 412);

    ctx.fillStyle = meta.accentHex;
    ctx.beginPath();
    ctx.arc(160, 210, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.short, 160, 212);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 32px system-ui, sans-serif';
    ctx.fillText(meta.title, 160, 344);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getEKSeatTableVec(
  players: EKViewState['players'],
  mySeat: number,
  seatIndex: number
): THREE.Vector3 {
  if (seatIndex === mySeat) {
    return new THREE.Vector3(0, 0.55, 4.3);
  }
  const n = players.length;
  const myPos = Math.max(
    0,
    players.findIndex((p) => p.seatIndex === mySeat)
  );
  const opponents: EKViewState['players'] = [];
  for (let o = 1; o < n; o++) {
    opponents.push(players[(myPos + o) % n]);
  }
  const idx = opponents.findIndex((o) => o.seatIndex === seatIndex);
  if (idx < 0) return new THREE.Vector3(0, 0.55, -3.85);
  const frac = opponents.length === 1 ? 0.5 : idx / (opponents.length - 1);
  const ang = Math.PI + (frac - 0.5) * Math.PI * 0.92;
  const radius = 3.85;
  return new THREE.Vector3(Math.sin(ang) * radius, 0.55, Math.cos(ang) * radius);
}

interface EKFlyingCard {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  startTime: number;
  duration: number;
  spinY: number;
  customTex: THREE.CanvasTexture | null;
}

interface BombBannerState {
  id: number;
  victimName: string;
  defused: boolean;
}

export function ExplodingKittens3DView({
  room,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as EKViewState | null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [bombBanner, setBombBanner] = useState<BombBannerState | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedPairIds, setSelectedPairIds] = useState<string[]>([]);
  const [pendingTargetChoice, setPendingTargetChoice] = useState<
    | { kind: 'FAVOR'; cardId: string }
    | { kind: 'PAIR'; cardIds: [string, string] }
    | null
  >(null);
  const [insertPos, setInsertPos] = useState(0);
  const [nowTick, setNowTick] = useState(Date.now());

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const stateRef = useRef<EKViewState | null>(state);
  const onActionRef = useRef(onAction);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const flightGroupRef = useRef<THREE.Group | null>(null);
  const flyingCardsRef = useRef<EKFlyingCard[]>([]);
  const sparkGroupRef = useRef<THREE.Group | null>(null);
  const bombGroupRef = useRef<THREE.Group | null>(null);
  const shockwaveMeshRef = useRef<THREE.Mesh | null>(null);
  const shockwaveProgressRef = useRef<number>(1);
  const drawTopMeshRef = useRef<THREE.Mesh | null>(null);
  const backTexRef = useRef<THREE.CanvasTexture | null>(null);
  const prevAliveCountRef = useRef<number>(-1);
  const prevMoveCountRef = useRef<number>(-1);
  const prevDeckCountRef = useRef<number>(-1);
  const prevTopDiscardRef = useRef<EKCardType | null>(null);
  const prevCurrentSeatRef = useRef<number>(-1);
  const prevBombSeqRef = useRef<number | null>(null);
  const prevWinnerRef = useRef<number | null>(null);
  const bombTimerRef = useRef<number | null>(null);

  stateRef.current = state;
  onActionRef.current = onAction;

  useEffect(() => {
    return () => {
      if (bombTimerRef.current !== null) {
        window.clearTimeout(bombTimerRef.current);
      }
    };
  }, []);

  const spawnEKFlyingCard = useCallback(
    (start: THREE.Vector3, end: THREE.Vector3, faceType: EKCardType | null) => {
      const flightGroup = flightGroupRef.current;
      const backTex = backTexRef.current;
      if (!flightGroup || !backTex) return;

      const edgeMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
      const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35 });
      let customTex: THREE.CanvasTexture | null = null;
      let topMat: THREE.MeshStandardMaterial = backMat;
      if (faceType) {
        customTex = createEKCardTexture(faceType);
        topMat = new THREE.MeshStandardMaterial({ map: customTex, roughness: 0.3 });
      }
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.04, 1.48), [
        edgeMat,
        edgeMat,
        topMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      mesh.position.copy(start);
      mesh.castShadow = true;
      flightGroup.add(mesh);
      flyingCardsRef.current.push({
        mesh,
        start: start.clone(),
        end: end.clone(),
        startTime: performance.now(),
        duration: 340,
        spinY: Math.PI * 2 * (faceType ? 1 : -1),
        customTex,
      });
    },
    []
  );

  const sendAction = useCallback(
    async (payload: Record<string, unknown>) => {
      if (busy) return;
      setBusy(true);
      setActionError(null);
      try {
        const err = await onActionRef.current(payload);
        if (err) setActionError(err);
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  // Live countdown ticker during PENDING_NOPE
  useEffect(() => {
    if (state?.phase !== 'PENDING_NOPE') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [state?.phase]);

  // SFX + 3D Flying Card + Bomb Reveal Banner + Explosion Shockwave detection
  useEffect(() => {
    if (!state) return;

    const aliveCount = state.players.filter((p) => p.alive).length;
    const bombEv = state.lastBombEvent;

    // Victory / defeat audio
    if (state.winnerSeat !== null && prevWinnerRef.current === null) {
      if (state.winnerSeat === mySeatIndex) {
        playWinSfx();
      } else {
        playLoseSfx();
      }
    }
    prevWinnerRef.current = state.winnerSeat;

    // Dramatic Bomb Reveal Banner whenever lastBombEvent.seq increments
    if (bombEv && prevBombSeqRef.current !== null && bombEv.seq > prevBombSeqRef.current) {
      const victim = state.players.find((p) => p.seatIndex === bombEv.victimSeat);
      const victimName = victim?.name ?? `Ghế ${bombEv.victimSeat + 1}`;
      if (bombTimerRef.current !== null) {
        window.clearTimeout(bombTimerRef.current);
      }
      setBombBanner({
        id: bombEv.seq,
        victimName,
        defused: bombEv.defused,
      });
      bombTimerRef.current = window.setTimeout(() => {
        setBombBanner(null);
        bombTimerRef.current = null;
      }, 2400);

      if (!bombEv.defused) {
        shockwaveProgressRef.current = 0;
        playExplosionSfx();
      } else {
        playCheckAlertSfx();
      }
    } else if (prevAliveCountRef.current > 0 && aliveCount < prevAliveCountRef.current) {
      shockwaveProgressRef.current = 0;
      playExplosionSfx();
    } else if (prevMoveCountRef.current >= 0 && state.moveCount > prevMoveCountRef.current) {
      const drawPos = new THREE.Vector3(-1.55, 0.45, 0.55);
      const discardPos = new THREE.Vector3(1.55, 0.25, 0.55);
      const actorSeat =
        state.pendingAction?.actorSeat ??
        (prevCurrentSeatRef.current >= 0 ? prevCurrentSeatRef.current : state.currentSeat);

      if (prevDeckCountRef.current >= 0 && state.deckCount < prevDeckCountRef.current) {
        // Card drawn from deck
        const dest = getEKSeatTableVec(state.players, state.mySeat, actorSeat);
        spawnEKFlyingCard(drawPos, dest, null);
        playCardSfx();
      } else if (
        state.topDiscard &&
        (state.topDiscard !== prevTopDiscardRef.current || state.phase === 'PENDING_NOPE')
      ) {
        // Card played to discard pile
        const src = getEKSeatTableVec(state.players, state.mySeat, actorSeat);
        spawnEKFlyingCard(src, discardPos, state.topDiscard);
        playCardSfx();
      } else {
        playMoveSfx();
      }
    }

    prevBombSeqRef.current = bombEv ? bombEv.seq : 0;
    prevAliveCountRef.current = aliveCount;
    prevMoveCountRef.current = state.moveCount;
    prevDeckCountRef.current = state.deckCount;
    prevTopDiscardRef.current = state.topDiscard;
    prevCurrentSeatRef.current = state.currentSeat;
  }, [
    state?.moveCount,
    state?.deckCount,
    state?.topDiscard,
    state?.winnerSeat,
    state?.lastBombEvent?.seq,
    mySeatIndex,
    spawnEKFlyingCard,
  ]);

  // Reset UI selections on state change
  useEffect(() => {
    setSelectedPairIds([]);
    setPendingTargetChoice(null);
    if (state?.phase === 'INSERT_KITTEN') {
      setInsertPos(0);
    }
  }, [state?.phase, state?.currentSeat, state?.moveCount]);

  // Three.js Bunker Table & Ticking Dynamite Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#160A0C');
    scene.fog = new THREE.Fog('#160A0C', 24, 58);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 155);
    camera.position.set(0, 5.6, 10.0);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.4;
    controls.maxDistance = 13.4;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = 0.28;
    controls.target.set(0, 0.3, -0.25);
    controls.update();
    controlsRef.current = controls;

    // Bunker Lighting
    scene.add(new THREE.AmbientLight('#CBD5E1', 0.82));
    const overhead = new THREE.DirectionalLight('#FFEDD5', 1.4);
    overhead.position.set(4, 12, 5);
    overhead.castShadow = true;
    overhead.shadow.mapSize.set(1024, 1024);
    scene.add(overhead);

    const emberLight = new THREE.PointLight('#F97316', 2.8, 12);
    emberLight.position.set(0, 1.8, 0);
    scene.add(emberLight);

    const redRim = new THREE.DirectionalLight('#EF4444', 0.55);
    redRim.position.set(-6, 5, -6);
    scene.add(redRim);

    // Octagonal Bolted Steel Bunker Table + Distressed Tactical Olive-Slate Blast Mat
    const feltTex = createFeltTexture('#363B2E', '#252920', 3);
    const steelRimMat = new THREE.MeshStandardMaterial({
      color: '#2B3544',
      roughness: 0.34,
      metalness: 0.78,
    });
    const steelRim = new THREE.Mesh(
      new THREE.CylinderGeometry(5.65, 5.9, 0.6, 8),
      steelRimMat
    );
    steelRim.position.y = -0.34;
    steelRim.receiveShadow = true;
    scene.add(steelRim);

    const bunkerTop = new THREE.Mesh(
      new THREE.CylinderGeometry(5.15, 5.15, 0.14, 8),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.85, metalness: 0.06 })
    );
    bunkerTop.position.y = -0.02;
    bunkerTop.receiveShadow = true;
    scene.add(bunkerTop);

    // Raised octagonal bolted steel bezel rail (Y in [-0.04, +0.12])
    const octOuter = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ox = Math.sin(a) * 5.66;
      const oy = Math.cos(a) * 5.66;
      if (i === 0) octOuter.moveTo(ox, oy);
      else octOuter.lineTo(ox, oy);
    }
    octOuter.closePath();

    const octHole = new THREE.Path();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ix = Math.sin(a) * 5.08;
      const iy = Math.cos(a) * 5.08;
      if (i === 0) octHole.moveTo(ix, iy);
      else octHole.lineTo(ix, iy);
    }
    octHole.closePath();
    octOuter.holes.push(octHole);

    const octRailGeo = new THREE.ExtrudeGeometry(octOuter, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    octRailGeo.rotateX(-Math.PI / 2);
    const octRailMesh = new THREE.Mesh(octRailGeo, steelRimMat);
    octRailMesh.position.y = -0.03;
    octRailMesh.receiveShadow = true;
    scene.add(octRailMesh);

    const boltMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      roughness: 0.32,
      metalness: 0.82,
    });
    const boltGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.032, 6);
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 1) / 8) * Math.PI * 2;
      const vBolt = new THREE.Mesh(boltGeo, boltMat);
      vBolt.position.set(Math.sin(a0) * 5.36, 0.132, Math.cos(a0) * 5.36);
      const midX = (Math.sin(a0) + Math.sin(a1)) * 0.5 * 5.36;
      const midZ = (Math.cos(a0) + Math.cos(a1)) * 0.5 * 5.36;
      const mBolt = new THREE.Mesh(boltGeo, boltMat);
      mBolt.position.set(midX, 0.132, midZ);
      scene.add(vBolt, mBolt);
    }

    // Crisp amber blast ring seated cleanly on +0.05 blast mat
    const hazardRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.045, 12, 48),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#D97706',
        emissiveIntensity: 0.72,
        roughness: 0.28,
        metalness: 0.52,
      })
    );
    hazardRing.rotation.x = Math.PI / 2;
    hazardRing.position.y = 0.056;
    scene.add(hazardRing);

    // Underground Cat-Bomb Blast Bunker Environment (isolated sceneryGroup)
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    sceneryGroup.add(createSkyDomeMesh('#0A0507', '#1C0D11', '#2C1418', 78));

    const bunkerFloorY = -2.35;
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#3B485C',
      roughness: 0.38,
      metalness: 0.78,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#243042',
      roughness: 0.44,
      metalness: 0.72,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#3A3E48',
      roughness: 0.88,
      metalness: 0.08,
    });
    const crateWoodMat = new THREE.MeshStandardMaterial({
      color: '#8A5026',
      roughness: 0.82,
    });
    const tntRedMat = new THREE.MeshStandardMaterial({
      color: '#C81E1E',
      roughness: 0.45,
      metalness: 0.22,
    });
    const yellowHazardMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      roughness: 0.45,
      metalness: 0.25,
    });

    // Heavy steel pedestal struts beneath octagonal table (topY = -0.64, floorY = -2.35)
    sceneryGroup.add(
      createTableUnderframe({
        width: 9.5,
        depth: 9.5,
        topY: -0.64,
        floorY: bunkerFloorY,
        mat: steelMat,
        style: 'steel-cic',
      })
    );

    // 4 angled steel reinforcing struts connecting table rim to concrete floor
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 0.32), darkSteelMat);
      strut.position.set(Math.cos(ang) * 4.1, bunkerFloorY + 0.88, Math.sin(ang) * 4.1);
      strut.rotation.y = -ang;
      strut.rotation.z = 0.32;
      sceneryGroup.add(strut);
    }

    // Clean weathered poured-concrete bunker floor (r = 30)
    const hazardTex = createHazardConcreteTexture(6);
    const bunkerFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(30, 30, 0.22, 64),
      new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.85, metalness: 0.1 })
    );
    bunkerFloor.position.y = bunkerFloorY - 0.11;
    bunkerFloor.receiveShadow = true;
    sceneryGroup.add(bunkerFloor);

    // Painted blast-zone perimeter floor ring
    const floorCautionRing = new THREE.Mesh(
      new THREE.RingGeometry(6.1, 6.42, 48),
      new THREE.MeshStandardMaterial({ color: '#CA8A04', roughness: 0.72 })
    );
    floorCautionRing.rotation.x = -Math.PI / 2;
    floorCautionRing.position.y = bunkerFloorY + 0.015;
    floorCautionRing.receiveShadow = true;
    sceneryGroup.add(floorCautionRing);

    // 5 metal ammo-crate stools around r = 7.1
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + Math.PI / 2;
      const stool = createSeatProp('crate-stool', '#3F3F46');
      stool.position.set(Math.cos(ang) * 7.1, bunkerFloorY, Math.sin(ang) * 7.1);
      stool.lookAt(0, bunkerFloorY, 0);
      sceneryGroup.add(stool);
    }

    // Outer Blast Bunker (r = 14.6..16.2, strictly outside maxDistance = 13.4, castShadow = false)
    const bunkerWallR = 16.4;
    const bunkerWallH = 11.4;
    const outerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(bunkerWallR, bunkerWallR, bunkerWallH, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#2B2F3A',
        roughness: 0.88,
        side: THREE.BackSide,
      })
    );
    outerWall.position.y = bunkerFloorY + bunkerWallH / 2;
    sceneryGroup.add(outerWall);

    // Ribbed concrete bunker wall piers & yellow caution dado band
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const px = Math.cos(ang) * 15.8;
      const pz = Math.sin(ang) * 15.8;
      if (pz < -13.5 && Math.abs(px) < 5.0) continue;

      const pier = new THREE.Group();
      pier.position.set(px, bunkerFloorY, pz);
      pier.lookAt(0, bunkerFloorY, 0);

      const column = new THREE.Mesh(new THREE.BoxGeometry(1.25, bunkerWallH, 1.15), concreteMat);
      column.position.y = bunkerWallH / 2;
      const steelPlate = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.0, 1.26), darkSteelMat);
      steelPlate.position.y = 1.0;
      const cautionStrip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 1.3), yellowHazardMat);
      cautionStrip.position.y = 2.15;
      pier.add(column, steelPlate, cautionStrip);
      sceneryGroup.add(pier);
    }

    // Massive steel blast vault door at (0, -2.35, -15.2)
    const vaultDoor = createBunkerVaultDoor();
    vaultDoor.position.set(0, bunkerFloorY, -15.2);
    vaultDoor.scale.setScalar(1.16);
    sceneryGroup.add(vaultDoor);

    // Concrete bulkhead frame backing the vault door
    const vaultFrame = new THREE.Mesh(new THREE.BoxGeometry(10.2, 9.0, 1.35), concreteMat);
    vaultFrame.position.set(0, bunkerFloorY + 4.5, -15.95);
    sceneryGroup.add(vaultFrame);

    // Playful stylized Cat-Ear Warning Signs texture
    const catSignCanvas = document.createElement('canvas');
    catSignCanvas.width = 256;
    catSignCanvas.height = 256;
    const csCtx = catSignCanvas.getContext('2d')!;
    csCtx.fillStyle = '#FACC15';
    csCtx.fillRect(0, 0, 256, 256);
    csCtx.strokeStyle = '#111827';
    csCtx.lineWidth = 18;
    csCtx.strokeRect(12, 12, 232, 232);
    // Stylized bomb-cat silhouette with pointy ears
    csCtx.fillStyle = '#111827';
    csCtx.beginPath();
    csCtx.arc(128, 140, 56, 0, Math.PI * 2);
    csCtx.fill();
    // Pointy cat ears
    csCtx.beginPath();
    csCtx.moveTo(82, 114);
    csCtx.lineTo(74, 54);
    csCtx.lineTo(116, 92);
    csCtx.closePath();
    csCtx.fill();
    csCtx.beginPath();
    csCtx.moveTo(174, 114);
    csCtx.lineTo(182, 54);
    csCtx.lineTo(140, 92);
    csCtx.closePath();
    csCtx.fill();
    // Glowing mischievous cat eyes
    csCtx.fillStyle = '#EF4444';
    csCtx.beginPath();
    csCtx.arc(108, 134, 9, 0, Math.PI * 2);
    csCtx.arc(148, 134, 9, 0, Math.PI * 2);
    csCtx.fill();
    // Warning text
    csCtx.fillStyle = '#111827';
    csCtx.font = '900 28px system-ui, sans-serif';
    csCtx.textAlign = 'center';
    csCtx.fillText('MÈO NỔ!', 128, 224);

    const catSignTex = new THREE.CanvasTexture(catSignCanvas);
    catSignTex.colorSpace = THREE.SRGBColorSpace;
    const catSignMat = new THREE.MeshStandardMaterial({ map: catSignTex, roughness: 0.45 });

    // "MÈO NỔ!" cat-ear warning signs at r = 14.8 mounted on grounded steel stanchions
    const signPositions: Array<[number, number, number]> = [
      [-8.4, bunkerFloorY + 4.35, -12.2],
      [8.4, bunkerFloorY + 4.35, -12.2],
      [-14.2, bunkerFloorY + 4.35, -4.1],
      [14.2, bunkerFloorY + 4.35, -4.1],
    ];
    for (const [sx, sy, sz] of signPositions) {
      const signGrp = new THREE.Group();
      signGrp.position.set(sx, bunkerFloorY, sz);
      signGrp.lookAt(0, bunkerFloorY, 0);

      const postH = sy - bunkerFloorY - 0.9;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, postH, 8), darkSteelMat);
      post.position.set(0, postH / 2, -0.08);
      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.25, 0.14), catSignMat);
      signBoard.position.set(0, sy - bunkerFloorY, 0);
      signGrp.add(post, signBoard);
      sceneryGroup.add(signGrp);
    }

    // Stacks of wooden TNT crates & red hazard barrels around r = 14.6..15.2
    const crateClusters: Array<[number, number, number]> = [
      [-10.4, -10.5, 0.45],
      [10.4, -10.5, -0.45],
      [-14.2, 4.0, 0.25],
      [14.2, 4.0, -0.25],
      [-8.2, 12.6, 0.15],
      [8.2, 12.6, -0.2],
    ];
    for (const [cx, cz, rot] of crateClusters) {
      const cluster = new THREE.Group();
      cluster.position.set(cx, bunkerFloorY, cz);
      cluster.rotation.y = rot;

      // 2 bottom TNT crates + 1 stacked top crate
      for (const [bx, by, bz] of [
        [-0.9, 0.76, 0],
        [0.9, 0.76, 0.15],
        [-0.1, 2.28, 0.05],
      ]) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.5, 1.56), crateWoodMat);
        crate.position.set(bx, by, bz);
        const tntBand = new THREE.Mesh(new THREE.BoxGeometry(1.61, 0.34, 1.61), tntRedMat);
        tntBand.position.set(bx, by, bz);
        cluster.add(crate, tntBand);
      }

      // 2 red hazard barrels beside crates
      for (const [rx, rz] of [
        [2.3, -0.35],
        [2.6, 1.05],
      ]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 1.95, 16), tntRedMat);
        barrel.position.set(rx, 0.975, rz);
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 0.26, 16), yellowHazardMat);
        rib.position.set(rx, 0.975, rz);
        cluster.add(barrel, rib);
      }
      sceneryGroup.add(cluster);
    }

    // Overhead industrial pipe ring (Y = 7.4)
    const pipeRing = new THREE.Mesh(new THREE.TorusGeometry(7.8, 0.22, 12, 48), steelMat);
    pipeRing.rotation.x = Math.PI / 2;
    pipeRing.position.y = 7.4;
    sceneryGroup.add(pipeRing);

    const innerPipeRing = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.13, 10, 40), darkSteelMat);
    innerPipeRing.rotation.x = Math.PI / 2;
    innerPipeRing.position.y = 7.65;
    sceneryGroup.add(innerPipeRing);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spokePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 8.6, 10), steelMat);
      spokePipe.rotation.z = Math.PI / 2;
      spokePipe.rotation.y = -ang;
      spokePipe.position.set(Math.cos(ang) * 12.1, 7.4, Math.sin(ang) * 12.1);
      sceneryGroup.add(spokePipe);

      const cageBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#FDBA74' })
      );
      cageBulb.position.set(Math.cos(ang) * 7.8, 7.08, Math.sin(ang) * 7.8);
      sceneryGroup.add(cageBulb);
    }

    // 2 Rotating Emergency Strobe Beacons (Red & Amber) at Y = 3.8, r = 14.5 on grounded steel masts
    const strobeMastH = 3.8 - bunkerFloorY;
    const redStrobe = createStrobeBeacon('#EF4444');
    redStrobe.group.position.set(-6.8, 3.8, -12.8);
    redStrobe.group.scale.setScalar(1.1);
    const redMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, strobeMastH, 10), darkSteelMat);
    redMast.position.set(-6.8, bunkerFloorY + strobeMastH / 2, -12.8);
    sceneryGroup.add(redStrobe.group, redMast);

    const amberStrobe = createStrobeBeacon('#F59E0B');
    amberStrobe.group.position.set(6.8, 3.8, -12.8);
    amberStrobe.group.scale.setScalar(1.1);
    const amberMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, strobeMastH, 10), darkSteelMat);
    amberMast.position.set(6.8, bunkerFloorY + strobeMastH / 2, -12.8);
    sceneryGroup.add(amberStrobe.group, amberMast);

    // Ticking 3D Dynamite Bomb Centerpiece (origin at Y = 0.05 flush on bunkerTop)
    const bombGroup = new THREE.Group();
    bombGroup.position.set(0, 0.05, -0.3);
    const stickMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      roughness: 0.38,
      metalness: 0.12,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.4,
      metalness: 0.7,
    });

    // Clean triangle stack: 2 bottom sticks at ox = ±0.185, world y = 0.23 (bottom = 0.05); top stick at ox = 0, world y = 0.54
    const stickGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.05, 18);
    const stickLayout: Array<[number, number]> = [
      [-0.185, 0.18],
      [0.185, 0.18],
      [0, 0.49],
    ];
    for (const [oz, localY] of stickLayout) {
      const stick = new THREE.Mesh(stickGeo, stickMat);
      stick.rotation.z = Math.PI / 2;
      stick.position.set(0, localY, oz);
      stick.castShadow = true;
      bombGroup.add(stick);
    }

    // Binding straps (depth 0.76, world y = 0.24, bottom = 0.05 flush on bunkerTop)
    for (const bx of [-0.3, 0.3]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 0.76), bandMat);
      strap.position.set(bx, 0.19, 0);
      bombGroup.add(strap);
    }

    // Glowing timer screen resting atop top stick
    const timerBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.24),
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        emissive: '#EF4444',
        emissiveIntensity: 0.75,
        roughness: 0.25,
      })
    );
    timerBox.position.set(0, 0.74, 0.04);
    bombGroup.add(timerBox);

    // Curved Fuse emerging from top stick
    const fuseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.5, 0.49, 0),
      new THREE.Vector3(0.76, 0.78, 0.1),
      new THREE.Vector3(0.94, 1.02, -0.05),
    ]);
    const fuseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(fuseCurve, 18, 0.032, 8, false),
      new THREE.MeshStandardMaterial({ color: '#D6D3D1', roughness: 0.9 })
    );
    bombGroup.add(fuseMesh);

    // Sparking fuse particles
    const sparkGroup = new THREE.Group();
    sparkGroup.position.set(0.94, 1.02, -0.05);
    const sparkCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F97316',
        emissiveIntensity: 2.0,
      })
    );
    sparkGroup.add(sparkCore);

    const sparkGeo = new THREE.OctahedronGeometry(0.045, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.userData.phase = (i / 8) * Math.PI * 2;
      sp.userData.dir = new THREE.Vector3(
        (Math.random() - 0.5) * 0.55,
        0.2 + Math.random() * 0.45,
        (Math.random() - 0.5) * 0.55
      );
      sparkGroup.add(sp);
    }
    bombGroup.add(sparkGroup);
    scene.add(bombGroup);
    bombGroupRef.current = bombGroup;
    sparkGroupRef.current = sparkGroup;

    // 3D Explosion Shockwave Ring
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: '#F97316',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.75, 48), shockwaveMat);
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.position.y = 0.25;
    scene.add(shockwave);
    shockwaveMeshRef.current = shockwave;

    // Dynamic group
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Dedicated flight group for 3D flying cards
    const flightGroup = new THREE.Group();
    scene.add(flightGroup);
    flightGroupRef.current = flightGroup;

    backTexRef.current = createEKCardTexture('BACK');

    // Raycasting (< 6px drag guard)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDown: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      const d = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
      pointerDown = null;
      if (d >= 6) return;

      const cur = stateRef.current;
      if (!cur || cur.phase !== 'PLAY' || cur.currentSeat !== cur.mySeat) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(dynamicGroup.children, true);
      for (const h of hits) {
        if (h.object.userData?.ekAction === 'DRAW_CARD') {
          onActionRef.current({ type: 'DRAW_CARD' });
          break;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 200);
      const h = Math.max(Math.floor(entry.contentRect.height), 200);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 45 / Math.pow(aspect, 0.55)) : 45;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = stateRef.current;
      const dangerSpeed = cur ? Math.max(1, 24 / Math.max(cur.deckCount, 3)) : 1.5;

      // Ticking bomb pulse
      if (bombGroupRef.current) {
        const pulse = 1 + Math.sin(now * 0.008 * dangerSpeed) * 0.045;
        bombGroupRef.current.scale.set(pulse, pulse, pulse);
      }

      // Fuse sparks animation
      if (sparkGroupRef.current) {
        sparkGroupRef.current.children.forEach((child, idx) => {
          if (idx === 0) {
            const s = 0.8 + Math.sin(now * 0.03) * 0.3;
            child.scale.setScalar(s);
          } else {
            const t = ((now * 0.0035 * dangerSpeed + (child.userData.phase || 0)) % 1);
            const dir = child.userData.dir as THREE.Vector3;
            child.position.set(dir.x * t, dir.y * t - 0.15 * t * t, dir.z * t);
            child.scale.setScalar(Math.max(0.01, 1 - t));
          }
        });
      }

      // Explosion shockwave expansion
      if (shockwaveMeshRef.current && shockwaveProgressRef.current < 1) {
        shockwaveProgressRef.current = Math.min(1, shockwaveProgressRef.current + dt * 1.45);
        const p = shockwaveProgressRef.current;
        const scale = 1 + p * 8.5;
        shockwaveMeshRef.current.scale.setScalar(scale);
        (shockwaveMeshRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
      }

      // Hovering draw card cue
      if (drawTopMeshRef.current && cur) {
        const canDraw = cur.phase === 'PLAY' && cur.currentSeat === cur.mySeat;
        const baseY = drawTopMeshRef.current.userData.baseY ?? 0.35;
        drawTopMeshRef.current.position.y = canDraw
          ? baseY + Math.sin(now * 0.006) * 0.05 + 0.04
          : baseY;
      }

      // 3D Flying card arc animations
      const flights = flyingCardsRef.current;
      for (let i = flights.length - 1; i >= 0; i--) {
        const anim = flights[i];
        const t = Math.min(1, (now - anim.startTime) / anim.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        anim.mesh.position.lerpVectors(anim.start, anim.end, ease);
        anim.mesh.position.y += Math.sin(t * Math.PI) * 1.65;
        anim.mesh.rotation.y = ease * anim.spinY;
        anim.mesh.rotation.x = Math.sin(t * Math.PI) * 0.32;
        if (t >= 1) {
          flightGroup.remove(anim.mesh);
          anim.mesh.geometry.dispose();
          const mats = Array.isArray(anim.mesh.material)
            ? anim.mesh.material
            : [anim.mesh.material];
          mats.forEach((m) => m.dispose());
          anim.customTex?.dispose();
          flights.splice(i, 1);
        }
      }

      emberLight.intensity = 2.2 + Math.sin(now * 0.018 * dangerSpeed) * 0.7;
      redStrobe.rotor.rotation.y += dt * (1.8 + dangerSpeed * 0.35);
      amberStrobe.rotor.rotation.y -= dt * (1.6 + dangerSpeed * 0.3);
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      flyingCardsRef.current.forEach((a) => a.customTex?.dispose());
      flyingCardsRef.current = [];
      flightGroupRef.current = null;
      controls.dispose();
      backTexRef.current?.dispose();
      backTexRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync dynamic 3D objects with state
  useEffect(() => {
    const group = dynamicGroupRef.current;
    const backTex = backTexRef.current;
    if (!group || !state || !backTex) return;

    const old = [...group.children];
    for (const c of old) {
      group.remove(c);
      c.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std.map && std.map !== backTex) std.map.dispose();
            mat.dispose();
          }
        }
      });
    }

    const edgeMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
    const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35 });
    const cardW = 1.04;
    const cardH = 1.48;

    // 1. Clickable Draw Stack (left of bomb)
    if (state.deckCount > 0) {
      const layers = Math.max(1, Math.min(16, Math.ceil(state.deckCount / 3)));
      const h = layers * 0.035;
      const body = new THREE.Mesh(new THREE.BoxGeometry(cardW, h, cardH), [
        edgeMat,
        edgeMat,
        backMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      body.position.set(-1.55, 0.05 + h / 2, 0.55);
      body.rotation.y = 0.14;
      body.castShadow = true;
      body.receiveShadow = true;
      body.userData.ekAction = 'DRAW_CARD';
      group.add(body);

      const topCard = new THREE.Mesh(new THREE.BoxGeometry(cardW, 0.032, cardH), [
        edgeMat,
        edgeMat,
        backMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      const baseY = 0.05 + h + 0.016;
      topCard.position.set(-1.55, baseY, 0.55);
      topCard.rotation.y = 0.14;
      topCard.castShadow = true;
      topCard.userData.ekAction = 'DRAW_CARD';
      topCard.userData.baseY = baseY;
      group.add(topCard);
      drawTopMeshRef.current = topCard;
    } else {
      drawTopMeshRef.current = null;
    }

    // 2. Discard Pile (right of bomb, flush on +0.05 bunkerTop -> center y = 0.07)
    if (state.topDiscard) {
      const faceTex = createEKCardTexture(state.topDiscard);
      const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.3 });
      const disc = new THREE.Mesh(new THREE.BoxGeometry(cardW, 0.04, cardH), [
        edgeMat,
        edgeMat,
        faceMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      disc.position.set(1.55, 0.07, 0.55);
      disc.rotation.y = -0.14 + ((state.moveCount % 5) - 2) * 0.04;
      disc.castShadow = true;
      disc.receiveShadow = true;
      group.add(disc);
    }

    // 3. Opponents & Graves
    const n = state.players.length;
    const myPos = Math.max(
      0,
      state.players.findIndex((p) => p.seatIndex === state.mySeat)
    );
    const opponents = [];
    for (let o = 1; o < n; o++) {
      opponents.push(state.players[(myPos + o) % n]);
    }

    const oppCardGeo = new THREE.BoxGeometry(0.52, 0.02, 0.74);
    opponents.forEach((opp, idx) => {
      const frac = opponents.length === 1 ? 0.5 : idx / (opponents.length - 1);
      const ang = Math.PI + (frac - 0.5) * Math.PI * 0.92;
      const radius = 3.85;
      const oppGroup = new THREE.Group();
      oppGroup.position.set(Math.sin(ang) * radius, 0.05, Math.cos(ang) * radius);
      oppGroup.lookAt(0, 0.05, 0);

      const isTurn = state.currentSeat === opp.seatIndex && state.phase !== 'GAME_OVER';

      if (opp.alive) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.62, 0.8, 28),
          new THREE.MeshStandardMaterial({
            color: isTurn ? '#F97316' : opp.color || '#64748B',
            emissive: isTurn ? '#EA580C' : '#000000',
            emissiveIntensity: isTurn ? 0.9 : 0,
            side: THREE.DoubleSide,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.005;
        oppGroup.add(ring);

        const count = Math.min(9, opp.handCount);
        for (let c = 0; c < count; c++) {
          const t = count <= 1 ? 0 : c / (count - 1) - 0.5;
          const m = new THREE.Mesh(oppCardGeo, [
            edgeMat,
            edgeMat,
            backMat,
            backMat,
            edgeMat,
            edgeMat,
          ]);
          m.position.set(t * 1.1, 0.42 - Math.abs(t) * 0.08, -0.05 - Math.abs(t) * 0.14);
          m.rotation.x = Math.PI * 0.38;
          m.rotation.z = -t * 0.48;
          m.castShadow = true;
          oppGroup.add(m);
        }
      } else {
        // Charred stone grave marker for eliminated player
        const scorch = new THREE.Mesh(
          new THREE.CircleGeometry(0.75, 24),
          new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.95 })
        );
        scorch.rotation.x = -Math.PI / 2;
        scorch.position.y = 0.005;
        oppGroup.add(scorch);

        const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
        const stone = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.82, 0.22), stoneMat);
        stone.position.set(0, 0.41, 0);
        stone.castShadow = true;
        oppGroup.add(stone);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.22, 16), stoneMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(0, 0.82, 0);
        oppGroup.add(cap);
      }

      const label = opp.alive
        ? `${opp.name.slice(0, 9)} (${opp.handCount})`
        : `${opp.name.slice(0, 8)} [NỔ]`;
      const badgeTex = createBadgeTexture(
        label,
        !opp.alive ? '#450A0A' : isTurn ? '#C2410C' : '#1E293B',
        opp.alive ? '#FFFFFF' : '#FCA5A5'
      );
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true })
      );
      sprite.position.set(0, 1.32, 0);
      sprite.scale.set(2.05, 0.68, 1);
      oppGroup.add(sprite);

      group.add(oppGroup);
    });
  }, [state]);

  const myPlayer = useMemo(
    () => state?.players.find((p) => p.seatIndex === mySeatIndex) ?? null,
    [state, mySeatIndex]
  );

  const isMyPlayTurn = Boolean(
    state &&
      state.phase === 'PLAY' &&
      state.currentSeat === mySeatIndex &&
      myPlayer?.alive
  );

  const isFavorTarget = Boolean(
    state &&
      state.phase === 'FAVOR_PICK' &&
      state.pendingFavor?.targetSeat === mySeatIndex
  );

  const isInsertBombMe = Boolean(
    state &&
      state.phase === 'INSERT_KITTEN' &&
      state.pendingKittenSeat === mySeatIndex
  );

  const myNopeCard = useMemo(
    () => state?.myHand.find((c) => c.type === 'NOPE') ?? null,
    [state]
  );

  const validTargets = useMemo(
    () =>
      state
        ? state.players.filter(
            (p) => p.alive && p.seatIndex !== mySeatIndex && p.handCount > 0
          )
        : [],
    [state, mySeatIndex]
  );

  const pairCounts = useMemo(() => {
    const map: Record<string, number> = {};
    if (!state) return map;
    for (const c of state.myHand) {
      map[c.type] = (map[c.type] || 0) + 1;
    }
    return map;
  }, [state]);

  const currentPlayer = state?.players.find((p) => p.seatIndex === state.currentSeat) ?? null;
  const winnerPlayer =
    state && state.winnerSeat !== null && state.winnerSeat >= 0
      ? state.players.find((p) => p.seatIndex === state.winnerSeat) ?? null
      : null;

  const aliveCount = state ? state.players.filter((p) => p.alive).length : 0;
  const activeBombs = Math.max(0, aliveCount - 1);
  const bombOdds =
    state && state.deckCount > 0
      ? Math.min(100, Math.round((activeBombs / state.deckCount) * 100))
      : 0;

  const handleCardClick = (card: EKCard) => {
    if (!state || busy) return;

    // If we are giving a Favor card
    if (isFavorTarget) {
      sendAction({ type: 'GIVE_FAVOR_CARD', cardId: card.id });
      return;
    }

    if (!isMyPlayTurn) return;

    // Pair selection mode
    if (selectedPairIds.length === 1) {
      const firstId = selectedPairIds[0];
      if (firstId === card.id) {
        setSelectedPairIds([]);
        return;
      }
      const firstCard = state.myHand.find((c) => c.id === firstId);
      if (firstCard && firstCard.type === card.type) {
        if (validTargets.length === 0) {
          setActionError('Không có đối thủ nào còn bài để trộm.');
          setSelectedPairIds([]);
          return;
        }
        if (validTargets.length === 1) {
          setSelectedPairIds([]);
          sendAction({
            type: 'PLAY_PAIR',
            cardIds: [firstCard.id, card.id],
            targetSeat: validTargets[0].seatIndex,
          });
        } else {
          setSelectedPairIds([]);
          setPendingTargetChoice({ kind: 'PAIR', cardIds: [firstCard.id, card.id] });
        }
        return;
      }
      setSelectedPairIds([]);
    }

    const meta = CARD_META[card.type];
    if (meta.playableSingle) {
      if (meta.needsTarget) {
        if (validTargets.length === 0) {
          setActionError('Không có đối thủ nào còn bài để Xin Bài.');
          return;
        }
        if (validTargets.length === 1) {
          sendAction({
            type: 'PLAY_CARD',
            cardId: card.id,
            targetSeat: validTargets[0].seatIndex,
          });
        } else {
          setPendingTargetChoice({ kind: 'FAVOR', cardId: card.id });
        }
        return;
      }
      sendAction({ type: 'PLAY_CARD', cardId: card.id });
      return;
    }

    // Non-single card: start pair if player has >= 2 of this type
    if ((pairCounts[card.type] || 0) >= 2 && card.type !== 'DEFUSE') {
      setSelectedPairIds([card.id]);
    }
  };

  const handleTargetPick = (targetSeat: number) => {
    if (!pendingTargetChoice || busy) return;
    const choice = pendingTargetChoice;
    setPendingTargetChoice(null);
    if (choice.kind === 'FAVOR') {
      sendAction({ type: 'PLAY_CARD', cardId: choice.cardId, targetSeat });
    } else {
      sendAction({ type: 'PLAY_PAIR', cardIds: choice.cardIds, targetSeat });
    }
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 5.6, 10.0);
    controlsRef.current.target.set(0, 0.3, -0.25);
    controlsRef.current.update();
  };

  const is2DView = webglError || viewMode === '2d';
  const opponents2D = useMemo(() => {
    if (!state) return [];
    const n = state.players.length;
    const myPos = Math.max(
      0,
      state.players.findIndex((p) => p.seatIndex === state.mySeat)
    );
    const list: EKViewState['players'] = [];
    for (let o = 1; o < n; o++) {
      list.push(state.players[(myPos + o) % n]);
    }
    return list;
  }, [state]);

  if (!state) {
    return (
      <div className="relative flex h-[490px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl sm:h-[630px]">
        Đang khởi tạo bàn Mèo Nổ...
      </div>
    );
  }

  const nopeRemainingMs = state.pendingAction
    ? Math.max(0, state.pendingAction.nopeDeadline - nowTick)
    : 0;
  const alreadyPassedNope = Boolean(
    state.pendingAction?.nopePassedSeats?.includes(mySeatIndex)
  );

  return (
    <div
      className={`relative h-[490px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl sm:h-[630px] ${
        bombBanner && !bombBanner.defused ? 'ring-4 ring-red-500/80' : ''
      }`}
    >
      {/* 3D Canvas kept mounted to avoid WebGL churn */}
      {!webglError && (
        <div
          ref={mountRef}
          className={
            is2DView
              ? 'hidden'
              : 'h-full w-full cursor-grab active:cursor-grabbing'
          }
        />
      )}

      {/* Playable 2D Bunker Table View */}
      {is2DView && (
        <div className="flex h-full w-full flex-col items-center justify-between bg-[radial-gradient(circle_at_center,_#31131B_0%,_#12090C_72%)] px-4 pb-44 pt-20 text-slate-100">
          {/* Opponents */}
          <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-2.5">
            {opponents2D.map((opp) => {
              const isTurn = state.currentSeat === opp.seatIndex && state.phase !== 'GAME_OVER';
              return (
                <div
                  key={opp.seatIndex}
                  className={`flex min-w-[132px] flex-col items-center gap-1 rounded-xl border px-3 py-2 backdrop-blur-sm transition ${
                    !opp.alive
                      ? 'border-red-900/60 bg-red-950/45 opacity-70'
                      : isTurn
                      ? 'border-orange-400 bg-orange-500/20 shadow-lg shadow-orange-500/20'
                      : 'border-white/15 bg-zinc-950/75'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {opp.alive ? (
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-white/50"
                        style={{ backgroundColor: opp.color || '#64748B' }}
                      />
                    ) : (
                      <Skull className="h-3.5 w-3.5 text-red-400" />
                    )}
                    <span
                      className={`max-w-[96px] truncate text-xs font-extrabold ${
                        opp.alive ? 'text-white' : 'text-red-300 line-through'
                      }`}
                    >
                      {opp.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-slate-300">
                    {opp.alive ? `${opp.handCount} lá bài` : 'Đã phát nổ'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center Bunker Deck & Discard */}
          <div className="flex items-center justify-center gap-6 sm:gap-10">
            <button
              type="button"
              disabled={!isMyPlayTurn || busy}
              onClick={() => sendAction({ type: 'DRAW_CARD' })}
              className={`flex h-32 w-24 flex-col items-center justify-center rounded-2xl border-2 border-red-500 bg-zinc-950 shadow-2xl transition sm:h-36 sm:w-26 ${
                isMyPlayTurn
                  ? 'cursor-pointer ring-2 ring-orange-400 hover:-translate-y-1'
                  : 'cursor-default opacity-80'
              }`}
            >
              <Bomb className="h-8 w-8 text-orange-500" />
              <span className="mt-1 text-xs font-black text-orange-400">MÈO NỔ</span>
              <span className="mt-0.5 text-[10px] font-bold text-slate-300">
                Rút ({state.deckCount})
              </span>
            </button>

            <div className="flex flex-col items-center gap-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-orange-500/40 bg-orange-950/70 text-orange-400 shadow-lg">
                <Flame className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-red-950/80 px-2 py-0.5 text-[10px] font-extrabold text-red-300">
                Bom ~{bombOdds}%
              </span>
            </div>

            {state.topDiscard ? (
              <div
                key={`ek-disc-${state.moveCount}`}
                className="animate-fg-pop flex h-32 w-24 flex-col items-center justify-between rounded-2xl border-2 px-2 py-2.5 text-white shadow-2xl sm:h-36 sm:w-26"
                style={{
                  backgroundColor: CARD_META[state.topDiscard].bgHex,
                  borderColor: CARD_META[state.topDiscard].accentHex,
                }}
              >
                <span
                  className="rounded px-1.5 py-0.5 text-[9px] font-black text-slate-950"
                  style={{ backgroundColor: CARD_META[state.topDiscard].accentHex }}
                >
                  {CARD_META[state.topDiscard].short}
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/30">
                  {renderEKIcon(state.topDiscard, 'h-5 w-5')}
                </div>
                <span className="text-center text-[11px] font-extrabold leading-tight">
                  {CARD_META[state.topDiscard].title}
                </span>
              </div>
            ) : (
              <div className="flex h-32 w-24 items-center justify-center rounded-2xl border-2 border-dashed border-white/15 bg-zinc-900/50 text-[11px] font-semibold text-slate-400 sm:h-36 sm:w-26">
                Bỏ bài
              </div>
            )}
          </div>

          <div className="h-1" />
        </div>
      )}

      {/* Dramatic Bomb Reveal Overlay + Crimson Vignette on Explosion */}
      {bombBanner && (
        <div
          key={bombBanner.id}
          className={`pointer-events-none absolute inset-0 z-40 flex items-center justify-center ${
            bombBanner.defused
              ? 'bg-emerald-950/35'
              : 'bg-[radial-gradient(circle_at_center,_rgba(220,38,38,0.18)_0%,_rgba(153,27,27,0.72)_100%)]'
          }`}
        >
          <div
            className={`animate-fg-pop mx-4 max-w-md rounded-2xl border-2 px-6 py-4 text-center shadow-2xl backdrop-blur-md ${
              bombBanner.defused
                ? 'border-emerald-400 bg-zinc-950/92 text-emerald-100'
                : 'border-red-400 bg-red-950/95 text-white'
            }`}
          >
            <div className="text-sm font-black uppercase tracking-wider text-amber-300">
              💣 {bombBanner.victimName} RÚT TRÚNG MÈO NỔ!
            </div>
            <div
              className={`mt-1.5 text-xl font-black sm:text-2xl ${
                bombBanner.defused ? 'text-emerald-300' : 'text-red-200'
              }`}
            >
              {bombBanner.defused ? '🛡️ ĐÃ GỠ BOM!' : '💥 BÙM! ĐÃ BỊ LOẠI!'}
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-orange-500/30 bg-zinc-950/85 px-3 py-1.5 backdrop-blur-md">
          <span className="flex items-center gap-1 text-xs font-bold text-orange-400">
            <Layers className="h-3.5 w-3.5" />
            Cọc: {state.deckCount}
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="flex items-center gap-1 text-xs font-bold text-red-400">
            <Flame className="h-3.5 w-3.5" />
            Nguy cơ bom: {bombOdds}%
          </span>
          {state.turnsRemaining > 1 && (
            <>
              <span className="h-3.5 w-px bg-white/15" />
              <span className="rounded-md bg-orange-600 px-1.5 py-0.5 text-[11px] font-black text-white">
                {state.turnsRemaining} LƯỢT LIÊN TIẾP
              </span>
            </>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="rounded-xl border border-white/15 bg-zinc-950/85 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            {state.phase === 'GAME_OVER'
              ? 'Ván đấu kết thúc'
              : !myPlayer?.alive && mySeatIndex >= 0
              ? 'Bạn đã bị nổ!'
              : isMyPlayTurn
              ? 'Lượt của bạn'
              : `Lượt: ${currentPlayer?.name ?? '...'}`}
          </div>
          {!webglError && (
            <div className="flex h-8 items-center rounded-xl border border-white/15 bg-zinc-950/85 p-0.5 text-[11px] font-bold backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  viewMode === '2d'
                    ? 'bg-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          )}
          {!is2DView && (
            <Button
              type="button"
              size="icon"
              variant="secondary"
              onClick={handleResetCamera}
              title="Đặt lại góc nhìn 3D"
              className="h-8 w-8 rounded-xl border border-white/15 bg-zinc-950/85 text-slate-200 hover:bg-zinc-800"
            >
              <Compass className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Log Ticker */}
      {state.logs.length > 0 && state.phase !== 'GAME_OVER' && (
        <div className="pointer-events-none absolute inset-x-3 top-14 z-10 flex justify-center">
          <div className="max-w-lg truncate rounded-lg border border-white/10 bg-zinc-950/70 px-3 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
            {state.logs[state.logs.length - 1]}
          </div>
        </div>
      )}

      {/* Secret See The Future 3-Card Fan Peek Overlay */}
      {state.myFutureTop3 && state.myFutureTop3.length > 0 && state.phase !== 'GAME_OVER' && (
        <div
          key={`future-${state.myFutureTop3.join('-')}`}
          className="animate-fg-pop absolute right-3 top-24 z-20 rounded-2xl border border-purple-400/55 bg-slate-950/94 p-3 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-purple-300">
            <Eye className="h-3.5 w-3.5" />
            <span>Soi 3 lá trên cùng (Bí mật)</span>
          </div>
          <div className="flex items-end justify-center gap-1.5 pt-1">
            {state.myFutureTop3.map((cardType, idx) => {
              const meta = CARD_META[cardType];
              const isBomb = cardType === 'EXPLODING_KITTEN';
              const fanRot = idx === 0 ? '-rotate-6 -translate-y-1' : idx === 2 ? 'rotate-6 translate-y-0.5' : 'translate-y-0';
              const orderLabel = idx === 0 ? '#1 Trên cùng' : `#${idx + 1}`;
              return (
                <div
                  key={`${cardType}-${idx}`}
                  style={{
                    backgroundColor: meta.bgHex,
                    borderColor: isBomb ? '#EF4444' : meta.accentHex,
                  }}
                  className={`flex w-[76px] flex-col items-center gap-1 rounded-xl border-2 px-1.5 py-2 text-center text-white shadow-lg transition-transform ${fanRot} ${
                    isBomb ? 'ring-2 ring-red-400/80' : ''
                  }`}
                >
                  <span className="rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                    {orderLabel}
                  </span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-black/30">
                    {renderEKIcon(cardType, 'h-4 w-4')}
                  </div>
                  <span className="line-clamp-2 text-[10px] font-extrabold leading-tight">
                    {meta.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PENDING_NOPE Reaction Banner */}
      {state.phase === 'PENDING_NOPE' && state.pendingAction && (
        <div className="absolute inset-x-4 top-1/2 z-30 mx-auto max-w-md -translate-y-1/2 rounded-2xl border border-rose-500/60 bg-zinc-950/95 p-4 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-rose-500/20 text-rose-400">
            <ShieldOff className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-extrabold text-white">
            {state.pendingAction.nopeCount % 2 === 1
              ? `Hành động đang bị CHẶN (${state.pendingAction.nopeCount}x NOPE)`
              : 'Cửa sổ phản ứng Chặn (NOPE!)'}
          </h4>
          <p className="mt-1 text-xs text-slate-300">
            {state.players.find((p) => p.seatIndex === state.pendingAction!.actorSeat)?.name} vừa đánh{' '}
            <span className="font-bold text-amber-300">
              {state.pendingAction.cardType === 'CAT_PAIR'
                ? 'Cặp Bài Trộm'
                : CARD_META[state.pendingAction.cardType].title}
            </span>
            . Tự động giải quyết sau {(nopeRemainingMs / 1000).toFixed(1)}s.
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-rose-500 transition-all duration-100"
              style={{ width: `${Math.min(100, (nopeRemainingMs / 3500) * 100)}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-center gap-2.5">
            {myNopeCard && myPlayer?.alive && (
              <Button
                type="button"
                disabled={busy}
                onClick={() => sendAction({ type: 'PLAY_NOPE', cardId: myNopeCard.id })}
                className="bg-rose-600 text-xs font-black text-white hover:bg-rose-500"
              >
                <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
                {state.pendingAction.nopeCount % 2 === 1 ? 'CHẶN NGƯỢC (YUP!)' : 'TUNG NOPE!'}
              </Button>
            )}
            {myPlayer?.alive && mySeatIndex !== state.pendingAction.actorSeat && (
              <Button
                type="button"
                disabled={busy || alreadyPassedNope}
                onClick={() => sendAction({ type: 'PASS_NOPE' })}
                className="bg-zinc-700 text-xs font-bold text-white hover:bg-zinc-600 disabled:opacity-50"
              >
                {alreadyPassedNope ? 'Đã bỏ qua' : 'Không chặn'}
              </Button>
            )}
            <Button
              type="button"
              disabled={busy}
              onClick={() => sendAction({ type: 'RESOLVE_PENDING' })}
              className="bg-zinc-800 border border-white/15 text-xs font-bold text-slate-200 hover:bg-zinc-700"
            >
              Giải quyết ngay
            </Button>
          </div>
        </div>
      )}

      {/* INSERT_KITTEN Secret Bomb Slot Selector */}
      {isInsertBombMe && (
        <div className="absolute inset-x-4 top-1/2 z-30 mx-auto max-w-md -translate-y-1/2 rounded-2xl border border-emerald-400/60 bg-zinc-950/95 p-4 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
            <Shield className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-extrabold text-white">Gỡ Bom Thành Công!</h4>
          <p className="mt-1 text-xs text-slate-300">
            Chọn vị trí bí mật để nhét lại quả Mèo Nổ vào cọc bài (0 = lá trên cùng, {state.deckCount} = đáy cọc).
          </p>
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {[
              { label: 'Đầu cọc (0)', pos: 0 },
              { label: 'Thứ 2 (1)', pos: Math.min(1, state.deckCount) },
              { label: 'Giữa cọc', pos: Math.floor(state.deckCount / 2) },
              { label: 'Đáy cọc', pos: state.deckCount },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => setInsertPos(opt.pos)}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-bold transition ${
                  insertPos === opt.pos
                    ? 'border-orange-400 bg-orange-600 text-white'
                    : 'border-white/15 bg-zinc-900 text-slate-300 hover:bg-zinc-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={state.deckCount}
              value={insertPos}
              onChange={(e) => setInsertPos(Number(e.target.value))}
              className="w-full accent-orange-500"
            />
            <span className="w-12 text-right font-mono text-xs font-bold text-orange-400">
              #{insertPos}
            </span>
          </div>
          <Button
            type="button"
            disabled={busy}
            onClick={() => sendAction({ type: 'INSERT_KITTEN', position: insertPos })}
            className="mt-3 w-full bg-orange-600 text-xs font-extrabold text-white hover:bg-orange-500"
          >
            <Bomb className="mr-1.5 h-4 w-4" />
            Gài Mèo Nổ vào vị trí #{insertPos}
          </Button>
        </div>
      )}

      {/* Target Picker Popover for Favor / Cat Pair */}
      {pendingTargetChoice && (
        <div className="absolute inset-x-4 bottom-44 z-30 mx-auto max-w-xs rounded-2xl border border-teal-400/50 bg-zinc-950/95 p-3.5 text-center shadow-2xl backdrop-blur-md">
          <div className="text-xs font-bold text-white">
            {pendingTargetChoice.kind === 'FAVOR'
              ? 'Chọn đối thủ để Xin Bài (Favor)'
              : 'Chọn đối thủ để Trộm Ngẫu Nhiên 1 Lá'}
          </div>
          <div className="mt-2.5 flex flex-col gap-1.5">
            {validTargets.map((opp) => (
              <button
                key={opp.seatIndex}
                type="button"
                onClick={() => handleTargetPick(opp.seatIndex)}
                className="flex items-center justify-between rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs font-bold text-white hover:border-teal-400 hover:bg-zinc-800"
              >
                <span>{opp.name}</span>
                <span className="text-slate-400">{opp.handCount} lá</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPendingTargetChoice(null)}
            className="mt-2 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            Hủy chọn
          </button>
        </div>
      )}

      {/* Context Prompt Banner (Favor Target / Pair Hint / Error) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-[148px] z-20 flex flex-wrap items-center justify-center gap-2 sm:bottom-[164px]">
        {actionError && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-950/90 px-3 py-1 text-xs font-semibold text-red-200">
            <AlertTriangle className="h-3.5 w-3.5" />
            {actionError}
          </div>
        )}
        {isFavorTarget && (
          <div className="pointer-events-auto rounded-lg border border-teal-400/60 bg-teal-950/90 px-3 py-1.5 text-xs font-bold text-teal-200 shadow-lg">
            Đối thủ dùng Xin Bài! Hãy bấm chọn 1 lá bài trên tay bạn để trao nộp.
          </div>
        )}
        {selectedPairIds.length === 1 && isMyPlayTurn && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-amber-400/60 bg-amber-950/90 px-3 py-1 text-xs font-bold text-amber-200 shadow-lg">
            <span>Chọn thêm 1 lá giống hệt để tung Cặp Bài Trộm</span>
            <button
              type="button"
              onClick={() => setSelectedPairIds([])}
              className="underline hover:text-white"
            >
              Hủy
            </button>
          </div>
        )}
      </div>

      {/* Bottom Interactive Hand & Draw Control */}
      {state.phase !== 'GAME_OVER' && mySeatIndex >= 0 && (
        <div className="absolute inset-x-0 bottom-0 z-20 border-t border-white/10 bg-gradient-to-t from-zinc-950/95 via-zinc-950/88 to-transparent px-3 pb-3 pt-2.5 backdrop-blur-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              {myPlayer?.alive ? (
                <>
                  <Hand className="h-3.5 w-3.5 text-orange-400" />
                  <span>Bài của bạn ({state.myHand.length} lá)</span>
                </>
              ) : (
                <>
                  <Skull className="h-3.5 w-3.5 text-red-400" />
                  <span className="text-red-300">Bạn đã phát nổ — Đang theo dõi</span>
                </>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              disabled={!isMyPlayTurn || busy}
              onClick={() => {
                sendAction({ type: 'DRAW_CARD' });
              }}
              className="h-7 border border-orange-400/50 bg-orange-600 px-3 text-[11px] font-extrabold text-white hover:bg-orange-500 disabled:opacity-40"
            >
              <Bomb className="mr-1.5 h-3.5 w-3.5" />
              Rút 1 lá (Hết lượt)
            </Button>
          </div>

          <div className="flex items-end gap-1.5 overflow-x-auto pb-1 pt-2">
            {state.myHand.map((card) => {
              const meta = CARD_META[card.type];
              const isSelectedForPair = selectedPairIds.includes(card.id);
              const firstSelected =
                selectedPairIds.length === 1
                  ? state.myHand.find((c) => c.id === selectedPairIds[0])
                  : null;
              const matchesSelectedPair =
                firstSelected && firstSelected.id !== card.id && firstSelected.type === card.type;
              const canStartPair = (pairCounts[card.type] || 0) >= 2 && card.type !== 'DEFUSE';
              const interactive =
                isFavorTarget ||
                (isMyPlayTurn && (meta.playableSingle || canStartPair || Boolean(matchesSelectedPair)));

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!interactive || busy}
                  onClick={() => handleCardClick(card)}
                  style={{
                    backgroundColor: meta.bgHex,
                    borderColor: isSelectedForPair
                      ? '#FACC15'
                      : matchesSelectedPair
                      ? '#38BDF8'
                      : meta.accentHex,
                  }}
                  className={`relative flex h-[92px] w-[72px] shrink-0 flex-col items-center justify-between rounded-xl border-2 px-1.5 py-2 text-white shadow-lg transition-all sm:h-[106px] sm:w-[82px] ${
                    interactive
                      ? 'cursor-pointer hover:-translate-y-2'
                      : 'cursor-default opacity-65'
                  } ${isSelectedForPair ? '-translate-y-2.5 ring-2 ring-amber-300' : ''}`}
                >
                  <span
                    className="rounded px-1 py-0.5 text-[9px] font-black tracking-wide text-slate-950"
                    style={{ backgroundColor: meta.accentHex }}
                  >
                    {meta.short}
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white">
                    {renderEKIcon(card.type, 'h-4 w-4')}
                  </div>
                  <span className="line-clamp-2 text-center text-[10px] font-bold leading-tight text-white">
                    {meta.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {state.phase === 'GAME_OVER' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-orange-400/50 bg-zinc-900/95 p-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-orange-500/20 text-orange-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-white">
              {winnerPlayer ? `${winnerPlayer.name} sống sót cuối cùng!` : 'Kết thúc ván Mèo Nổ'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">{state.winReason}</p>
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                onClick={() => onRematch()}
                className="bg-orange-500 font-bold text-slate-950 hover:bg-orange-400"
              >
                Chơi ván mới
              </Button>
            </div>
          </div>
        </div>
      )}

      <VictoryCelebration
        active={
          state.phase === 'GAME_OVER' &&
          state.winnerSeat !== null &&
          state.winnerSeat === mySeatIndex
        }
      />
    </div>
  );
}
