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
import { playDiceSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createBadgeTexture,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';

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

interface SerpentineNode {
  x: number;
  z: number;
  rotY: number;
  isDouble: boolean;
}

/**
 * Computes a clean, collision-free serpentine tabletop layout for up to 28 dominoes
 * centered on the green baize surface, plus exact anchor coordinates for LEFT & RIGHT placement pads.
 */
function computeSerpentineLayout(chain: PlacedDomino[]): {
  nodes: SerpentineNode[];
  leftPad: { x: number; z: number; rotY: number };
  rightPad: { x: number; z: number; rotY: number };
} {
  if (chain.length === 0) {
    return {
      nodes: [],
      leftPad: { x: 0, z: 0, rotY: 0 },
      rightPad: { x: 0, z: 0, rotY: 0 },
    };
  }

  // Serpentine rows across the baize table: max 7 tiles per horizontal row before curving down/up
  const rowCap = 7;
  const stepX = 1.48;
  const stepZ = 1.65;
  const rawNodes: SerpentineNode[] = [];

  for (let i = 0; i < chain.length; i++) {
    const row = Math.floor(i / rowCap);
    const colInRow = i % rowCap;
    const goingRight = row % 2 === 0;
    const col = goingRight ? colInRow : rowCap - 1 - colInRow;
    const x = (col - (rowCap - 1) / 2) * stepX;
    const z = row * stepZ;

    // On normal horizontal rows, tile runs along X axis (rotY = 0 when going right, PI when going left)
    // Doubles stand crosswise (perpendicular along Z) for authentic tabletop look!
    const tile = chain[i];
    let rotY = goingRight ? 0 : Math.PI;
    if (tile.isDouble) {
      rotY += Math.PI / 2;
    }

    rawNodes.push({ x, z, rotY, isDouble: tile.isDouble });
  }

  // Center the entire bounding box on the baize table (0, 0)
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const n of rawNodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.z < minZ) minZ = n.z;
    if (n.z > maxZ) maxZ = n.z;
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;

  const nodes = rawNodes.map((n) => ({
    ...n,
    x: n.x - cx,
    z: n.z - cz,
  }));

  // Compute Left Pad (before index 0) and Right Pad (after last index)
  const first = nodes[0];
  const leftPad = {
    x: first.x - 1.48,
    z: first.z,
    rotY: 0,
  };

  const lastIdx = chain.length - 1;
  const last = nodes[lastIdx];
  const lastRow = Math.floor(lastIdx / rowCap);
  const lastColInRow = lastIdx % rowCap;
  const lastGoingRight = lastRow % 2 === 0;

  let rightPad: { x: number; z: number; rotY: number };
  if (lastColInRow === rowCap - 1) {
    rightPad = { x: last.x, z: last.z + stepZ, rotY: 0 };
  } else {
    rightPad = {
      x: last.x + (lastGoingRight ? 1.48 : -1.48),
      z: last.z,
      rotY: 0,
    };
  }

  return { nodes, leftPad, rightPad };
}

function DominoSvgPipHalf({ pips }: { pips: number }) {
  const coords = PIP_POSITIONS[pips] ?? [];
  return (
    <svg viewBox="0 0 40 40" className="h-7 w-7 sm:h-8 sm:w-8">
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
  const [busy, setBusy] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const stateRef = useRef<DominoesViewState | null>(state);
  const selectedTileIdRef = useRef<string | null>(selectedTileId);
  const onActionRef = useRef(onAction);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const padMeshesRef = useRef<THREE.Mesh[]>([]);
  const prevMoveRef = useRef<number>(-1);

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

  // Audio feedback
  useEffect(() => {
    if (!state) return;
    if (prevMoveRef.current >= 0 && state.moveCount > prevMoveRef.current) {
      if (state.winnerSeat !== null) playWinSfx();
      else playMoveSfx();
    }
    prevMoveRef.current = state.moveCount;
  }, [state?.moveCount, state?.winnerSeat]);

  // Clear selection when hand/turn updates
  useEffect(() => {
    setSelectedTileId(null);
  }, [state?.currentSeat, state?.moveCount]);

  // Main Three.js Mahogany & Green Baize Table Setup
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
    scene.background = new THREE.Color('#0B1419');
    scene.fog = new THREE.Fog('#0B1419', 18, 36);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 90);
    camera.position.set(0, 10.6, 8.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.minPolarAngle = 0.22;
    controls.target.set(0, 0.15, 0.4);
    controls.update();
    controlsRef.current = controls;

    // Warm classic parlor lighting
    scene.add(new THREE.AmbientLight('#E2E8F0', 0.85));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    keyLight.position.set(5, 14, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.4);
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

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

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

      const hits = raycaster.intersectObjects(dynamicGroup.children, true);
      for (const h of hits) {
        const padSide = h.object.userData?.dominoSide as 'LEFT' | 'RIGHT' | undefined;
        if (padSide && selectedTileIdRef.current) {
          onActionRef.current({
            type: 'PLAY_TILE',
            tileId: selectedTileIdRef.current,
            side: padSide,
          });
          break;
        }
        if (h.object.userData?.dominoAction === 'DRAW_TILE') {
          const moves = getPlayableDominoMoves(cur.myHand, cur.leftEnd, cur.rightEnd);
          if (moves.length === 0 && cur.boneyardCount > 0) {
            playDiceSfx();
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
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 42 / Math.pow(aspect, 0.55)) : 42;
      camera.updateProjectionMatrix();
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
      for (const pad of padMeshesRef.current) {
        pad.position.y = 0.09 + Math.sin(now * 0.006) * 0.035;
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
      controls.dispose();
      disposeSceneResources(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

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

  // Sync 3D Serpentine Domino Chain, Placement Pads, Boneyard, and Opponent Racks
  useEffect(() => {
    const group = dynamicGroupRef.current;
    if (!group || !state) return;

    const old = [...group.children];
    for (const child of old) {
      group.remove(child);
      disposeSceneResources(child);
    }
    padMeshesRef.current = [];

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

    const layout = computeSerpentineLayout(state.chain);

    // 1. Placed 3D Ivory Dominoes along Serpentine Path
    const tileW = 1.32;
    const tileH = 0.22;
    const tileD = 0.66;
    const tileGeo = new RoundedBoxGeometry(tileW, tileH, tileD, 2, 0.045);
    const pinGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.024, 14);
    const topPlaneGeo = new THREE.PlaneGeometry(tileW - 0.08, tileD - 0.08);

    state.chain.forEach((placed, idx) => {
      const node = layout.nodes[idx];
      const tileGroup = new THREE.Group();
      tileGroup.position.set(node.x, 0.04 + tileH / 2, node.z);
      tileGroup.rotation.y = node.rotY;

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
      faceMesh.position.y = tileH / 2 + 0.004;
      tileGroup.add(faceMesh);

      // Gleaming brass spinner pin in center
      const pin = new THREE.Mesh(pinGeo, brassPinMat);
      pin.position.y = tileH / 2 + 0.012;
      tileGroup.add(pin);

      group.add(tileGroup);
    });

    // 2. Clickable 3D Emerald Placement Pads when a tile is selected!
    if (isMyTurn && selectedTile) {
      const padGeo = new THREE.BoxGeometry(1.36, 0.06, 0.78);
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
        group.add(pad);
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
          pad.position.set(layout.leftPad.x, 0.09, layout.leftPad.z);
          pad.userData.dominoSide = 'LEFT';
          group.add(pad);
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
          pad.position.set(layout.rightPad.x, 0.09, layout.rightPad.z);
          pad.userData.dominoSide = 'RIGHT';
          group.add(pad);
          padMeshesRef.current.push(pad);
        }
      }
    }

    // 3. Boneyard stack in top-right corner of baize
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

    // 4. Opponents' standing tile racks along north & side rails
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
  }, [state, isMyTurn, selectedTile, selectedCanLeft, selectedCanRight]);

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
      setSelectedTileId(null);
      return;
    }
    setSelectedTileId(tile.id);
  };

  const handleResetCamera = () => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 10.6, 8.2);
    controlsRef.current.target.set(0, 0.15, 0.4);
    controlsRef.current.update();
  };

  if (!state) {
    return (
      <div className="relative flex h-[490px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#27272A] bg-[#0E1626] text-slate-300 shadow-xl sm:h-[630px]">
        Đang khởi tạo bàn Cờ Đô-mi-nô...
      </div>
    );
  }

  const mustDraw = isMyTurn && playableMoves.length === 0 && state.boneyardCount > 0;
  const mustPass = isMyTurn && playableMoves.length === 0 && state.boneyardCount === 0;

  return (
    <div className="relative h-[490px] w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#0E1626] shadow-xl sm:h-[630px]">
      {!webglError ? (
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-emerald-950 p-6 text-slate-100">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            Chế độ 2D dự phòng — Chuỗi Domino ({state.chain.length} quân)
          </div>
          <div className="flex max-w-full flex-wrap justify-center gap-1.5">
            {state.chain.map((t) => (
              <div
                key={t.id}
                className="flex items-center rounded-md border border-stone-400 bg-amber-50 px-2 py-1 font-mono text-xs font-black text-slate-900"
              >
                {t.leftPip} | {t.rightPip}
              </div>
            ))}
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
            {!webglError && (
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
              playDiceSfx();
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

      <VictoryCelebration active={state.winnerSeat !== null && state.winnerSeat >= 0} />
    </div>
  );
}
