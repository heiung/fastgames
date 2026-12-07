import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Box, Compass, Flag, Grid2X2, RotateCcw, Trophy } from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  getLegalOthelloMoves,
  type OthelloDisc,
  type OthelloState,
} from '@shared/games/othello';
import {
  playCheckAlertSfx,
  playFlipTickSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createOrientalRugTexture,
  createParquetTexture,
  createSeatProp,
  createSkyDomeMesh,
  createTableUnderframe,
} from '../sceneryBuilders';

function createParlorPaintingTexture(variant: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const palettes: Array<[string, string, string, string]> = [
    ['#1B3B36', '#C89B54', '#2F5233', '#0D1F1B'],
    ['#1E293B', '#D97706', '#7C2D12', '#0F172A'],
    ['#2E1F3B', '#E5B869', '#1E4E46', '#150F1E'],
  ];
  const [sky, sun, hill, fg] = palettes[variant % palettes.length];

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, sky);
  grad.addColorStop(0.55, sun);
  grad.addColorStop(1, fg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 320);

  // Soft classical horizon glow
  ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
  ctx.beginPath();
  ctx.arc(128 + (variant - 1) * 28, 128, 36, 0, Math.PI * 2);
  ctx.fill();

  // Layered painterly hills / classical vignette
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, 215);
  ctx.quadraticCurveTo(78, 165 + (variant % 2) * 18, 154, 205);
  ctx.quadraticCurveTo(212, 180, 256, 210);
  ctx.lineTo(256, 320);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(128, 228, 256, 255);
  ctx.lineTo(256, 320);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();

  // Subtle gilded inner mat line
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 304);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#FAF3DF';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 82 : 92;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 106, cy + Math.sin(a) * 106);
    ctx.stroke();
  }

  // Clock hands (~10:10 classical pose)
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 46, cy - 34);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 58, cy - 52);
  ctx.stroke();

  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BOARD_SIZE = 8;
const CELL_SIZE = 0.88;
const BOARD_SPAN = BOARD_SIZE * CELL_SIZE;
const DECK_Y = 0.14;
const DISC_RADIUS = 0.35;
const DISC_HEIGHT = 0.14;
const DISC_BASE_Y = DECK_Y + DISC_HEIGHT * 0.5 + 0.012;

interface FlipAnim {
  fromColor: 'B' | 'W';
  toColor: 'B' | 'W';
  startTime: number;
  duration: number;
  axis: 'x' | 'z';
}

interface DropAnim {
  startTime: number;
  duration: number;
}

function cellToWorld(idx: number): [number, number] {
  const r = Math.floor(idx / 8);
  const c = idx % 8;
  const x = (c - 3.5) * CELL_SIZE;
  const z = (r - 3.5) * CELL_SIZE;
  return [x, z];
}

function createOthelloGridTexture(): THREE.CanvasTexture {
  const S = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Rich tournament emerald baize gradient (brightened corners for clear disc contrast)
  const grad = ctx.createRadialGradient(S / 2, S / 2, 60, S / 2, S / 2, S * 0.72);
  grad.addColorStop(0, '#148459');
  grad.addColorStop(0.65, '#116F4A');
  grad.addColorStop(1, '#0F5C3E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Subtle woven baize texture specks
  for (let i = 0; i < 4200; i++) {
    const x = ((i * 7919) % S);
    const y = ((i * 104729) % S);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }

  const cellPx = S / 8;

  // Checkerboard subtle tonal contrast for crisp cell readability
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
        ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
      }
    }
  }

  // Crisp black grid lines
  ctx.strokeStyle = 'rgba(7, 26, 18, 0.85)';
  ctx.lineWidth = 3.5;
  for (let i = 0; i <= 8; i++) {
    const p = i * cellPx;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, S);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(S, p);
    ctx.stroke();
  }

  // Outer perimeter line
  ctx.strokeStyle = '#041E14';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, S - 10, S - 10);

  // 4 classic WOF Othello star points
  ctx.fillStyle = '#041E14';
  for (const r of [2, 6]) {
    for (const c of [2, 6]) {
      ctx.beginPath();
      ctx.arc(c * cellPx, r * cellPx, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface Othello3DCanvasProps {
  board: OthelloDisc[];
  legalMoves: number[];
  lastMove: number | null;
  lastFlipped: number[];
  moveCount: number;
  canInteract: boolean;
  onCellClick: (cellIndex: number) => void;
  onWebglError: () => void;
  resetTrigger: number;
}

function Othello3DCanvas({
  board,
  legalMoves,
  lastMove,
  lastFlipped,
  moveCount,
  canInteract,
  onCellClick,
  onWebglError,
  resetTrigger,
}: Othello3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const legalSetRef = useRef<Set<number>>(new Set(legalMoves));
  legalSetRef.current = new Set(legalMoves);
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const discsGroupRef = useRef<THREE.Group | null>(null);
  const legalGroupRef = useRef<THREE.Group | null>(null);
  const lastMarkerRef = useRef<THREE.Mesh | null>(null);
  const hoverRingRef = useRef<THREE.Mesh | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const discMapRef = useRef<Map<number, { group: THREE.Group; color: 'B' | 'W' }>>(new Map());
  const flipAnimsRef = useRef<Map<number, FlipAnim>>(new Map());
  const dropAnimsRef = useRef<Map<number, DropAnim>>(new Map());
  const sharedRef = useRef<{
    topHalfGeo: THREE.CylinderGeometry;
    botHalfGeo: THREE.CylinderGeometry;
    rimGeo: THREE.TorusGeometry;
    dimpleGeo: THREE.CylinderGeometry;
    blackMat: THREE.MeshStandardMaterial;
    whiteMat: THREE.MeshStandardMaterial;
    rimMat: THREE.MeshStandardMaterial;
    legalDotGeo: THREE.CylinderGeometry;
    legalDotMat: THREE.MeshStandardMaterial;
  } | null>(null);

  // Initialize Three.js scene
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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480, false);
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
    scene.background = new THREE.Color('#0D1D19');
    scene.fog = new THREE.Fog('#0D1D19', 18, 46);

    const initAspect = (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480);
    const camera = new THREE.PerspectiveCamera(
      initAspect < 1 ? Math.min(68, 44 / Math.pow(initAspect, 0.55)) : 44,
      initAspect,
      0.1,
      160
    );
    const defaultCam = new THREE.Vector3(0, 5.6, 8.6);
    const introStartCam = new THREE.Vector3(0.7, 7.0, 10.2);
    const defaultTarget = new THREE.Vector3(0, 0.15, -0.35);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.12;
    controls.minDistance = 5.0;
    controls.maxDistance = 12.8;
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

    // Studio & Chandelier Lighting
    const hemi = new THREE.HemisphereLight('#FFFBEB', '#1E293B', 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(5.5, 11.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const d = 6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.5);
    fillLight.position.set(-6, 7, -5);
    scene.add(fillLight);

    const chandelierLight = new THREE.PointLight('#FEF3C7', 1.2, 24, 1.4);
    chandelierLight.position.set(0, 6.8, 1.2);
    scene.add(chandelierLight);

    // =========================================================================
    // Victorian Emerald Parlor Salon (Câu Lạc Bộ Quý Tộc)
    // =========================================================================
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Deep emerald salon sky dome (disposed cleanly with scene)
    sceneryGroup.add(createSkyDomeMesh('#091915', '#13312A', '#1E4339', 72));

    const FLOOR_Y = -2.35;

    // Warm herringbone parquet floor & emerald/gold medallion carpet
    const parquetTex = createParquetTexture('#5C3822', '#3D2314', 9);
    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(30, 56),
      new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.62, metalness: 0.05 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = FLOOR_Y;
    floorMesh.receiveShadow = true;
    sceneryGroup.add(floorMesh);

    const carpetTex = createOrientalRugTexture('#064E3B', '#D4AF37', '#1E293B');
    const carpetMesh = new THREE.Mesh(
      new THREE.CircleGeometry(8.6, 56),
      new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.88, metalness: 0.02 })
    );
    carpetMesh.rotation.x = -Math.PI / 2;
    carpetMesh.position.y = -2.32;
    carpetMesh.receiveShadow = true;
    sceneryGroup.add(carpetMesh);

    // Refined Burl-Walnut & Brass Salon Table (r = 6.0, top flush at Y = -0.245)
    const burlWalnutTex = createWoodTexture('#4E2A16', '#241108', 2, 43);
    const burlWalnutMat = new THREE.MeshStandardMaterial({
      map: burlWalnutTex,
      roughness: 0.34,
      metalness: 0.08,
    });
    const salonBrassMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.25,
      metalness: 0.82,
    });

    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(6.0, 6.08, 0.28, 56),
      burlWalnutMat
    );
    tableTop.position.y = -0.385;
    tableTop.receiveShadow = true;
    sceneryGroup.add(tableTop);

    const brassRimRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.04, 0.055, 12, 64),
      salonBrassMat
    );
    brassRimRing.rotation.x = Math.PI / 2;
    brassRimRing.position.y = -0.27;
    sceneryGroup.add(brassRimRing);

    const tablePedestal = createTableUnderframe({
      width: 10.6,
      depth: 10.6,
      topY: -0.52,
      floorY: FLOOR_Y,
      mat: burlWalnutMat,
      style: 'pedestal',
    });
    sceneryGroup.add(tablePedestal);

    // Two emerald velvet parlor chairs facing the board
    const southParlorChair = createSeatProp('leather-chair', '#065F46');
    southParlorChair.position.set(0, FLOOR_Y, 6.6);
    southParlorChair.rotation.y = Math.PI;
    sceneryGroup.add(southParlorChair);

    const northParlorChair = createSeatProp('leather-chair', '#065F46');
    northParlorChair.position.set(0, FLOOR_Y, -6.6);
    northParlorChair.rotation.y = 0;
    sceneryGroup.add(northParlorChair);

    // Low tabletop props strictly outside board (±4.00): Brass Pocket Watch + Porcelain Espresso Cup
    const watchGrp = new THREE.Group();
    const watchCase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24),
      salonBrassMat
    );
    watchCase.position.y = 0.035;
    const watchDial = new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 20),
      new THREE.MeshStandardMaterial({ color: '#FEFCE8', roughness: 0.25 })
    );
    watchDial.rotation.x = -Math.PI / 2;
    watchDial.position.y = 0.072;
    const watchCrown = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.014, 8, 16),
      salonBrassMat
    );
    watchCrown.rotation.x = Math.PI / 2;
    watchCrown.position.set(0, 0.04, -0.28);
    // Short coiled brass chain
    for (let i = 0; i < 6; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 10), salonBrassMat);
      link.rotation.x = Math.PI / 2;
      link.position.set(-0.08 - i * 0.065, 0.012, -0.34 - Math.sin(i * 0.7) * 0.08);
      watchGrp.add(link);
    }
    watchGrp.add(watchCase, watchDial, watchCrown);
    watchGrp.position.set(4.85, -0.24, -1.85);
    watchGrp.rotation.y = -0.35;
    sceneryGroup.add(watchGrp);

    const cupGrp = new THREE.Group();
    const porcelainMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.16 });
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.045, 24), porcelainMat);
    saucer.position.y = 0.022;
    const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.01, 6, 24), salonBrassMat);
    saucerRim.rotation.x = Math.PI / 2;
    saucerRim.position.y = 0.046;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.26, 20), porcelainMat);
    cup.position.y = 0.17;
    const cupHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 8, 16, Math.PI * 1.4),
      porcelainMat
    );
    cupHandle.position.set(0.18, 0.18, 0);
    cupHandle.rotation.z = -Math.PI * 0.7;
    const espresso = new THREE.Mesh(
      new THREE.CircleGeometry(0.155, 18),
      new THREE.MeshStandardMaterial({ color: '#271209', roughness: 0.18 })
    );
    espresso.rotation.x = -Math.PI / 2;
    espresso.position.y = 0.285;
    cupGrp.add(saucer, saucerRim, cup, cupHandle, espresso);
    cupGrp.position.set(4.85, -0.24, -1.22);
    sceneryGroup.add(cupGrp);

    // Outer Victorian Salon Ring (r = 14.6..16.0, strictly outside maxDistance = 12.8, castShadow = false)
    const dadoMat = new THREE.MeshStandardMaterial({ color: '#3E2214', roughness: 0.52 });
    const emeraldWallMat = new THREE.MeshStandardMaterial({ color: '#104336', roughness: 0.76 });
    const sconceBulbMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    const wallSegments = 12;
    const salonR = 16.0;
    const segW = 2 * salonR * Math.tan(Math.PI / wallSegments) + 0.25;
    const paintingTextures = [0, 1, 2].map((v) => createParlorPaintingTexture(v));

    for (let i = 0; i < wallSegments; i++) {
      const ang = (i / wallSegments) * Math.PI * 2;
      const seg = new THREE.Group();
      seg.position.set(Math.sin(ang) * salonR, FLOOR_Y, Math.cos(ang) * salonR);
      seg.lookAt(0, FLOOR_Y, 0);

      // Lower walnut wainscoting dado
      const dado = new THREE.Mesh(new THREE.BoxGeometry(segW, 3.2, 0.35), dadoMat);
      dado.position.y = 1.6;
      // Upper emerald salon wallpaper
      const upper = new THREE.Mesh(new THREE.BoxGeometry(segW, 6.8, 0.28), emeraldWallMat);
      upper.position.set(0, 6.6, -0.04);
      // Brass chair rail & crown trim
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.14, 0.44), salonBrassMat);
      rail.position.y = 3.22;
      const crown = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.32, 0.5), dadoMat);
      crown.position.y = 9.9;
      // Pilaster column on left edge
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.45, 10.0, 0.56), dadoMat);
      pilaster.position.set(-segW / 2, 5.0, 0.06);
      seg.add(dado, upper, rail, crown, pilaster);

      // Gilded framed paintings on alternating walls (skip north clock wall i === 6)
      if (i % 2 === 1) {
        const pTex = paintingTextures[i % paintingTextures.length];
        const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.9, 0.18), salonBrassMat);
        frameOuter.position.set(0, 5.85, 0.16);
        const canvasMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(2.7, 3.4),
          new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.55 })
        );
        canvasMesh.position.set(0, 5.85, 0.26);
        seg.add(frameOuter, canvasMesh);
      }

      // Warm brass wall sconces on even pilasters
      if (i % 2 === 0) {
        const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.1), salonBrassMat);
        backplate.position.set(-segW / 2, 5.8, 0.38);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), salonBrassMat);
        arm.rotation.x = Math.PI / 2;
        arm.position.set(-segW / 2, 5.65, 0.58);
        const shade = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), sconceBulbMat);
        shade.scale.set(1, 1.25, 1);
        shade.position.set(-segW / 2, 5.9, 0.75);
        seg.add(backplate, arm, shade);
      }

      sceneryGroup.add(seg);
    }

    // 4 Potted Victorian Parlor Palms with graceful arched 3-segment curved fronds in brass-banded planters
    const urnMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.3 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#2B1B12', roughness: 0.95 });
    const palmStemMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.7 });
    const palmBladeMat = new THREE.MeshStandardMaterial({
      color: '#15803D',
      roughness: 0.56,
      side: THREE.DoubleSide,
    });
    const palmTipMat = new THREE.MeshStandardMaterial({
      color: '#16A34A',
      roughness: 0.52,
      side: THREE.DoubleSide,
    });

    // Tapered lancet palm frond blade shape for arched multi-segment fronds
    const makeBladeGeo = (width: number, length: number): THREE.ShapeGeometry => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.quadraticCurveTo(width * 0.65, length * 0.38, 0, length);
      sh.quadraticCurveTo(-width * 0.65, length * 0.38, 0, 0);
      return new THREE.ShapeGeometry(sh, 8);
    };
    const frondSegGeos = [
      makeBladeGeo(0.38, 0.92),
      makeBladeGeo(0.46, 1.02),
      makeBladeGeo(0.32, 0.88),
    ];

    const palmAngles = [0.55, 2.52, -2.52, -0.55];
    for (const ang of palmAngles) {
      const pGrp = new THREE.Group();
      const urn = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 1.35, 16), urnMat);
      urn.position.y = 0.675;
      const urnBandTop = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.052, 8, 20), salonBrassMat);
      urnBandTop.rotation.x = Math.PI / 2;
      urnBandTop.position.y = 1.24;
      const urnBandLow = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.036, 8, 20), salonBrassMat);
      urnBandLow.rotation.x = Math.PI / 2;
      urnBandLow.position.y = 0.48;
      const soil = new THREE.Mesh(new THREE.CircleGeometry(0.63, 16), soilMat);
      soil.rotation.x = -Math.PI / 2;
      soil.position.y = 1.33;
      pGrp.add(urn, urnBandTop, urnBandLow, soil);

      // 3 slender central cane stems rising from soil
      const stemSpecs: Array<[number, number, number, number]> = [
        [0, 0, 1.25, 0],
        [0.14, 0.09, 1.05, 0.14],
        [-0.12, -0.1, 0.95, -0.12],
      ];
      for (const [sx, sz, sh, tilt] of stemSpecs) {
        const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, sh, 8), palmStemMat);
        cane.position.set(sx, 1.3 + sh * 0.5, sz);
        cane.rotation.z = tilt;
        pGrp.add(cane);
      }

      // 10 graceful arching palm fronds (3 curved blade segments each)
      for (let f = 0; f < 10; f++) {
        const fa = (f / 10) * Math.PI * 2 + (f % 2) * 0.12;
        const tier = f % 3;
        const frondPivot = new THREE.Group();
        frondPivot.position.set(Math.cos(fa) * 0.08, 1.95 + tier * 0.28, Math.sin(fa) * 0.08);
        frondPivot.rotation.y = -fa + Math.PI / 2;

        // Slender petiole stalk + 3 progressively curving blade segments
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.65, 6), palmStemMat);
        stalk.position.y = 0.3;
        stalk.rotation.x = 0.24;
        frondPivot.add(stalk);

        const seg1 = new THREE.Group();
        seg1.position.set(0, 0.58, 0.14);
        seg1.rotation.x = 0.42 + tier * 0.06;
        const blade1 = new THREE.Mesh(frondSegGeos[0], palmBladeMat);
        seg1.add(blade1);

        const seg2 = new THREE.Group();
        seg2.position.set(0, 0.82, 0);
        seg2.rotation.x = 0.46;
        const blade2 = new THREE.Mesh(frondSegGeos[1], palmBladeMat);
        seg2.add(blade2);

        const seg3 = new THREE.Group();
        seg3.position.set(0, 0.90, 0);
        seg3.rotation.x = 0.52;
        const blade3 = new THREE.Mesh(frondSegGeos[2], palmTipMat);
        seg3.add(blade3);

        seg2.add(seg3);
        seg1.add(seg2);
        frondPivot.add(seg1);
        pGrp.add(frondPivot);
      }

      const r = 14.6;
      pGrp.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      sceneryGroup.add(pGrp);
    }

    // Tall Victorian Grandfather Clock with swinging brass pendulum at north wall
    const gfClock = new THREE.Group();
    const clockCabinetMat = new THREE.MeshStandardMaterial({ color: '#472412', roughness: 0.42 });
    const clockBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 1.15), clockCabinetMat);
    clockBase.position.y = 0.675;
    const clockWaist = new THREE.Mesh(new THREE.BoxGeometry(1.58, 3.85, 0.95), clockCabinetMat);
    clockWaist.position.y = 3.25;
    const clockRecess = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 3.1, 0.16),
      new THREE.MeshStandardMaterial({ color: '#110905', roughness: 0.9 })
    );
    clockRecess.position.set(0, 3.25, 0.44);
    const clockHood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.95, 1.1), clockCabinetMat);
    clockHood.position.y = 6.15;
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 28),
      new THREE.MeshStandardMaterial({ map: createClockFaceTexture(), roughness: 0.3 })
    );
    clockFace.position.set(0, 6.18, 0.56);
    const clockBezel = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 10, 28), salonBrassMat);
    clockBezel.position.set(0, 6.18, 0.56);
    gfClock.add(clockBase, clockWaist, clockRecess, clockHood, clockFace, clockBezel);

    // Brass finials atop clock hood
    for (const fx of [-0.72, 0, 0.72]) {
      const fin = new THREE.Mesh(new THREE.SphereGeometry(fx === 0 ? 0.16 : 0.12, 12, 10), salonBrassMat);
      fin.position.set(fx, fx === 0 ? 7.36 : 7.22, 0);
      gfClock.add(fin);
    }

    // Swinging brass pendulum pivot
    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(0, 4.7, 0.54);
    const pendRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 8), salonBrassMat);
    pendRod.position.y = -1.175;
    const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20), salonBrassMat);
    pendBob.rotation.x = Math.PI / 2;
    pendBob.position.y = -2.32;
    pendulumPivot.add(pendRod, pendBob);
    gfClock.add(pendulumPivot);

    gfClock.position.set(0, FLOOR_Y, -14.8);
    sceneryGroup.add(gfClock);

    // Walnut outer board frame
    const walnutTex = createWoodTexture('#5C3A21', '#2B1609', 2, 17);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const frameWidth = BOARD_SPAN + 0.96;
    const frameBase = new THREE.Mesh(
      new RoundedBoxGeometry(frameWidth, 0.36, frameWidth, 3, 0.08),
      walnutMat
    );
    frameBase.position.y = -0.065;
    frameBase.castShadow = true;
    frameBase.receiveShadow = true;
    scene.add(frameBase);

    // Subtle brass inlay border seated flush onto frameBase (y = 0.125 -> bottom 0.105 embedded in +0.115 frame top, zero air gap)
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.3,
      metalness: 0.78,
    });
    const inlaySpan = BOARD_SPAN + 0.14;
    const inlayBars: Array<[number, number, number, number]> = [
      [0, -inlaySpan / 2, inlaySpan + 0.06, 0.06],
      [0, inlaySpan / 2, inlaySpan + 0.06, 0.06],
      [-inlaySpan / 2, 0, 0.06, inlaySpan],
      [inlaySpan / 2, 0, 0.06, inlaySpan],
    ];
    for (const [bx, bz, bw, bd] of inlayBars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.04, bd), brassMat);
      bar.position.set(bx, 0.125, bz);
      scene.add(bar);
    }

    // Emerald baize 8x8 playing deck
    const gridTex = createOthelloGridTexture();
    const deckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_SPAN, 0.08, BOARD_SPAN),
      new THREE.MeshStandardMaterial({
        map: gridTex,
        roughness: 0.85,
        metalness: 0.03,
      })
    );
    deckMesh.position.y = DECK_Y - 0.04;
    deckMesh.receiveShadow = true;
    scene.add(deckMesh);

    // Invisible cell hitboxes for accurate raycasting
    const hitGroup = new THREE.Group();
    const hitGeo = new THREE.PlaneGeometry(CELL_SIZE * 0.96, CELL_SIZE * 0.96);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMeshes: THREE.Mesh[] = [];
    for (let idx = 0; idx < 64; idx++) {
      const [x, z] = cellToWorld(idx);
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.rotation.x = -Math.PI / 2;
      hit.position.set(x, DECK_Y + 0.02, z);
      hit.userData.cellIndex = idx;
      hitGroup.add(hit);
      hitMeshes.push(hit);
    }
    scene.add(hitGroup);

    // Last move amber ring
    const lastMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.43, 36),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.75,
        side: THREE.DoubleSide,
        roughness: 0.3,
      })
    );
    lastMarker.rotation.x = -Math.PI / 2;
    lastMarker.position.y = DECK_Y + 0.008;
    lastMarker.visible = false;
    scene.add(lastMarker);
    lastMarkerRef.current = lastMarker;

    // Hover ring on legal cells
    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.30, 0.39, 32),
      new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#FACC15',
        emissiveIntensity: 0.85,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = DECK_Y + 0.012;
    hoverRing.visible = false;
    scene.add(hoverRing);
    hoverRingRef.current = hoverRing;

    // Dynamic groups
    const discsGroup = new THREE.Group();
    scene.add(discsGroup);
    discsGroupRef.current = discsGroup;

    const legalGroup = new THREE.Group();
    scene.add(legalGroup);
    legalGroupRef.current = legalGroup;

    // Shared 2-sided disc geometries & materials
    sharedRef.current = {
      topHalfGeo: new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS * 1.01, DISC_HEIGHT * 0.5, 36),
      botHalfGeo: new THREE.CylinderGeometry(DISC_RADIUS * 1.01, DISC_RADIUS, DISC_HEIGHT * 0.5, 36),
      rimGeo: new THREE.TorusGeometry(DISC_RADIUS * 0.99, 0.016, 10, 36),
      dimpleGeo: new THREE.CylinderGeometry(DISC_RADIUS * 0.74, DISC_RADIUS * 0.78, 0.012, 32),
      blackMat: new THREE.MeshStandardMaterial({
        color: '#17191E',
        roughness: 0.24,
        metalness: 0.16,
      }),
      whiteMat: new THREE.MeshStandardMaterial({
        color: '#F8FAFC',
        roughness: 0.2,
        metalness: 0.08,
      }),
      rimMat: new THREE.MeshStandardMaterial({
        color: '#94A3B8',
        roughness: 0.32,
        metalness: 0.65,
      }),
      legalDotGeo: new THREE.CylinderGeometry(0.11, 0.11, 0.025, 24),
      legalDotMat: new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#EAB308',
        emissiveIntensity: 0.85,
        roughness: 0.25,
        transparent: true,
        opacity: 0.88,
      }),
    };

    // Raycaster & < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downActive = false;

    const getCellFromEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const idx = hits[0].object.userData.cellIndex;
      return typeof idx === 'number' ? idx : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
      downActive = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!canInteractRef.current) {
        hoverRing.visible = false;
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const idx = getCellFromEvent(e);
      if (idx !== null && legalSetRef.current.has(idx)) {
        const [x, z] = cellToWorld(idx);
        hoverRing.position.set(x, DECK_Y + 0.015, z);
        hoverRing.visible = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoverRing.visible = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downActive) return;
      downActive = false;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
      if (!canInteractRef.current) return;
      const idx = getCellFromEvent(e);
      if (idx !== null && legalSetRef.current.has(idx)) {
        onCellClickRef.current(idx);
      }
    };

    const onPointerLeave = () => {
      downActive = false;
      hoverRing.visible = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver with immediate render
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? Math.min(68, 44 / Math.pow(aspect, 0.55)) : 44;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        renderer.render(scene, camera);
      }
    });
    ro.observe(container);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);

      if (introActive) {
        const t = Math.min(1, (now - introStart) / 680);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartCam, defaultCam, ease);
        if (t >= 1) introActive = false;
      }

      // Animate newly dropped discs
      dropAnimsRef.current.forEach((anim, idx) => {
        const entry = discMapRef.current.get(idx);
        if (!entry) {
          dropAnimsRef.current.delete(idx);
          return;
        }
        const raw = (now - anim.startTime) / anim.duration;
        if (raw >= 1) {
          entry.group.position.y = DISC_BASE_Y;
          entry.group.scale.set(1, 1, 1);
          dropAnimsRef.current.delete(idx);
          return;
        }
        if (raw < 0) return;
        const ease = 1 - Math.pow(1 - raw, 3);
        entry.group.position.y = DISC_BASE_Y + (1 - ease) * 0.9;
        const s = 0.72 + ease * 0.28;
        entry.group.scale.set(s, s, s);
      });

      // Animate staggered wave 180-degree flips
      flipAnimsRef.current.forEach((anim, idx) => {
        const entry = discMapRef.current.get(idx);
        if (!entry) {
          flipAnimsRef.current.delete(idx);
          return;
        }
        const elapsed = now - anim.startTime;
        if (elapsed < 0) {
          // Waiting for wave delay: keep old face up
          entry.group.rotation.x = anim.fromColor === 'B' ? 0 : Math.PI;
          entry.group.rotation.z = 0;
          entry.group.position.y = DISC_BASE_Y;
          return;
        }
        const t = Math.min(1, elapsed / anim.duration);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const startAngle = anim.fromColor === 'B' ? 0 : Math.PI;
        const endAngle = anim.toColor === 'B' ? 0 : Math.PI;
        const angle = startAngle + (endAngle - startAngle) * ease;

        if (anim.axis === 'x') {
          entry.group.rotation.x = angle;
          entry.group.rotation.z = 0;
        } else {
          entry.group.rotation.x = 0;
          entry.group.rotation.z = angle;
        }
        entry.group.position.y = DISC_BASE_Y + Math.sin(t * Math.PI) * 0.72;

        if (t >= 1) {
          entry.group.rotation.x = anim.toColor === 'B' ? 0 : Math.PI;
          entry.group.rotation.z = 0;
          entry.group.position.y = DISC_BASE_Y;
          flipAnimsRef.current.delete(idx);
        }
      });

      // Gentle pulse on golden legal move dots
      if (legalGroupRef.current && legalGroupRef.current.children.length > 0) {
        const pulse = 0.88 + Math.sin(now * 0.0055) * 0.18;
        for (let i = 0; i < legalGroupRef.current.children.length; i++) {
          const dot = legalGroupRef.current.children[i];
          dot.scale.set(pulse, 1, pulse);
        }
      }

      // Gentle Victorian grandfather clock pendulum swing
      pendulumPivot.rotation.z = Math.sin(now * 0.0022) * 0.2;

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', cancelIntro);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      discMapRef.current.clear();
      flipAnimsRef.current.clear();
      dropAnimsRef.current.clear();
      sharedRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  // Reset camera when user clicks button
  useEffect(() => {
    if (resetTrigger > 0) resetCamRef.current?.();
  }, [resetTrigger]);

  // Synchronize board discs, staggered flips, lastMove marker & legal move dots
  useEffect(() => {
    const discsGroup = discsGroupRef.current;
    const legalGroup = legalGroupRef.current;
    const shared = sharedRef.current;
    if (!discsGroup || !legalGroup || !shared) return;

    const now = performance.now();
    const flippedSet = new Set(lastFlipped);
    const originR = lastMove !== null ? Math.floor(lastMove / 8) : 3.5;
    const originC = lastMove !== null ? lastMove % 8 : 3.5;

    // Remove discs that are no longer on board (e.g. rematch)
    discMapRef.current.forEach((entry, idx) => {
      if (board[idx] === null) {
        discsGroup.remove(entry.group);
        discMapRef.current.delete(idx);
        flipAnimsRef.current.delete(idx);
        dropAnimsRef.current.delete(idx);
      }
    });

    // Add or flip discs
    for (let idx = 0; idx < 64; idx++) {
      const targetColor = board[idx];
      if (!targetColor) continue;

      const existing = discMapRef.current.get(idx);
      const [x, z] = cellToWorld(idx);

      if (!existing) {
        const group = new THREE.Group();
        const topHalf = new THREE.Mesh(shared.topHalfGeo, shared.blackMat);
        topHalf.position.y = DISC_HEIGHT * 0.25;
        topHalf.castShadow = true;
        topHalf.receiveShadow = true;

        const botHalf = new THREE.Mesh(shared.botHalfGeo, shared.whiteMat);
        botHalf.position.y = -DISC_HEIGHT * 0.25;
        botHalf.castShadow = true;
        botHalf.receiveShadow = true;

        const rim = new THREE.Mesh(shared.rimGeo, shared.rimMat);
        rim.rotation.x = Math.PI / 2;

        const topDimple = new THREE.Mesh(shared.dimpleGeo, shared.blackMat);
        topDimple.position.y = DISC_HEIGHT * 0.5 + 0.002;
        const botDimple = new THREE.Mesh(shared.dimpleGeo, shared.whiteMat);
        botDimple.position.y = -(DISC_HEIGHT * 0.5 + 0.002);

        group.add(topHalf, botHalf, rim, topDimple, botDimple);
        group.position.set(x, DISC_BASE_Y, z);
        group.rotation.x = targetColor === 'B' ? 0 : Math.PI;

        discsGroup.add(group);
        discMapRef.current.set(idx, { group, color: targetColor });

        if (moveCount > 0 && idx === lastMove) {
          dropAnimsRef.current.set(idx, { startTime: now, duration: 240 });
        }
      } else if (existing.color !== targetColor) {
        const prevColor = existing.color;
        existing.color = targetColor;

        if (flippedSet.has(idx) && lastMove !== null) {
          const r = Math.floor(idx / 8);
          const c = idx % 8;
          const dist = Math.hypot(r - originR, c - originC);
          const axis: 'x' | 'z' = Math.abs(r - originR) >= Math.abs(c - originC) ? 'x' : 'z';
          flipAnimsRef.current.set(idx, {
            fromColor: prevColor,
            toColor: targetColor,
            startTime: now + Math.round(dist * 75),
            duration: 380,
            axis,
          });
        } else {
          existing.group.rotation.x = targetColor === 'B' ? 0 : Math.PI;
          existing.group.rotation.z = 0;
          existing.group.position.y = DISC_BASE_Y;
        }
      }
    }

    // Last move marker
    if (lastMarkerRef.current) {
      if (lastMove !== null) {
        const [lx, lz] = cellToWorld(lastMove);
        lastMarkerRef.current.position.set(lx, DECK_Y + 0.008, lz);
        lastMarkerRef.current.visible = true;
      } else {
        lastMarkerRef.current.visible = false;
      }
    }

    // Rebuild legal move golden dots
    while (legalGroup.children.length > 0) {
      legalGroup.remove(legalGroup.children[0]);
    }
    if (canInteract) {
      for (let i = 0; i < legalMoves.length; i++) {
        const idx = legalMoves[i];
        const [lx, lz] = cellToWorld(idx);
        const dot = new THREE.Mesh(shared.legalDotGeo, shared.legalDotMat);
        dot.position.set(lx, DECK_Y + 0.015, lz);
        legalGroup.add(dot);
      }
    }
  }, [board, legalMoves, lastMove, lastFlipped, moveCount, canInteract]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
}

export function OthelloView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const st = room.gameState as OthelloState;
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [resetTrigger, setResetTrigger] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const prevMoveCountRef = useRef(st.moveCount);
  const prevWinnerRef = useRef<number | null>(st.winnerSeat);

  const handleWebglError = useCallback(() => setViewMode('2d'), []);

  useEffect(() => {
    const moved = st.moveCount > prevMoveCountRef.current;
    const winnerJustSet = st.winnerSeat !== null && prevWinnerRef.current === null;
    const timers: number[] = [];

    if (moved) {
      playMoveSfx();
      const flipTicks = Math.min(6, st.lastFlipped.length);
      for (let i = 0; i < flipTicks; i++) {
        timers.push(
          window.setTimeout(() => {
            playFlipTickSfx(i);
          }, (i + 1) * 75)
        );
      }
      if (st.lastPassedColor && st.winnerSeat === null) {
        timers.push(
          window.setTimeout(() => {
            playCheckAlertSfx();
          }, Math.max(160, (flipTicks + 1) * 75))
        );
      }
    }

    if (winnerJustSet) {
      const fireOutcome = () => {
        if (mySeatIndex >= 0 && st.winnerSeat === mySeatIndex) {
          playWinSfx();
        } else if (st.winnerSeat !== -1) {
          playLoseSfx();
        }
      };
      if (moved) {
        timers.push(window.setTimeout(fireOutcome, 380));
      } else {
        fireOutcome();
      }
    }

    prevMoveCountRef.current = st.moveCount;
    prevWinnerRef.current = st.winnerSeat;

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [st.moveCount, st.lastFlipped.length, st.lastPassedColor, st.winnerSeat, mySeatIndex]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionError]);

  const myColor: 'B' | 'W' | null =
    mySeatIndex === 0 ? 'B' : mySeatIndex === 1 ? 'W' : null;
  const isMyTurn = st.winnerSeat === null && myColor !== null && st.turn === myColor;

  const legalMoves = useMemo(
    () => (st.winnerSeat === null ? getLegalOthelloMoves(st.board, st.turn) : []),
    [st.board, st.turn, st.winnerSeat]
  );
  const legalSet = useMemo(() => new Set(legalMoves), [legalMoves]);
  const flippedSet = useMemo(() => new Set(st.lastFlipped), [st.lastFlipped]);

  const seat0 = room.seats[0];
  const seat1 = room.seats[1];
  const canRematch = room.mode === 'ai' || room.hostId === myPlayerId || mySeatIndex === 0;

  const handleMove = useCallback(
    async (cellIndex: number) => {
      if (!isMyTurn) return;
      const err = await onAction({ type: 'MOVE', cellIndex });
      if (err) setActionError(err);
    },
    [isMyTurn, onAction]
  );

  const handleResign = useCallback(async () => {
    if (st.winnerSeat !== null || mySeatIndex < 0) return;
    const err = await onAction({ type: 'RESIGN' });
    if (err) setActionError(err);
  }, [st.winnerSeat, mySeatIndex, onAction]);

  const turnLabel =
    st.winnerSeat !== null
      ? st.winnerSeat === -1
        ? 'Hòa cờ'
        : `${st.winnerSeat === 0 ? seat0?.name ?? 'Đen' : seat1?.name ?? 'Trắng'} thắng`
      : st.turn === 'B'
      ? `Lượt Đen (${seat0?.name ?? 'Đen'})`
      : `Lượt Trắng (${seat1?.name ?? 'Trắng'})`;

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {/* 3D or 2D Board Canvas */}
      {viewMode === '3d' ? (
        <Othello3DCanvas
          board={st.board}
          legalMoves={legalMoves}
          lastMove={st.lastMove}
          lastFlipped={st.lastFlipped}
          moveCount={st.moveCount}
          canInteract={isMyTurn}
          onCellClick={(idx) => void handleMove(idx)}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#0E1626] px-3 pt-16 pb-14">
          <div className="w-full max-w-[440px] rounded-2xl border-4 border-[#5C3A21] bg-[#462916] p-2.5 pt-1.5 pl-1.5 shadow-2xl">
            {/* Subtle A-H top rim coordinates */}
            <div className="mb-1 grid grid-cols-[16px_1fr] items-center">
              <span />
              <div className="grid grid-cols-8 text-center font-mono text-[10px] font-bold text-amber-200/70">
                {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((col) => (
                  <span key={col}>{col}</span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[16px_1fr] items-stretch">
              {/* Subtle 1-8 left rim coordinates */}
              <div className="grid grid-rows-8 items-center text-center font-mono text-[10px] font-bold text-amber-200/70">
                {['1', '2', '3', '4', '5', '6', '7', '8'].map((rowNum) => (
                  <span key={rowNum}>{rowNum}</span>
                ))}
              </div>

              {/* Emerald 8x8 Baize Field + 4 Classic WOF Star Points */}
              <div className="relative aspect-square w-full overflow-hidden rounded-lg border-2 border-[#042418] bg-[#0E6B47]">
                <div className="grid h-full w-full grid-cols-8 grid-rows-8">
                  {st.board.map((disc, idx) => {
                    const isLegal = isMyTurn && legalSet.has(idx);
                    const isLast = st.lastMove === idx;
                    const isFlipped = flippedSet.has(idx);
                    const r = Math.floor(idx / 8);
                    const c = idx % 8;
                    const originR = st.lastMove !== null ? Math.floor(st.lastMove / 8) : r;
                    const originC = st.lastMove !== null ? st.lastMove % 8 : c;
                    const chebyshevDist = Math.max(Math.abs(r - originR), Math.abs(c - originC));

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!isLegal}
                        onClick={() => void handleMove(idx)}
                        aria-label={`Ô ${String.fromCharCode(65 + c)}${r + 1}`}
                        className={`relative flex items-center justify-center border border-[#073B26]/80 transition-colors ${
                          (r + c) % 2 === 1 ? 'bg-black/[0.06]' : ''
                        } ${
                          isLegal ? 'cursor-pointer hover:bg-amber-300/20' : 'cursor-default'
                        } ${isLast ? 'ring-2 ring-inset ring-amber-400' : ''}`}
                      >
                        {disc ? (
                          <span
                            key={
                              isFlipped
                                ? `${idx}-${st.moveCount}`
                                : isLast && st.moveCount > 0
                                ? `last-${idx}-${st.moveCount}`
                                : `disc-${idx}`
                            }
                            style={
                              isFlipped
                                ? { animationDelay: `${chebyshevDist * 75}ms` }
                                : undefined
                            }
                            className={`h-[76%] w-[76%] rounded-full shadow-md ${
                              disc === 'B'
                                ? 'bg-gradient-to-br from-zinc-700 via-zinc-900 to-black ring-1 ring-white/15'
                                : 'bg-gradient-to-br from-white via-slate-100 to-slate-300 ring-1 ring-slate-400/50'
                            } ${
                              isFlipped
                                ? 'animate-fg-disc-flip ring-2 ring-emerald-300'
                                : isLast && st.moveCount > 0
                                ? 'animate-fg-pop'
                                : ''
                            }`}
                          />
                        ) : isLegal ? (
                          <span className="h-2.5 w-2.5 rounded-full bg-amber-300/90 shadow-[0_0_8px_rgba(250,204,21,0.9)]" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* 4 WOF star dots at (2,2), (2,6), (6,2), (6,6) */}
                {([
                  [2, 2],
                  [2, 6],
                  [6, 2],
                  [6, 6],
                ] as const).map(([sr, sc]) => (
                  <span
                    key={`star-${sr}-${sc}`}
                    aria-hidden="true"
                    style={{ left: `${(sc / 8) * 100}%`, top: `${(sr / 8) * 100}%` }}
                    className="pointer-events-none absolute z-10 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#041E14] ring-1 ring-emerald-400/20"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <span
              className={`h-2.5 w-2.5 rounded-full border ${
                st.turn === 'B'
                  ? 'border-white/40 bg-zinc-900'
                  : 'border-slate-400 bg-white'
              }`}
            />
            <span className="max-w-[130px] truncate sm:max-w-[200px]">{turnLabel}</span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-white/30 bg-zinc-900" />
              <span>{st.scores.B}</span>
            </span>
            <span className="text-white/30">/</span>
            <span className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-slate-400 bg-white" />
              <span>{st.scores.W}</span>
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => setResetTrigger((n) => n + 1)}
              title="Đặt lại góc nhìn"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0B1220]/85 text-slate-200 backdrop-blur-md transition hover:border-white/30 hover:text-white cursor-pointer"
            >
              <Compass className="h-4 w-4" />
            </button>
          )}
          {st.winnerSeat === null && mySeatIndex >= 0 && (
            <button
              type="button"
              onClick={() => void handleResign()}
              title="Đầu hàng"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/30 bg-[#0B1220]/85 px-2 text-xs font-semibold text-red-300 backdrop-blur-md transition hover:bg-red-950/60 hover:text-red-200 cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đầu hàng</span>
            </button>
          )}
          <div className="inline-flex items-center rounded-xl border border-white/15 bg-[#0B1220]/90 p-0.5 backdrop-blur-md">
            <button
              type="button"
              aria-label="Xem bàn Othello 3D"
              onClick={() => setViewMode('3d')}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '3d' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D</span>
            </button>
            <button
              type="button"
              aria-label="Xem bàn Othello 2D"
              onClick={() => setViewMode('2d')}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span>2D</span>
            </button>
          </div>
        </div>
      </div>

      {/* Forced Pass Notice */}
      {st.winnerSeat === null && st.lastPassedColor && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
          <div className="rounded-xl border border-amber-400/40 bg-amber-950/85 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow-lg backdrop-blur-md">
            Quân {st.lastPassedColor === 'B' ? 'Đen' : 'Trắng'} không có nước hợp lệ — tự động nhường lượt.
          </div>
        </div>
      )}

      {/* Action Error Pill */}
      {actionError && (
        <div className="pointer-events-none absolute inset-x-3 bottom-12 z-20 flex justify-center">
          <div className="rounded-xl border border-red-400/40 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-100 shadow-lg backdrop-blur-md">
            {actionError}
          </div>
        </div>
      )}

      {/* Endgame Banner */}
      {st.winnerSeat !== null && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-[#0B1220]/92 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {st.winnerSeat === -1
                    ? 'Ván đấu hòa!'
                    : `${st.winnerSeat === 0 ? seat0?.name ?? 'Đen' : seat1?.name ?? 'Trắng'} chiến thắng!`}
                </div>
                <div className="text-xs text-slate-300">
                  {st.winReason ?? `Tỷ số: Đen ${st.scores.B} - Trắng ${st.scores.W}`}
                </div>
              </div>
            </div>
            {canRematch && (
              <Button size="sm" variant="primary" onClick={() => void onRematch()}>
                <RotateCcw className="h-3.5 w-3.5" />
                Chơi lại
              </Button>
            )}
          </div>
        </div>
      )}

      <VictoryCelebration active={mySeatIndex >= 0 && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
