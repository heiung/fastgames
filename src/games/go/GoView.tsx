import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AlertCircle,
  Box,
  Compass,
  Flag,
  Grid2X2,
  RotateCcw,
  SkipForward,
  Trophy,
} from 'lucide-react';
import type { GoBoardSize, StandardGameViewProps } from '@shared/types';
import type { GoState, GoStone } from '@shared/games/go';
import {
  playCaptureSfx,
  playLoseSfx,
  playStoneSnapSfx,
  playTone,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createBambooCluster,
  createCeramicTeaTray,
  createSakuraTree,
  createSeatProp,
  createShojiScreen,
  createSkyDomeMesh,
  createStoneLantern,
  createTatamiTexture,
} from '../sceneryBuilders';

function createZenGravelTexture(): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E6DEC8';
  ctx.fillRect(0, 0, S, S);

  // Concentric raked Karesansui gravel grooves
  const cx = S / 2;
  const cy = S / 2;
  for (let r = 24; r < S * 0.72; r += 12) {
    ctx.strokeStyle = r % 24 === 0 ? 'rgba(148, 134, 108, 0.34)' : 'rgba(255, 252, 240, 0.32)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Fine mineral gravel speckles
  let seed = 881;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4800; i++) {
    const x = rand() * S;
    const y = rand() * S;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(110, 98, 78, 0.16)' : 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const GO_COLS = 'ABCDEFGHJKLMNOPQRST'; // Standard Go omits 'I'
const BOARD_WORLD_SPAN = 9.2;
const GOBAN_HEIGHT = 0.62;
const GOBAN_TOP_Y = GOBAN_HEIGHT / 2;

function getHoshiCoords(size: GoBoardSize): Array<[number, number]> {
  if (size === 9) {
    return [
      [2, 2],
      [2, 6],
      [4, 4],
      [6, 2],
      [6, 6],
    ];
  }
  if (size === 13) {
    return [
      [3, 3],
      [3, 9],
      [6, 6],
      [9, 3],
      [9, 9],
    ];
  }
  const pts: Array<[number, number]> = [];
  for (const r of [3, 9, 15]) {
    for (const c of [3, 9, 15]) {
      pts.push([r, c]);
    }
  }
  return pts;
}

function createGobanTopTexture(size: GoBoardSize): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Rich golden Kaya wood base
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0, '#E9C172');
  grad.addColorStop(0.5, '#DEB059');
  grad.addColorStop(1, '#D3A148');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Organic fine vertical Kaya wood grain
  let seed = 1337 + size * 17;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    const x = (i / 240) * S + (rand() - 0.5) * 6;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(138, 86, 24, 0.11)' : 'rgba(255, 244, 210, 0.08)';
    ctx.lineWidth = 1.4 + rand() * 3.2;
    ctx.beginPath();
    const amp = 2 + rand() * 5;
    const freq = (Math.PI * 2 * (1 + Math.floor(rand() * 2))) / S;
    const phase = rand() * Math.PI * 2;
    for (let y = 0; y <= S; y += 32) {
      const px = x + Math.sin(y * freq + phase) * amp;
      if (y === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }

  // Subtle warm vignette around board rim
  ctx.strokeStyle = 'rgba(92, 52, 12, 0.28)';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, S - 22, S - 22);

  const margin = S * 0.082;
  const gridSpan = S - margin * 2;
  const step = gridSpan / (size - 1);

  // Engraved crisp dark-ink grid lines
  ctx.strokeStyle = '#2A1A0B';
  for (let i = 0; i < size; i++) {
    const pos = margin + i * step;
    const isOuter = i === 0 || i === size - 1;
    ctx.lineWidth = isOuter ? (size === 19 ? 4.4 : 5.6) : size === 19 ? 2.6 : 3.4;

    ctx.beginPath();
    ctx.moveTo(pos, margin);
    ctx.lineTo(pos, S - margin);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(margin, pos);
    ctx.lineTo(S - margin, pos);
    ctx.stroke();
  }

  // Hoshi star points
  ctx.fillStyle = '#241407';
  const hoshiRadius = size === 19 ? 8.5 : size === 13 ? 10 : 12;
  for (const [r, c] of getHoshiCoords(size)) {
    const x = margin + c * step;
    const y = margin + r * step;
    ctx.beginPath();
    ctx.arc(x, y, hoshiRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle coordinate labels along rim
  ctx.fillStyle = 'rgba(54, 31, 11, 0.72)';
  const fontSize = size === 19 ? 26 : size === 13 ? 32 : 38;
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < size; i++) {
    const p = margin + i * step;
    const colLabel = GO_COLS[i] ?? '';
    const rowLabel = String(size - i);

    ctx.fillText(colLabel, p, margin * 0.45);
    ctx.fillText(colLabel, p, S - margin * 0.45);
    ctx.fillText(rowLabel, margin * 0.45, p);
    ctx.fillText(rowLabel, S - margin * 0.45, p);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface Go3DCanvasProps {
  boardSize: GoBoardSize;
  board: GoStone[];
  turn: 'B' | 'W';
  lastMoveIndex: number | null;
  lastCapturedIndices: number[];
  moveCount: number;
  canInteract: boolean;
  onPlace: (index: number) => void;
  onWebglError: () => void;
  resetTrigger: number;
}

function Go3DCanvas({
  boardSize,
  board,
  turn,
  lastMoveIndex,
  lastCapturedIndices,
  moveCount,
  canInteract,
  onPlace,
  onWebglError,
  resetTrigger,
}: Go3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onPlaceRef = useRef(onPlace);
  onPlaceRef.current = onPlace;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const boardRef = useRef(board);
  boardRef.current = board;
  const turnRef = useRef(turn);
  turnRef.current = turn;

  const stonesGroupRef = useRef<THREE.Group | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const ghostMeshRef = useRef<THREE.Mesh | null>(null);
  const lastRingRef = useRef<THREE.Mesh | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const stoneMeshesRef = useRef<Map<number, { mesh: THREE.Mesh; color: 'B' | 'W'; bornAt: number }>>(
    new Map()
  );
  const capturingStonesRef = useRef<
    Array<{ mesh: THREE.Mesh; startTime: number; duration: number; startY: number }>
  >([]);
  const ripplesRef = useRef<
    Array<{ mesh: THREE.Mesh; startTime: number; duration: number; maxScale: number }>
  >([]);
  const prevBoardRef = useRef<GoStone[] | null>(null);
  const sharedGeoMatRef = useRef<{
    stoneGeo: THREE.BufferGeometry;
    blackMat: THREE.MeshStandardMaterial;
    whiteMat: THREE.MeshStandardMaterial;
    ghostBlackMat: THREE.MeshStandardMaterial;
    ghostWhiteMat: THREE.MeshStandardMaterial;
    rippleGeo: THREE.RingGeometry;
    gridMargin: number;
    step: number;
    stoneRadius: number;
    stoneHeight: number;
  } | null>(null);

  const indexToWorld = useCallback(
    (idx: number) => {
      const r = Math.floor(idx / boardSize);
      const c = idx % boardSize;
      const margin = BOARD_WORLD_SPAN * 0.082;
      const gridSpan = BOARD_WORLD_SPAN - margin * 2;
      const step = gridSpan / (boardSize - 1);
      const x = -BOARD_WORLD_SPAN / 2 + margin + c * step;
      const z = -BOARD_WORLD_SPAN / 2 + margin + r * step;
      return { x, z };
    },
    [boardSize]
  );

  useEffect(() => {
    if (resetTrigger > 0) {
      resetCamRef.current?.();
    }
  }, [resetTrigger]);

  // Build 3D Goban scene whenever boardSize changes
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
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#D8CFC2');
    scene.fog = new THREE.Fog('#D8CFC2', 24, 58);

    const initAspect = initW / initH;
    const camera = new THREE.PerspectiveCamera(
      initAspect < 1 ? Math.min(68, 45 / Math.pow(initAspect, 0.55)) : 45,
      initAspect,
      0.1,
      165
    );
    const defaultCam = new THREE.Vector3(0, 6.2, 11.2);
    const introStartCam = new THREE.Vector3(0.7, 7.6, 12.6);
    const defaultTarget = new THREE.Vector3(0, 0.45, -0.65);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 5.4;
    controls.maxDistance = 14.8;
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

    // Studio warm gallery lighting
    scene.add(new THREE.AmbientLight('#FFF7E6', 0.68));
    const hemi = new THREE.HemisphereLight('#E0ECFF', '#2C1D11', 0.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF6E3', 1.45);
    keyLight.position.set(6.5, 14, 7.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 34;
    const sc = 8.5;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#7DD3FC', 0.42);
    rimLight.position.set(-8, 7, -7);
    scene.add(rimLight);

    // =========================================================================
    // Serene Japanese Zen Tatami & Sakura Garden (Thiền Viện Trà Thất Nhật Bản)
    // =========================================================================
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Tranquil misty-dawn sky dome (disposed cleanly with scene)
    sceneryGroup.add(createSkyDomeMesh('#64748B', '#CBD5E1', '#F5E6D3', 82));

    const PLATFORM_TOP_Y = -0.63;
    const TATAMI_SURFACE_Y = -0.616;
    const GARDEN_Y = -1.25;

    // Widened Raised Wooden Engawa & Woven Tatami Platform (18.6 x 0.42 x 15.4 at Y = -0.84)
    const cedarTex = createWoodTexture('#5C361D', '#321B0D', 3, 29);
    const cedarMat = new THREE.MeshStandardMaterial({
      map: cedarTex,
      roughness: 0.62,
      metalness: 0.04,
    });
    const engawaDeck = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.42, 15.4), cedarMat);
    engawaDeck.position.y = -0.84;
    engawaDeck.receiveShadow = true;
    sceneryGroup.add(engawaDeck);

    // Woven Tatami inset surface (±8.5 x ±7.0, top surface cleanly at Y = -0.616)
    const tatamiTex = createTatamiTexture(3);
    const tatamiTop = new THREE.Mesh(
      new THREE.BoxGeometry(17.0, 0.024, 14.0),
      new THREE.MeshStandardMaterial({ map: tatamiTex, roughness: 0.86, metalness: 0.02 })
    );
    tatamiTop.position.y = TATAMI_SURFACE_Y - 0.012;
    tatamiTop.receiveShadow = true;
    sceneryGroup.add(tatamiTop);

    // Low cedar veranda stilts connecting deck down to gravel
    const stiltMat = new THREE.MeshStandardMaterial({ color: '#3B2010', roughness: 0.72 });
    for (const sx of [-8.4, -2.8, 2.8, 8.4]) {
      for (const sz of [-6.9, 6.9]) {
        const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.42), stiltMat);
        stilt.position.set(sx, -1.14, sz);
        sceneryGroup.add(stilt);
      }
    }

    // Two Indigo Silk Zabuton floor cushions seated cleanly on tatamiTop
    for (const zPos of [-5.9, 5.9]) {
      const cushion = createSeatProp('silk-cushion', '#1E3A5F');
      cushion.position.set(0, TATAMI_SURFACE_Y, zPos);
      sceneryGroup.add(cushion);
    }

    // Low black cast-iron Tetsubin teapot tray seated cleanly on tatamiTop (never straddling engawa edge)
    const teaTray = createCeramicTeaTray('#1E293B', '#D97706');
    teaTray.position.set(-6.85, TATAMI_SURFACE_Y, -3.4);
    teaTray.rotation.y = 0.22;
    sceneryGroup.add(teaTray);

    // Subtle brass incense burner seated cleanly on opposite tatami corner
    const incenseBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#27272A', roughness: 0.45, metalness: 0.65 })
    );
    incenseBase.position.set(6.85, TATAMI_SURFACE_Y + 0.08, -3.4);
    const incenseAsh = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 14),
      new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.9 })
    );
    incenseAsh.rotation.x = -Math.PI / 2;
    incenseAsh.position.set(6.85, TATAMI_SURFACE_Y + 0.165, -3.4);
    sceneryGroup.add(incenseBase, incenseAsh);

    // Surrounding Karesansui Zen Gravel Garden (r = 38 at Y = -1.25)
    const gravelTex = createZenGravelTexture();
    const gravelGround = new THREE.Mesh(
      new THREE.CircleGeometry(38, 64),
      new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 0.95, metalness: 0.0 })
    );
    gravelGround.rotation.x = -Math.PI / 2;
    gravelGround.position.y = GARDEN_Y;
    gravelGround.receiveShadow = true;
    sceneryGroup.add(gravelGround);

    // Sculpted mossy Zen boulders & concentric rake rings (lifted +0.018 above gravelGround to eliminate Z-fighting)
    const zenRockMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.92 });
    const zenMossMat = new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.9 });
    const rakeRingMat = new THREE.MeshStandardMaterial({ color: '#D6CCB6', roughness: 0.95 });
    const boulderSpecs: Array<[number, number, number, number]> = [
      [-12.6, -9.8, 1.32, 0.62],
      [-11.2, -11.2, 0.8, 0.55],
      [12.8, -9.6, 1.22, 0.65],
      [13.0, 9.6, 1.35, 0.58],
      [-12.4, 10.0, 1.12, 0.64],
      [1.2, -12.6, 1.25, 0.56],
      [-2.0, 12.4, 1.08, 0.58],
    ];
    for (const [bx, bz, rad, sy] of boulderSpecs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), zenRockMat);
      rock.scale.set(1.15, sy, 0.92);
      rock.position.set(bx, GARDEN_Y + rad * sy * 0.42 + 0.018, bz);
      rock.rotation.y = bx * 0.7 + bz * 0.3;
      sceneryGroup.add(rock);

      const moss = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.12, rad * 1.22, 0.08, 16), zenMossMat);
      moss.position.set(bx, GARDEN_Y + 0.018 + 0.04, bz);
      sceneryGroup.add(moss);

      for (const ringMult of [1.55, 2.05]) {
        const rakeRing = new THREE.Mesh(
          new THREE.TorusGeometry(rad * ringMult, 0.055, 6, 28),
          rakeRingMat
        );
        rakeRing.rotation.x = Math.PI / 2;
        rakeRing.scale.set(1, 1, 0.42);
        rakeRing.position.set(bx, GARDEN_Y + 0.018 + 0.024, bz);
        sceneryGroup.add(rakeRing);
      }
    }

    // Outer Zen Sanctuary Ring (r = 16.5..19.5, strictly outside maxDistance = 14.8, castShadow = false)
    // 4 warmly glowing Shoji sliding screens
    for (const ang of [-2.62, -0.68, 0.68, 2.62]) {
      const shoji = createShojiScreen(6.4, 6.2);
      const r = 17.2;
      shoji.position.set(Math.sin(ang) * r, GARDEN_Y, Math.cos(ang) * r);
      shoji.lookAt(0, GARDEN_Y, 0);
      sceneryGroup.add(shoji);
    }

    // 3 blooming pink Japanese Sakura trees (rooted in mossy stone mound, zero porcelain pot)
    const sakuraSpots: Array<[number, number, number]> = [
      [0, -18.2, 0.2],
      [17.6, -3.2, -1.1],
      [-17.6, 2.4, 0.9],
    ];
    for (const [sx, sz, rotY] of sakuraSpots) {
      const tree = createSakuraTree(0.95);
      tree.position.set(sx, GARDEN_Y, sz);
      tree.rotation.y = rotY;
      sceneryGroup.add(tree);
    }

    // 4 carved Tōrō stone lanterns
    for (const ang of [-2.14, -1.14, 1.14, 2.14]) {
      const lantern = createStoneLantern(1.15);
      const r = 16.5;
      lantern.position.set(Math.sin(ang) * r, GARDEN_Y, Math.cos(ang) * r);
      sceneryGroup.add(lantern);
    }

    // 4 swaying green bamboo groves
    const bambooClusters: Array<{ group: THREE.Group; phase: number }> = [];
    const bambooSpecs: Array<[number, number, number]> = [
      [-2.32, 19.2, 17],
      [2.32, 19.2, 31],
      [-0.24, 19.4, 47],
      [0.24, 19.4, 63],
    ];
    for (let i = 0; i < bambooSpecs.length; i++) {
      const [ang, r, seed] = bambooSpecs[i];
      const grove = createBambooCluster(6, 7.2, seed);
      grove.position.set(Math.sin(ang) * r, GARDEN_Y, Math.cos(ang) * r);
      sceneryGroup.add(grove);
      bambooClusters.push({ group: grove, phase: i * 1.45 });
    }

    // Low traditional Zen plaster garden perimeter wall with dark tile coping
    const gardenWall = new THREE.Mesh(
      new THREE.CylinderGeometry(23.2, 23.2, 3.1, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: '#D6CEBF', roughness: 0.9, side: THREE.BackSide })
    );
    gardenWall.position.y = GARDEN_Y + 1.55;
    sceneryGroup.add(gardenWall);

    const wallCoping = new THREE.Mesh(
      new THREE.TorusGeometry(23.05, 0.24, 6, 40),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72 })
    );
    wallCoping.rotation.x = Math.PI / 2;
    wallCoping.position.y = GARDEN_Y + 3.15;
    sceneryGroup.add(wallCoping);

    // 28 tiny floating pink sakura petals gently drifting down in the perimeter breeze
    const petalGeo = new THREE.PlaneGeometry(0.18, 0.11);
    const petalMatA = new THREE.MeshBasicMaterial({
      color: '#F9A8D4',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    });
    const petalMatB = new THREE.MeshBasicMaterial({
      color: '#FBCFE8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.82,
    });
    const sakuraPetals: Array<{
      mesh: THREE.Mesh;
      baseAngle: number;
      radius: number;
      fallSpeed: number;
      driftSpeed: number;
      phase: number;
      y: number;
    }> = [];
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(petalGeo, i % 2 === 0 ? petalMatA : petalMatB);
      const baseAngle = (i / 28) * Math.PI * 2 + (i % 5) * 0.23;
      const radius = 8.4 + ((i * 3.1) % 10.5);
      const y = -0.5 + ((i * 1.9) % 10.5);
      mesh.position.set(Math.cos(baseAngle) * radius, y, Math.sin(baseAngle) * radius);
      sceneryGroup.add(mesh);
      sakuraPetals.push({
        mesh,
        baseAngle,
        radius,
        fallSpeed: 0.36 + (i % 4) * 0.1,
        driftSpeed: 0.18 + (i % 3) * 0.07,
        phase: i * 0.9,
        y,
      });
    }

    // Thick Golden Kaya Goban body
    const sideWoodTex = createWoodTexture('#CFA04B', '#8E5E1D', 1, 77);
    const topTex = createGobanTopTexture(boardSize);

    const sideMat = new THREE.MeshStandardMaterial({
      map: sideWoodTex,
      roughness: 0.42,
      metalness: 0.04,
    });
    const topMat = new THREE.MeshStandardMaterial({
      map: topTex,
      roughness: 0.34,
      metalness: 0.03,
    });
    const bottomMat = new THREE.MeshStandardMaterial({
      color: '#6D481A',
      roughness: 0.65,
    });

    const gobanGeo = new THREE.BoxGeometry(BOARD_WORLD_SPAN, GOBAN_HEIGHT, BOARD_WORLD_SPAN);
    const gobanMesh = new THREE.Mesh(gobanGeo, [
      sideMat,
      sideMat,
      topMat,
      bottomMat,
      sideMat,
      sideMat,
    ]);
    gobanMesh.castShadow = true;
    gobanMesh.receiveShadow = true;
    scene.add(gobanMesh);

    // Traditional sculpted corner feet
    const footGeo = new THREE.CylinderGeometry(0.32, 0.24, 0.32, 16);
    const footMat = new THREE.MeshStandardMaterial({
      color: '#5C3A14',
      roughness: 0.55,
      metalness: 0.08,
    });
    const footOffset = BOARD_WORLD_SPAN / 2 - 0.85;
    for (const [fx, fz] of [
      [-footOffset, -footOffset],
      [footOffset, -footOffset],
      [-footOffset, footOffset],
      [footOffset, footOffset],
    ]) {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, -GOBAN_HEIGHT / 2 - 0.16, fz);
      foot.castShadow = true;
      foot.receiveShadow = true;
      scene.add(foot);
    }

    // Right-side-up wooden Go bowls (Goke) + futa lids resting cleanly on tatamiTop (Y = -0.616)
    const bowlMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture('#6B3E1E', '#381E0B', 1, 51),
      roughness: 0.32,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const bowlLidMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture('#5E3619', '#311A09', 1, 53),
      roughness: 0.34,
      metalness: 0.08,
    });
    const makeGokeBowl = (xPos: number, zPos: number, stoneHex: string, stoneRough: number) => {
      const grp = new THREE.Group();

      // Turned wooden foot base flush on tatamiTop (local y = 0 -> world Y = -0.616)
      const footBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 20), bowlLidMat);
      footBase.position.y = 0.03;
      footBase.receiveShadow = true;
      grp.add(footBase);

      // Right-side-up open-top Goke bowl (theta 0.42*PI..PI -> open mouth at TOP!)
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 24, 16, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
        bowlMat
      );
      body.scale.set(1, 0.62, 1);
      body.position.y = 0.51;
      body.castShadow = true;
      body.receiveShadow = true;
      grp.add(body);

      // Turned wooden open lip rim (world Y ≈ +0.02)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.795, 0.042, 12, 28), bowlLidMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.636;
      grp.add(rim);

      // Glossy Go stone mound nestled visibly inside open rim (world Y ≈ -0.05..+0.05)
      const moundStoneMat = new THREE.MeshStandardMaterial({
        color: stoneHex,
        roughness: stoneRough,
        metalness: 0.08,
      });
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.74, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
        moundStoneMat
      );
      mound.scale.set(1, 0.22, 1);
      mound.position.y = 0.52;
      grp.add(mound);

      // Individual glossy bi-convex Go stones piled gently on top of the mound
      const looseGeo = new THREE.SphereGeometry(0.165, 14, 10);
      looseGeo.scale(1, 0.46, 1);
      const stoneOffsets: Array<[number, number, number]> = [
        [0, 0.65, 0],
        [0.24, 0.62, 0.14],
        [-0.25, 0.61, 0.12],
        [0.14, 0.61, -0.26],
        [-0.2, 0.60, -0.2],
        [0.34, 0.58, -0.1],
        [-0.36, 0.57, -0.05],
      ];
      for (const [ox, oy, oz] of stoneOffsets) {
        const stMesh = new THREE.Mesh(looseGeo, moundStoneMat);
        stMesh.position.set(ox, oy, oz);
        grp.add(stMesh);
      }

      // Turned wooden Goke lid (futa) resting upside-down beside the bowl inside ±8.5 tatami
      const lidOffsetX = xPos < 0 ? -1.46 : 1.46;
      const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.66, 0.08, 24), bowlLidMat);
      lidDisc.position.set(lidOffsetX, 0.04, -0.32);
      lidDisc.receiveShadow = true;
      const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.036, 10, 24), bowlLidMat);
      lidRim.rotation.x = Math.PI / 2;
      lidRim.position.set(lidOffsetX, 0.08, -0.32);
      const lidInnerLip = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 24), bowlLidMat);
      lidInnerLip.rotation.x = Math.PI / 2;
      lidInnerLip.position.set(lidOffsetX, 0.095, -0.32);
      grp.add(lidDisc, lidRim, lidInnerLip);

      grp.position.set(xPos, TATAMI_SURFACE_Y, zPos);
      sceneryGroup.add(grp);
    };
    makeGokeBowl(-BOARD_WORLD_SPAN / 2 - 1.42, 1.8, '#171A21', 0.42);
    makeGokeBowl(BOARD_WORLD_SPAN / 2 + 1.42, -1.8, '#F6F4EC', 0.16);

    // Calculate stone dimensions from grid spacing
    const gridMargin = BOARD_WORLD_SPAN * 0.082;
    const gridSpan = BOARD_WORLD_SPAN - gridMargin * 2;
    const step = gridSpan / (boardSize - 1);
    const stoneRadius = step * 0.465;
    const stoneHeight = stoneRadius * 0.44;

    // Bi-convex Slate & Clamshell stone geometry & materials
    const stoneGeo = new THREE.SphereGeometry(stoneRadius, 28, 16);
    stoneGeo.scale(1, 0.44, 1);

    const blackMat = new THREE.MeshStandardMaterial({
      color: '#181B22',
      roughness: 0.58,
      metalness: 0.09,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: '#FAF8F2',
      roughness: 0.16,
      metalness: 0.04,
    });
    const ghostBlackMat = new THREE.MeshStandardMaterial({
      color: '#181B22',
      roughness: 0.5,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const ghostWhiteMat = new THREE.MeshStandardMaterial({
      color: '#FAF8F2',
      roughness: 0.2,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    const rippleGeo = new THREE.RingGeometry(stoneRadius * 0.55, stoneRadius * 0.85, 32);
    rippleGeo.rotateX(-Math.PI / 2);

    sharedGeoMatRef.current = {
      stoneGeo,
      blackMat,
      whiteMat,
      ghostBlackMat,
      ghostWhiteMat,
      rippleGeo,
      gridMargin,
      step,
      stoneRadius,
      stoneHeight,
    };

    const stonesGroup = new THREE.Group();
    scene.add(stonesGroup);
    stonesGroupRef.current = stonesGroup;

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    fxGroupRef.current = fxGroup;

    // Hover preview ghost stone
    const ghostMesh = new THREE.Mesh(stoneGeo, ghostBlackMat);
    ghostMesh.visible = false;
    scene.add(ghostMesh);
    ghostMeshRef.current = ghostMesh;

    // Last-move contrasting marker ring
    const lastRingGeo = new THREE.RingGeometry(stoneRadius * 0.34, stoneRadius * 0.52, 28);
    lastRingGeo.rotateX(-Math.PI / 2);
    const lastRingMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    const lastRing = new THREE.Mesh(lastRingGeo, lastRingMat);
    lastRing.visible = false;
    scene.add(lastRing);
    lastRingRef.current = lastRing;

    // Invisible click/hover raycast plane on top of Goban
    const hitPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD_WORLD_SPAN, BOARD_WORLD_SPAN),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitPlane.rotation.x = -Math.PI / 2;
    hitPlane.position.y = GOBAN_TOP_Y + 0.005;
    scene.add(hitPlane);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const hitTestIntersection = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(hitPlane, false);
      if (hits.length === 0) return null;
      const pt = hits[0].point;
      const colFloat = (pt.x + BOARD_WORLD_SPAN / 2 - gridMargin) / step;
      const rowFloat = (pt.z + BOARD_WORLD_SPAN / 2 - gridMargin) / step;
      const c = Math.round(colFloat);
      const r = Math.round(rowFloat);
      if (c < 0 || c >= boardSize || r < 0 || r >= boardSize) return null;
      const distSq = (colFloat - c) ** 2 + (rowFloat - r) ** 2;
      if (distSq > 0.45 * 0.45) return null;
      return r * boardSize + c;
    };

    let downPos: { x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!canInteractRef.current) {
        ghostMesh.visible = false;
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const idx = hitTestIntersection(e.clientX, e.clientY);
      if (idx !== null && boardRef.current[idx] === null) {
        const r = Math.floor(idx / boardSize);
        const c = idx % boardSize;
        const x = -BOARD_WORLD_SPAN / 2 + gridMargin + c * step;
        const z = -BOARD_WORLD_SPAN / 2 + gridMargin + r * step;
        ghostMesh.material = turnRef.current === 'B' ? ghostBlackMat : ghostWhiteMat;
        ghostMesh.position.set(x, GOBAN_TOP_Y + stoneHeight, z);
        ghostMesh.visible = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        ghostMesh.visible = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handlePointerLeave = () => {
      ghostMesh.visible = false;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist >= 6) return; // < 6px drag-vs-click guard
      if (!canInteractRef.current) return;

      const idx = hitTestIntersection(e.clientX, e.clientY);
      if (idx !== null && boardRef.current[idx] === null) {
        ghostMesh.visible = false;
        onPlaceRef.current(idx);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver with immediate render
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

    // Reset stone mesh tracking for this fresh scene
    stoneMeshesRef.current.clear();
    capturingStonesRef.current = [];
    ripplesRef.current = [];
    prevBoardRef.current = null;

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      if (introActive) {
        const t = Math.min(1, (now - introStart) / 650);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartCam, defaultCam, eased);
        if (t >= 1) introActive = false;
      }

      controls.update();

      // Drop-in spring animation for newly placed stones
      const baseStoneY = GOBAN_TOP_Y + stoneHeight;
      stoneMeshesRef.current.forEach((entry) => {
        const elapsed = (now - entry.bornAt) / 260;
        if (elapsed < 1) {
          const t = Math.max(0, elapsed);
          // Spring settle from height + subtle scale pop
          const dropY = (1 - t) * (1 - t) * 0.85;
          const bounce = Math.sin(t * Math.PI * 2.2) * (1 - t) * 0.055;
          entry.mesh.position.y = baseStoneY + Math.max(0, dropY + bounce);
          const scXZ = 0.86 + 0.14 * Math.min(1, t * 1.4);
          entry.mesh.scale.set(scXZ, 1, scXZ);
        } else {
          entry.mesh.position.y = baseStoneY;
          entry.mesh.scale.set(1, 1, 1);
        }
      });

      // Lift & shrink captured stones out smoothly over 300ms
      for (let i = capturingStonesRef.current.length - 1; i >= 0; i--) {
        const cap = capturingStonesRef.current[i];
        const t = (now - cap.startTime) / cap.duration;
        if (t >= 1) {
          stonesGroup.remove(cap.mesh);
          capturingStonesRef.current.splice(i, 1);
        } else {
          const clamped = Math.max(0, t);
          const ease = 1 - Math.pow(1 - clamped, 2);
          cap.mesh.position.y = cap.startY + ease * 0.78;
          const sc = Math.max(0.01, 1 - clamped);
          cap.mesh.scale.set(sc, sc, sc);
        }
      }

      // Capture / placement ripples
      for (let i = ripplesRef.current.length - 1; i >= 0; i--) {
        const rp = ripplesRef.current[i];
        const t = (now - rp.startTime) / rp.duration;
        if (t >= 1) {
          fxGroup.remove(rp.mesh);
          (rp.mesh.material as THREE.Material).dispose();
          ripplesRef.current.splice(i, 1);
        } else {
          const eased = 1 - Math.pow(1 - t, 2);
          const scale = 0.65 + eased * rp.maxScale;
          rp.mesh.scale.set(scale, scale, scale);
          (rp.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.82;
        }
      }

      // Gentle breeze swaying bamboo groves & drifting pink sakura petals
      const tSec = now * 0.001;
      for (const b of bambooClusters) {
        b.group.rotation.z = Math.sin(tSec * 0.85 + b.phase) * 0.028;
        b.group.rotation.x = Math.cos(tSec * 0.65 + b.phase) * 0.018;
      }
      for (const p of sakuraPetals) {
        p.y -= p.fallSpeed * 0.016;
        if (p.y < GARDEN_Y + 0.15) {
          p.y = 9.8;
        }
        const ang = p.baseAngle + Math.sin(tSec * p.driftSpeed + p.phase) * 0.22 + tSec * 0.03;
        const r = p.radius + Math.cos(tSec * 0.7 + p.phase) * 0.45;
        p.mesh.position.set(Math.cos(ang) * r, p.y, Math.sin(ang) * r);
        p.mesh.rotation.set(
          tSec * 1.1 + p.phase,
          tSec * 0.8 + p.phase * 1.3,
          Math.sin(tSec * 1.4 + p.phase) * 0.9
        );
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
      stoneMeshesRef.current.clear();
      capturingStonesRef.current = [];
      ripplesRef.current = [];
      stonesGroupRef.current = null;
      fxGroupRef.current = null;
      ghostMeshRef.current = null;
      lastRingRef.current = null;
      sharedGeoMatRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [boardSize]);

  // Synchronize stones, last-move ring, and capture ripples with game state
  useEffect(() => {
    const stonesGroup = stonesGroupRef.current;
    const fxGroup = fxGroupRef.current;
    const shared = sharedGeoMatRef.current;
    if (!stonesGroup || !fxGroup || !shared) return;

    const now = performance.now();
    const isInitialSync = prevBoardRef.current === null;
    const currentMap = stoneMeshesRef.current;
    const capturedIdxSet = new Set(lastCapturedIndices);

    // Remove stones no longer present or changed color (animate captured stones lifting & shrinking out over 300ms)
    currentMap.forEach((entry, idx) => {
      if (board[idx] !== entry.color) {
        currentMap.delete(idx);
        if (!isInitialSync && board[idx] === null && capturedIdxSet.has(idx)) {
          capturingStonesRef.current.push({
            mesh: entry.mesh,
            startTime: now,
            duration: 300,
            startY: entry.mesh.position.y,
          });
        } else {
          stonesGroup.remove(entry.mesh);
        }
      }
    });

    // Add newly placed stones
    for (let idx = 0; idx < board.length; idx++) {
      const cell = board[idx];
      if (!cell) continue;
      if (currentMap.has(idx)) continue;

      const mesh = new THREE.Mesh(
        shared.stoneGeo,
        cell === 'B' ? shared.blackMat : shared.whiteMat
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const { x, z } = indexToWorld(idx);
      mesh.position.set(x, GOBAN_TOP_Y + shared.stoneHeight, z);
      stonesGroup.add(mesh);
      currentMap.set(idx, {
        mesh,
        color: cell,
        bornAt: isInitialSync ? now - 1000 : now,
      });

      if (!isInitialSync && idx === lastMoveIndex) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: cell === 'B' ? '#FDE047' : '#38BDF8',
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
        });
        const ringMesh = new THREE.Mesh(shared.rippleGeo, ringMat);
        ringMesh.position.set(x, GOBAN_TOP_Y + 0.015, z);
        fxGroup.add(ringMesh);
        ripplesRef.current.push({
          mesh: ringMesh,
          startTime: now,
          duration: 420,
          maxScale: 1.55,
        });
      }
    }

    // Spawn golden capture ripples on captured intersections
    if (!isInitialSync && lastCapturedIndices.length > 0) {
      for (const capIdx of lastCapturedIndices) {
        const { x, z } = indexToWorld(capIdx);
        const capMat = new THREE.MeshBasicMaterial({
          color: '#F59E0B',
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        const capMesh = new THREE.Mesh(shared.rippleGeo, capMat);
        capMesh.position.set(x, GOBAN_TOP_Y + 0.02, z);
        fxGroup.add(capMesh);
        ripplesRef.current.push({
          mesh: capMesh,
          startTime: now,
          duration: 620,
          maxScale: 2.1,
        });
      }
    }

    // Position last-move highlight ring
    const lastRing = lastRingRef.current;
    if (lastRing) {
      if (lastMoveIndex !== null && board[lastMoveIndex] !== null) {
        const { x, z } = indexToWorld(lastMoveIndex);
        lastRing.position.set(x, GOBAN_TOP_Y + shared.stoneHeight * 2.02, z);
        const mat = lastRing.material as THREE.MeshBasicMaterial;
        mat.color.set(board[lastMoveIndex] === 'B' ? '#FACC15' : '#DC2626');
        lastRing.visible = true;
      } else {
        lastRing.visible = false;
      }
    }

    prevBoardRef.current = board.slice();
  }, [board, lastMoveIndex, lastCapturedIndices, moveCount, indexToWorld]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
}

export function GoView({ room, mySeatIndex, onAction, onRematch }: StandardGameViewProps) {
  const st = room.gameState as GoState;
  const boardSize: GoBoardSize = st?.boardSize ?? 9;

  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [confirmBoardSize, setConfirmBoardSize] = useState<GoBoardSize | null>(null);

  const prevMoveRef = useRef<number>(st?.moveCount ?? 0);
  const prevWinnerRef = useRef<number | null>(st?.winnerSeat ?? null);
  const errorTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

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
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setConfirmBoardSize(null);
  }, [boardSize, st?.moveCount === 0]);

  useEffect(() => {
    if (!st) return;
    const moved = st.moveCount > prevMoveRef.current;
    const winnerJustSet = st.winnerSeat !== null && prevWinnerRef.current === null;
    let capTimer: number | null = null;

    if (winnerJustSet) {
      if (mySeatIndex >= 0 && st.winnerSeat === mySeatIndex) {
        playWinSfx();
      } else if (st.winnerSeat !== -1) {
        playLoseSfx();
      }
    } else if (moved) {
      if (st.lastMove?.pass) {
        playTone(390, 0.08, 'sine', 0.05);
      } else {
        playStoneSnapSfx();
        if (st.lastCapturedIndices.length > 0) {
          const heavy = st.lastCapturedIndices.length >= 3;
          capTimer = window.setTimeout(() => playCaptureSfx(heavy), 55);
        }
      }
    }

    prevMoveRef.current = st.moveCount;
    prevWinnerRef.current = st.winnerSeat;

    return () => {
      if (capTimer !== null) window.clearTimeout(capTimer);
    };
  }, [st?.moveCount, st?.winnerSeat, st?.lastMove?.pass, st?.lastCapturedIndices.length, mySeatIndex]);

  const dispatchAction = useCallback(
    async (action: Record<string, unknown>) => {
      const err = await onAction(action);
      if (err) showError(err);
    },
    [onAction, showError]
  );

  const isGameOver = st.winnerSeat !== null;
  const isPlayer = mySeatIndex === 0 || mySeatIndex === 1;
  const isHost = mySeatIndex === 0;
  const myColor: 'B' | 'W' | null = mySeatIndex === 0 ? 'B' : mySeatIndex === 1 ? 'W' : null;
  const isMyTurn = !isGameOver && myColor !== null && st.turn === myColor;

  const blackPlayerName = room.seats[0]?.name ?? 'Đen';
  const whitePlayerName = room.seats[1]?.name ?? 'Trắng';
  const winnerName =
    st.winnerSeat === 0 ? blackPlayerName : st.winnerSeat === 1 ? whitePlayerName : null;

  const hoshiSet = useMemo(() => {
    const s = new Set<number>();
    for (const [r, c] of getHoshiCoords(boardSize)) {
      s.add(r * boardSize + c);
    }
    return s;
  }, [boardSize]);

  const capturedSet = useMemo(() => new Set(st.lastCapturedIndices ?? []), [st.lastCapturedIndices]);

  const lastMoveIndex = st.lastMove && !st.lastMove.pass ? st.lastMove.index : null;

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {/* SINGLE COMPACT TOP HUD BAR */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
        {/* Left: Status + Captures + Board Size Switcher */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <span
              className={`inline-block h-3 w-3 rounded-full border ${
                st.turn === 'B'
                  ? 'border-slate-500 bg-slate-900 shadow-inner'
                  : 'border-slate-300 bg-stone-100'
              }`}
            />
            {isGameOver ? (
              <span className="text-amber-300">{winnerName} thắng</span>
            ) : isMyTurn ? (
              <span className="text-emerald-300">Lượt bạn ({myColor === 'B' ? 'Đen' : 'Trắng'})</span>
            ) : (
              <span className="text-slate-200">
                Lượt {st.turn === 'B' ? blackPlayerName : whitePlayerName}
              </span>
            )}
            {st.lastMove?.pass && !isGameOver && (
              <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                Vừa Pass
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 backdrop-blur-md">
            <span className="flex items-center gap-1" title="Quân Đen bắt được">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-slate-500 bg-slate-950" />
              <strong className="text-white">{st.captures.B}</strong>
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1" title="Quân Trắng bắt được">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300 bg-stone-100" />
              <strong className="text-white">{st.captures.W}</strong>
            </span>
            <span className="hidden text-slate-500 sm:inline">· Komi {st.komi}</span>
          </div>

          <div className="flex items-center rounded-xl border border-white/15 bg-slate-950/80 p-0.5 backdrop-blur-md">
            {([9, 13, 19] as GoBoardSize[]).map((sz) => {
              const active = boardSize === sz;
              const awaitingConfirm = confirmBoardSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  disabled={!isHost || active}
                  onClick={() => {
                    if (st.moveCount > 0 && !isGameOver && !awaitingConfirm) {
                      setConfirmBoardSize(sz);
                      if (confirmTimerRef.current !== null) {
                        window.clearTimeout(confirmTimerRef.current);
                      }
                      confirmTimerRef.current = window.setTimeout(() => {
                        setConfirmBoardSize(null);
                        confirmTimerRef.current = null;
                      }, 3500);
                      return;
                    }
                    setConfirmBoardSize(null);
                    if (confirmTimerRef.current !== null) {
                      window.clearTimeout(confirmTimerRef.current);
                      confirmTimerRef.current = null;
                    }
                    void dispatchAction({ type: 'SET_BOARD_SIZE', boardSize: sz });
                  }}
                  title={
                    !isHost
                      ? `Bàn ${sz}×${sz}`
                      : awaitingConfirm
                      ? `Bấm lần nữa để reset sang bàn ${sz}×${sz}`
                      : st.moveCount > 0 && !isGameOver
                      ? `Đổi sang bàn ${sz}×${sz} (sẽ tạo ván mới)`
                      : `Đổi sang bàn ${sz}×${sz}`
                  }
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : awaitingConfirm
                      ? 'bg-rose-600 text-white animate-pulse cursor-pointer'
                      : isHost
                      ? 'text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer'
                      : 'text-slate-500 cursor-default'
                  }`}
                >
                  {awaitingConfirm ? `Đổi ${sz}×${sz}?` : `${sz}×${sz}`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Pass, Resign, Camera Reset, 3D/2D Toggle */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!isGameOver && isPlayer && (
            <>
              <button
                type="button"
                disabled={!isMyTurn}
                onClick={() => void dispatchAction({ type: 'PASS' })}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-slate-950/88 px-2.5 py-1.5 text-xs font-semibold text-amber-300 backdrop-blur-md transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                title="Bỏ lượt (Pass)"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Bỏ lượt</span>
              </button>
              <button
                type="button"
                onClick={() => void dispatchAction({ type: 'RESIGN' })}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-400/50 bg-slate-950/88 px-2.5 py-1.5 text-xs font-semibold text-rose-300 backdrop-blur-md transition hover:bg-slate-900 cursor-pointer"
                title="Xin thua"
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Xin thua</span>
              </button>
            </>
          )}

          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => setResetTrigger((v) => v + 1)}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-slate-950/80 p-1.5 text-slate-200 backdrop-blur-md transition hover:bg-white/15 hover:text-white cursor-pointer"
              title="Đặt lại góc nhìn 3D"
              aria-label="Đặt lại góc nhìn 3D"
            >
              <Compass className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center rounded-xl border border-white/15 bg-slate-950/80 p-0.5 backdrop-blur-md">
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

      {/* BOARD SURFACE: 3D GOBAN OR CRISP 2D SVG GOBAN */}
      {viewMode === '3d' ? (
        <Go3DCanvas
          boardSize={boardSize}
          board={st.board}
          turn={st.turn}
          lastMoveIndex={lastMoveIndex}
          lastCapturedIndices={st.lastCapturedIndices}
          moveCount={st.moveCount}
          canInteract={isMyTurn}
          onPlace={(index) => void dispatchAction({ type: 'PLACE', index })}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#121A2C] px-3 pb-4 pt-16 sm:pt-14">
          <div className="relative aspect-square h-full max-h-[530px] w-auto max-w-full rounded-xl border-2 border-[#8A5A1C] bg-gradient-to-br from-[#EAC477] via-[#DFB25C] to-[#CE9C43] p-2 shadow-2xl">
            <svg
              viewBox="0 0 1000 1000"
              className="h-full w-full select-none"
              role="grid"
              aria-label={`Bàn Cờ Vây ${boardSize}×${boardSize}`}
            >
              <defs>
                <radialGradient id="goBlackStone" cx="35%" cy="30%" r="65%">
                  <stop offset="0%" stopColor="#4B5563" />
                  <stop offset="35%" stopColor="#1F242E" />
                  <stop offset="100%" stopColor="#090B10" />
                </radialGradient>
                <radialGradient id="goWhiteStone" cx="35%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="68%" stopColor="#F3EFE4" />
                  <stop offset="100%" stopColor="#C8C1B2" />
                </radialGradient>
              </defs>

              {(() => {
                const pad = 74;
                const span = 1000 - pad * 2;
                const step = span / (boardSize - 1);
                const stoneR = step * 0.46;

                return (
                  <>
                    {/* Grid lines */}
                    {Array.from({ length: boardSize }).map((_, i) => {
                      const p = pad + i * step;
                      const outer = i === 0 || i === boardSize - 1;
                      const sw = outer ? (boardSize === 19 ? 2.6 : 3.2) : boardSize === 19 ? 1.5 : 2;
                      return (
                        <g key={`lines-${i}`}>
                          <line x1={p} y1={pad} x2={p} y2={1000 - pad} stroke="#2E1C0B" strokeWidth={sw} />
                          <line x1={pad} y1={p} x2={1000 - pad} y2={p} stroke="#2E1C0B" strokeWidth={sw} />
                          <text
                            x={p}
                            y={36}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#4A2C0F"
                            fontSize={boardSize === 19 ? 17 : 22}
                            fontWeight={700}
                            fontFamily="ui-monospace, monospace"
                          >
                            {GO_COLS[i]}
                          </text>
                          <text
                            x={34}
                            y={p}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#4A2C0F"
                            fontSize={boardSize === 19 ? 17 : 22}
                            fontWeight={700}
                            fontFamily="ui-monospace, monospace"
                          >
                            {boardSize - i}
                          </text>
                        </g>
                      );
                    })}

                    {/* Hoshi star points */}
                    {Array.from(hoshiSet).map((idx) => {
                      const r = Math.floor(idx / boardSize);
                      const c = idx % boardSize;
                      return (
                        <circle
                          key={`hoshi-${idx}`}
                          cx={pad + c * step}
                          cy={pad + r * step}
                          r={boardSize === 19 ? 5.2 : 6.8}
                          fill="#251407"
                        />
                      );
                    })}

                    {/* Animated capture sonar ripples */}
                    {Array.from(capturedSet).map((idx) => {
                      const r = Math.floor(idx / boardSize);
                      const c = idx % boardSize;
                      const capX = pad + c * step;
                      const capY = pad + r * step;
                      return (
                        <circle
                          key={`cap-${idx}-${st.moveCount}`}
                          cx={capX}
                          cy={capY}
                          r={stoneR * 0.92}
                          fill="rgba(245, 158, 11, 0.16)"
                          stroke="#F59E0B"
                          strokeWidth={boardSize === 19 ? 3.5 : 5}
                          className="animate-fg-sonar"
                          style={{ transformOrigin: `${capX}px ${capY}px` }}
                        />
                      );
                    })}

                    {/* Interactive intersections & stones */}
                    {st.board.map((cell, idx) => {
                      const r = Math.floor(idx / boardSize);
                      const c = idx % boardSize;
                      const cx = pad + c * step;
                      const cy = pad + r * step;
                      const isLast = lastMoveIndex === idx;
                      const showHover = isMyTurn && cell === null && hoverIdx === idx;

                      return (
                        <g
                          key={`pt-${idx}`}
                          onClick={() => {
                            if (isMyTurn && cell === null) {
                              void dispatchAction({ type: 'PLACE', index: idx });
                            }
                          }}
                          onMouseEnter={() => setHoverIdx(idx)}
                          onMouseLeave={() => setHoverIdx((prev) => (prev === idx ? null : prev))}
                          style={{ cursor: isMyTurn && cell === null ? 'pointer' : 'default' }}
                        >
                          <rect
                            x={cx - step * 0.48}
                            y={cy - step * 0.48}
                            width={step * 0.96}
                            height={step * 0.96}
                            fill="transparent"
                          />
                          {showHover && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={stoneR}
                              fill={st.turn === 'B' ? '#181B22' : '#FAF8F2'}
                              opacity={0.48}
                            />
                          )}
                          {cell && (
                            <g
                              key={isLast ? `stone-${idx}-${st.moveCount}` : `stone-${idx}`}
                              className={isLast ? 'animate-fg-pop' : undefined}
                              style={isLast ? { transformOrigin: `${cx}px ${cy}px` } : undefined}
                            >
                              <circle
                                cx={cx + stoneR * 0.12}
                                cy={cy + stoneR * 0.14}
                                r={stoneR}
                                fill="rgba(15, 10, 4, 0.34)"
                              />
                              <circle
                                cx={cx}
                                cy={cy}
                                r={stoneR}
                                fill={cell === 'B' ? 'url(#goBlackStone)' : 'url(#goWhiteStone)'}
                                stroke={cell === 'B' ? '#090B10' : '#BDB4A1'}
                                strokeWidth={1.2}
                              />
                              {isLast && (
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r={stoneR * 0.38}
                                  fill="none"
                                  stroke={cell === 'B' ? '#FACC15' : '#DC2626'}
                                  strokeWidth={boardSize === 19 ? 2.6 : 3.6}
                                />
                              )}
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>
        </div>
      )}

      {/* INLINE ERROR TOAST (Ko / Suicide / Turn) */}
      {errorMsg && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-950/90 px-3.5 py-2 text-xs font-semibold text-rose-100 shadow-lg backdrop-blur-md">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* VICTORY OVERLAY */}
      {isGameOver && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="pointer-events-auto flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-amber-400/40 bg-slate-950/92 p-4 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-400" />
                <div>
                  <div className="text-sm font-bold text-amber-300">{winnerName} chiến thắng!</div>
                  <div className="text-xs text-slate-300">{st.winReason}</div>
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={() => void onRematch()}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Chơi lại</span>
              </Button>
            </div>
            {st.finalScores && (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/5 p-2 text-xs">
                <div className="flex items-center justify-between px-2">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <span className="inline-block h-3 w-3 rounded-full border border-slate-500 bg-slate-950" />
                    {blackPlayerName}
                  </span>
                  <strong className="font-mono text-white">{st.finalScores.B}</strong>
                </div>
                <div className="flex items-center justify-between px-2">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <span className="inline-block h-3 w-3 rounded-full border border-slate-300 bg-stone-100" />
                    {whitePlayerName}
                  </span>
                  <strong className="font-mono text-white">{st.finalScores.W}</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <VictoryCelebration active={mySeatIndex >= 0 && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
