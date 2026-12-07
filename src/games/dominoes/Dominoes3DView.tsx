import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Compass,
  Hand,
  Layers,
  SkipForward,
  Trophy,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  canTilePlayOnSide,
  getPlayableDominoMoves,
  type DominoTile,
  type DominoesViewState,
  type PlacedDomino,
} from '@shared/games/dominoes';
import { playDiceSfx, playLoseSfx, playMoveSfx, playStoneSnapSfx, playWinSfx } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createBadgeTexture,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';
import {
  createEncausticTileTexture,
  createHoiAnLantern,
  createSeatProp,
  createSkyDomeMesh,
  createTableUnderframe,
} from '../sceneryBuilders';

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[0.5, 0.5]],
  2: [
    [0.25, 0.25],
    [0.75, 0.75],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  5: [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.5, 0.5],
    [0.25, 0.75],
    [0.75, 0.75],
  ],
  6: [
    [0.25, 0.22],
    [0.75, 0.22],
    [0.25, 0.5],
    [0.75, 0.5],
    [0.25, 0.78],
    [0.75, 0.78],
  ],
};

function createDominoTopTexture(leftPip: number, rightPip: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Warm ivory face
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle recessed border
  ctx.strokeStyle = 'rgba(120, 113, 108, 0.32)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  // Center divider groove
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 22);
  ctx.lineTo(256, 234);
  ctx.stroke();

  const drawHalf = (pipCount: number, offsetX: number) => {
    const coords = PIP_POSITIONS[pipCount] ?? [];
    for (const [nx, ny] of coords) {
      const px = offsetX + 26 + nx * 204;
      const py = 24 + ny * 208;
      // Subtle recessed rim
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, 21, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(px + 4, py + 4, 2, px, py, 18);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(0.55, '#0F172A');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawHalf(leftPip, 0);
  drawHalf(rightPip, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createPadTexture(label: string, valueText: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 144, 24);
  ctx.fill();

  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#ECFDF5';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 56);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '800 30px ui-monospace, monospace';
  ctx.fillText(valueText, 128, 108);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ChainNode {
  x: number;
  z: number;
  rotY: number;
  isDouble: boolean;
}

interface PadAnchor {
  x: number;
  z: number;
  rotY: number;
}

/**
 * Computes a rock-solid anchored layout for up to 28 dominoes:
 * - Anchor tile stays fixed at (0, 0) for the entire round.
 * - Left wing walks outward from anchorIdx - 1 down to 0 (wrapping north -Z if long).
 * - Right wing walks outward from anchorIdx + 1 up to len - 1 (wrapping south +Z if long).
 * - Uses exact per-tile half-extents (isDouble ? 0.34 : 0.74) so doubles sit flush with zero air gaps,
 *   and playing on LEFT never shifts or flips already-placed tiles.
 */
function computeAnchoredChainLayout(
  chain: PlacedDomino[],
  anchorTileId: string | null
): {
  nodes: ChainNode[];
  leftPad: PadAnchor;
  rightPad: PadAnchor;
} {
  if (chain.length === 0) {
    return {
      nodes: [],
      leftPad: { x: 0, z: 0, rotY: 0 },
      rightPad: { x: 0, z: 0, rotY: 0 },
    };
  }

  let anchorIdx = anchorTileId ? chain.findIndex((t) => t.id === anchorTileId) : 0;
  if (anchorIdx < 0) anchorIdx = 0;

  const nodes: ChainNode[] = new Array(chain.length);
  const anchor = chain[anchorIdx];
  const anchorHalf = anchor.isDouble ? 0.34 : 0.74;
  nodes[anchorIdx] = {
    x: 0,
    z: 0,
    rotY: anchor.isDouble ? Math.PI / 2 : 0,
    isDouble: anchor.isDouble,
  };

  const maxX = 3.55;
  const minZ = -2.45;
  const maxZ = 1.85;
  const clampZ = (z: number) => Math.max(minZ, Math.min(maxZ, z));

  const walkWing = (
    indices: number[],
    startEdgeX: number,
    initialDirX: 1 | -1,
    wrapDirZ: 1 | -1,
    isLeftWing: boolean
  ): PadAnchor => {
    let edgeX = startEdgeX;
    let edgeZ = 0;
    let dirX: 1 | -1 = initialDirX;
    let prevX = 0;
    let prevZ = 0;
    let prevIsDouble = anchor.isDouble;

    for (const idx of indices) {
      const tile = chain[idx];
      const myHalf = tile.isDouble ? 0.34 : 0.74;
      const wouldExceed =
        dirX > 0 ? edgeX + myHalf * 2 > maxX : edgeX - myHalf * 2 < -maxX;

      if (wouldExceed) {
        const prevHalfZ = prevIsDouble ? 0.74 : 0.34;
        const connHalfZ = myHalf;
        const cx = prevIsDouble ? prevX : edgeX - dirX * 0.34;
        const cz = clampZ(prevZ + wrapDirZ * (prevHalfZ + connHalfZ));
        const rotY = tile.isDouble ? 0 : -Math.PI / 2;

        nodes[idx] = { x: cx, z: cz, rotY, isDouble: tile.isDouble };

        dirX = dirX > 0 ? -1 : 1;
        if (tile.isDouble) {
          edgeZ = clampZ(cz + wrapDirZ * 0.68);
          edgeX = cx - dirX * 0.74;
        } else {
          edgeZ = clampZ(cz + wrapDirZ * 0.4);
          edgeX = cx + dirX * 0.34;
        }
        prevX = cx;
        prevZ = cz;
        prevIsDouble = tile.isDouble;
      } else {
        const cx = edgeX + dirX * myHalf;
        const cz = clampZ(edgeZ);
        const rotY = tile.isDouble
          ? Math.PI / 2
          : isLeftWing
          ? dirX < 0
            ? 0
            : Math.PI
          : dirX > 0
          ? 0
          : Math.PI;

        nodes[idx] = { x: cx, z: cz, rotY, isDouble: tile.isDouble };
        edgeX = cx + dirX * myHalf;
        prevX = cx;
        prevZ = cz;
        prevIsDouble = tile.isDouble;
      }
    }

    const padHalf = 0.74;
    const padExceeds =
      dirX > 0 ? edgeX + padHalf * 2 > maxX + 0.45 : edgeX - padHalf * 2 < -(maxX + 0.45);
    if (padExceeds) {
      const prevHalfZ = prevIsDouble ? 0.74 : 0.34;
      const cx = prevIsDouble ? prevX : edgeX - dirX * 0.34;
      return {
        x: Math.max(-maxX, Math.min(maxX, cx)),
        z: clampZ(prevZ + wrapDirZ * (prevHalfZ + padHalf)),
        rotY: Math.PI / 2,
      };
    }
    return {
      x: Math.max(-(maxX + 0.45), Math.min(maxX + 0.45, edgeX + dirX * padHalf)),
      z: clampZ(edgeZ),
      rotY: 0,
    };
  };

  const leftIndices: number[] = [];
  for (let i = anchorIdx - 1; i >= 0; i--) leftIndices.push(i);
  const rightIndices: number[] = [];
  for (let i = anchorIdx + 1; i < chain.length; i++) rightIndices.push(i);

  const leftPad = walkWing(leftIndices, -anchorHalf, -1, -1, true);
  const rightPad = walkWing(rightIndices, anchorHalf, 1, 1, false);

  return { nodes, leftPad, rightPad };
}

function DominoSvgPipHalf({ pips, compact = false }: { pips: number; compact?: boolean }) {
  const coords = PIP_POSITIONS[pips] ?? [];
  return (
    <svg viewBox="0 0 40 40" className={compact ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-7 w-7 sm:h-8 sm:w-8'}>
      {coords.map(([nx, ny], i) => (
        <circle
          key={i}
          cx={6 + nx * 28}
          cy={6 + ny * 28}
          r={3.4}
          fill="#0F172A"
        />
      ))}
    </svg>
  );
}

export function Dominoes3DView({
  room,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as DominoesViewState | null;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [busy, setBusy] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const stateRef = useRef<DominoesViewState | null>(state);
  const selectedTileIdRef = useRef<string | null>(selectedTileId);
  const onActionRef = useRef(onAction);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const padsGroupRef = useRef<THREE.Group | null>(null);
  const padMeshesRef = useRef<THREE.Mesh[]>([]);
  const padAnchorsRef = useRef<{ leftPad: PadAnchor; rightPad: PadAnchor }>({
    leftPad: { x: 0, z: 0, rotY: 0 },
    rightPad: { x: 0, z: 0, rotY: 0 },
  });
  const anchorTileIdRef = useRef<string | null>(null);
  const seenTileIdsRef = useRef<Set<string>>(new Set());
  const chainInitRef = useRef<boolean>(false);
  const tileAnimMapRef = useRef<
    Map<string, { startTime: number; duration: number; targetY: number }>
  >(new Map());
  const prevMoveRef = useRef<number>(-1);
  const prevChainLenRef = useRef<number>(0);
  const prevBoneyardRef = useRef<number>(0);
  const prevWinnerRef = useRef<number | null>(null);

  stateRef.current = state;
  selectedTileIdRef.current = selectedTileId;
  onActionRef.current = onAction;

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

  // Audio feedback (stone snap on tile placement, single draw SFX, win/lose gate)
  useEffect(() => {
    if (!state) return;

    if (prevMoveRef.current < 0 || state.moveCount < prevMoveRef.current) {
      prevMoveRef.current = state.moveCount;
      prevChainLenRef.current = state.chain.length;
      prevBoneyardRef.current = state.boneyardCount;
      prevWinnerRef.current = state.winnerSeat;
      return;
    }

    if (state.moveCount > prevMoveRef.current) {
      if (prevWinnerRef.current === null && state.winnerSeat !== null) {
        if (state.winnerSeat === mySeatIndex) playWinSfx();
        else if (mySeatIndex >= 0) playLoseSfx();
      } else if (state.chain.length > prevChainLenRef.current) {
        playStoneSnapSfx();
      } else if (state.boneyardCount < prevBoneyardRef.current) {
        playDiceSfx();
      } else {
        playMoveSfx();
      }
    } else if (prevWinnerRef.current === null && state.winnerSeat !== null) {
      if (state.winnerSeat === mySeatIndex) playWinSfx();
      else if (mySeatIndex >= 0) playLoseSfx();
    }

    prevMoveRef.current = state.moveCount;
    prevChainLenRef.current = state.chain.length;
    prevBoneyardRef.current = state.boneyardCount;
    prevWinnerRef.current = state.winnerSeat;
  }, [state?.moveCount, state?.chain.length, state?.boneyardCount, state?.winnerSeat, mySeatIndex]);

  // Clear selection when hand/turn updates
  useEffect(() => {
    setSelectedTileId(null);
  }, [state?.currentSeat, state?.moveCount]);

  // Main Three.js Mahogany & Green Baize Table Setup (skipped in 2D mode)
  useEffect(() => {
    if (viewMode === '2d' || webglError) return;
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
    scene.background = new THREE.Color('#241812');
    scene.fog = new THREE.Fog('#241812', 20, 56);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 165);
    camera.position.set(0, 6.4, 11.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 14.5;
    controls.maxPolarAngle = Math.PI * 0.45;
    controls.minPolarAngle = 0.22;
    controls.target.set(0, 0.45, 0.25);
    controls.update();
    controlsRef.current = controls;

    let userOrbited = false;
    const onStartOrbit = () => {
      userOrbited = true;
    };
    controls.addEventListener('start', onStartOrbit);

    // Warm golden Indochine / Havana courtyard café lighting
    scene.add(new THREE.AmbientLight('#FDEBD0', 0.88));
    scene.add(new THREE.HemisphereLight('#FDBA74', '#3B1E10', 0.35));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    keyLight.position.set(5, 14, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#FDBA74', 0.45);
    fillLight.position.set(-7, 6, -5);
    scene.add(fillLight);

    // Mahogany Outer Frame & Green Baize Felt Surface
    const woodTex = createWoodTexture('#5C240E', '#2D0F05', 2, 33);
    const feltTex = createFeltTexture('#0F5132', '#083320', 3);
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      roughness: 0.25,
      metalness: 0.88,
    });

    const tableBase = new THREE.Mesh(
      new RoundedBoxGeometry(13.8, 0.65, 9.8, 3, 0.14),
      woodMat
    );
    tableBase.position.y = -0.35;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    const baize = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.08, 8.6), feltMat);
    baize.position.y = -0.01;
    baize.receiveShadow = true;
    scene.add(baize);

    // Raised wooden table rails
    const railH = 0.26;
    const northRail = new THREE.Mesh(new THREE.BoxGeometry(13.8, railH, 0.58), woodMat);
    northRail.position.set(0, 0.1, -4.6);
    northRail.receiveShadow = true;
    scene.add(northRail);
    const southRail = northRail.clone();
    southRail.position.z = 4.6;
    scene.add(southRail);

    const westRail = new THREE.Mesh(new THREE.BoxGeometry(0.58, railH, 8.64), woodMat);
    westRail.position.set(-6.6, 0.1, 0);
    westRail.receiveShadow = true;
    scene.add(westRail);
    const eastRail = westRail.clone();
    eastRail.position.x = 6.6;
    scene.add(eastRail);

    // Brass corner studs
    for (const [cx, cz] of [
      [-6.55, -4.55],
      [6.55, -4.55],
      [-6.55, 4.55],
      [6.55, 4.55],
    ]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.08, 16), brassMat);
      stud.position.set(cx, 0.25, cz);
      scene.add(stud);
    }

    // -------------------------------------------------------------------------
    // Vintage Courtyard Café Environment (Quán Cà Phê Phố Cổ Đông Dương / Havana)
    // Strictly isolated inside `sceneryGroup` (never raycasted; disposed with scene)
    // -------------------------------------------------------------------------
    const sceneryGroup = new THREE.Group();
    const FLOOR_Y = -2.55;

    // Warm sunset golden-amber sky dome
    sceneryGroup.add(createSkyDomeMesh('#1E1B4B', '#6B341E', '#C27846', 84));

    // Carved mahogany table legs & brass foot ferrules
    const underframe = createTableUnderframe({
      width: 13.0,
      depth: 9.0,
      topY: -0.675,
      floorY: FLOOR_Y,
      mat: woodMat,
      style: 'four-leg',
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const ferrule = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.15, 0.22, 12),
          brassMat
        );
        ferrule.position.set(sx * 13.0 * 0.43, FLOOR_Y + 0.11, sz * 9.0 * 0.43);
        underframe.add(ferrule);
      }
    }
    sceneryGroup.add(underframe);

    // Warm Encaustic/Checker Courtyard Floor (Gạch bông cổ điển - human scale)
    const encausticTex = createEncausticTileTexture(18);
    const courtyardFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 34, 0.18, 64),
      new THREE.MeshStandardMaterial({
        map: encausticTex,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    courtyardFloor.position.y = FLOOR_Y - 0.09;
    courtyardFloor.receiveShadow = true;
    sceneryGroup.add(courtyardFloor);

    // Terracotta stone curb framing the inner café patio
    const patioBorder = new THREE.Mesh(
      new THREE.RingGeometry(15.2, 16.0, 64),
      new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.78 })
    );
    patioBorder.rotation.x = -Math.PI / 2;
    patioBorder.position.y = FLOOR_Y + 0.015;
    sceneryGroup.add(patioBorder);

    // 4 Bentwood bistro chairs around the mahogany table
    const chairConfigs: Array<{ x: number; z: number; rotY: number }> = [
      { x: 0, z: -6.1, rotY: 0 },
      { x: 0, z: 6.1, rotY: Math.PI },
      { x: -8.1, z: 0, rotY: Math.PI / 2 },
      { x: 8.1, z: 0, rotY: -Math.PI / 2 },
    ];
    for (const cfg of chairConfigs) {
      const chair = createSeatProp('bistro-chair', '#7C2D12');
      chair.position.set(cfg.x, FLOOR_Y, cfg.z);
      chair.rotation.y = cfg.rotY;
      sceneryGroup.add(chair);
    }

    // Tiny brass Vietnamese phin coffee cup resting flush on north rail (clear of corner brass stud)
    const phinGroup = new THREE.Group();
    phinGroup.position.set(5.55, 0.23, -4.60);
    const ceramicMat = new THREE.MeshStandardMaterial({ color: '#F5EFE6', roughness: 0.25 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      transparent: true,
      opacity: 0.62,
      roughness: 0.14,
      metalness: 0.1,
    });
    const coffeeMat = new THREE.MeshStandardMaterial({ color: '#29150B', roughness: 0.18 });

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.035, 18), ceramicMat);
    saucer.position.y = 0.018;
    const cupGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.24, 16), glassMat);
    cupGlass.position.y = 0.155;
    const coffeeLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.14, 16), coffeeMat);
    coffeeLiquid.position.y = 0.115;
    const phinRim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.022, 16), brassMat);
    phinRim.position.y = 0.28;
    const phinChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.17, 16), brassMat);
    phinChamber.position.y = 0.37;
    const phinLid = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.13, 0.024, 16), brassMat);
    phinLid.position.y = 0.465;
    const phinKnob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), brassMat);
    phinKnob.position.y = 0.495;
    const phinHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), brassMat);
    phinHandle.position.set(0.135, 0.365, 0);
    phinGroup.add(saucer, cupGlass, coffeeLiquid, phinRim, phinChamber, phinLid, phinKnob, phinHandle);
    sceneryGroup.add(phinGroup);

    // Outer Courtyard Colonnade Walls (r = 18.8, framing top of default viewport & outside maxDistance = 14.5)
    const ochreStuccoMat = new THREE.MeshStandardMaterial({ color: '#D49A4A', roughness: 0.82 });
    const ochreTrimMat = new THREE.MeshStandardMaterial({ color: '#E8C58E', roughness: 0.72 });
    const shutterGreenMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.62 });
    const shutterLouverMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.68 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: '#8C2D19', roughness: 0.72 });
    const warmWindowMat = new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      emissive: '#D97706',
      emissiveIntensity: 0.75,
      roughness: 0.35,
    });
    const wroughtIronMat = new THREE.MeshStandardMaterial({
      color: '#1F242B',
      roughness: 0.4,
      metalness: 0.75,
    });

    const bayCount = 12;
    const wallRadius = 18.8;
    const bayWidth = 2 * wallRadius * Math.tan(Math.PI / bayCount) + 0.3;
    const colonnadeHeight = 9.4;

    for (let i = 0; i < bayCount; i++) {
      const ang = (i / bayCount) * Math.PI * 2;
      const bay = new THREE.Group();
      bay.position.set(Math.sin(ang) * wallRadius, FLOOR_Y, Math.cos(ang) * wallRadius);
      bay.rotation.y = ang + Math.PI;

      // Back ochre stucco wall
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth, colonnadeHeight, 0.8),
        ochreStuccoMat
      );
      wall.position.set(0, colonnadeHeight / 2, -0.4);
      bay.add(wall);

      // Stone dado plinth & upper cornice band
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth + 0.12, 1.35, 1.02),
        ochreTrimMat
      );
      plinth.position.set(0, 0.675, -0.35);
      const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth + 0.25, 0.65, 1.35),
        ochreTrimMat
      );
      cornice.position.set(0, colonnadeHeight - 0.15, -0.2);
      bay.add(plinth, cornice);

      // Sloped terracotta colonial eave roof overhang
      const eaveRoof = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth + 0.45, 0.42, 3.1),
        roofTileMat
      );
      eaveRoof.position.set(0, colonnadeHeight + 0.42, 0.55);
      eaveRoof.rotation.x = 0.22;
      bay.add(eaveRoof);

      // Arched colonnade piers flanking the bay
      for (const sx of [-bayWidth / 2, bayWidth / 2]) {
        const pier = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, colonnadeHeight - 0.4, 1.35),
          ochreTrimMat
        );
        pier.position.set(sx, (colonnadeHeight - 0.4) / 2, 0.05);
        bay.add(pier);
      }

      // Colonial stucco arch ring cleanly framing the r = 1.85 semi-circular fanlight
      const archMold = new THREE.Mesh(
        new THREE.TorusGeometry(1.98, 0.2, 8, 22, Math.PI),
        ochreTrimMat
      );
      archMold.position.set(0, 6.40, 0.14);
      bay.add(archMold);

      // Warm backlit café window pane
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(3.7, 4.1, 0.18), warmWindowMat);
      winGlass.position.set(0, 4.35, 0.02);
      bay.add(winGlass);

      // Upper semi-circular fanlight transom
      const fanlight = new THREE.Mesh(
        new THREE.CircleGeometry(1.85, 16, 0, Math.PI),
        warmWindowMat
      );
      fanlight.position.set(0, 6.4, 0.14);
      bay.add(fanlight);

      // Dark-green louvered wooden shutters (cửa chớp xanh cổ điển) swung open
      for (const sx of [-1, 1]) {
        const shutter = new THREE.Group();
        shutter.position.set(sx * 2.05, 4.35, 0.18);
        shutter.rotation.y = sx * -0.42;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 4.2, 0.14), shutterGreenMat);
        frame.position.x = sx * 0.78;
        shutter.add(frame);
        for (let sl = -1.6; sl <= 1.6; sl += 0.42) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.18), shutterLouverMat);
          slat.position.set(sx * 0.78, sl, 0.02);
          slat.rotation.x = 0.25;
          shutter.add(slat);
        }
        bay.add(shutter);
      }

      // Wrought-iron balcony railing below sill
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.12), wroughtIronMat);
      railBar.position.set(0, 2.25, 0.35);
      bay.add(railBar);

      sceneryGroup.add(bay);
    }

    // 4 Wrought-iron warm-glowing café street lanterns + hanging silk accents (r = 16.5)
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const lanternPostPositions: Array<[number, number]> = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const lx = Math.cos(ang) * 16.5;
      const lz = Math.sin(ang) * 16.5;
      lanternPostPositions.push([lx, lz]);

      const postGroup = new THREE.Group();
      postGroup.position.set(lx, FLOOR_Y, lz);
      postGroup.rotation.y = -ang + Math.PI;

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.48, 0.85, 10),
        wroughtIronMat
      );
      base.position.y = 0.425;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.16, 6.2, 10),
        wroughtIronMat
      );
      shaft.position.y = 3.6;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), wroughtIronMat);
      arm.position.set(0.5, 6.6, 0);
      const lampChamber = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.24, 0.62, 6),
        lanternGlowMat
      );
      lampChamber.position.set(0.95, 6.2, 0);
      const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 6), wroughtIronMat);
      lampCap.position.set(0.95, 6.66, 0);
      postGroup.add(base, shaft, arm, lampChamber, lampCap);

      // Warm silk lantern charm suspended opposite the street lamp arm
      const silkLantern = createHoiAnLantern(i % 2 === 0 ? '#D97706' : '#B91C1C', 0.65);
      silkLantern.position.set(-0.55, 5.7, 0);
      postGroup.add(silkLantern);

      sceneryGroup.add(postGroup);
    }

    // Potted tropical palm plants in terracotta planters around outer courtyard (r = 16.8)
    const potMat = new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.76 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#3F2718', roughness: 0.95 });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: '#6B4423', roughness: 0.88 });
    const palmLeafDark = new THREE.MeshStandardMaterial({
      color: '#15803D',
      roughness: 0.68,
      side: THREE.DoubleSide,
    });
    const palmLeafLight = new THREE.MeshStandardMaterial({
      color: '#22C55E',
      roughness: 0.64,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.22;
      const pr = 16.8;
      const palm = new THREE.Group();
      palm.position.set(Math.cos(ang) * pr, FLOOR_Y, Math.sin(ang) * pr);

      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.65, 1.25, 14), potMat);
      pot.position.y = 0.625;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 16), potMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.25;
      const soil = new THREE.Mesh(new THREE.CircleGeometry(0.84, 14), soilMat);
      soil.rotation.x = -Math.PI / 2;
      soil.position.y = 1.22;
      palm.add(pot, rim, soil);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.22, 3.2, 8),
        palmTrunkMat
      );
      trunk.position.y = 2.65;
      trunk.rotation.z = 0.08 * (i % 2 === 0 ? 1 : -1);
      palm.add(trunk);

      for (let f = 0; f < 8; f++) {
        const fa = (f / 8) * Math.PI * 2;
        const frondGroup = new THREE.Group();
        frondGroup.position.set(0, 4.15, 0);
        frondGroup.rotation.y = fa;
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 2.5, 4),
          f % 2 === 0 ? palmLeafDark : palmLeafLight
        );
        blade.scale.set(1.0, 1.0, 0.22);
        blade.rotation.x = 1.15;
        blade.position.set(0, 0.15, 1.15);
        frondGroup.add(blade);
        palm.add(frondGroup);
      }

      sceneryGroup.add(palm);
    }

    // Warm bistro string-light garlands suspended on real sagging catenary wire cords between lantern posts
    const wireMat = new THREE.MeshStandardMaterial({
      color: '#18181B',
      roughness: 0.72,
      metalness: 0.35,
    });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#F59E0B',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const socketGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8);
    const bulbGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const bistroBulbs: THREE.Mesh[] = [];

    for (let i = 0; i < 4; i++) {
      const p1 = lanternPostPositions[i];
      const p2 = lanternPostPositions[(i + 1) % 4];
      const postTopY = FLOOR_Y + 5.2;
      const startPt = new THREE.Vector3(p1[0], postTopY, p1[1]);
      const endPt = new THREE.Vector3(p2[0], postTopY, p2[1]);

      // Midpoint control pushed radially outward so curve bows gracefully along r ≈ 16.0..16.5 with 1.0 sag
      const midX = (p1[0] + p2[0]) * 0.5;
      const midZ = (p1[1] + p2[1]) * 0.5;
      const midR = Math.hypot(midX, midZ) || 1;
      const ctrlR = 2 * 16.0 - midR;
      const ctrlPt = new THREE.Vector3(
        (midX / midR) * ctrlR,
        postTopY - 1.9,
        (midZ / midR) * ctrlR
      );
      const curve = new THREE.QuadraticBezierCurve3(startPt, ctrlPt, endPt);
      const wireMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.025, 6, false),
        wireMat
      );
      sceneryGroup.add(wireMesh);

      const steps = 9;
      for (let s = 1; s < steps; s++) {
        const pt = curve.getPoint(s / steps);
        const socket = new THREE.Mesh(socketGeo, wireMat);
        socket.position.set(pt.x, pt.y - 0.05, pt.z);
        sceneryGroup.add(socket);

        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(pt.x, pt.y - 0.18, pt.z);
        sceneryGroup.add(bulb);
        bistroBulbs.push(bulb);
      }
    }

    // Vintage wooden Ceiling Fan rotating slowly high overhead (Y = 11.4)
    const ceilingFanGroup = new THREE.Group();
    ceilingFanGroup.position.set(0, 11.4, 0);
    const fanWoodMat = new THREE.MeshStandardMaterial({ color: '#4A200E', roughness: 0.45 });

    const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 10), wroughtIronMat);
    downrod.position.y = 1.1;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.25, 14), brassMat);
    canopy.position.y = 2.15;
    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.58, 0.42, 18), brassMat);
    const lightGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#FEF3C7',
        emissive: '#F59E0B',
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    lightGlobe.position.y = -0.34;
    ceilingFanGroup.add(downrod, canopy, motorHousing, lightGlobe);

    const fanBladesGroup = new THREE.Group();
    for (let b = 0; b < 5; b++) {
      const ba = (b / 5) * Math.PI * 2;
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = ba;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.55), brassMat);
      bracket.position.set(0, 0.02, 0.62);
      const blade = new THREE.Mesh(
        new RoundedBoxGeometry(0.62, 0.045, 2.45, 2, 0.02),
        fanWoodMat
      );
      blade.position.set(0, 0.02, 1.95);
      blade.rotation.z = 0.14;
      bladeWrap.add(bracket, blade);
      fanBladesGroup.add(bladeWrap);
    }
    ceilingFanGroup.add(fanBladesGroup);
    sceneryGroup.add(ceilingFanGroup);

    scene.add(sceneryGroup);

    const dynamicGroup = new THREE.Group();
    const padsGroup = new THREE.Group();
    scene.add(dynamicGroup, padsGroup);
    dynamicGroupRef.current = dynamicGroup;
    padsGroupRef.current = padsGroup;

    // Interactive Raycasting (< 6px drag-vs-click guard)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist >= 6) return;

      const cur = stateRef.current;
      if (!cur || cur.winnerSeat !== null || cur.currentSeat !== cur.mySeat) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const padHits = raycaster.intersectObjects(padsGroup.children, true);
      for (const h of padHits) {
        const padSide = h.object.userData?.dominoSide as 'LEFT' | 'RIGHT' | undefined;
        if (padSide && selectedTileIdRef.current) {
          onActionRef.current({
            type: 'PLAY_TILE',
            tileId: selectedTileIdRef.current,
            side: padSide,
          });
          return;
        }
      }

      const hits = raycaster.intersectObjects(dynamicGroup.children, true);
      for (const h of hits) {
        if (h.object.userData?.dominoAction === 'DRAW_TILE') {
          const moves = getPlayableDominoMoves(cur.myHand, cur.leftEnd, cur.rightEnd);
          if (moves.length === 0 && cur.boneyardCount > 0) {
            onActionRef.current({ type: 'DRAW_TILE' });
          }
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
      const pScale = aspect < 1.1 ? Math.min(1.32, 1.1 / Math.max(0.62, aspect)) : 1;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 45 / Math.pow(aspect, 0.55)) : 45;
      camera.updateProjectionMatrix();
      if (!userOrbited) {
        camera.position.set(0, 6.4 * pScale, 11.2 * pScale);
        controls.target.set(0, 0.45, aspect < 1 ? 0.45 : 0.25);
        controls.update();
      }
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const tSec = now * 0.001;

      // Subtle overhead vintage ceiling fan rotation (auto-hide only if camera zooms high directly above)
      fanBladesGroup.rotation.y = tSec * 0.95;
      ceilingFanGroup.visible =
        camera.position.y < 10.9 || Math.hypot(camera.position.x, camera.position.z) > 6.2;

      // Gentle warm shimmer on bistro string bulbs
      bulbMat.emissiveIntensity = 1.3 + Math.sin(tSec * 2.2) * 0.18;
      for (let i = 0; i < bistroBulbs.length; i++) {
        const s = 0.94 + Math.sin(tSec * 2.4 + i * 0.65) * 0.08;
        bistroBulbs[i].scale.setScalar(s);
      }

      for (const pad of padMeshesRef.current) {
        pad.position.y = 0.09 + Math.sin(now * 0.006) * 0.035;
      }

      // Smooth 300ms drop-in animation for newly placed dominoes
      if (tileAnimMapRef.current.size > 0 && dynamicGroupRef.current) {
        const nowPerf = performance.now();
        dynamicGroupRef.current.children.forEach((child) => {
          const tileId = child.userData?.tileId as string | undefined;
          if (!tileId) return;
          const anim = tileAnimMapRef.current.get(tileId);
          if (!anim) return;
          const t = Math.min(1, Math.max(0, (nowPerf - anim.startTime) / anim.duration));
          const ease = 1 - Math.pow(1 - t, 3);
          child.position.y = anim.targetY + (1 - ease) * 0.85;
          child.scale.setScalar(0.88 + 0.12 * ease);
          if (t >= 1) {
            child.position.y = anim.targetY;
            child.scale.setScalar(1);
            tileAnimMapRef.current.delete(tileId);
          }
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onStartOrbit);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      dynamicGroupRef.current = null;
      padsGroupRef.current = null;
      padMeshesRef.current = [];
      tileAnimMapRef.current.clear();
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [viewMode, webglError]);

  const isMyTurn = Boolean(
    state && state.winnerSeat === null && state.currentSeat === mySeatIndex
  );

  const selectedTile = useMemo(
    () => state?.myHand.find((t) => t.id === selectedTileId) ?? null,
    [state, selectedTileId]
  );

  const playableMoves = useMemo(() => {
    if (!state || !isMyTurn) return [];
    return getPlayableDominoMoves(state.myHand, state.leftEnd, state.rightEnd);
  }, [state, isMyTurn]);

  const playableTileIds = useMemo(() => {
    const s = new Set<string>();
    for (const m of playableMoves) s.add(m.tile.id);
    return s;
  }, [playableMoves]);

  const selectedCanLeft = Boolean(
    state &&
      isMyTurn &&
      selectedTile &&
      state.chain.length > 0 &&
      canTilePlayOnSide(selectedTile, state.leftEnd, state.rightEnd, 'LEFT')
  );

  const selectedCanRight = Boolean(
    state &&
      isMyTurn &&
      selectedTile &&
      canTilePlayOnSide(selectedTile, state.leftEnd, state.rightEnd, 'RIGHT')
  );

  // Sync 3D Anchored Domino Chain, Boneyard, and Opponent Racks
  // Decoupled from selectedTileId so selecting hand tiles NEVER rebuilds domino CanvasTextures!
  useEffect(() => {
    if (!state) return;

    // Maintain stable anchor tile ID for the entire round
    if (state.chain.length === 0) {
      anchorTileIdRef.current = null;
      seenTileIdsRef.current.clear();
      tileAnimMapRef.current.clear();
      chainInitRef.current = true;
    } else if (
      state.chain.length === 1 ||
      state.moveCount <= 1 ||
      !anchorTileIdRef.current ||
      !state.chain.some((t) => t.id === anchorTileIdRef.current)
    ) {
      anchorTileIdRef.current = state.chain[0].id;
    }

    if (viewMode === '2d' || webglError) return;
    const group = dynamicGroupRef.current;
    if (!group) return;

    const old = [...group.children];
    for (const child of old) {
      group.remove(child);
      disposeSceneResources(child);
    }

    const ivoryMat = new THREE.MeshStandardMaterial({
      color: '#FAF6EB',
      roughness: 0.24,
      metalness: 0.04,
    });
    const brassPinMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.2,
      metalness: 0.9,
    });

    const layout = computeAnchoredChainLayout(state.chain, anchorTileIdRef.current);
    padAnchorsRef.current = { leftPad: layout.leftPad, rightPad: layout.rightPad };

    // 1. Placed 3D Ivory Dominoes along Anchored Path (flush double spacing)
    const tileW = 1.44;
    const tileH = 0.22;
    const tileD = 0.66;
    const tileGeo = new RoundedBoxGeometry(tileW, tileH, tileD, 2, 0.045);
    const pinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.024, 14);
    const topPlaneGeo = new THREE.PlaneGeometry(tileW - 0.08, tileD - 0.08);
    const targetY = 0.04 + tileH / 2;

    if (!chainInitRef.current) {
      seenTileIdsRef.current.clear();
      for (const placed of state.chain) seenTileIdsRef.current.add(placed.id);
      chainInitRef.current = true;
    } else if (state.moveCount <= 1 && state.chain.length <= 1 && seenTileIdsRef.current.size > 1) {
      seenTileIdsRef.current.clear();
      tileAnimMapRef.current.clear();
    }

    const nowPerf = performance.now();
    state.chain.forEach((placed, idx) => {
      const node = layout.nodes[idx];
      const isNew = !seenTileIdsRef.current.has(placed.id);
      if (isNew) {
        seenTileIdsRef.current.add(placed.id);
        tileAnimMapRef.current.set(placed.id, {
          startTime: nowPerf,
          duration: 300,
          targetY,
        });
      }

      const tileGroup = new THREE.Group();
      const activeAnim = tileAnimMapRef.current.get(placed.id);
      tileGroup.position.set(node.x, activeAnim ? targetY + 0.85 : targetY, node.z);
      if (activeAnim) tileGroup.scale.setScalar(0.88);
      tileGroup.rotation.y = node.rotY;
      tileGroup.userData.tileId = placed.id;

      const body = new THREE.Mesh(tileGeo, ivoryMat);
      body.castShadow = true;
      body.receiveShadow = true;
      tileGroup.add(body);

      const faceTex = createDominoTopTexture(placed.leftPip, placed.rightPip);
      const faceMesh = new THREE.Mesh(
        topPlaneGeo,
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.25 })
      );
      faceMesh.rotation.x = -Math.PI / 2;
      faceMesh.position.y = tileH / 2 + 0.008;
      tileGroup.add(faceMesh);

      // Gleaming brass spinner pin in center
      const pin = new THREE.Mesh(pinGeo, brassPinMat);
      pin.position.y = tileH / 2 + 0.016;
      tileGroup.add(pin);

      group.add(tileGroup);
    });

    // 2. Boneyard stack in top-right corner of baize
    if (state.boneyardCount > 0) {
      const stackGeo = new RoundedBoxGeometry(0.92, 0.16, 0.48, 2, 0.03);
      const visible = Math.min(12, state.boneyardCount);
      for (let i = 0; i < visible; i++) {
        const col = i % 2;
        const layer = Math.floor(i / 2);
        const bone = new THREE.Mesh(stackGeo, ivoryMat);
        bone.position.set(5.15 - col * 1.02, 0.11 + layer * 0.165, -3.45);
        bone.rotation.y = (i % 3 - 1) * 0.05;
        bone.castShadow = true;
        bone.userData.dominoAction = 'DRAW_TILE';
        group.add(bone);
      }
      const boneLabel = createBadgeTexture(`Nọc: ${state.boneyardCount}`, '#1E293B', '#FDE68A');
      const boneSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: boneLabel, transparent: true })
      );
      boneSprite.position.set(4.65, 1.45, -3.45);
      boneSprite.scale.set(1.75, 0.58, 1);
      group.add(boneSprite);
    }

    // 3. Opponents' standing tile racks along north & side rails
    const n = state.players.length;
    const myPos = Math.max(
      0,
      state.players.findIndex((p) => p.seatIndex === state.mySeat)
    );
    const opponents = [];
    for (let o = 1; o < n; o++) {
      opponents.push(state.players[(myPos + o) % n]);
    }

    const standGeo = new RoundedBoxGeometry(0.42, 0.84, 0.16, 2, 0.03);
    opponents.forEach((opp, idx) => {
      const oppGroup = new THREE.Group();
      if (opponents.length === 1) {
        oppGroup.position.set(0, 0.04, -3.72);
      } else if (opponents.length === 2) {
        oppGroup.position.set(idx === 0 ? -2.8 : 2.2, 0.04, -3.72);
      } else {
        if (idx === 0) {
          oppGroup.position.set(-5.55, 0.04, -0.3);
          oppGroup.rotation.y = Math.PI / 2;
        } else if (idx === 1) {
          oppGroup.position.set(-0.6, 0.04, -3.72);
        } else {
          oppGroup.position.set(5.55, 0.04, 0.6);
          oppGroup.rotation.y = -Math.PI / 2;
        }
      }

      const count = Math.min(8, opp.handCount);
      for (let c = 0; c < count; c++) {
        const m = new THREE.Mesh(standGeo, ivoryMat);
        m.position.set((c - (count - 1) / 2) * 0.48, 0.42, 0);
        m.castShadow = true;
        oppGroup.add(m);
      }

      const isTurn = state.currentSeat === opp.seatIndex && state.winnerSeat === null;
      const badgeTex = createBadgeTexture(
        `${opp.name.slice(0, 9)} (${opp.handCount})`,
        isTurn ? '#059669' : '#1E293B',
        '#FFFFFF'
      );
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true })
      );
      sprite.position.set(0, 1.35, 0);
      sprite.scale.set(1.95, 0.64, 1);
      oppGroup.add(sprite);

      group.add(oppGroup);
    });
  }, [state, viewMode, webglError]);

  // Lightweight placement pad sync (zero domino CanvasTexture rebuild when selecting tiles!)
  useEffect(() => {
    if (viewMode === '2d' || webglError) return;
    const padsGroup = padsGroupRef.current;
    if (!padsGroup || !state) return;

    const old = [...padsGroup.children];
    for (const child of old) {
      padsGroup.remove(child);
      disposeSceneResources(child);
    }
    padMeshesRef.current = [];

    if (!isMyTurn || !selectedTile) return;

    const padGeo = new THREE.BoxGeometry(1.44, 0.06, 0.78);
    const { leftPad, rightPad } = padAnchorsRef.current;

    if (state.chain.length === 0) {
      const tex = createPadTexture('ĐẶT ĐẦU TIÊN', `[${selectedTile.a}|${selectedTile.b}]`);
      const pad = new THREE.Mesh(
        padGeo,
        new THREE.MeshStandardMaterial({
          map: tex,
          emissive: '#10B981',
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.92,
        })
      );
      pad.position.set(0, 0.09, 0);
      pad.userData.dominoSide = 'RIGHT';
      padsGroup.add(pad);
      padMeshesRef.current.push(pad);
    } else {
      if (selectedCanLeft) {
        const tex = createPadTexture('TRÁI', `Khớp ${state.leftEnd}`);
        const pad = new THREE.Mesh(
          padGeo,
          new THREE.MeshStandardMaterial({
            map: tex,
            emissive: '#10B981',
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.94,
          })
        );
        pad.position.set(leftPad.x, 0.09, leftPad.z);
        pad.rotation.y = leftPad.rotY;
        pad.userData.dominoSide = 'LEFT';
        padsGroup.add(pad);
        padMeshesRef.current.push(pad);
      }
      if (selectedCanRight) {
        const tex = createPadTexture('PHẢI', `Khớp ${state.rightEnd}`);
        const pad = new THREE.Mesh(
          padGeo,
          new THREE.MeshStandardMaterial({
            map: tex,
            emissive: '#10B981',
            emissiveIntensity: 0.5,
            transparent: true,
            opacity: 0.94,
          })
        );
        pad.position.set(rightPad.x, 0.09, rightPad.z);
        pad.rotation.y = rightPad.rotY;
        pad.userData.dominoSide = 'RIGHT';
        padsGroup.add(pad);
        padMeshesRef.current.push(pad);
      }
    }
  }, [state, isMyTurn, selectedTile, selectedCanLeft, selectedCanRight, viewMode, webglError]);

  const currentPlayer = state?.players.find((p) => p.seatIndex === state.currentSeat) ?? null;
  const winnerPlayer =
    state && state.winnerSeat !== null && state.winnerSeat >= 0
      ? state.players.find((p) => p.seatIndex === state.winnerSeat) ?? null
      : null;

  const handleTileClick = (tile: DominoTile) => {
    if (!state || !isMyTurn || !playableTileIds.has(tile.id) || busy) return;
    if (selectedTileId === tile.id) {
      // Second click on same tile places immediately if only 1 legal side
      if (state.chain.length === 0) {
        sendAction({ type: 'PLAY_TILE', tileId: tile.id, side: 'RIGHT' });
        return;
      }
      const l = canTilePlayOnSide(tile, state.leftEnd, state.rightEnd, 'LEFT');
      const r = canTilePlayOnSide(tile, state.leftEnd, state.rightEnd, 'RIGHT');
      if (l && !r) {
        sendAction({ type: 'PLAY_TILE', tileId: tile.id, side: 'LEFT' });
        return;
      }
      if (r && !l) {
        sendAction({ type: 'PLAY_TILE', tileId: tile.id, side: 'RIGHT' });
        return;
      }
      if (l && r && state.leftEnd === state.rightEnd) {
        sendAction({ type: 'PLAY_TILE', tileId: tile.id, side: 'LEFT' });
        return;
      }
      setSelectedTileId(null);
      return;
    }
    setSelectedTileId(tile.id);
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    const el = mountRef.current;
    const aspect = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 16 / 10;
    const pScale = aspect < 1.1 ? Math.min(1.32, 1.1 / Math.max(0.62, aspect)) : 1;
    cameraRef.current.position.set(0, 6.4 * pScale, 11.2 * pScale);
    controlsRef.current.target.set(0, 0.45, aspect < 1 ? 0.45 : 0.25);
    controlsRef.current.update();
  };

  if (!state) {
    return (
      <div className="relative flex h-[490px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl sm:h-[630px]">
        Đang khởi tạo bàn Cờ Đô-mi-nô...
      </div>
    );
  }

  const mustDraw = isMyTurn && playableMoves.length === 0 && state.boneyardCount > 0;
  const mustPass = isMyTurn && playableMoves.length === 0 && state.boneyardCount === 0;
  const effective2D = viewMode === '2d' || webglError;
  const opponents2D = state.players.filter((p) => p.seatIndex !== state.mySeat);

  return (
    <div className="relative h-[490px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl sm:h-[630px]">
      {!effective2D ? (
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      ) : (
        <div className="flex h-full w-full flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#0A3A24] via-[#072B1B] to-[#051F14] px-3 pb-[175px] pt-[82px] text-slate-100 sm:px-5 sm:pb-[185px] sm:pt-[86px]">
          {/* 2D Opponent Seat Badges with Hand Counts */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {opponents2D.map((opp) => {
              const isOppTurn = state.currentSeat === opp.seatIndex && state.winnerSeat === null;
              return (
                <div
                  key={opp.seatIndex}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs backdrop-blur-md transition-all ${
                    isOppTurn
                      ? 'border-emerald-400 bg-emerald-950/90 text-white shadow-[0_0_14px_rgba(16,185,129,0.35)]'
                      : 'border-white/15 bg-slate-950/75 text-slate-200'
                  }`}
                >
                  <span className="font-bold">{opp.name}</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-300">
                    {opp.handCount} quân
                  </span>
                </div>
              );
            })}
          </div>

          {/* 2D Visual SVG Domino Chain */}
          <div className="my-auto flex flex-col items-center justify-center py-4">
            {state.chain.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-emerald-400/35 bg-black/25 px-6 py-5 text-center">
                <span className="text-xs font-semibold text-emerald-200">
                  Bàn cờ đang trống — Chọn 1 quân bên dưới để mở bàn
                </span>
                {isMyTurn && selectedTile && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'RIGHT' })
                    }
                    className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    Đặt [{selectedTile.a}|{selectedTile.b}]
                  </button>
                )}
              </div>
            ) : (
              <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
                {isMyTurn && selectedTile && selectedCanLeft && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'LEFT' })
                    }
                    className="flex h-10 items-center gap-1 rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/20 px-2.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/35"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{state.leftEnd}</span>
                  </button>
                )}

                {state.chain.map((placed) => (
                  <div
                    key={placed.id}
                    className={`flex items-center justify-center rounded-lg border-2 border-stone-300 bg-[#FFFDF5] p-0.5 shadow-md ${
                      placed.isDouble ? 'flex-col' : 'flex-row'
                    }`}
                    title={`[${placed.leftPip}|${placed.rightPip}]`}
                  >
                    <DominoSvgPipHalf pips={placed.leftPip} compact />
                    <div
                      className={`flex items-center justify-center ${
                        placed.isDouble ? 'my-0.5 w-full flex-row' : 'mx-0.5 h-6 flex-col'
                      }`}
                    >
                      <span
                        className={
                          placed.isDouble ? 'h-[1.5px] w-full bg-slate-400' : 'h-full w-[1.5px] bg-slate-400'
                        }
                      />
                      <span className="h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                      <span
                        className={
                          placed.isDouble ? 'h-[1.5px] w-full bg-slate-400' : 'h-full w-[1.5px] bg-slate-400'
                        }
                      />
                    </div>
                    <DominoSvgPipHalf pips={placed.rightPip} compact />
                  </div>
                ))}

                {isMyTurn && selectedTile && selectedCanRight && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'RIGHT' })
                    }
                    className="flex h-10 items-center gap-1 rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-500/20 px-2.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/35"
                  >
                    <span>{state.rightEnd}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top HUD Bar + Non-overlapping Action Banner */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5 backdrop-blur-md">
            <span className="text-xs font-bold text-emerald-400">
              Trái: {state.leftEnd !== null ? state.leftEnd : '—'}
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="text-xs font-bold text-emerald-400">
              Phải: {state.rightEnd !== null ? state.rightEnd : '—'}
            </span>
            <span className="h-3.5 w-px bg-white/15" />
            <span className="flex items-center gap-1 text-xs font-medium text-amber-200">
              <Layers className="h-3.5 w-3.5 text-amber-400" />
              Nọc: {state.boneyardCount}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <div className="rounded-xl border border-white/15 bg-slate-950/85 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
              {state.winnerSeat !== null
                ? 'Ván đấu kết thúc'
                : isMyTurn
                ? 'Lượt của bạn'
                : `Lượt: ${currentPlayer?.name ?? '...'}`}
            </div>
            {/* [3D | 2D] Toggle */}
            <div className="inline-flex items-center rounded-xl border border-white/15 bg-slate-950/85 p-0.5 text-[11px] font-bold backdrop-blur-md">
              <button
                type="button"
                disabled={webglError}
                onClick={() => setViewMode('3d')}
                className={`rounded-lg px-2 py-1 transition disabled:opacity-40 ${
                  !effective2D ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`rounded-lg px-2 py-1 transition ${
                  effective2D ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
            {!effective2D && (
              <Button
                type="button"
                size="icon"
                variant="secondary"
                onClick={handleResetCamera}
                title="Đặt lại góc nhìn 3D"
                className="h-8 w-8 rounded-xl border border-white/15 bg-slate-950/85 text-slate-200 hover:bg-slate-800"
              >
                <Compass className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Last Action Banner (compact, flows cleanly without overlapping badges) */}
        {state.lastActionText && state.winnerSeat === null && (
          <div className="flex justify-start">
            <div className="max-w-full sm:max-w-md truncate rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
              {state.lastActionText}
            </div>
          </div>
        )}
      </div>

      {/* Placement / Draw / Pass Controls above Hand */}
      <div className="pointer-events-none absolute inset-x-3 bottom-[132px] z-20 flex flex-wrap items-center justify-center gap-2 sm:bottom-[146px]">
        {actionError && (
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-950/90 px-3 py-1 text-xs font-semibold text-red-200">
            <AlertTriangle className="h-3.5 w-3.5" />
            {actionError}
          </div>
        )}

        {isMyTurn && selectedTile && state.chain.length === 0 && (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() =>
              sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'RIGHT' })
            }
            className="pointer-events-auto bg-emerald-600 text-xs font-extrabold text-white shadow-lg hover:bg-emerald-500"
          >
            Đặt quân mở bàn [{selectedTile.a}|{selectedTile.b}]
          </Button>
        )}

        {isMyTurn && selectedTile && state.chain.length > 0 && (
          <>
            {selectedCanLeft && (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'LEFT' })
                }
                className="pointer-events-auto bg-emerald-600 text-xs font-extrabold text-white shadow-lg hover:bg-emerald-500"
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Đặt đầu trái ({state.leftEnd})
              </Button>
            )}
            {selectedCanRight && (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  sendAction({ type: 'PLAY_TILE', tileId: selectedTile.id, side: 'RIGHT' })
                }
                className="pointer-events-auto bg-emerald-600 text-xs font-extrabold text-white shadow-lg hover:bg-emerald-500"
              >
                Đặt đầu phải ({state.rightEnd})
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            )}
          </>
        )}

        {mustDraw && (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => {
              sendAction({ type: 'DRAW_TILE' });
            }}
            className="pointer-events-auto bg-amber-600 text-xs font-extrabold text-white shadow-lg hover:bg-amber-500"
          >
            <Layers className="mr-1.5 h-3.5 w-3.5" />
            Bí nước — Bốc 1 quân từ Nọc ({state.boneyardCount})
          </Button>
        )}

        {mustPass && (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => sendAction({ type: 'PASS_TURN' })}
            className="pointer-events-auto bg-slate-700 text-xs font-extrabold text-white shadow-lg hover:bg-slate-600"
          >
            <SkipForward className="mr-1.5 h-3.5 w-3.5" />
            Hết Nọc — Bỏ lượt
          </Button>
        )}
      </div>

      {/* Bottom Interactive Ivory Domino Rack */}
      {state.winnerSeat === null && mySeatIndex >= 0 && (
        <div className="absolute inset-x-0 bottom-0 z-20 border-t border-white/10 bg-gradient-to-t from-slate-950/95 via-slate-950/88 to-transparent px-3 pb-3 pt-2 backdrop-blur-sm">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Hand className="h-3.5 w-3.5 text-emerald-400" />
              <span>Giá bài của bạn ({state.myHand.length} quân)</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {isMyTurn
                ? selectedTile
                  ? 'Bấm ô xanh trên bàn 3D hoặc nút Trái/Phải'
                  : playableMoves.length > 0
                  ? 'Chọn quân viền xanh để ghép'
                  : 'Không có quân hợp lệ'
                : 'Đang chờ đối thủ...'}
            </span>
          </div>

          <div className="flex items-end gap-2 overflow-x-auto pb-1 pt-2">
            {state.myHand.map((tile) => {
              const isPlayable = playableTileIds.has(tile.id);
              const isSelected = selectedTileId === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={!isPlayable || busy}
                  onClick={() => handleTileClick(tile)}
                  className={`flex shrink-0 flex-col items-center justify-between rounded-lg border-2 bg-[#FFFDF5] p-1 shadow-md transition-all ${
                    isSelected
                      ? '-translate-y-2.5 border-emerald-400 ring-2 ring-emerald-300'
                      : isPlayable
                      ? 'cursor-pointer border-emerald-500/80 hover:-translate-y-1.5'
                      : 'cursor-not-allowed border-stone-400/50 opacity-45'
                  }`}
                >
                  <DominoSvgPipHalf pips={tile.a} />
                  <div className="my-0.5 flex w-full items-center justify-center">
                    <span className="h-[2px] w-full bg-slate-400" />
                    <span className="mx-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    <span className="h-[2px] w-full bg-slate-400" />
                  </div>
                  <DominoSvgPipHalf pips={tile.b} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Victory / Blocked Game Reveal Overlay */}
      {state.winnerSeat !== null && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-emerald-400/40 bg-slate-900/95 p-5 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <Trophy className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-white">
              {state.winnerSeat === -1
                ? 'Hòa điểm khóa bàn!'
                : winnerPlayer
                ? `${winnerPlayer.name} chiến thắng!`
                : 'Kết thúc ván Dominoes'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-300">{state.winReason}</p>

            {/* Revealed remaining hands on finish */}
            <div className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-slate-950/70 p-2.5 text-left">
              {state.players.map((p) => {
                const pips = (p.revealedHand ?? []).reduce((s, t) => s + t.a + t.b, 0);
                return (
                  <div
                    key={p.seatIndex}
                    className="flex items-center justify-between text-xs text-slate-200"
                  >
                    <span className="font-semibold">{p.name}</span>
                    <span className="font-mono text-emerald-300">
                      {p.handCount} quân · {pips} nút
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                onClick={() => onRematch()}
                className="bg-emerald-500 font-bold text-slate-950 hover:bg-emerald-400"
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
