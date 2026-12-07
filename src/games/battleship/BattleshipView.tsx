import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AlertCircle,
  Anchor,
  Box,
  Check,
  Compass,
  Crosshair,
  Flag,
  Grid2X2,
  RotateCcw,
  RotateCw,
  Shield,
  Shuffle,
  Trophy,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  sanitizeBattleshipState,
  type BattleshipShip,
  type BattleshipState,
  type BattleshipViewState,
  type ShotCell,
} from '@shared/games/battleship';
import {
  playExplosionSfx,
  playLoseSfx,
  playMoveSfx,
  playSplashSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createCobbleTexture,
  createSkyDomeMesh,
  createTableUnderframe,
} from '../sceneryBuilders';

function createTelemetryScreenTexture(accentHex: string, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#041220';
  ctx.fillRect(0, 0, 256, 128);

  // Grid overlay
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Mini sonar ring on left
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  for (const r of [16, 32, 46]) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64 + Math.cos(seed) * 44, 64 + Math.sin(seed) * 44);
  ctx.stroke();

  // Telemetry waveform & status bars on right
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 128; x <= 244; x += 6) {
    const wy = 42 + Math.sin(x * 0.09 + seed) * 16 + Math.cos(x * 0.21) * 6;
    if (x === 128) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  for (let i = 0; i < 5; i++) {
    const w = 36 + ((seed * 17 + i * 29) % 66);
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#38BDF8';
    ctx.fillRect(130, 74 + i * 9, w, 5);
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;
const BOARD_DIM = 10;
const CELL_SIZE = 0.64;
const BASIN_SPAN = BOARD_DIM * CELL_SIZE; // 6.4
const BASIN_GAP = 1.4;
const LEFT_CENTER_X = -(BASIN_SPAN / 2 + BASIN_GAP / 2); // -3.9
const RIGHT_CENTER_X = BASIN_SPAN / 2 + BASIN_GAP / 2; // +3.9
const WATER_Y = 0.14;

function normalizeViewState(raw: unknown, myPlayerId: string): BattleshipViewState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if ('fleets' in obj && 'shots' in obj && Array.isArray(obj.fleets)) {
    return sanitizeBattleshipState(raw as BattleshipState, myPlayerId);
  }
  return raw as BattleshipViewState;
}

function getShipCells(ship: Pick<BattleshipShip, 'r' | 'c' | 'length' | 'horizontal'>): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let i = 0; i < ship.length; i++) {
    cells.push([ship.horizontal ? ship.r : ship.r + i, ship.horizontal ? ship.c + i : ship.c]);
  }
  return cells;
}

function canPlaceShipClient(
  r: number,
  c: number,
  length: number,
  horizontal: boolean,
  fleet: BattleshipShip[],
  movingShipId: string
): boolean {
  if (r < 0 || c < 0) return false;
  if (horizontal ? r >= BOARD_DIM || c + length > BOARD_DIM : c >= BOARD_DIM || r + length > BOARD_DIM) {
    return false;
  }
  const occ = new Set<number>();
  for (const s of fleet) {
    if (s.id === movingShipId) continue;
    for (const [sr, sc] of getShipCells(s)) {
      occ.add(sr * BOARD_DIM + sc);
    }
  }
  for (let i = 0; i < length; i++) {
    const cr = horizontal ? r : r + i;
    const cc = horizontal ? c + i : c;
    if (occ.has(cr * BOARD_DIM + cc)) return false;
  }
  return true;
}

function cellToWorld(basinCenterX: number, r: number, c: number): { x: number; z: number } {
  const x = basinCenterX - BASIN_SPAN / 2 + (c + 0.5) * CELL_SIZE;
  const z = -BASIN_SPAN / 2 + (r + 0.5) * CELL_SIZE;
  return { x, z };
}

function createOceanGridTexture(isRadar: boolean): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, S, S);
  if (isRadar) {
    grad.addColorStop(0, '#092B3E');
    grad.addColorStop(0.5, '#072233');
    grad.addColorStop(1, '#051A28');
  } else {
    grad.addColorStop(0, '#0D3B5E');
    grad.addColorStop(0.5, '#0A2E4C');
    grad.addColorStop(1, '#08243D');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle organic wave streaks
  for (let y = 0; y < S; y += 22) {
    ctx.strokeStyle = isRadar ? 'rgba(56, 189, 248, 0.055)' : 'rgba(147, 197, 253, 0.075)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 32) {
      const wy = y + Math.sin(x * 0.015 + y * 0.05) * 4;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Subtle sonar rings on radar board
  if (isRadar) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.09)';
    ctx.lineWidth = 2;
    for (const rad of [140, 280, 420]) {
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Crisp 10x10 tactical grid
  const step = S / BOARD_DIM;
  ctx.strokeStyle = isRadar ? 'rgba(56, 189, 248, 0.78)' : 'rgba(147, 197, 253, 0.68)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= BOARD_DIM; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  // Subtle cell coordinate stamps in corners
  ctx.fillStyle = isRadar ? 'rgba(186, 230, 253, 0.62)' : 'rgba(219, 234, 254, 0.58)';
  ctx.font = '700 18px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  for (let r = 0; r < BOARD_DIM; r++) {
    for (let c = 0; c < BOARD_DIM; c++) {
      ctx.fillText(`${COLS[c]}${r + 1}`, c * step + 7, r * step + 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createBasinTitleTexture(title: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildWarshipMesh(
  ship: BattleshipShip,
  isEnemySunk: boolean,
  isSelected: boolean
): THREE.Group {
  const grp = new THREE.Group();
  const len = ship.length * CELL_SIZE - 0.14;
  const hullW = ship.id === 'carrier' ? CELL_SIZE * 0.72 : CELL_SIZE * 0.54;
  const hullH = ship.id === 'submarine' ? 0.18 : 0.22;

  const hullColor = isEnemySunk
    ? '#332325'
    : ship.sunk
    ? '#3F2729'
    : isSelected
    ? '#5C7C99'
    : '#6B7785';
  const deckColor = isEnemySunk || ship.sunk ? '#261A1B' : '#475569';
  const superColor = isEnemySunk || ship.sunk ? '#4A3436' : '#94A3B8';

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughness: isEnemySunk || ship.sunk ? 0.78 : 0.44,
    metalness: 0.42,
    emissive: isSelected ? new THREE.Color('#0284C7') : isEnemySunk || ship.sunk ? new THREE.Color('#7F1D1D') : new THREE.Color('#000000'),
    emissiveIntensity: isSelected ? 0.35 : isEnemySunk || ship.sunk ? 0.25 : 0,
  });

  const deckMat = new THREE.MeshStandardMaterial({
    color: deckColor,
    roughness: 0.56,
    metalness: 0.3,
  });

  const superMat = new THREE.MeshStandardMaterial({
    color: superColor,
    roughness: 0.38,
    metalness: 0.48,
  });

  if (ship.id === 'submarine') {
    // Sleek cylindrical submarine hull with rounded bow/stern and conning tower
    const cylLen = Math.max(0.4, len - hullW);
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(hullW * 0.42, cylLen, 8, 16),
      hullMat
    );
    body.rotation.z = Math.PI / 2;
    body.scale.set(1, 1, 0.78);
    body.position.y = hullH * 0.45;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.16), superMat);
    sail.position.set(0.14, hullH * 0.9 + 0.06, 0);
    sail.castShadow = true;
    grp.add(sail);

    const periscope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.18, 8), superMat);
    periscope.position.set(0.2, hullH + 0.18, 0);
    grp.add(periscope);
  } else {
    // Tapered warship hull: center keel + pointed bow prism
    const mainLen = len * 0.78;
    const bowLen = len * 0.22;

    const hullBody = new THREE.Mesh(new THREE.BoxGeometry(mainLen, hullH, hullW), hullMat);
    hullBody.position.set(-bowLen * 0.38, hullH / 2, 0);
    hullBody.castShadow = true;
    hullBody.receiveShadow = true;
    grp.add(hullBody);

    // Pointed bow wedge
    const bowGeo = new THREE.ConeGeometry(hullW * 0.54, bowLen * 1.15, 4);
    bowGeo.rotateY(Math.PI / 4);
    bowGeo.rotateZ(-Math.PI / 2);
    const bowMesh = new THREE.Mesh(bowGeo, hullMat);
    bowMesh.scale.set(1, hullH / (hullW * 0.76), 1);
    bowMesh.position.set(mainLen / 2 - bowLen * 0.38 + bowLen * 0.55, hullH / 2, 0);
    bowMesh.castShadow = true;
    grp.add(bowMesh);

    // Flat top deck plate
    const deck = new THREE.Mesh(new THREE.BoxGeometry(mainLen * 0.96, 0.04, hullW * 0.88), deckMat);
    deck.position.set(-bowLen * 0.38, hullH + 0.02, 0);
    grp.add(deck);

    if (ship.id === 'carrier') {
      // Runway centerline dashes & starboard island tower
      const stripeMat = new THREE.MeshBasicMaterial({
        color: isEnemySunk || ship.sunk ? '#78716C' : '#F8FAFC',
      });
      const runway = new THREE.Mesh(new THREE.BoxGeometry(len * 0.76, 0.015, 0.04), stripeMat);
      runway.position.set(-0.06, hullH + 0.048, 0);
      grp.add(runway);

      const island = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.14), superMat);
      island.position.set(0.25, hullH + 0.18, hullW * 0.32);
      island.castShadow = true;
      grp.add(island);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.24, 8), superMat);
      mast.position.set(0.32, hullH + 0.42, hullW * 0.32);
      grp.add(mast);
    } else {
      // Bridge superstructure
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(0.68, len * 0.34), 0.28, hullW * 0.62),
        superMat
      );
      bridge.position.set(-0.08, hullH + 0.14, 0);
      bridge.castShadow = true;
      grp.add(bridge);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.24, 8), superMat);
      mast.position.set(-0.02, hullH + 0.36, 0);
      grp.add(mast);

      // Forward & aft gun turrets
      const turretPositions =
        ship.length >= 4 ? [-len * 0.3, len * 0.22] : [len * 0.2];
      for (const tx of turretPositions) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.09, 10), superMat);
        turret.position.set(tx, hullH + 0.08, 0);
        grp.add(turret);

        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), hullMat);
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(tx + (tx >= 0 ? 0.13 : -0.13), hullH + 0.09, 0);
        grp.add(barrel);
      }
    }
  }

  // Slight dramatic sinking tilt + glowing ember damage accents if sunk
  if (ship.sunk || isEnemySunk) {
    const emberMat = new THREE.MeshStandardMaterial({
      color: '#EA580C',
      emissive: '#F97316',
      emissiveIntensity: 1.55,
      roughness: 0.35,
    });
    const emberCount = Math.min(3, Math.max(2, ship.length - 1));
    for (let i = 0; i < emberCount; i++) {
      const ex = ((i / Math.max(1, emberCount - 1)) - 0.5) * len * 0.58;
      const ember = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, hullW * 0.56), emberMat);
      ember.position.set(ex, hullH + 0.045, (i % 2 === 0 ? 1 : -1) * 0.03);
      ember.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.25;
      grp.add(ember);
    }
    grp.rotation.z = 0.08;
    grp.rotation.x = 0.1;
  }

  // Rotate vertically if ship is oriented vertically (along +Z)
  if (!ship.horizontal) {
    grp.rotation.y = -Math.PI / 2;
  }

  return grp;
}

interface Battleship3DCanvasProps {
  view: BattleshipViewState;
  selectedShipId: string | null;
  onSelectShip: (shipId: string) => void;
  onPlaceShipCell: (r: number, c: number) => void;
  onFireCell: (r: number, c: number) => void;
  onWebglError: () => void;
  resetTrigger: number;
}

interface ShellAnim {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  startTime: number;
  duration: number;
  hit: boolean;
}

interface ShockwaveAnim {
  mesh: THREE.Mesh;
  startTime: number;
  duration: number;
  maxScale: number;
}

function Battleship3DCanvas({
  view,
  selectedShipId,
  onSelectShip,
  onPlaceShipCell,
  onFireCell,
  onWebglError,
  resetTrigger,
}: Battleship3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const selectedShipIdRef = useRef(selectedShipId);
  selectedShipIdRef.current = selectedShipId;
  const onSelectShipRef = useRef(onSelectShip);
  onSelectShipRef.current = onSelectShip;
  const onPlaceShipCellRef = useRef(onPlaceShipCell);
  onPlaceShipCellRef.current = onPlaceShipCell;
  const onFireCellRef = useRef(onFireCell);
  onFireCellRef.current = onFireCell;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const reticleRef = useRef<THREE.Mesh | null>(null);
  const lastShotRingRef = useRef<THREE.Mesh | null>(null);
  const ghostFootprintRef = useRef<THREE.Mesh | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const flamePivotsRef = useRef<Array<{ mesh: THREE.Mesh; phase: number; baseY: number }>>([]);
  const shellsRef = useRef<ShellAnim[]>([]);
  const shockwavesRef = useRef<ShockwaveAnim[]>([]);
  const prevMoveCountRef = useRef<number>(view.moveCount);
  const prevVisibleEnemyIdsRef = useRef<Set<string>>(
    new Set(view.enemyVisibleShips.map((s) => s.id))
  );
  const pendingRevealRef = useRef<{
    moveCount: number;
    shot: NonNullable<BattleshipViewState['lastShot']>;
    hiddenEnemyShipIds: Set<string>;
  } | null>(null);
  const impactTimerRef = useRef<number | null>(null);
  const [impactRevealTick, setImpactRevealTick] = useState(0);

  useEffect(() => {
    if (resetTrigger > 0) {
      resetCamRef.current?.();
    }
  }, [resetTrigger]);

  // Initialize Three.js Dual Naval Command Table
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      onWebglErrorRef.current();
      return;
    }

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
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
    scene.background = new THREE.Color('#0E2138');
    scene.fog = new THREE.Fog('#132944', 24, 68);

    const initAspect = initW / initH;
    const camera = new THREE.PerspectiveCamera(
      initAspect < 1 ? Math.min(68, 45 / Math.pow(initAspect, 0.55)) : 45,
      initAspect,
      0.1,
      185
    );
    const defaultCam = new THREE.Vector3(0, 7.6, 12.2);
    const introStartCam = new THREE.Vector3(0.6, 9.2, 13.8);
    const defaultTarget = new THREE.Vector3(0, 0.2, -0.55);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 6.5;
    controls.maxDistance = 16.2;
    controls.target.copy(defaultTarget);

    let introActive = true;
    const introStart = performance.now();
    const cancelIntro = () => {
      introActive = false;
    };
    controls.addEventListener('start', cancelIntro);

    resetCamRef.current = () => {
      introActive = false;
      camera.position.copy(defaultCam);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Naval command deck lighting (lifted contrast for gunmetal hardware & silhouettes)
    scene.add(new THREE.AmbientLight('#DBEAFE', 0.78));
    scene.add(new THREE.HemisphereLight('#93C5FD', '#1E293B', 0.72));

    const sun = new THREE.DirectionalLight('#FFF7ED', 1.48);
    sun.position.set(8, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const sonarGlow = new THREE.PointLight('#38BDF8', 1.05, 20);
    sonarGlow.position.set(RIGHT_CENTER_X, 3.2, 0);
    scene.add(sonarGlow);

    const bridgeRimLight = new THREE.DirectionalLight('#60A5FA', 0.55);
    bridgeRimLight.position.set(-10, 9, -12);
    scene.add(bridgeRimLight);

    // =========================================================================
    // Naval CIC Command Bridge (Trung Tâm Chỉ Huy Chiến Hạm)
    // =========================================================================
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Moonlit naval ocean horizon sky dome (disposed cleanly with scene)
    sceneryGroup.add(createSkyDomeMesh('#091628', '#122742', '#1B3654', 110));

    const DECK_FLOOR_Y = -2.15;
    const OCEAN_Y = -3.4;

    const steelMat = new THREE.MeshStandardMaterial({
      color: '#3E506B',
      roughness: 0.38,
      metalness: 0.62,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#283548',
      roughness: 0.45,
      metalness: 0.64,
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
    const amberGlowMat = new THREE.MeshBasicMaterial({ color: '#F59E0B' });

    // Heavy Armored Steel CIC Pedestal underneath consoleDeck (bottom Y = -0.43 -> floor Y = -2.15)
    const cicPedestal = createTableUnderframe({
      width: 15.2,
      depth: 7.8,
      topY: -0.43,
      floorY: DECK_FLOOR_Y,
      mat: steelMat,
      style: 'steel-cic',
    });
    sceneryGroup.add(cicPedestal);

    // Glowing cyan trim strips on pedestal front & back
    for (const pz of [-2.46, 2.46]) {
      const pedStrip = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.06, 0.06), cyanGlowMat);
      pedStrip.position.set(0, -1.05, pz);
      sceneryGroup.add(pedStrip);
    }

    // Octagonal Armored Steel Bridge Deck (r = 20.2 at Y = -2.15 so CIC consoles & pillars stand solidly on deck)
    const deckPlateTex = createCobbleTexture('#33445C', '#1E293B', 7);
    const bridgeDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(20.2, 20.8, 0.36, 8),
      new THREE.MeshStandardMaterial({
        map: deckPlateTex,
        roughness: 0.48,
        metalness: 0.52,
      })
    );
    bridgeDeck.position.y = DECK_FLOOR_Y - 0.18;
    bridgeDeck.receiveShadow = true;
    sceneryGroup.add(bridgeDeck);

    // Glowing cyan tactical octagonal floor strips & radial walkway guides
    const octStripGeo = new THREE.RingGeometry(13.85, 14.08, 8);
    octStripGeo.rotateX(-Math.PI / 2);
    const octStrip = new THREE.Mesh(octStripGeo, cyanGlowMat);
    octStrip.position.y = DECK_FLOOR_Y + 0.015;
    octStrip.rotation.y = Math.PI / 8;
    sceneryGroup.add(octStrip);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const radialBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 5.4), cyanGlowMat);
      radialBar.position.set(Math.sin(ang) * 10.6, DECK_FLOOR_Y + 0.015, Math.cos(ang) * 10.6);
      radialBar.rotation.y = ang;
      sceneryGroup.add(radialBar);
    }

    // Low perimeter steel deck guardrails around outer edge (r = 19.6)
    const railR = 19.6;
    const octVerts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      octVerts.push(new THREE.Vector3(Math.sin(a) * railR, DECK_FLOOR_Y, Math.cos(a) * railR));
    }
    const postGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.85, 8);
    for (let i = 0; i < 8; i++) {
      const p1 = octVerts[i];
      const p2 = octVerts[(i + 1) % 8];
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(p1.x, DECK_FLOOR_Y + 0.425, p1.z);
      sceneryGroup.add(post);

      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const span = p1.distanceTo(p2);
      const yaw = Math.atan2(p2.x - p1.x, p2.z - p1.z);
      for (const ry of [0.42, 0.82]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, span), steelMat);
        rail.position.set(mid.x, DECK_FLOOR_Y + ry, mid.z);
        rail.rotation.y = yaw;
        sceneryGroup.add(rail);
      }
    }

    // Surrounding moonlit open ocean (r = 62 at Y = -3.4)
    const openOcean = new THREE.Mesh(
      new THREE.CircleGeometry(62, 64),
      new THREE.MeshStandardMaterial({
        color: '#0E2944',
        roughness: 0.24,
        metalness: 0.62,
      })
    );
    openOcean.rotation.x = -Math.PI / 2;
    openOcean.position.y = OCEAN_Y;
    sceneryGroup.add(openOcean);

    // Console back-left props seated flush on consoleDeck top (Y = 0.07)
    const brassPropMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.28,
      metalness: 0.82,
    });
    const rubberMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.65 });
    const binoGrp = new THREE.Group();
    for (const bx of [-0.11, 0.11]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.42, 14), rubberMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(bx, 0.095, 0);
      const rimFront = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.015, 8, 14), brassPropMat);
      rimFront.position.set(bx, 0.095, 0.21);
      const rimBack = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 8, 14), brassPropMat);
      rimBack.position.set(bx, 0.095, -0.21);
      binoGrp.add(barrel, rimFront, rimBack);
    }
    const binoBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.14), brassPropMat);
    binoBridge.position.set(0, 0.1, 0);
    binoGrp.add(binoBridge);
    binoGrp.position.set(-7.35, 0.07, -3.55);
    binoGrp.rotation.y = 0.48;
    sceneryGroup.add(binoGrp);

    const headsetGrp = new THREE.Group();
    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.028, 8, 20, Math.PI),
      rubberMat
    );
    headband.rotation.x = Math.PI / 2;
    headband.position.y = 0.06;
    for (const sx of [-0.21, 0.21]) {
      const earcup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.075, 16), rubberMat);
      earcup.rotation.z = Math.PI / 2;
      earcup.position.set(sx, 0.085, 0.02);
      const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 16), cyanGlowMat);
      earRing.rotation.y = Math.PI / 2;
      earRing.position.set(sx + (sx > 0 ? 0.04 : -0.04), 0.085, 0.02);
      headsetGrp.add(earcup, earRing);
    }
    const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), steelMat);
    micBoom.rotation.x = Math.PI / 2;
    micBoom.rotation.z = 0.32;
    micBoom.position.set(-0.15, 0.06, 0.16);
    headsetGrp.add(headband, micBoom);
    headsetGrp.position.set(-6.52, 0.07, -3.62);
    headsetGrp.rotation.y = -0.35;
    sceneryGroup.add(headsetGrp);

    // Outer Naval Bridge & Fleet Horizon (CIC consoles/arch r = 18.0..19.5, destroyers r = 23.5..26.0, castShadow = false)
    // Angled steel bridge window pillars & armored perimeter bulkhead sill
    const bridgeR = 18.8;
    const pillarAngles = [-2.68, -2.18, -1.62, -1.02, 1.02, 1.62, 2.18, 2.68];
    for (const ang of pillarAngles) {
      const pGrp = new THREE.Group();
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.85, 9.6, 1.1), darkSteelMat);
      strut.position.y = 4.65;
      strut.rotation.x = -0.12; // Outward canted warship bridge window mullion
      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 8.8, 0.12), cyanGlowMat);
      accent.position.set(0, 4.65, 0.54);
      accent.rotation.x = -0.12;
      pGrp.add(strut, accent);
      pGrp.position.set(Math.sin(ang) * bridgeR, DECK_FLOOR_Y, Math.cos(ang) * bridgeR);
      pGrp.lookAt(0, DECK_FLOOR_Y, 0);
      sceneryGroup.add(pGrp);
    }

    // Forward Bridge Arch Beam supporting the rotating 3D radar dish at (0, 6.95, -19.2)
    const forwardArch = new THREE.Mesh(new THREE.BoxGeometry(22.4, 1.05, 1.35), darkSteelMat);
    forwardArch.position.set(0, 6.25, -19.2);
    sceneryGroup.add(forwardArch);

    const archGlowStrip = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.12, 0.12), cyanGlowMat);
    archGlowStrip.position.set(0, 5.72, -18.5);
    sceneryGroup.add(archGlowStrip);

    // Rotating 3D Naval Radar Dish perched atop the forward bridge arch at (0, 6.95, -19.2)
    const radarTower = new THREE.Group();
    radarTower.position.set(0, 6.95, -19.2);
    const radarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.82, 1.3, 12), steelMat);
    radarPedestal.position.y = 0.45;
    radarTower.add(radarPedestal);

    const radarRotor = new THREE.Group();
    radarRotor.position.y = 1.35;
    const dishHub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.65, 12), darkSteelMat);
    radarRotor.add(dishHub);

    // Wide parabolic/bar naval search radar reflector array
    const radarBar = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 0.28), steelMat);
    radarBar.position.set(0, 0.22, 0);
    const radarRimTop = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.14, 0.46), cyanGlowMat);
    radarRimTop.position.set(0, 0.7, 0.08);
    const radarRimBot = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.14, 0.46), cyanGlowMat);
    radarRimBot.position.set(0, -0.26, 0.08);
    const feedHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.2, 10), steelMat);
    feedHorn.rotation.x = Math.PI / 2;
    feedHorn.position.set(0, 0.22, 0.7);
    const beaconTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#EF4444' })
    );
    beaconTip.position.set(0, 1.05, 0);
    radarRotor.add(radarBar, radarRimTop, radarRimBot, feedHorn, beaconTip);
    radarTower.add(radarRotor);
    sceneryGroup.add(radarTower);

    // Glowing cyan/amber tactical telemetry console banks with blinking LEDs (r = 18.2)
    const blinkingLeds: Array<{ mat: THREE.MeshBasicMaterial; phase: number; onHex: string }> = [];
    const consoleAngles = [-2.42, -1.32, 1.32, 2.42, -0.58, 0.58];
    consoleAngles.forEach((ang, idx) => {
      const cGrp = new THREE.Group();
      const accentHex = idx % 2 === 0 ? '#38BDF8' : '#F59E0B';
      const desk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 1.45), darkSteelMat);
      desk.position.y = 1.1;
      const screenHood = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.9, 0.45), steelMat);
      screenHood.position.set(0, 2.9, -0.2);
      screenHood.rotation.x = 0.16;

      const screenTex = createTelemetryScreenTexture(accentHex, idx * 1.3 + 0.5);
      const screenMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.55),
        new THREE.MeshBasicMaterial({ map: screenTex })
      );
      screenMesh.position.set(0, 2.9, 0.05);
      screenMesh.rotation.x = 0.16;
      cGrp.add(desk, screenHood, screenMesh);

      // 4 blinking tactical LED status indicators along console lip
      for (let k = 0; k < 4; k++) {
        const onHex = k % 2 === 0 ? '#38BDF8' : '#F59E0B';
        const ledMat = new THREE.MeshBasicMaterial({ color: onHex });
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.12), ledMat);
        led.position.set(-1.55 + k * 1.03, 2.22, 0.68);
        cGrp.add(led);
        blinkingLeds.push({ mat: ledMat, phase: idx * 1.7 + k * 1.1, onHex });
      }

      const r = 18.2;
      cGrp.position.set(Math.sin(ang) * r, DECK_FLOOR_Y, Math.cos(ang) * r);
      cGrp.lookAt(0, DECK_FLOOR_Y, 0);
      sceneryGroup.add(cGrp);
    });

    // 3 Distant Grey Allied Destroyer Silhouettes on the Ocean Horizon (r = 23.5..26.0) with forward-sweeping searchlights
    const destroyerHullMat = new THREE.MeshStandardMaterial({
      color: '#64748B',
      roughness: 0.56,
      metalness: 0.36,
    });
    const destroyerSuperMat = new THREE.MeshStandardMaterial({
      color: '#94A3B8',
      roughness: 0.52,
      metalness: 0.32,
    });
    const searchlightMat = new THREE.MeshBasicMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const searchlightPivots: Array<{ pivot: THREE.Group; baseYaw: number; phase: number }> = [];

    const buildDestroyerSilhouette = (phase: number): THREE.Group => {
      const dGrp = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.35, 2.3), destroyerHullMat);
      hull.position.y = 0.62;

      // Rotate ConeGeometry vertices BEFORE non-uniform scale so bow points straight ahead flush with hull
      const bowGeo = new THREE.ConeGeometry(1.45, 3.2, 4);
      bowGeo.rotateY(Math.PI / 4);
      bowGeo.rotateZ(-Math.PI / 2);
      const bow = new THREE.Mesh(bowGeo, destroyerHullMat);
      bow.scale.set(1, 1.35 / (1.45 * Math.SQRT2), 2.3 / (1.45 * Math.SQRT2));
      bow.position.set(7.32, 0.62, 0);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 1.65), destroyerSuperMat);
      bridge.position.set(0.8, 2.15, 0);
      const funnel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.85, 1.1), destroyerHullMat);
      funnel.position.set(-2.2, 2.1, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 3.6, 8), destroyerSuperMat);
      mast.position.set(1.2, 4.4, 0);
      const crossYard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), destroyerSuperMat);
      crossYard.position.set(1.2, 5.2, 0);

      // Port (red) and Starboard (green) naval navigation lights
      const navPort = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#EF4444' })
      );
      navPort.position.set(1.5, 3.05, -0.92);
      const navStbd = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#22C55E' })
      );
      navStbd.position.set(1.5, 3.05, 0.92);
      const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), amberGlowMat);
      mastLight.position.set(1.2, 6.25, 0);

      // Sweeping searchlight beam pivot (rotation.z = +PI/2 so narrow apex starts at housing x = 0 and widens outward!)
      const slPivot = new THREE.Group();
      slPivot.position.set(2.2, 3.1, 0);
      slPivot.rotation.z = 0.08;
      const lampHousing = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#E0F2FE' })
      );
      slPivot.add(lampHousing);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 15.5, 16, 1, true), searchlightMat);
      cone.rotation.z = Math.PI / 2;
      cone.position.set(7.75, 0, 0);
      slPivot.add(cone);
      searchlightPivots.push({ pivot: slPivot, baseYaw: 0, phase });

      dGrp.add(hull, bow, bridge, funnel, mast, crossYard, navPort, navStbd, mastLight, slPivot);
      return dGrp;
    };

    const destroyerSpecs: Array<[number, number, number]> = [
      [-14.2, -20.5, 0.36],
      [14.8, -20.0, Math.PI - 0.38],
      [2.5, 24.8, 0.18],
    ];
    destroyerSpecs.forEach(([dx, dz, rotY], idx) => {
      const ship = buildDestroyerSilhouette(idx * 2.1);
      ship.position.set(dx, OCEAN_Y, dz);
      ship.rotation.y = rotY;
      sceneryGroup.add(ship);
    });

    // Command table brushed gunmetal console deck (top Y = +0.07, bottom Y = -0.43 flush on steel-cic pedestal)
    const deckTex = createWoodTexture('#3E506B', '#283548', 2, 31);
    const consoleDeck = new THREE.Mesh(
      new THREE.BoxGeometry(BASIN_SPAN * 2 + BASIN_GAP + 1.6, 0.5, BASIN_SPAN + 2.05),
      new THREE.MeshStandardMaterial({
        map: deckTex,
        roughness: 0.46,
        metalness: 0.48,
      })
    );
    consoleDeck.position.set(0, -0.18, 0);
    consoleDeck.receiveShadow = true;
    scene.add(consoleDeck);

    // Recessed ocean basins enclosed by 4 raised gunmetal bezel rails (bottom +0.07 -> top +0.21 above WATER_Y = 0.14)
    const bezelRailMat = new THREE.MeshStandardMaterial({
      color: '#3E506B',
      roughness: 0.34,
      metalness: 0.68,
    });
    const plaqueEdgeMat = new THREE.MeshStandardMaterial({
      color: '#283548',
      roughness: 0.42,
      metalness: 0.66,
    });
    const basinFloorMat = new THREE.MeshStandardMaterial({
      color: '#071B2C',
      roughness: 0.85,
      metalness: 0.15,
    });

    const buildBasinRim = (cx: number, accentHex: string, title: string, isRadar: boolean) => {
      const railT = 0.18;
      const railH = 0.14; // sits from consoleDeck top +0.07 up to +0.21 (recesses WATER_Y = 0.14!)
      const railCenterY = 0.07 + railH / 2;

      // Dark solid basin floor pad underneath water surface (flush on consoleDeck +0.07 -> top +0.125)
      const basinPad = new THREE.Mesh(
        new THREE.BoxGeometry(BASIN_SPAN + 0.06, 0.055, BASIN_SPAN + 0.06),
        basinFloorMat
      );
      basinPad.position.set(cx, 0.0975, 0);
      scene.add(basinPad);

      // 4 physical gunmetal bezel frame rails enclosing the ocean basin
      const northRail = new THREE.Mesh(
        new THREE.BoxGeometry(BASIN_SPAN + railT * 2, railH, railT),
        bezelRailMat
      );
      northRail.position.set(cx, railCenterY, -(BASIN_SPAN / 2 + railT / 2));
      northRail.receiveShadow = true;

      const southRail = new THREE.Mesh(
        new THREE.BoxGeometry(BASIN_SPAN + railT * 2, railH, railT),
        bezelRailMat
      );
      southRail.position.set(cx, railCenterY, BASIN_SPAN / 2 + railT / 2);
      southRail.receiveShadow = true;

      const westRail = new THREE.Mesh(
        new THREE.BoxGeometry(railT, railH, BASIN_SPAN),
        bezelRailMat
      );
      westRail.position.set(cx - (BASIN_SPAN / 2 + railT / 2), railCenterY, 0);
      westRail.receiveShadow = true;

      const eastRail = new THREE.Mesh(
        new THREE.BoxGeometry(railT, railH, BASIN_SPAN),
        bezelRailMat
      );
      eastRail.position.set(cx + (BASIN_SPAN / 2 + railT / 2), railCenterY, 0);
      eastRail.receiveShadow = true;

      scene.add(northRail, southRail, westRail, eastRail);

      // Accent LED trim strip seated directly ON TOP of front bezel rail (bottom Y = +0.21)
      const ledH = 0.036;
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(BASIN_SPAN + 0.24, ledH, 0.07),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      led.position.set(cx, 0.21 + ledH / 2, BASIN_SPAN / 2 + railT / 2);
      scene.add(led);

      // Ocean water surface with engraved 10x10 grid recessed inside bezel rails
      const waterTex = createOceanGridTexture(isRadar);
      const waterMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(BASIN_SPAN, BASIN_SPAN),
        new THREE.MeshStandardMaterial({
          map: waterTex,
          roughness: isRadar ? 0.22 : 0.18,
          metalness: 0.28,
        })
      );
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.set(cx, WATER_Y, 0);
      waterMesh.receiveShadow = true;
      scene.add(waterMesh);

      // Angled nameplate plaque mounted flush on consoleDeck (plinth bottom Y = +0.07, texture ONLY on top face)
      const plaqueBase = new THREE.Mesh(
        new THREE.BoxGeometry(3.88, 0.07, 0.58),
        plaqueEdgeMat
      );
      plaqueBase.position.set(cx, 0.07 + 0.035, -BASIN_SPAN / 2 - 0.52);
      plaqueBase.receiveShadow = true;
      scene.add(plaqueBase);

      const plaqueTex = createBasinTitleTexture(title, accentHex);
      const plaqueFaceMat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: 0.34,
        metalness: 0.18,
      });
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 0.05, 0.52),
        [
          plaqueEdgeMat,
          plaqueEdgeMat,
          plaqueFaceMat,
          plaqueEdgeMat,
          plaqueEdgeMat,
          plaqueEdgeMat,
        ]
      );
      plaque.position.set(cx, 0.145, -BASIN_SPAN / 2 - 0.52);
      plaque.rotation.x = 0.16;
      scene.add(plaque);

      return waterMesh;
    };

    const leftWater = buildBasinRim(LEFT_CENTER_X, '#38BDF8', 'HẠM ĐỘI CỦA BẠN', false);
    const rightWater = buildBasinRim(RIGHT_CENTER_X, '#F43F5E', 'RADAR MỤC TIÊU ĐỊCH', true);

    // Center tactical bridge divider seated flush on consoleDeck (+0.07)
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.26, BASIN_SPAN + 0.6),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.68 })
    );
    divider.position.set(0, 0.07 + 0.13, 0);
    divider.castShadow = true;
    scene.add(divider);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    fxGroupRef.current = fxGroup;

    // Targeting reticle on enemy radar
    const reticleGeo = new THREE.RingGeometry(CELL_SIZE * 0.26, CELL_SIZE * 0.44, 24);
    reticleGeo.rotateX(-Math.PI / 2);
    const reticle = new THREE.Mesh(
      reticleGeo,
      new THREE.MeshBasicMaterial({
        color: '#FB7185',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    reticle.visible = false;
    scene.add(reticle);
    reticleRef.current = reticle;

    // Pulsing last-shot reticle ring on the most recently targeted cell
    const lastShotRingGeo = new THREE.RingGeometry(CELL_SIZE * 0.34, CELL_SIZE * 0.46, 28);
    lastShotRingGeo.rotateX(-Math.PI / 2);
    const lastShotRing = new THREE.Mesh(
      lastShotRingGeo,
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    lastShotRing.visible = false;
    scene.add(lastShotRing);
    lastShotRingRef.current = lastShotRing;

    // Setup ship placement preview footprint on left basin
    const ghostFootprint = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#10B981',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ghostFootprint.rotation.x = -Math.PI / 2;
    ghostFootprint.visible = false;
    scene.add(ghostFootprint);
    ghostFootprintRef.current = ghostFootprint;

    // Raycasting on both ocean surfaces
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const pickBasinCell = (
      clientX: number,
      clientY: number
    ): { side: 'LEFT' | 'RIGHT'; r: number; c: number } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects([leftWater, rightWater], false);
      if (hits.length === 0) return null;
      const hit = hits[0];
      const isLeft = hit.object === leftWater;
      const cx = isLeft ? LEFT_CENTER_X : RIGHT_CENTER_X;
      const c = Math.floor((hit.point.x - (cx - BASIN_SPAN / 2)) / CELL_SIZE);
      const r = Math.floor((hit.point.z + BASIN_SPAN / 2) / CELL_SIZE);
      if (r < 0 || r >= BOARD_DIM || c < 0 || c >= BOARD_DIM) return null;
      return { side: isLeft ? 'LEFT' : 'RIGHT', r, c };
    };

    let downPos: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const v = viewRef.current;
      const hit = pickBasinCell(e.clientX, e.clientY);

      reticle.visible = false;
      ghostFootprint.visible = false;
      renderer.domElement.style.cursor = 'grab';

      if (!hit) return;

      const isPlayer = v.mySeat === 0 || v.mySeat === 1;
      const myReady = isPlayer ? v.ready[v.mySeat] : true;

      if (v.phase === 'SETUP' && isPlayer && !myReady && hit.side === 'LEFT') {
        const selId = selectedShipIdRef.current;
        const selShip = v.myFleet.find((s) => s.id === selId) ?? v.myFleet[0];
        if (selShip) {
          const valid = canPlaceShipClient(
            hit.r,
            hit.c,
            selShip.length,
            selShip.horizontal,
            v.myFleet,
            selShip.id
          );
          const spanX = selShip.horizontal ? selShip.length * CELL_SIZE : CELL_SIZE;
          const spanZ = selShip.horizontal ? CELL_SIZE : selShip.length * CELL_SIZE;
          const centerC = selShip.horizontal ? hit.c + (selShip.length - 1) / 2 : hit.c;
          const centerR = selShip.horizontal ? hit.r : hit.r + (selShip.length - 1) / 2;
          const worldX = LEFT_CENTER_X - BASIN_SPAN / 2 + (centerC + 0.5) * CELL_SIZE;
          const worldZ = -BASIN_SPAN / 2 + (centerR + 0.5) * CELL_SIZE;

          ghostFootprint.scale.set(spanX * 0.94, spanZ * 0.94, 1);
          ghostFootprint.position.set(worldX, WATER_Y + 0.025, worldZ);
          (ghostFootprint.material as THREE.MeshBasicMaterial).color.set(
            valid ? '#10B981' : '#EF4444'
          );
          ghostFootprint.visible = true;
          renderer.domElement.style.cursor = 'pointer';
        }
      } else if (
        v.phase === 'BATTLE' &&
        isPlayer &&
        v.turnSeat === v.mySeat &&
        hit.side === 'RIGHT'
      ) {
        const idx = hit.r * BOARD_DIM + hit.c;
        if (v.myShotsOnEnemy[idx] === 'EMPTY') {
          const { x, z } = cellToWorld(RIGHT_CENTER_X, hit.r, hit.c);
          reticle.position.set(x, WATER_Y + 0.03, z);
          reticle.visible = true;
          renderer.domElement.style.cursor = 'crosshair';
        }
      }
    };

    const handlePointerLeave = () => {
      reticle.visible = false;
      ghostFootprint.visible = false;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist >= 6) return; // < 6px drag-vs-click guard

      const hit = pickBasinCell(e.clientX, e.clientY);
      if (!hit) return;

      const v = viewRef.current;
      const isPlayer = v.mySeat === 0 || v.mySeat === 1;
      const myReady = isPlayer ? v.ready[v.mySeat] : true;

      if (v.phase === 'SETUP' && isPlayer && !myReady && hit.side === 'LEFT') {
        // If clicking directly onto another ship, select it; otherwise place selected ship at (r,c)
        const clickedShip = v.myFleet.find((ship) =>
          getShipCells(ship).some(([sr, sc]) => sr === hit.r && sc === hit.c)
        );
        if (clickedShip && clickedShip.id !== selectedShipIdRef.current) {
          onSelectShipRef.current(clickedShip.id);
        } else {
          onPlaceShipCellRef.current(hit.r, hit.c);
        }
      } else if (
        v.phase === 'BATTLE' &&
        isPlayer &&
        v.turnSeat === v.mySeat &&
        hit.side === 'RIGHT'
      ) {
        const idx = hit.r * BOARD_DIM + hit.c;
        if (v.myShotsOnEnemy[idx] === 'EMPTY') {
          reticle.visible = false;
          onFireCellRef.current(hit.r, hit.c);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver immediate render
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? Math.min(68, 45 / Math.pow(aspect, 0.55)) : 45;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      if (introActive) {
        const t = Math.min(1, (now - introStart) / 680);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartCam, defaultCam, eased);
        if (t >= 1) introActive = false;
      }

      controls.update();

      // Subtle animated ocean shimmer
      const tSec = now * 0.001;
      leftWater.position.y = WATER_Y + Math.sin(tSec * 1.4) * 0.007;
      rightWater.position.y = WATER_Y + Math.cos(tSec * 1.4) * 0.007;

      // Rotating 3D naval radar dish, open ocean swell, blinking telemetry LEDs & destroyer searchlights
      radarRotor.rotation.y = tSec * 1.15;
      openOcean.position.y = OCEAN_Y + Math.sin(tSec * 0.75) * 0.08;
      for (const sl of searchlightPivots) {
        sl.pivot.rotation.y = sl.baseYaw + Math.sin(tSec * 0.62 + sl.phase) * 0.55;
      }
      for (const led of blinkingLeds) {
        const on = Math.sin(tSec * 3.6 + led.phase) > -0.15;
        led.mat.color.set(on ? led.onHex : '#0F172A');
      }

      // Reticle pulse
      if (reticle.visible) {
        const pulse = 1 + Math.sin(tSec * 6.5) * 0.08;
        reticle.scale.set(pulse, pulse, 1);
      }

      // Pulsing last-shot marker ring
      if (lastShotRingRef.current && lastShotRingRef.current.visible) {
        const pulse = 1 + Math.sin(tSec * 5.2) * 0.1;
        lastShotRingRef.current.scale.set(pulse, 1, pulse);
        (lastShotRingRef.current.material as THREE.MeshBasicMaterial).opacity =
          0.62 + Math.sin(tSec * 5.2) * 0.28;
      }

      // Flickering crimson flames on HIT cells
      for (const fp of flamePivotsRef.current) {
        const flick = 0.85 + Math.sin(tSec * 12 + fp.phase) * 0.22;
        fp.mesh.scale.set(0.92 + Math.cos(tSec * 9 + fp.phase) * 0.1, flick, 0.92);
        fp.mesh.position.y = fp.baseY + (flick - 1) * 0.09;
      }

      // Arcing shell animations
      for (let i = shellsRef.current.length - 1; i >= 0; i--) {
        const sh = shellsRef.current[i];
        const t = (now - sh.startTime) / sh.duration;
        if (t >= 1) {
          fxGroup.remove(sh.mesh);
          sh.mesh.geometry.dispose();
          (sh.mesh.material as THREE.Material).dispose();

          // Spawn impact shockwave ring
          const ringGeo = new THREE.RingGeometry(0.1, 0.24, 24);
          ringGeo.rotateX(-Math.PI / 2);
          const ringMat = new THREE.MeshBasicMaterial({
            color: sh.hit ? '#FB923C' : '#E0F2FE',
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
          });
          const ringMesh = new THREE.Mesh(ringGeo, ringMat);
          ringMesh.position.set(sh.end.x, WATER_Y + 0.04, sh.end.z);
          fxGroup.add(ringMesh);
          shockwavesRef.current.push({
            mesh: ringMesh,
            startTime: now,
            duration: 560,
            maxScale: sh.hit ? 3.2 : 2.3,
          });

          shellsRef.current.splice(i, 1);
        } else {
          const p = new THREE.Vector3().lerpVectors(sh.start, sh.end, t);
          p.y += Math.sin(t * Math.PI) * 3.1; // High naval artillery arc
          sh.mesh.position.copy(p);
        }
      }

      // Impact shockwaves
      for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
        const sw = shockwavesRef.current[i];
        const t = (now - sw.startTime) / sw.duration;
        if (t >= 1) {
          fxGroup.remove(sw.mesh);
          sw.mesh.geometry.dispose();
          (sw.mesh.material as THREE.Material).dispose();
          shockwavesRef.current.splice(i, 1);
        } else {
          const sc = 0.7 + (1 - Math.pow(1 - t, 2)) * sw.maxScale;
          sw.mesh.scale.set(sc, sc, sc);
          (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelIntro);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      if (impactTimerRef.current !== null) {
        window.clearTimeout(impactTimerRef.current);
        impactTimerRef.current = null;
      }
      flamePivotsRef.current = [];
      shellsRef.current = [];
      shockwavesRef.current = [];
      pendingRevealRef.current = null;
      dynamicGroupRef.current = null;
      fxGroupRef.current = null;
      reticleRef.current = null;
      lastShotRingRef.current = null;
      ghostFootprintRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  // Rebuild ships & hit/miss markers whenever game state, selected ship, or impact reveal updates
  useEffect(() => {
    const dynGroup = dynamicGroupRef.current;
    const fxGroup = fxGroupRef.current;
    if (!dynGroup || !fxGroup) return;

    // Launch arcing neutral amber shell and hold back newest shot result + newly sunk ship for 380ms
    const isNewShot = view.moveCount > prevMoveCountRef.current && view.lastShot !== null;
    if (isNewShot && view.lastShot) {
      const ls = view.lastShot;
      const hiddenEnemyShipIds = new Set<string>();
      for (const s of view.enemyVisibleShips) {
        if (!prevVisibleEnemyIdsRef.current.has(s.id)) {
          hiddenEnemyShipIds.add(s.id);
        }
      }
      pendingRevealRef.current = {
        moveCount: view.moveCount,
        shot: ls,
        hiddenEnemyShipIds,
      };
      prevMoveCountRef.current = view.moveCount;

      const isMyShot = ls.shooter === view.mySeat || (view.mySeat === -1 && ls.shooter === 0);
      const fromX = isMyShot ? LEFT_CENTER_X : RIGHT_CENTER_X;
      const targetBasinX = isMyShot ? RIGHT_CENTER_X : LEFT_CENTER_X;
      const targetPos = cellToWorld(targetBasinX, ls.r, ls.c);

      // Neutral glowing amber shell so trajectory does not spoil HIT vs MISS before impact
      const shellMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.115, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#FBBF24' })
      );
      const start = new THREE.Vector3(fromX, WATER_Y + 0.45, 0);
      const end = new THREE.Vector3(targetPos.x, WATER_Y + 0.12, targetPos.z);
      shellMesh.position.copy(start);
      fxGroup.add(shellMesh);

      shellsRef.current.push({
        mesh: shellMesh,
        start,
        end,
        startTime: performance.now(),
        duration: 380,
        hit: ls.hit,
      });

      if (impactTimerRef.current !== null) {
        window.clearTimeout(impactTimerRef.current);
      }
      const targetMoveCount = view.moveCount;
      impactTimerRef.current = window.setTimeout(() => {
        impactTimerRef.current = null;
        if (pendingRevealRef.current?.moveCount === targetMoveCount) {
          pendingRevealRef.current = null;
          setImpactRevealTick((n) => n + 1);
        }
      }, 380);
    } else if (view.moveCount < prevMoveCountRef.current) {
      pendingRevealRef.current = null;
      prevMoveCountRef.current = view.moveCount;
      prevVisibleEnemyIdsRef.current = new Set(view.enemyVisibleShips.map((s) => s.id));
      if (impactTimerRef.current !== null) {
        window.clearTimeout(impactTimerRef.current);
        impactTimerRef.current = null;
      }
    }

    const activePending =
      pendingRevealRef.current && pendingRevealRef.current.moveCount === view.moveCount
        ? pendingRevealRef.current
        : null;

    if (!activePending) {
      prevVisibleEnemyIdsRef.current = new Set(view.enemyVisibleShips.map((s) => s.id));
    }

    // Clean previous dynamic children
    while (dynGroup.children.length > 0) {
      const child = dynGroup.children[0];
      dynGroup.remove(child);
      disposeSceneResources(child);
    }
    flamePivotsRef.current = [];

    const addShipToBasin = (
      ship: BattleshipShip,
      basinCenterX: number,
      isEnemy: boolean,
      isSelected: boolean
    ) => {
      const mesh = buildWarshipMesh(ship, isEnemy && ship.sunk, isSelected);
      const centerC = ship.horizontal ? ship.c + (ship.length - 1) / 2 : ship.c;
      const centerR = ship.horizontal ? ship.r : ship.r + (ship.length - 1) / 2;
      const worldX = basinCenterX - BASIN_SPAN / 2 + (centerC + 0.5) * CELL_SIZE;
      const worldZ = -BASIN_SPAN / 2 + (centerR + 0.5) * CELL_SIZE;
      mesh.position.set(worldX, WATER_Y + (ship.sunk ? -0.04 : 0.01), worldZ);
      dynGroup.add(mesh);

      if (isSelected && view.phase === 'SETUP') {
        const selW = (ship.horizontal ? ship.length : 1) * CELL_SIZE;
        const selH = (ship.horizontal ? 1 : ship.length) * CELL_SIZE;
        const border = new THREE.Mesh(
          new THREE.PlaneGeometry(selW * 0.98, selH * 0.98),
          new THREE.MeshBasicMaterial({
            color: '#38BDF8',
            transparent: true,
            opacity: 0.25,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        border.rotation.x = -Math.PI / 2;
        border.position.set(worldX, WATER_Y + 0.018, worldZ);
        dynGroup.add(border);
      }
    };

    // Left basin: My Fleet
    for (const ship of view.myFleet) {
      addShipToBasin(ship, LEFT_CENTER_X, false, ship.id === selectedShipId);
    }

    // Right basin: Enemy Visible Ships (hold back newly sunk ship during 380ms shell flight)
    for (const ship of view.enemyVisibleShips) {
      if (activePending?.hiddenEnemyShipIds.has(ship.id)) continue;
      addShipToBasin(ship, RIGHT_CENTER_X, true, false);
    }

    const pendingShotIsMyShot = activePending
      ? activePending.shot.shooter === view.mySeat ||
        (view.mySeat === -1 && activePending.shot.shooter === 0)
      : false;
    const pendingCellIdx = activePending
      ? activePending.shot.r * BOARD_DIM + activePending.shot.c
      : -1;

    // Render shots onto both basins (skip newest shot cell while shell is still in flight)
    const renderShots = (shots: ShotCell[], basinCenterX: number, skipIdx: number) => {
      for (let i = 0; i < shots.length; i++) {
        if (i === skipIdx) continue;
        const cell = shots[i];
        if (cell === 'EMPTY') continue;
        const r = Math.floor(i / BOARD_DIM);
        const c = i % BOARD_DIM;
        const { x, z } = cellToWorld(basinCenterX, r, c);

        if (cell === 'MISS') {
          // Frothy white splash ring + center water buoy
          const ringGeo = new THREE.RingGeometry(0.08, 0.19, 20);
          ringGeo.rotateX(-Math.PI / 2);
          const ring = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({
              color: '#E0F2FE',
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
            })
          );
          ring.position.set(x, WATER_Y + 0.02, z);
          dynGroup.add(ring);

          const peg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.07, 0.08, 12),
            new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.3 })
          );
          peg.position.set(x, WATER_Y + 0.04, z);
          dynGroup.add(peg);
        } else if (cell === 'HIT') {
          // Scorched red impact disc + flickering crimson flame + rising smoke puff
          const disc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.21, 0.04, 16),
            new THREE.MeshStandardMaterial({
              color: '#991B1B',
              emissive: '#EF4444',
              emissiveIntensity: 0.65,
              roughness: 0.5,
            })
          );
          disc.position.set(x, WATER_Y + 0.24, z);
          dynGroup.add(disc);

          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.13, 0.42, 8),
            new THREE.MeshBasicMaterial({
              color: '#F97316',
              transparent: true,
              opacity: 0.92,
            })
          );
          const baseY = WATER_Y + 0.44;
          flame.position.set(x, baseY, z);
          dynGroup.add(flame);
          flamePivotsRef.current.push({ mesh: flame, phase: i * 1.17, baseY });

          const smoke = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.11, 0),
            new THREE.MeshStandardMaterial({
              color: '#334155',
              roughness: 0.95,
              transparent: true,
              opacity: 0.65,
            })
          );
          smoke.position.set(x + 0.04, WATER_Y + 0.72, z - 0.03);
          dynGroup.add(smoke);
        }
      }
    };

    renderShots(view.enemyShotsOnMe, LEFT_CENTER_X, activePending && !pendingShotIsMyShot ? pendingCellIdx : -1);
    renderShots(view.myShotsOnEnemy, RIGHT_CENTER_X, activePending && pendingShotIsMyShot ? pendingCellIdx : -1);

    // Position pulsing lastShot reticle ring once impact is revealed
    const lastShotRing = lastShotRingRef.current;
    if (lastShotRing) {
      if (view.lastShot && !activePending) {
        const ls = view.lastShot;
        const isMyShot = ls.shooter === view.mySeat || (view.mySeat === -1 && ls.shooter === 0);
        const targetBasinX = isMyShot ? RIGHT_CENTER_X : LEFT_CENTER_X;
        const { x, z } = cellToWorld(targetBasinX, ls.r, ls.c);
        lastShotRing.position.set(x, WATER_Y + 0.034, z);
        (lastShotRing.material as THREE.MeshBasicMaterial).color.set(
          ls.hit ? '#FB923C' : '#38BDF8'
        );
        lastShotRing.visible = true;
      } else {
        lastShotRing.visible = false;
      }
    }
  }, [view, selectedShipId, impactRevealTick]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
}

export function BattleshipView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const view = useMemo(
    () => normalizeViewState(room.gameState, myPlayerId),
    [room.gameState, myPlayerId]
  );

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [mobileBoardTab, setMobileBoardTab] = useState<'enemy' | 'mine'>('mine');
  const [selectedShipId, setSelectedShipId] = useState<string>('carrier');
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(null);
  const [shellInFlightMove, setShellInFlightMove] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);

  const prevMoveRef = useRef<number>(view?.moveCount ?? 0);
  const prevWinnerRef = useRef<number | null>(view?.winnerSeat ?? null);
  const errorTimerRef = useRef<number | null>(null);
  const sfxTimersRef = useRef<number[]>([]);

  const handleWebglError = useCallback(() => {
    setViewMode('2d');
  }, []);

  const showError = useCallback((msg: string) => {
    setErrorMsg(msg);
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    errorTimerRef.current = window.setTimeout(() => {
      setErrorMsg(null);
      errorTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
      for (const id of sfxTimersRef.current) window.clearTimeout(id);
      sfxTimersRef.current = [];
    };
  }, []);

  // Auto-switch mobile 2D tab when phase transitions to BATTLE
  useEffect(() => {
    if (!view) return;
    if (view.phase === 'SETUP') setMobileBoardTab('mine');
    else if (view.phase === 'BATTLE') {
      setMobileBoardTab('enemy');
      setHoveredCell(null);
    }
  }, [view?.phase]);

  useEffect(() => {
    if (!view) return;
    const shotFired = view.moveCount > prevMoveRef.current;
    const winnerJustSet = view.winnerSeat !== null && prevWinnerRef.current === null;

    if (shotFired && view.lastShot) {
      const isHit = view.lastShot.hit || Boolean(view.lastShot.sunkShipName);
      const impactDelay = viewMode === '3d' ? 380 : 0;
      const moveSnap = view.moveCount;

      if (impactDelay > 0) {
        setShellInFlightMove(moveSnap);
        const timerId = window.setTimeout(() => {
          setShellInFlightMove((curr) => (curr === moveSnap ? null : curr));
          if (isHit) playExplosionSfx();
          else playSplashSfx();
        }, impactDelay);
        sfxTimersRef.current.push(timerId);
      } else {
        if (isHit) playExplosionSfx();
        else playSplashSfx();
      }
    }

    if (winnerJustSet) {
      const winnerSeat = view.winnerSeat;
      const fireOutcome = () => {
        if (mySeatIndex >= 0 && winnerSeat === mySeatIndex) {
          playWinSfx();
        } else if (winnerSeat !== -1) {
          playLoseSfx();
        }
      };
      if (shotFired && viewMode === '3d') {
        const winTimer = window.setTimeout(fireOutcome, 520);
        sfxTimersRef.current.push(winTimer);
      } else {
        fireOutcome();
      }
    }

    prevMoveRef.current = view.moveCount;
    prevWinnerRef.current = view.winnerSeat;
  }, [view?.moveCount, view?.lastShot, view?.winnerSeat, viewMode, mySeatIndex]);

  const dispatchAction = useCallback(
    async (action: Record<string, unknown>): Promise<boolean> => {
      const err = await onAction(action);
      if (err) {
        showError(err);
        return false;
      }
      return true;
    },
    [onAction, showError]
  );

  if (!view) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-xs text-slate-300 shadow-xl">
        Đang khởi tạo chiến trường Hải Chiến...
      </div>
    );
  }

  const isPlayer = mySeatIndex === 0 || mySeatIndex === 1;
  const myReady = isPlayer ? view.ready[mySeatIndex] : true;
  const isSetupEditable = view.phase === 'SETUP' && isPlayer && !myReady;
  const isMyBattleTurn = view.phase === 'BATTLE' && isPlayer && view.turnSeat === mySeatIndex;
  const isGameOver = view.phase === 'GAME_OVER' && view.winnerSeat !== null;

  const activeSelectedShip =
    view.myFleet.find((s) => s.id === selectedShipId) ?? view.myFleet[0] ?? null;

  const handleRotateSelected = () => {
    if (!isSetupEditable || !activeSelectedShip) return;
    const nextHoriz = !activeSelectedShip.horizontal;
    // Clamp coordinates gently if rotating near the edge
    const clampedR = nextHoriz
      ? activeSelectedShip.r
      : Math.min(activeSelectedShip.r, BOARD_DIM - activeSelectedShip.length);
    const clampedC = nextHoriz
      ? Math.min(activeSelectedShip.c, BOARD_DIM - activeSelectedShip.length)
      : activeSelectedShip.c;

    void dispatchAction({
      type: 'PLACE_SHIP',
      shipId: activeSelectedShip.id,
      r: clampedR,
      c: clampedC,
      horizontal: nextHoriz,
    }).then((ok) => {
      if (ok) playMoveSfx();
    });
  };

  const handlePlaceAtCell = (r: number, c: number) => {
    if (!isSetupEditable || !activeSelectedShip) return;
    const clampedR = activeSelectedShip.horizontal
      ? r
      : Math.min(r, BOARD_DIM - activeSelectedShip.length);
    const clampedC = activeSelectedShip.horizontal
      ? Math.min(c, BOARD_DIM - activeSelectedShip.length)
      : c;
    void dispatchAction({
      type: 'PLACE_SHIP',
      shipId: activeSelectedShip.id,
      r: clampedR,
      c: clampedC,
      horizontal: activeSelectedShip.horizontal,
    }).then((ok) => {
      if (ok) playMoveSfx();
    });
  };

  const handleFireAtCell = (r: number, c: number) => {
    if (!isMyBattleTurn) return;
    void dispatchAction({ type: 'FIRE', r, c });
  };

  const seat0Name = room.seats[0]?.name ?? 'Chỉ huy 1';
  const seat1Name = room.seats[1]?.name ?? 'Chỉ huy 2';
  const winnerName =
    view.winnerSeat === 0 ? seat0Name : view.winnerSeat === 1 ? seat1Name : null;

  // Build quick lookup maps (with segment index) for continuous 2D naval hull rendering
  const myShipCellMap = useMemo(() => {
    const map = new Map<number, { ship: BattleshipShip; segIndex: number }>();
    for (const s of view.myFleet) {
      const cells = getShipCells(s);
      cells.forEach(([sr, sc], segIndex) => {
        map.set(sr * BOARD_DIM + sc, { ship: s, segIndex });
      });
    }
    return map;
  }, [view.myFleet]);

  const enemyVisibleCellMap = useMemo(() => {
    const map = new Map<number, { ship: BattleshipShip; segIndex: number }>();
    for (const s of view.enemyVisibleShips) {
      const cells = getShipCells(s);
      cells.forEach(([sr, sc], segIndex) => {
        map.set(sr * BOARD_DIM + sc, { ship: s, segIndex });
      });
    }
    return map;
  }, [view.enemyVisibleShips]);

  // Multi-cell green/red hover placement preview during SETUP
  const setupPreview = useMemo(() => {
    if (!isSetupEditable || !activeSelectedShip || !hoveredCell) {
      return { cells: new Set<number>(), valid: false };
    }
    const { r, c } = hoveredCell;
    const valid = canPlaceShipClient(
      r,
      c,
      activeSelectedShip.length,
      activeSelectedShip.horizontal,
      view.myFleet,
      activeSelectedShip.id
    );
    const cells = new Set<number>();
    for (let i = 0; i < activeSelectedShip.length; i++) {
      const cr = activeSelectedShip.horizontal ? r : r + i;
      const cc = activeSelectedShip.horizontal ? c + i : c;
      if (cr >= 0 && cr < BOARD_DIM && cc >= 0 && cc < BOARD_DIM) {
        cells.add(cr * BOARD_DIM + cc);
      }
    }
    return { cells, valid };
  }, [isSetupEditable, activeSelectedShip, hoveredCell, view.myFleet]);

  const lastShotLabel = useMemo(() => {
    if (!view.lastShot) return null;
    if (viewMode === '3d' && shellInFlightMove === view.moveCount) return null;
    const coord = `${COLS[view.lastShot.c]}${view.lastShot.r + 1}`;
    const shooterIsMe = view.lastShot.shooter === mySeatIndex;
    const prefix = shooterIsMe ? 'Bạn' : 'Địch';
    if (view.lastShot.sunkShipName) {
      return `${prefix} bắn ${coord}: ĐÁNH CHÌM ${view.lastShot.sunkShipName.toUpperCase()}!`;
    }
    return view.lastShot.hit
      ? `${prefix} bắn ${coord}: TRÚNG MỤC TIÊU!`
      : `${prefix} bắn ${coord}: Trượt xuống biển.`;
  }, [view.lastShot, view.moveCount, viewMode, shellInFlightMove, mySeatIndex]);

  const render2DGrid = (kind: 'mine' | 'enemy') => {
    const isMine = kind === 'mine';
    const shots = isMine ? view.enemyShotsOnMe : view.myShotsOnEnemy;
    const shipMap = isMine ? myShipCellMap : enemyVisibleCellMap;
    const interactive = isMine ? isSetupEditable : isMyBattleTurn;
    const lastShotIsMyShot = view.lastShot
      ? view.lastShot.shooter === mySeatIndex ||
        (mySeatIndex === -1 && view.lastShot.shooter === 0)
      : false;

    return (
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex w-full max-w-[272px] items-center justify-between text-[11px] font-bold tracking-wide text-slate-200">
          <span className="flex items-center gap-1.5">
            {isMine ? (
              <Shield className="h-3.5 w-3.5 text-sky-400" />
            ) : (
              <Crosshair className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span>{isMine ? 'HẠM ĐỘI CỦA BẠN' : 'RADAR MỤC TIÊU ĐỊCH'}</span>
          </span>
          <span className="font-mono text-slate-400">
            {isMine ? `${view.myRemainingShips}/5` : `${view.enemyRemainingShips}/5`}
          </span>
        </div>

        <div
          className="w-full max-w-[272px] rounded-xl border border-sky-500/30 bg-[#082035] p-1.5 shadow-xl"
          onMouseLeave={() => {
            if (isMine) setHoveredCell(null);
          }}
        >
          {/* Column headers A-J */}
          <div className="mb-0.5 grid grid-cols-[16px_repeat(10,minmax(0,1fr))] gap-[2px] text-center font-mono text-[9px] font-bold text-sky-300/75">
            <span />
            {COLS.map((col) => (
              <span key={col}>{col}</span>
            ))}
          </div>

          <div className="flex flex-col gap-[2px]">
            {Array.from({ length: BOARD_DIM }).map((_, r) => (
              <div
                key={`row-${r}`}
                className="grid grid-cols-[16px_repeat(10,minmax(0,1fr))] items-center gap-[2px]"
              >
                <span className="text-center font-mono text-[9px] font-bold text-sky-300/75">
                  {r + 1}
                </span>
                {Array.from({ length: BOARD_DIM }).map((__, c) => {
                  const idx = r * BOARD_DIM + c;
                  const shot = shots[idx];
                  const shipEntry = shipMap.get(idx);
                  const ship = shipEntry?.ship;
                  const segIndex = shipEntry?.segIndex ?? -1;
                  const isSelectedCell =
                    isMine && isSetupEditable && ship?.id === activeSelectedShip?.id;
                  const isPreviewCell = isMine && isSetupEditable && setupPreview.cells.has(idx);
                  const isLastShotCell = Boolean(
                    view.lastShot &&
                      view.lastShot.r === r &&
                      view.lastShot.c === c &&
                      (isMine ? !lastShotIsMyShot : lastShotIsMyShot)
                  );
                  const canClick =
                    (isMine && isSetupEditable) || (!isMine && isMyBattleTurn && shot === 'EMPTY');

                  // Continuous naval hull geometry across grid cells (bow/stern rounded caps + gapless body)
                  let hullPosClass = '';
                  if (ship) {
                    const isFirst = segIndex === 0;
                    const isLast = segIndex === ship.length - 1;
                    if (ship.horizontal) {
                      hullPosClass = [
                        'inset-y-[14%]',
                        isFirst ? 'left-[10%] rounded-l-full' : '-left-[3px]',
                        isLast ? 'right-[8%] rounded-r-full' : '-right-[3px]',
                      ].join(' ');
                    } else {
                      hullPosClass = [
                        'inset-x-[14%]',
                        isFirst ? 'top-[10%] rounded-t-full' : '-top-[3px]',
                        isLast ? 'bottom-[8%] rounded-b-full' : '-bottom-[3px]',
                      ].join(' ');
                    }
                  }

                  return (
                    <button
                      key={`c-${idx}`}
                      type="button"
                      disabled={!canClick}
                      onMouseEnter={() => {
                        if (isMine && isSetupEditable) setHoveredCell({ r, c });
                      }}
                      onClick={() => {
                        if (isMine && isSetupEditable) {
                          if (ship && ship.id !== activeSelectedShip?.id) {
                            setSelectedShipId(ship.id);
                          } else {
                            handlePlaceAtCell(r, c);
                          }
                        } else if (!isMine && isMyBattleTurn && shot === 'EMPTY') {
                          handleFireAtCell(r, c);
                        }
                      }}
                      aria-label={`${isMine ? 'Hạm đội' : 'Radar'} ${COLS[c]}${r + 1}`}
                      className={`relative aspect-square w-full overflow-visible rounded-[3px] border transition ${
                        isMine
                          ? 'border-sky-400/20 bg-sky-950/60'
                          : 'border-cyan-400/20 bg-[#061D2C]'
                      } ${
                        isLastShotCell
                          ? view.lastShot?.hit
                            ? 'ring-1 ring-orange-400/90'
                            : 'ring-1 ring-sky-300/90'
                          : ''
                      } ${
                        canClick
                          ? interactive && !isMine
                            ? 'cursor-crosshair hover:border-rose-400 hover:bg-rose-500/25'
                            : 'cursor-pointer hover:border-sky-300/70'
                          : 'cursor-default'
                      }`}
                    >
                      {/* Connected continuous naval hull */}
                      {ship && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute z-[1] ${hullPosClass} ${
                            ship.sunk
                              ? 'bg-gradient-to-br from-rose-900 via-rose-950 to-red-950 ring-1 ring-rose-500/60'
                              : isSelectedCell
                              ? 'bg-gradient-to-br from-sky-300 via-sky-500 to-sky-700 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                              : 'bg-gradient-to-br from-slate-300 via-slate-500 to-slate-700 shadow-inner'
                          }`}
                        >
                          {segIndex === Math.floor(ship.length / 2) && (
                            <span
                              className={`absolute inset-0 m-auto h-1.5 w-1.5 rounded-full ${
                                ship.sunk ? 'bg-rose-400/50' : 'bg-slate-900/55'
                              }`}
                            />
                          )}
                        </span>
                      )}

                      {/* Multi-cell SETUP hover placement preview (green valid / red blocked) */}
                      {isPreviewCell && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 z-[5] rounded-[2px] border ${
                            setupPreview.valid
                              ? 'border-emerald-300 bg-emerald-400/45'
                              : 'border-rose-400 bg-rose-500/50'
                          }`}
                        />
                      )}

                      {/* Expanding sonar ring highlighting the latest shot */}
                      {isLastShotCell && (
                        <span
                          key={`sonar-${view.moveCount}`}
                          aria-hidden="true"
                          className={`pointer-events-none absolute -inset-[2px] z-20 rounded-full border-2 animate-fg-sonar ${
                            view.lastShot?.hit
                              ? 'border-orange-400 bg-orange-500/25'
                              : 'border-sky-300 bg-sky-400/20'
                          }`}
                        />
                      )}

                      {shot === 'MISS' && (
                        <span className="pointer-events-none absolute inset-0 z-10 m-auto h-2 w-2 rounded-full bg-sky-100/90 shadow" />
                      )}
                      {shot === 'HIT' && (
                        <span className="pointer-events-none absolute inset-0 z-10 m-auto flex items-center justify-center">
                          <span className="h-3 w-3 rounded-full bg-gradient-to-tr from-rose-600 via-orange-500 to-amber-300 shadow-[0_0_8px_rgba(249,115,22,0.85)]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {/* SINGLE COMPACT TOP HUD BAR */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
        {/* Left: Status + Alive Fleet Counts */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/82 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            {view.phase === 'SETUP' ? (
              <>
                <Anchor className="h-3.5 w-3.5 text-sky-400" />
                {myReady ? (
                  <span className="text-amber-300">Chờ đối thủ dàn trận...</span>
                ) : (
                  <span className="text-sky-200">Dàn trận 5 chiến hạm</span>
                )}
              </>
            ) : isGameOver ? (
              <>
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-300">{winnerName} thắng</span>
              </>
            ) : isMyBattleTurn ? (
              <>
                <Crosshair className="h-3.5 w-3.5 text-rose-400" />
                <span className="text-emerald-300">Lượt bạn khai hỏa</span>
              </>
            ) : (
              <>
                <Shield className="h-3.5 w-3.5 text-sky-300" />
                <span className="text-slate-200">
                  Lượt {view.turnSeat === 0 ? seat0Name : seat1Name}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/82 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 backdrop-blur-md">
            <span className="flex items-center gap-1 text-sky-300" title="Chiến hạm còn lại của bạn">
              <Shield className="h-3 w-3" />
              <strong>{view.myRemainingShips}/5</strong>
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1 text-rose-300" title="Chiến hạm địch còn lại">
              <Crosshair className="h-3 w-3" />
              <strong>{view.enemyRemainingShips}/5</strong>
            </span>
          </div>
        </div>

        {/* Right: Phase Actions + Camera Reset + 3D/2D Toggle */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {isSetupEditable && (
            <>
              <button
                type="button"
                onClick={() =>
                  void dispatchAction({ type: 'RANDOMIZE_FLEET' }).then((ok) => {
                    if (ok) playMoveSfx();
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/20 px-2.5 py-1.5 text-xs font-semibold text-sky-100 backdrop-blur-md transition hover:bg-sky-500/35 cursor-pointer"
                title="Xếp đội hình ngẫu nhiên"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ngẫu nhiên</span>
              </button>
              <button
                type="button"
                onClick={handleRotateSelected}
                className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-slate-100 backdrop-blur-md transition hover:bg-white/15 cursor-pointer"
                title="Xoay hướng tàu đang chọn"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>Xoay</span>
              </button>
              <button
                type="button"
                onClick={() => void dispatchAction({ type: 'READY_FLEET' })}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/50 bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Sẵn sàng</span>
              </button>
            </>
          )}

          {view.phase === 'BATTLE' && isPlayer && (
            <button
              type="button"
              onClick={() => void dispatchAction({ type: 'RESIGN' })}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-200 backdrop-blur-md transition hover:bg-rose-500/30 cursor-pointer"
              title="Rút lui"
            >
              <Flag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Xin thua</span>
            </button>
          )}

          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => setResetTrigger((v) => v + 1)}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-slate-950/82 p-1.5 text-slate-200 backdrop-blur-md transition hover:bg-white/15 hover:text-white cursor-pointer"
              title="Đặt lại góc nhìn 3D"
              aria-label="Đặt lại góc nhìn 3D"
            >
              <Compass className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center rounded-xl border border-white/15 bg-slate-950/82 p-0.5 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span>2D</span>
            </button>
          </div>
        </div>
      </div>

      {/* MAIN VIEWPORT: 3D DUAL OCEAN BASINS OR 2D TACTICAL RADAR */}
      {viewMode === '3d' ? (
        <Battleship3DCanvas
          view={view}
          selectedShipId={activeSelectedShip?.id ?? null}
          onSelectShip={setSelectedShipId}
          onPlaceShipCell={handlePlaceAtCell}
          onFireCell={handleFireAtCell}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#0A1627] px-3 pb-14 pt-16 sm:pt-14">
          {/* Mobile-only compact board switcher so 360px/390px fits 10x10 cleanly */}
          <div className="flex items-center rounded-xl border border-white/15 bg-slate-950/80 p-0.5 sm:hidden">
            <button
              type="button"
              onClick={() => setMobileBoardTab('mine')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                mobileBoardTab === 'mine' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Hạm đội ({view.myRemainingShips}/5)
            </button>
            <button
              type="button"
              onClick={() => setMobileBoardTab('enemy')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                mobileBoardTab === 'enemy' ? 'bg-rose-500 text-white' : 'text-slate-300'
              }`}
            >
              Radar địch ({view.enemyRemainingShips}/5)
            </button>
          </div>

          <div className="grid w-full max-w-2xl grid-cols-1 items-center justify-items-center gap-4 sm:grid-cols-2">
            <div className={mobileBoardTab === 'mine' ? 'block w-full' : 'hidden w-full sm:block'}>
              {render2DGrid('mine')}
            </div>
            <div className={mobileBoardTab === 'enemy' ? 'block w-full' : 'hidden w-full sm:block'}>
              {render2DGrid('enemy')}
            </div>
          </div>
        </div>
      )}

      {/* SETUP BOTTOM SHIP SELECTOR STRIP */}
      {isSetupEditable && (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex justify-center">
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-white/15 bg-slate-950/85 px-2 py-1.5 backdrop-blur-md">
            {view.myFleet.map((ship) => {
              const active = ship.id === activeSelectedShip?.id;
              return (
                <button
                  key={ship.id}
                  type="button"
                  onClick={() => setSelectedShipId(ship.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-white/5 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <span>{ship.name}</span>
                  <span
                    className={`rounded px-1 font-mono text-[10px] ${
                      active ? 'bg-slate-950/20 text-slate-950' : 'bg-white/10 text-sky-300'
                    }`}
                  >
                    {ship.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BATTLE LAST SHOT CALLOUT PILL */}
      {view.phase === 'BATTLE' && lastShotLabel && !errorMsg && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
          <div
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md ${
              view.lastShot?.hit
                ? 'border-orange-400/50 bg-orange-950/85 text-orange-100'
                : 'border-sky-400/35 bg-slate-950/85 text-sky-100'
            }`}
          >
            {lastShotLabel}
          </div>
        </div>
      )}

      {/* ERROR TOAST */}
      {errorMsg && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-950/92 px-3.5 py-2 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur-md">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* VICTORY OVERLAY */}
      {isGameOver && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-slate-950/92 p-4 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <Trophy className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <div className="text-sm font-bold text-amber-300">{winnerName} toàn thắng!</div>
                <div className="text-xs text-slate-300">{view.winReason}</div>
              </div>
            </div>
            <Button size="sm" variant="primary" onClick={() => void onRematch()}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Chơi lại</span>
            </Button>
          </div>
        </div>
      )}

      <VictoryCelebration active={mySeatIndex >= 0 && view.winnerSeat === mySeatIndex} />
    </div>
  );
}
