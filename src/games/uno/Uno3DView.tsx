import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AlertTriangle,
  Ban,
  Compass,
  Hand,
  Layers,
  Megaphone,
  RotateCcw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  isUnoCardPlayable,
  type UnoCard,
  type UnoColor,
  type UnoValue,
  type UnoViewState,
} from '@shared/games/uno';
import {
  playCardSfx,
  playCheckAlertSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createBadgeTexture,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';

const UNO_HEX: Record<UnoColor, string> = {
  RED: '#DC2626',
  YELLOW: '#EAB308',
  GREEN: '#16A34A',
  BLUE: '#2563EB',
};

const UNO_DARK_HEX: Record<UnoColor, string> = {
  RED: '#991B1B',
  YELLOW: '#A16207',
  GREEN: '#166534',
  BLUE: '#1E40AF',
};

const UNO_COLOR_LABEL: Record<UnoColor, string> = {
  RED: 'Đỏ',
  YELLOW: 'Vàng',
  GREEN: 'Xanh lá',
  BLUE: 'Xanh dương',
};

const ALL_UNO_COLORS: UnoColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

function shortValueText(value: UnoValue): string {
  switch (value) {
    case 'SKIP':
      return 'CẤM';
    case 'REVERSE':
      return 'ĐẢO';
    case 'DRAW_TWO':
      return '+2';
    case 'WILD':
      return 'W';
    case 'WILD_DRAW_FOUR':
      return '+4';
    default:
      return value;
  }
}

function createUnoCardFaceTexture(card: UnoCard, activeColor?: UnoColor): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  // White card border
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(0, 0, 320, 460, 26);
  ctx.fill();

  const isWild = card.color === 'WILD';
  const baseBg = card.color === 'WILD' ? '#111827' : UNO_HEX[card.color];

  ctx.fillStyle = baseBg;
  ctx.beginPath();
  ctx.roundRect(14, 14, 292, 432, 18);
  ctx.fill();

  // Tilted inner oval
  ctx.save();
  ctx.translate(160, 230);
  ctx.rotate(-0.42);
  if (isWild) {
    // 4-color wild oval
    const quadrants: Array<{ color: string; start: number; end: number }> = [
      { color: UNO_HEX.RED, start: -Math.PI, end: -Math.PI / 2 },
      { color: UNO_HEX.BLUE, start: -Math.PI / 2, end: 0 },
      { color: UNO_HEX.GREEN, start: 0, end: Math.PI / 2 },
      { color: UNO_HEX.YELLOW, start: Math.PI / 2, end: Math.PI },
    ];
    for (const q of quadrants) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.ellipse(0, 0, 108, 168, 0, q.start, q.end);
      ctx.closePath();
      ctx.fillStyle = q.color;
      ctx.fill();
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, 108, 168, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 104, 164, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Center symbol
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (card.value === 'SKIP') {
    ctx.strokeStyle = isWild ? '#FFFFFF' : baseBg;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(160, 230, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(120, 190);
    ctx.lineTo(200, 270);
    ctx.stroke();
  } else if (card.value === 'REVERSE') {
    ctx.fillStyle = isWild ? '#FFFFFF' : baseBg;
    ctx.strokeStyle = isWild ? '#FFFFFF' : baseBg;
    ctx.lineWidth = 14;
    // Two opposing curved arrows
    ctx.beginPath();
    ctx.arc(160, 230, 52, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(160, 230, 52, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Arrow heads
    ctx.beginPath();
    ctx.moveTo(116, 266);
    ctx.lineTo(100, 238);
    ctx.lineTo(132, 240);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(204, 194);
    ctx.lineTo(220, 222);
    ctx.lineTo(188, 220);
    ctx.closePath();
    ctx.fill();
  } else if (card.value === 'DRAW_TWO' || card.value === 'WILD_DRAW_FOUR') {
    const label = card.value === 'DRAW_TWO' ? '+2' : '+4';
    ctx.fillStyle = isWild ? '#0F172A' : baseBg;
    ctx.font = '900 118px system-ui, -apple-system, sans-serif';
    if (isWild) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 12;
      ctx.strokeText(label, 160, 234);
    }
    ctx.fillText(label, 160, 234);
  } else if (card.value === 'WILD') {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.strokeText('WILD', 160, 234);
    ctx.fillText('WILD', 160, 234);
  } else {
    ctx.fillStyle = baseBg;
    ctx.font = '900 156px system-ui, -apple-system, sans-serif';
    ctx.fillText(card.value, 160, 238);
    if (card.value === '6' || card.value === '9') {
      ctx.fillRect(122, 316, 76, 12);
    }
  }

  // Corner indices
  const cornerText = shortValueText(card.value);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(cornerText, 28, 26);

  ctx.save();
  ctx.translate(292, 434);
  ctx.rotate(Math.PI);
  ctx.fillText(cornerText, 0, 0);
  ctx.restore();

  // Active color indicator ring on Wild card once played
  if (isWild && activeColor) {
    ctx.fillStyle = UNO_HEX[activeColor];
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(274, 48, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createUnoCardBackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(0, 0, 320, 460, 26);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(14, 14, 292, 432, 18);
  ctx.fill();

  ctx.save();
  ctx.translate(160, 230);
  ctx.rotate(-0.42);
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.ellipse(0, 0, 102, 162, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(160, 230);
  ctx.rotate(-0.24);
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.font = '900 84px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('UNO', 0, 4);
  ctx.fillText('UNO', 0, 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function renderCardSymbolIcon(value: UnoValue) {
  if (value === 'SKIP') return <Ban className="h-6 w-6" strokeWidth={2.7} />;
  if (value === 'REVERSE') return <RotateCw className="h-6 w-6" strokeWidth={2.7} />;
  if (value === 'WILD') return <Sparkles className="h-6 w-6" strokeWidth={2.5} />;
  return (
    <span className="text-2xl font-black tracking-tight">
      {value === 'DRAW_TWO' ? '+2' : value === 'WILD_DRAW_FOUR' ? '+4' : value}
    </span>
  );
}

function getSeatTableVec(
  players: UnoViewState['players'],
  mySeat: number,
  seatIndex: number
): THREE.Vector3 {
  if (seatIndex === mySeat) {
    return new THREE.Vector3(0, 0.55, 4.35);
  }
  const n = players.length;
  const myPos = Math.max(
    0,
    players.findIndex((p) => p.seatIndex === mySeat)
  );
  const opponents: UnoViewState['players'] = [];
  for (let offset = 1; offset < n; offset++) {
    opponents.push(players[(myPos + offset) % n]);
  }
  const idx = opponents.findIndex((o) => o.seatIndex === seatIndex);
  if (idx < 0) return new THREE.Vector3(0, 0.55, -3.88);
  const frac = opponents.length === 1 ? 0.5 : idx / (opponents.length - 1);
  const angle = Math.PI + (frac - 0.5) * Math.PI * 0.92;
  const radius = 3.88;
  return new THREE.Vector3(Math.sin(angle) * radius, 0.55, Math.cos(angle) * radius);
}

interface FlyingCardAnim {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  startTime: number;
  duration: number;
  spinY: number;
  customTex: THREE.CanvasTexture | null;
}

interface UnoCallout {
  id: number;
  text: string;
  tone: 'red' | 'amber' | 'sky' | 'purple';
}

export function Uno3DView({
  room,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as UnoViewState | null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [callout, setCallout] = useState<UnoCallout | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);
  const [preCallUno, setPreCallUno] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const stateRef = useRef<UnoViewState | null>(state);
  const onActionRef = useRef(onAction);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const flightGroupRef = useRef<THREE.Group | null>(null);
  const flyingCardsRef = useRef<FlyingCardAnim[]>([]);
  const directionRingRef = useRef<THREE.Group | null>(null);
  const activeRingMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const accentLightRef = useRef<THREE.PointLight | null>(null);
  const drawTopMeshRef = useRef<THREE.Mesh | null>(null);
  const cardBackTexRef = useRef<THREE.CanvasTexture | null>(null);
  const lastMoveCountRef = useRef<number>(-1);
  const lastEventSeqRef = useRef<number | null>(null);
  const lastWinnerRef = useRef<number | null>(null);
  const prevUnoMapRef = useRef<Record<number, boolean>>({});
  const calloutTimerRef = useRef<number | null>(null);

  stateRef.current = state;
  onActionRef.current = onAction;

  const triggerCallout = useCallback((text: string, tone: UnoCallout['tone']) => {
    if (calloutTimerRef.current !== null) {
      window.clearTimeout(calloutTimerRef.current);
    }
    setCallout({ id: Date.now() + Math.random(), text, tone });
    calloutTimerRef.current = window.setTimeout(() => {
      setCallout(null);
      calloutTimerRef.current = null;
    }, 1400);
  }, []);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) {
        window.clearTimeout(calloutTimerRef.current);
      }
    };
  }, []);

  const spawnFlyingCard = useCallback(
    (
      start: THREE.Vector3,
      end: THREE.Vector3,
      faceCard: UnoCard | null,
      activeColor?: UnoColor
    ) => {
      const flightGroup = flightGroupRef.current;
      const backTex = cardBackTexRef.current;
      if (!flightGroup || !backTex) return;

      const edgeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55 });
      const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35 });
      let customTex: THREE.CanvasTexture | null = null;
      let topMat: THREE.MeshStandardMaterial = backMat;
      if (faceCard) {
        customTex = createUnoCardFaceTexture(faceCard, activeColor);
        topMat = new THREE.MeshStandardMaterial({ map: customTex, roughness: 0.28 });
      }

      const geo = new THREE.BoxGeometry(1.08, 0.036, 1.54);
      const mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, topMat, backMat, edgeMat, edgeMat]);
      mesh.position.copy(start);
      mesh.castShadow = true;
      flightGroup.add(mesh);

      flyingCardsRef.current.push({
        mesh,
        start: start.clone(),
        end: end.clone(),
        startTime: performance.now(),
        duration: 340,
        spinY: Math.PI * 2 * (faceCard ? 1 : -1),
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

  // Sound effects, flying card & center-screen callouts on events & victory
  useEffect(() => {
    if (!state) return;

    // Victory / defeat audio
    if (state.winnerSeat !== null && lastWinnerRef.current === null) {
      if (state.winnerSeat === mySeatIndex) {
        playWinSfx();
      } else {
        playLoseSfx();
      }
    }
    lastWinnerRef.current = state.winnerSeat;

    // Detect UNO shout transitions (from CALL_UNO or auto-UNO on PLAY_CARD)
    const newlyUnoPlayer = state.players.find(
      (p) => p.saidUno && !prevUnoMapRef.current[p.seatIndex]
    );
    const nextUnoMap: Record<number, boolean> = {};
    for (const p of state.players) {
      nextUnoMap[p.seatIndex] = p.saidUno;
    }
    const hadInitUno = Object.keys(prevUnoMapRef.current).length > 0;
    prevUnoMapRef.current = nextUnoMap;

    const ev = state.lastEvent;
    if (ev && lastEventSeqRef.current !== null && ev.seq > lastEventSeqRef.current) {
      const drawPos = new THREE.Vector3(-1.05, 0.45, -0.1);
      const discardPos = new THREE.Vector3(1.05, 0.28, -0.1);

      if (ev.type === 'PLAY') {
        const fromPos = getSeatTableVec(state.players, state.mySeat, ev.actorSeat);
        spawnFlyingCard(fromPos, discardPos, ev.card, state.activeColor);
        playCardSfx();

        if (ev.card?.value === 'DRAW_TWO') {
          triggerCallout('+2!', 'amber');
          playCheckAlertSfx();
        } else if (ev.card?.value === 'WILD_DRAW_FOUR') {
          triggerCallout('+4!', 'purple');
          playCheckAlertSfx();
        } else if (ev.card?.value === 'SKIP') {
          triggerCallout('⊘ CẤM LƯỢT!', 'red');
          playCheckAlertSfx();
        } else if (ev.card?.value === 'REVERSE') {
          triggerCallout('⇄ ĐẢO CHIỀU!', 'sky');
          playCheckAlertSfx();
        } else if (newlyUnoPlayer && hadInitUno) {
          triggerCallout('🔥 UNO!', 'red');
          playCheckAlertSfx();
        }
      } else if (ev.type === 'DRAW' || ev.type === 'PENALTY' || ev.type === 'CAUGHT_UNO') {
        const destSeat = ev.targetSeat !== null ? ev.targetSeat : ev.actorSeat;
        const toPos = getSeatTableVec(state.players, state.mySeat, destSeat);
        spawnFlyingCard(drawPos, toPos, null);
        playCardSfx();

        if (ev.type === 'CAUGHT_UNO') {
          triggerCallout('+2! BẮT LỖI UNO!', 'amber');
          playCheckAlertSfx();
        } else if (ev.type === 'PENALTY' && ev.count >= 4) {
          triggerCallout(`+${ev.count}!`, 'purple');
          playCheckAlertSfx();
        }
      } else if (ev.type === 'UNO') {
        triggerCallout('🔥 UNO!', 'red');
        playCheckAlertSfx();
      }
    } else if (lastMoveCountRef.current >= 0 && state.moveCount > lastMoveCountRef.current && !ev) {
      playMoveSfx();
    }

    lastEventSeqRef.current = ev ? ev.seq : 0;
    lastMoveCountRef.current = state.moveCount;
  }, [
    state?.lastEvent?.seq,
    state?.moveCount,
    state?.winnerSeat,
    mySeatIndex,
    spawnFlyingCard,
    triggerCallout,
  ]);

  // Clear pending wild selector if turn changes
  useEffect(() => {
    setPendingWildCard(null);
  }, [state?.currentSeat, state?.moveCount]);

  // Main Three.js scene initialization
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
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1220');
    scene.fog = new THREE.Fog('#0B1220', 16, 32);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    camera.position.set(0, 8.6, 8.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 15.5;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = 0.3;
    controls.target.set(0, 0.25, 0.35);
    controls.update();
    controlsRef.current = controls;

    // Lights
    scene.add(new THREE.AmbientLight('#CBD5E1', 0.85));
    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(5, 13, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60A5FA', 0.45);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    const accentLight = new THREE.PointLight('#DC2626', 2.2, 12);
    accentLight.position.set(0, 2.2, 0);
    scene.add(accentLight);
    accentLightRef.current = accentLight;

    // Circular Felt Table + Mahogany Rim
    const woodTex = createWoodTexture('#451A03', '#270F02', 2, 17);
    const feltTex = createFeltTexture('#142B47', '#0B1A2E', 3);

    const rimMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(5.65, 5.85, 0.56, 64),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45, metalness: 0.1 })
    );
    rimMesh.position.y = -0.32;
    rimMesh.receiveShadow = true;
    scene.add(rimMesh);

    const feltMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(5.18, 5.18, 0.12, 64),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.88, metalness: 0.02 })
    );
    feltMesh.position.y = -0.02;
    feltMesh.receiveShadow = true;
    scene.add(feltMesh);

    const brassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(5.2, 0.06, 16, 72),
      new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.28, metalness: 0.85 })
    );
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.05;
    scene.add(brassTrim);

    // Animated 3D Glowing Direction Ring
    const dirRingGroup = new THREE.Group();
    dirRingGroup.position.y = 0.07;
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      emissive: '#DC2626',
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.35,
    });
    activeRingMatRef.current = ringMat;

    const ringTorus = new THREE.Mesh(
      new THREE.TorusGeometry(2.52, 0.045, 14, 72),
      ringMat
    );
    ringTorus.rotation.x = Math.PI / 2;
    dirRingGroup.add(ringTorus);

    // 4 directional chevron cones riding the glowing ring
    const arrowGeo = new THREE.ConeGeometry(0.14, 0.36, 4);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const arrow = new THREE.Mesh(arrowGeo, ringMat);
      arrow.position.set(Math.cos(ang) * 2.52, 0.04, Math.sin(ang) * 2.52);
      // Tangent orientation for CW/CCW spin
      arrow.rotation.set(Math.PI / 2, 0, -ang);
      arrow.userData.arrowAngle = ang;
      dirRingGroup.add(arrow);
    }
    scene.add(dirRingGroup);
    directionRingRef.current = dirRingGroup;

    // Dynamic group (cards, stacks, opponent badges)
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Dedicated flight group for 3D parabolic flying cards
    const flightGroup = new THREE.Group();
    scene.add(flightGroup);
    flightGroupRef.current = flightGroup;

    cardBackTexRef.current = createUnoCardBackTexture();

    // Pointer drag-vs-click raycasting (< 6px guard)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist >= 6) return;

      const cur = stateRef.current;
      if (!cur || cur.winnerSeat !== null) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(dynamicGroup.children, true);
      for (const hit of hits) {
        const actionType = hit.object.userData?.unoAction;
        if (actionType === 'DRAW_CARD') {
          if (
            cur.currentSeat === cur.mySeat &&
            cur.pendingWild4 === null &&
            cur.drawnCardId === null
          ) {
            onActionRef.current({ type: 'DRAW_CARD' });
          }
          break;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver with immediate render
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 200);
      const h = Math.max(Math.floor(entry.contentRect.height), 200);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 44 / Math.pow(aspect, 0.55)) : 44;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    // Animation loop
    let rafId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = stateRef.current;
      if (directionRingRef.current && cur) {
        const dir = cur.direction;
        // Clockwise in XZ plane is negative Y rotation; CCW is positive Y
        directionRingRef.current.rotation.y += -dir * dt * 0.72;
        directionRingRef.current.children.forEach((child) => {
          if (typeof child.userData.arrowAngle === 'number') {
            child.scale.y = dir;
          }
        });
      }

      if (drawTopMeshRef.current && cur) {
        const canDrawNow =
          cur.winnerSeat === null &&
          cur.currentSeat === cur.mySeat &&
          cur.pendingWild4 === null &&
          cur.drawnCardId === null;
        const baseY = drawTopMeshRef.current.userData.baseY ?? 0.35;
        drawTopMeshRef.current.position.y = canDrawNow
          ? baseY + Math.sin(now * 0.005) * 0.05 + 0.04
          : baseY;
      }

      // Parabolic 3D flying card animations
      const flights = flyingCardsRef.current;
      for (let i = flights.length - 1; i >= 0; i--) {
        const anim = flights[i];
        const t = Math.min(1, (now - anim.startTime) / anim.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        anim.mesh.position.lerpVectors(anim.start, anim.end, ease);
        anim.mesh.position.y += Math.sin(t * Math.PI) * 1.7;
        anim.mesh.rotation.y = ease * anim.spinY;
        anim.mesh.rotation.x = Math.sin(t * Math.PI) * 0.35;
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
      cardBackTexRef.current?.dispose();
      cardBackTexRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync 3D table cards & opponents with game state
  useEffect(() => {
    const group = dynamicGroupRef.current;
    const backTex = cardBackTexRef.current;
    if (!group || !state || !backTex) return;

    // Dispose prior dynamic meshes (keep shared backTex alive)
    const oldChildren = [...group.children];
    for (const child of oldChildren) {
      group.remove(child);
      child.traverse((obj) => {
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

    // Update active color glow
    const activeHex = UNO_HEX[state.activeColor];
    if (activeRingMatRef.current) {
      activeRingMatRef.current.color.set(activeHex);
      activeRingMatRef.current.emissive.set(activeHex);
    }
    if (accentLightRef.current) {
      accentLightRef.current.color.set(activeHex);
    }

    // 1. Draw Pile (Left of center)
    const stackLayers = Math.max(1, Math.min(18, Math.ceil(state.drawPileCount / 4)));
    const stackHeight = stackLayers * 0.032;
    const cardW = 1.08;
    const cardH = 1.54;
    const edgeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.6 });
    const backMat = new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.35 });

    if (state.drawPileCount > 0) {
      const bodyGeo = new THREE.BoxGeometry(cardW, stackHeight, cardH);
      const bodyMesh = new THREE.Mesh(bodyGeo, [
        edgeMat,
        edgeMat,
        backMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      bodyMesh.position.set(-1.05, 0.05 + stackHeight / 2, -0.1);
      bodyMesh.rotation.y = 0.08;
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyMesh.userData.unoAction = 'DRAW_CARD';
      group.add(bodyMesh);

      // Top interactive card that floats gently on your turn
      const topCardGeo = new THREE.BoxGeometry(cardW, 0.032, cardH);
      const topCardMesh = new THREE.Mesh(topCardGeo, [
        edgeMat,
        edgeMat,
        backMat,
        backMat,
        edgeMat,
        edgeMat,
      ]);
      const baseY = 0.06 + stackHeight + 0.02;
      topCardMesh.position.set(-1.05, baseY, -0.1);
      topCardMesh.rotation.y = 0.08;
      topCardMesh.castShadow = true;
      topCardMesh.userData.unoAction = 'DRAW_CARD';
      topCardMesh.userData.baseY = baseY;
      group.add(topCardMesh);
      drawTopMeshRef.current = topCardMesh;
    } else {
      drawTopMeshRef.current = null;
    }

    // 2. Discard Pile (Right of center)
    const underGeo = new THREE.BoxGeometry(cardW, 0.03, cardH);
    const underMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.5 });
    const discardBaseCount = Math.min(4, Math.max(0, state.moveCount));
    for (let i = 0; i < discardBaseCount; i++) {
      const m = new THREE.Mesh(underGeo, underMat);
      m.position.set(1.05 + ((i % 2) - 0.5) * 0.06, 0.065 + i * 0.028, -0.1 + (i - 1.5) * 0.03);
      m.rotation.y = ((i * 1.7) % 0.5) - 0.25;
      m.receiveShadow = true;
      group.add(m);
    }

    const faceTex = createUnoCardFaceTexture(state.topDiscard, state.activeColor);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.28 });
    const topDiscardMesh = new THREE.Mesh(new THREE.BoxGeometry(cardW, 0.036, cardH), [
      edgeMat,
      edgeMat,
      faceMat,
      backMat,
      edgeMat,
      edgeMat,
    ]);
    topDiscardMesh.position.set(1.05, 0.085 + discardBaseCount * 0.028, -0.1);
    topDiscardMesh.rotation.y = -0.06 + ((state.moveCount % 5) - 2) * 0.04;
    topDiscardMesh.castShadow = true;
    topDiscardMesh.receiveShadow = true;
    group.add(topDiscardMesh);

    // 3. Opponents around the perimeter arc (arranged clockwise from viewer's seat)
    const n = state.players.length;
    const myPos = Math.max(
      0,
      state.players.findIndex((p) => p.seatIndex === state.mySeat)
    );
    const opponents = [];
    for (let offset = 1; offset < n; offset++) {
      opponents.push(state.players[(myPos + offset) % n]);
    }

    const oppCardGeo = new THREE.BoxGeometry(0.54, 0.02, 0.78);
    opponents.forEach((opp, idx) => {
      const frac = opponents.length === 1 ? 0.5 : idx / (opponents.length - 1);
      // Span from left-back (-145 deg) through top (-90 deg) to right-back (-35 deg)
      const angle = Math.PI + (frac - 0.5) * Math.PI * 0.92;
      const radius = 3.88;
      const ox = Math.sin(angle) * radius;
      const oz = Math.cos(angle) * radius;

      const oppGroup = new THREE.Group();
      oppGroup.position.set(ox, 0.06, oz);
      oppGroup.lookAt(0, 0.06, 0);

      // Active turn floor ring under opponent
      const isTurn = state.currentSeat === opp.seatIndex && state.winnerSeat === null;
      const ringGeo = new THREE.RingGeometry(0.65, 0.82, 32);
      const ringM = new THREE.MeshStandardMaterial({
        color: isTurn ? '#FACC15' : opp.color || '#64748B',
        emissive: isTurn ? '#FACC15' : '#000000',
        emissiveIntensity: isTurn ? 0.9 : 0,
        side: THREE.DoubleSide,
      });
      const floorRing = new THREE.Mesh(ringGeo, ringM);
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.y = 0.01;
      oppGroup.add(floorRing);

      // Fanned face-down cards
      const visualCount = Math.min(10, opp.handCount);
      for (let c = 0; c < visualCount; c++) {
        const fanT = visualCount <= 1 ? 0 : c / (visualCount - 1) - 0.5;
        const cardMesh = new THREE.Mesh(oppCardGeo, [
          edgeMat,
          edgeMat,
          backMat,
          backMat,
          edgeMat,
          edgeMat,
        ]);
        cardMesh.position.set(fanT * 1.15, 0.42 + Math.abs(fanT) * -0.08, -0.05 - Math.abs(fanT) * 0.14);
        cardMesh.rotation.x = Math.PI * 0.38;
        cardMesh.rotation.z = -fanT * 0.52;
        cardMesh.castShadow = true;
        oppGroup.add(cardMesh);
      }

      // Floating nameplate sprite
      const badgeLabel = `${opp.name.slice(0, 9)} (${opp.handCount})${opp.saidUno ? ' UNO' : ''}`;
      const badgeTex = createBadgeTexture(
        badgeLabel,
        isTurn ? '#CA8A04' : opp.saidUno ? '#DC2626' : '#1E293B',
        '#FFFFFF'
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

  const isMyTurn = Boolean(
    state &&
      state.winnerSeat === null &&
      state.pendingWild4 === null &&
      state.currentSeat === mySeatIndex
  );

  const isWild4Victim = Boolean(
    state &&
      state.winnerSeat === null &&
      state.pendingWild4 !== null &&
      state.pendingWild4.victimSeat === mySeatIndex
  );

  const currentPlayer = state?.players.find((p) => p.seatIndex === state.currentSeat) ?? null;
  const winnerPlayer =
    state && state.winnerSeat !== null && state.winnerSeat >= 0
      ? state.players.find((p) => p.seatIndex === state.winnerSeat) ?? null
      : null;

  const playableIds = useMemo(() => {
    const ids = new Set<string>();
    if (!state || !isMyTurn) return ids;
    for (const c of state.myHand) {
      if (state.drawnCardId && c.id !== state.drawnCardId) continue;
      if (isUnoCardPlayable(c, state.topDiscard, state.activeColor)) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [state, isMyTurn]);

  const handleCardClick = (card: UnoCard) => {
    if (!state || !isMyTurn || !playableIds.has(card.id) || busy) return;
    if (card.color === 'WILD') {
      setPendingWildCard(card);
      return;
    }
    sendAction({
      type: 'PLAY_CARD',
      cardId: card.id,
      callUno: state.myHand.length === 2 ? preCallUno : false,
    });
  };

  const handleWildColorPick = (color: UnoColor) => {
    if (!state || !pendingWildCard || busy) return;
    const card = pendingWildCard;
    setPendingWildCard(null);
    sendAction({
      type: 'PLAY_CARD',
      cardId: card.id,
      chosenColor: color,
      callUno: state.myHand.length === 2 ? preCallUno : false,
    });
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 8.6, 8.8);
    controlsRef.current.target.set(0, 0.25, 0.35);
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
    const list: UnoViewState['players'] = [];
    for (let offset = 1; offset < n; offset++) {
      list.push(state.players[(myPos + offset) % n]);
    }
    return list;
  }, [state]);

  if (!state) {
    return (
      <div className="relative flex h-[490px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl sm:h-[630px]">
        Đang khởi tạo bàn Bài Sắc Màu...
      </div>
    );
  }

  return (
    <div className="relative h-[490px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl sm:h-[630px]">
      {/* 3D Canvas (kept mounted so toggling 3D/2D does not churn WebGL context) */}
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

      {/* Full 2D UNO Table View */}
      {is2DView && (
        <div className="flex h-full w-full flex-col items-center justify-between bg-[radial-gradient(circle_at_center,_#163352_0%,_#0B1526_72%)] px-4 pb-44 pt-20 text-slate-100">
          {/* Opponents Row */}
          <div className="flex w-full max-w-2xl flex-wrap items-center justify-center gap-2.5">
            {opponents2D.map((opp) => {
              const isTurn = state.currentSeat === opp.seatIndex && state.winnerSeat === null;
              const isVuln = state.unoVulnerableSeat === opp.seatIndex;
              return (
                <div
                  key={opp.seatIndex}
                  className={`flex min-w-[132px] flex-col items-center gap-1 rounded-xl border px-3 py-2 backdrop-blur-sm transition ${
                    isTurn
                      ? 'border-amber-400 bg-amber-500/20 shadow-lg shadow-amber-500/20'
                      : 'border-white/15 bg-slate-950/70'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/50"
                      style={{ backgroundColor: opp.color || '#64748B' }}
                    />
                    <span className="max-w-[96px] truncate text-xs font-extrabold text-white">
                      {opp.name}
                    </span>
                    {opp.saidUno && (
                      <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                        UNO
                      </span>
                    )}
                    {isVuln && (
                      <span className="animate-pulse rounded bg-amber-500 px-1 py-0.5 text-[9px] font-black text-slate-950">
                        QUÊN!
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex -space-x-1.5">
                      {Array.from({ length: Math.min(6, opp.handCount) }).map((_, i) => (
                        <span
                          key={i}
                          className="inline-block h-5 w-3.5 rounded-[3px] border border-white/60 bg-slate-900 shadow"
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-bold text-slate-300">
                      {opp.handCount} lá
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center 2D Table Ring: Draw Pile + Active Color Aura + Discard Pile */}
          <div className="relative flex items-center justify-center gap-6 sm:gap-10">
            <div
              className="pointer-events-none absolute -inset-6 rounded-full border-2 opacity-45"
              style={{
                borderColor: UNO_HEX[state.activeColor],
                boxShadow: `0 0 36px ${UNO_HEX[state.activeColor]}55`,
              }}
            />

            {/* Clickable 2D Draw Stack */}
            <button
              type="button"
              disabled={!isMyTurn || state.drawnCardId !== null || busy}
              onClick={() => sendAction({ type: 'DRAW_CARD' })}
              className={`group relative flex h-32 w-22 flex-col items-center justify-center rounded-2xl border-2 border-white/80 bg-slate-950 shadow-2xl transition sm:h-36 sm:w-24 ${
                isMyTurn && state.drawnCardId === null
                  ? 'cursor-pointer ring-2 ring-sky-400 hover:-translate-y-1'
                  : 'cursor-default opacity-80'
              }`}
            >
              <div className="flex h-16 w-12 -rotate-12 items-center justify-center rounded-full border-2 border-amber-300 bg-red-600 shadow-inner">
                <span className="text-sm font-black tracking-tight text-amber-300">UNO</span>
              </div>
              <span className="mt-1.5 text-[10px] font-bold text-slate-300">
                Rút ({state.drawPileCount})
              </span>
            </button>

            {/* 2D Discard Pile */}
            <div className="relative flex flex-col items-center">
              <div
                key={`disc-${state.moveCount}`}
                className="animate-fg-pop flex h-32 w-22 flex-col items-center justify-center rounded-2xl border-2 border-white font-black text-white shadow-2xl sm:h-36 sm:w-24"
                style={{
                  background:
                    state.topDiscard.color === 'WILD'
                      ? 'linear-gradient(135deg, #DC2626 0%, #EAB308 35%, #16A34A 68%, #2563EB 100%)'
                      : `linear-gradient(160deg, ${UNO_HEX[state.topDiscard.color]} 0%, ${UNO_DARK_HEX[state.topDiscard.color]} 100%)`,
                }}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 shadow-inner">
                  <span
                    style={{
                      color:
                        state.topDiscard.color === 'WILD'
                          ? '#111827'
                          : UNO_HEX[state.topDiscard.color],
                    }}
                  >
                    {renderCardSymbolIcon(state.topDiscard.value)}
                  </span>
                </div>
              </div>
              <span className="mt-1.5 flex items-center gap-1 rounded-full border border-white/15 bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: UNO_HEX[state.activeColor] }}
                />
                {UNO_COLOR_LABEL[state.activeColor]}
              </span>
            </div>
          </div>

          <div className="h-1" />
        </div>
      )}

      {/* Center-screen Special Action Callout Burst (+2, +4, SKIP, REVERSE, UNO!) */}
      {callout && (
        <div
          key={callout.id}
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
        >
          <div
            className={`animate-fg-pop rounded-2xl border-2 px-6 py-3 text-2xl font-black tracking-wide text-white shadow-2xl backdrop-blur-md sm:text-3xl ${
              callout.tone === 'red'
                ? 'border-red-300 bg-red-600/95 shadow-red-600/40'
                : callout.tone === 'amber'
                ? 'border-amber-200 bg-amber-500/95 text-slate-950 shadow-amber-500/40'
                : callout.tone === 'purple'
                ? 'border-purple-300 bg-purple-700/95 shadow-purple-700/40'
                : 'border-sky-300 bg-sky-600/95 shadow-sky-600/40'
            }`}
          >
            {callout.text}
          </div>
        </div>
      )}

      {/* Top HUD Bar + Non-overlapping Log Ticker */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1.5 backdrop-blur-md">
            <span
              className="h-3.5 w-3.5 rounded-full border border-white/60 shadow"
              style={{ backgroundColor: UNO_HEX[state.activeColor] }}
            />
            <span className="text-xs font-bold text-white">
              Màu: {UNO_COLOR_LABEL[state.activeColor]}
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="flex items-center gap-1 text-xs font-medium text-slate-200">
              {state.direction === 1 ? (
                <RotateCw className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              )}
              {state.direction === 1 ? 'Thuận chiều' : 'Ngược chiều'}
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="flex items-center gap-1 text-xs text-slate-300">
              <Layers className="h-3.5 w-3.5 text-slate-400" />
              Cọc: {state.drawPileCount}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="rounded-xl border border-white/15 bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
              {state.winnerSeat !== null
                ? 'Ván đấu kết thúc'
                : isWild4Victim
                ? 'Xử lý lá +4!'
                : isMyTurn
                ? 'Lượt của bạn'
                : `Lượt: ${currentPlayer?.name ?? '...'}`}
            </div>
            {!webglError && (
              <div className="flex h-8 items-center rounded-xl border border-white/15 bg-slate-950/80 p-0.5 text-[11px] font-bold backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                    viewMode === '3d'
                      ? 'bg-amber-500 text-slate-950'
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
                      ? 'bg-amber-500 text-slate-950'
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
                className="h-8 w-8 rounded-xl border border-white/15 bg-slate-950/80 text-slate-200 hover:bg-slate-800"
              >
                <Compass className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Latest Log Ticker (flows cleanly below HUD bar on mobile & desktop) */}
        {state.logs.length > 0 && state.winnerSeat === null && (
          <div className="flex justify-center">
            <div className="max-w-full sm:max-w-lg truncate rounded-lg border border-white/10 bg-slate-950/65 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
              {state.logs[state.logs.length - 1]}
            </div>
          </div>
        )}
      </div>

      {/* Wild +4 Challenge / Accept Dialog */}
      {isWild4Victim && state.pendingWild4 && (
        <div className="absolute inset-x-4 top-1/2 z-30 mx-auto max-w-md -translate-y-1/2 rounded-2xl border border-amber-400/50 bg-slate-950/95 p-4 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-bold text-white">Bạn vừa bị đánh lá Đổi màu +4!</h4>
          <p className="mt-1 text-xs text-slate-300">
            Màu trước đó là{' '}
            <span className="font-bold text-white">
              {UNO_COLOR_LABEL[state.pendingWild4.prevColor]}
            </span>
            . Nếu đối thủ vẫn còn màu này trên tay, khiếu nại thắng sẽ ép họ rút +4. Nếu tố sai, bạn rút +6!
          </p>
          <div className="mt-3 flex items-center justify-center gap-2.5">
            <Button
              type="button"
              disabled={busy}
              onClick={() => sendAction({ type: 'ACCEPT_WD4' })}
              className="bg-slate-700 text-xs font-bold text-white hover:bg-slate-600"
            >
              Chấp nhận (+4)
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => sendAction({ type: 'CHALLENGE_WD4' })}
              className="bg-amber-600 text-xs font-bold text-white hover:bg-amber-500"
            >
              Khiếu nại!
            </Button>
          </div>
        </div>
      )}

      {/* Wild Color Picker Popover */}
      {pendingWildCard && (
        <div className="absolute inset-x-4 bottom-40 z-30 mx-auto max-w-xs rounded-2xl border border-white/20 bg-slate-950/95 p-3.5 text-center shadow-2xl backdrop-blur-md">
          <div className="text-xs font-bold text-white">
            Chọn màu cho lá {pendingWildCard.value === 'WILD_DRAW_FOUR' ? 'Đổi màu +4' : 'Đổi màu'}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {ALL_UNO_COLORS.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => handleWildColorPick(col)}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/25 py-2 text-xs font-extrabold text-white shadow transition hover:scale-[1.03]"
                style={{ backgroundColor: UNO_HEX[col] }}
              >
                {UNO_COLOR_LABEL[col]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPendingWildCard(null)}
            className="mt-2 text-[11px] font-medium text-slate-400 hover:text-white"
          >
            Hủy chọn
          </button>
        </div>
      )}

      {/* Action Banner (UNO Call / Catch / Drawn Card Pass / Error) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-[148px] z-20 flex flex-wrap items-center justify-center gap-2 sm:bottom-[164px]">
        {actionError && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-950/90 px-3 py-1 text-xs font-semibold text-red-200 shadow">
            <AlertTriangle className="h-3.5 w-3.5" />
            {actionError}
          </div>
        )}

        {state.unoVulnerableSeat !== null && state.winnerSeat === null && (
          state.unoVulnerableSeat === mySeatIndex ? (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => sendAction({ type: 'CALL_UNO' })}
              className="pointer-events-auto animate-pulse bg-red-600 text-xs font-black text-white shadow-lg hover:bg-red-500"
            >
              <Megaphone className="mr-1.5 h-3.5 w-3.5" />
              HÔ UNO NGAY!
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => sendAction({ type: 'CATCH_UNO' })}
              className="pointer-events-auto bg-amber-600 text-xs font-extrabold text-white shadow-lg hover:bg-amber-500"
            >
              <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
              Bắt lỗi quên UNO (+2)
            </Button>
          )
        )}

        {isMyTurn && state.drawnCardId !== null && (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => sendAction({ type: 'PASS_AFTER_DRAW' })}
            className="pointer-events-auto border border-white/20 bg-slate-900/90 text-xs font-bold text-white hover:bg-slate-800"
          >
            Giữ lá vừa rút & Bỏ qua
          </Button>
        )}
      </div>

      {/* Bottom Diegetic Hand & Controls */}
      {state.winnerSeat === null && mySeatIndex >= 0 && (
        <div className="absolute inset-x-0 bottom-0 z-20 border-t border-white/10 bg-gradient-to-t from-slate-950/95 via-slate-950/85 to-transparent px-3 pb-3 pt-2.5 backdrop-blur-sm">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Hand className="h-3.5 w-3.5 text-amber-400" />
              <span>Bài của bạn ({state.myHand.length} lá)</span>
              {myPlayer?.saidUno && (
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                  UNO
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {state.myHand.length === 2 && isMyTurn && (
                <button
                  type="button"
                  onClick={() => setPreCallUno((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    preCallUno
                      ? 'border-red-400 bg-red-600 text-white'
                      : 'border-slate-600 bg-slate-800 text-slate-300'
                  }`}
                >
                  {preCallUno ? 'Tự hô UNO: BẬT' : 'Tự hô UNO: TẮT'}
                </button>
              )}

              {state.myHand.length === 1 && !myPlayer?.saidUno && (
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => sendAction({ type: 'CALL_UNO' })}
                  className="h-7 bg-red-600 px-2.5 text-[11px] font-extrabold text-white hover:bg-red-500"
                >
                  HÔ UNO!
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                disabled={!isMyTurn || state.drawnCardId !== null || busy}
                onClick={() => {
                  sendAction({ type: 'DRAW_CARD' });
                }}
                className="h-7 border border-sky-400/40 bg-sky-600 px-3 text-[11px] font-bold text-white hover:bg-sky-500 disabled:opacity-40"
              >
                Rút bài
              </Button>
            </div>
          </div>

          <div className="flex items-end gap-1.5 overflow-x-auto pb-1 pt-2">
            {state.myHand.map((card) => {
              const canPlay = playableIds.has(card.id);
              const isDrawn = state.drawnCardId === card.id;
              const bg =
                card.color === 'WILD'
                  ? 'linear-gradient(135deg, #DC2626 0%, #EAB308 35%, #16A34A 68%, #2563EB 100%)'
                  : `linear-gradient(160deg, ${UNO_HEX[card.color]} 0%, ${UNO_DARK_HEX[card.color]} 100%)`;

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!canPlay || busy}
                  onClick={() => handleCardClick(card)}
                  style={{ background: bg }}
                  className={`relative flex h-[92px] w-[64px] shrink-0 flex-col items-center justify-center rounded-xl border-2 text-white shadow-lg transition-all sm:h-[106px] sm:w-[74px] ${
                    canPlay
                      ? 'cursor-pointer border-white hover:-translate-y-2.5 hover:shadow-amber-400/30'
                      : 'cursor-not-allowed border-white/30 opacity-45'
                  } ${isDrawn ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950' : ''}`}
                >
                  <span className="absolute left-1.5 top-1 text-[10px] font-black leading-none drop-shadow">
                    {shortValueText(card.value)}
                  </span>
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-inner sm:h-12 sm:w-12">
                    <span
                      style={{
                        color: card.color === 'WILD' ? '#111827' : UNO_HEX[card.color],
                      }}
                    >
                      {renderCardSymbolIcon(card.value)}
                    </span>
                  </div>
                  <span className="absolute bottom-1 right-1.5 text-[10px] font-black leading-none drop-shadow">
                    {shortValueText(card.value)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Victory Overlay */}
      {state.winnerSeat !== null && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-slate-900/95 p-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-white">
              {winnerPlayer ? `${winnerPlayer.name} chiến thắng!` : 'Kết thúc ván Bài Sắc Màu'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">{state.winReason}</p>
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                onClick={() => onRematch()}
                className="bg-amber-500 font-bold text-slate-950 hover:bg-amber-400"
              >
                Chơi ván mới
              </Button>
            </div>
          </div>
        </div>
      )}

      <VictoryCelebration active={state.winnerSeat !== null && state.winnerSeat === mySeatIndex} />
    </div>
  );
}
