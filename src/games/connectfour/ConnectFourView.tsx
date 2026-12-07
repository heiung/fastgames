import type { CSSProperties } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Box, ChevronDown, Compass, Flag, Grid2X2, RotateCcw, Trophy } from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import type { ConnectFourDisc, ConnectFourState } from '@shared/games/connectfour';
import { playDiscDropSfx, playLoseSfx, playWinSfx } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createOrientalRugTexture,
  createParquetTexture,
  createSeatProp,
  createSkyDomeMesh,
} from '../sceneryBuilders';

const ROWS = 6;
const COLS = 7;
const CELL_PITCH = 0.94;
const HOLE_RADIUS = 0.37;
const DISC_RADIUS = 0.405;
const DISC_THICKNESS = 0.16;
const FRAME_WIDTH = COLS * CELL_PITCH + 0.56;
const FRAME_HEIGHT = ROWS * CELL_PITCH + 0.54;
const FRAME_BOTTOM_Y = 0.46;
const DROP_DURATION_MS = 420;

function cellToPos3D(row: number, col: number): [number, number] {
  const x = (col - 3) * CELL_PITCH;
  const y = FRAME_BOTTOM_Y + 0.27 + (ROWS - 1 - row + 0.5) * CELL_PITCH;
  return [x, y];
}

function bounceDropEase(t: number): number {
  // Realistic gravity acceleration followed by two crisp bounces inside the slot
  if (t < 0.64) {
    const u = t / 0.64;
    return u * u;
  }
  if (t < 0.86) {
    const u = (t - 0.64) / 0.22;
    return 1 - Math.sin(u * Math.PI) * 0.13;
  }
  const u = (t - 0.86) / 0.14;
  return 1 - Math.sin(u * Math.PI) * 0.038;
}

interface DropAnimation {
  startY: number;
  targetY: number;
  startTime: number;
  duration: number;
}

interface ConnectFour3DCanvasProps {
  board: ConnectFourDisc[];
  turn: 'R' | 'Y';
  winCells: number[] | null;
  lastMove: { row: number; col: number } | null;
  moveCount: number;
  canInteract: boolean;
  onColumnClick: (col: number) => void;
  onWebglError: () => void;
  resetTrigger: number;
}

function ConnectFour3DCanvas({
  board,
  turn,
  winCells,
  lastMove,
  moveCount,
  canInteract,
  onColumnClick,
  onWebglError,
  resetTrigger,
}: ConnectFour3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onColumnClickRef = useRef(onColumnClick);
  onColumnClickRef.current = onColumnClick;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const boardRef = useRef(board);
  boardRef.current = board;
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const discsGroupRef = useRef<THREE.Group | null>(null);
  const winGroupRef = useRef<THREE.Group | null>(null);
  const lastMoveGroupRef = useRef<THREE.Group | null>(null);
  const ghostDiscRef = useRef<THREE.Mesh | null>(null);
  const hoverColBarRef = useRef<THREE.Mesh | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const discMapRef = useRef<Map<number, { mesh: THREE.Group; color: 'R' | 'Y' }>>(new Map());
  const dropAnimsRef = useRef<Map<number, DropAnimation>>(new Map());
  const initializedRef = useRef<boolean>(false);
  const winRevealAtRef = useRef<number>(0);
  const lastMoveIdxRef = useRef<number | null>(null);

  const sharedRef = useRef<{
    discGeo: THREE.CylinderGeometry;
    innerRingGeo: THREE.TorusGeometry;
    redMat: THREE.MeshStandardMaterial;
    goldMat: THREE.MeshStandardMaterial;
    ghostRedMat: THREE.MeshStandardMaterial;
    ghostGoldMat: THREE.MeshStandardMaterial;
    winRingGeo: THREE.TorusGeometry;
    winMat: THREE.MeshStandardMaterial;
    lastRingGeo: THREE.TorusGeometry;
    lastRingMat: THREE.MeshStandardMaterial;
  } | null>(null);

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
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E6DDD0');
    scene.fog = new THREE.Fog('#D9CFC0', 22, 56);

    const initAspect = (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480);
    const camera = new THREE.PerspectiveCamera(
      initAspect < 1 ? Math.min(68, 43 / Math.pow(initAspect, 0.55)) : 43,
      initAspect,
      0.1,
      160
    );
    const defaultTarget = new THREE.Vector3(0, 3.35, 0);
    const defaultCam = new THREE.Vector3(0, 4.25, 13.0);
    const introStartCam = new THREE.Vector3(1.1, 5.2, 14.6);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 1.95;
    controls.minPolarAngle = 0.35;
    controls.minDistance = 7.4;
    controls.maxDistance = 15.8;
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

    // Warm Sunlit Family Playroom Lighting
    const hemi = new THREE.HemisphereLight('#FFFDF7', '#B69B7D', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(5, 10, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 28;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const backLight = new THREE.DirectionalLight('#FDE68A', 0.6);
    backLight.position.set(-5, 6, -8);
    scene.add(backLight);

    // =========================================================================
    // Cozy Sunlit Family Playroom (Phòng Trò Chơi Gia Đình)
    // =========================================================================
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Warm sunlit family loft sky dome (disposed cleanly with scene)
    sceneryGroup.add(createSkyDomeMesh('#B8C7D9', '#E6DDD0', '#F1EAE0', 74));

    const FLOOR_Y = -2.25;

    // Honey oak parquet floor & warm circular braided rug
    const honeyParquetTex = createParquetTexture('#B68652', '#8F6135', 9);
    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(32, 56),
      new THREE.MeshStandardMaterial({ map: honeyParquetTex, roughness: 0.58, metalness: 0.04 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = FLOOR_Y;
    floorMesh.receiveShadow = true;
    sceneryGroup.add(floorMesh);

    const braidedRugTex = createOrientalRugTexture('#92400E', '#F59E0B', '#1D4ED8');
    const rugMesh = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 56),
      new THREE.MeshStandardMaterial({ map: braidedRugTex, roughness: 0.9, metalness: 0.02 })
    );
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.y = FLOOR_Y + 0.03;
    rugMesh.receiveShadow = true;
    sceneryGroup.add(rugMesh);

    // Light-Oak Scandinavian Coffee Table (top surface flush at Y = 0.000 with basePlinth bottom)
    const lightOakTex = createWoodTexture('#D6B284', '#B58955', 2, 91);
    const lightOakMat = new THREE.MeshStandardMaterial({
      map: lightOakTex,
      roughness: 0.46,
      metalness: 0.04,
    });
    const coffeeTableTop = new THREE.Mesh(
      new RoundedBoxGeometry(12.6, 0.34, 8.2, 3, 0.08),
      lightOakMat
    );
    coffeeTableTop.position.y = -0.17;
    coffeeTableTop.receiveShadow = true;
    sceneryGroup.add(coffeeTableTop);

    const underApron = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.22, 6.7), lightOakMat);
    underApron.position.y = -0.43;
    sceneryGroup.add(underApron);

    // 4 splayed tapered Scandinavian oak legs reaching floor Y = -2.25
    const legGeo = new THREE.CylinderGeometry(0.23, 0.14, 2.02, 14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, lightOakMat);
        leg.position.set(sx * 5.25, -1.28, sz * 3.15);
        leg.rotation.z = sx * 0.11;
        leg.rotation.x = -sz * 0.11;
        sceneryGroup.add(leg);
      }
    }

    // Spare neat stacks of Red & Yellow discs seated flush at Y = 0.000 on coffee table corners
    const spareDiscGeo = new THREE.CylinderGeometry(DISC_RADIUS * 0.96, DISC_RADIUS * 0.96, DISC_THICKNESS, 28);
    const spareRedMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.26, metalness: 0.14 });
    const spareYellowMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.44 });

    for (let i = 0; i < 5; i++) {
      const rDisc = new THREE.Mesh(spareDiscGeo, spareRedMat);
      rDisc.position.set(-5.2 + (i % 2) * 0.025, 0.08 + i * (DISC_THICKNESS + 0.005), -2.4 + (i % 3) * 0.015);
      sceneryGroup.add(rDisc);

      const yDisc = new THREE.Mesh(spareDiscGeo, spareYellowMat);
      yDisc.position.set(5.2 - (i % 2) * 0.025, 0.08 + i * (DISC_THICKNESS + 0.005), 2.4 - (i % 3) * 0.015);
      sceneryGroup.add(yDisc);
    }
    // Single extra disc resting beside each stack
    const rLoose = new THREE.Mesh(spareDiscGeo, spareRedMat);
    rLoose.position.set(-4.3, 0.08, -2.55);
    const yLoose = new THREE.Mesh(spareDiscGeo, spareYellowMat);
    yLoose.position.set(4.3, 0.08, 2.52);
    sceneryGroup.add(rLoose, yLoose);

    // Ceramic mug on wooden coaster flush on coffee table (Y = 0.000)
    const mugGrp = new THREE.Group();
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.44, 0.04, 20),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.7 })
    );
    coaster.position.y = 0.02;
    const mugBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.26, 0.56, 22),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.24 })
    );
    mugBody.position.y = 0.32;
    const mugStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.285, 0.285, 0.12, 22),
      new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.3 })
    );
    mugStripe.position.y = 0.34;
    const mugHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.032, 8, 16, Math.PI * 1.25),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.24 })
    );
    mugHandle.position.set(0.28, 0.34, 0);
    mugHandle.rotation.z = -Math.PI * 0.62;
    const cocoa = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 18),
      new THREE.MeshStandardMaterial({ color: '#5C3317', roughness: 0.22 })
    );
    cocoa.rotation.x = -Math.PI / 2;
    cocoa.position.y = 0.57;
    mugGrp.add(coaster, mugBody, mugStripe, mugHandle, cocoa);
    mugGrp.position.set(5.05, 0, -2.35);
    mugGrp.rotation.y = -0.5;
    sceneryGroup.add(mugGrp);

    // 2 Plush Floor Poufs seated flush ON TOP of rugMesh at (±6.2, -2.22, -2.6) inside camera frustum
    const redPouf = createSeatProp('pouf', '#DC2626');
    redPouf.position.set(-6.2, FLOOR_Y + 0.03, -2.6);
    sceneryGroup.add(redPouf);

    const bluePouf = createSeatProp('pouf', '#2563EB');
    bluePouf.position.set(6.2, FLOOR_Y + 0.03, -2.6);
    sceneryGroup.add(bluePouf);

    // Outer Playroom Ring (r = 16.5..18.5, strictly outside maxDistance = 15.8, castShadow = false)
    const loftWall = new THREE.Mesh(
      new THREE.CylinderGeometry(18.5, 18.5, 14.2, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: '#E6DDD0', roughness: 0.86, side: THREE.BackSide })
    );
    loftWall.position.y = FLOOR_Y + 7.1;
    sceneryGroup.add(loftWall);

    // Warm sandstone lower plaster dado band
    const sandstoneDado = new THREE.Mesh(
      new THREE.CylinderGeometry(18.38, 18.38, 2.8, 40, 1, true),
      new THREE.MeshStandardMaterial({ color: '#C9BBA6', roughness: 0.82, side: THREE.BackSide })
    );
    sandstoneDado.position.y = FLOOR_Y + 1.4;
    sceneryGroup.add(sandstoneDado);

    const baseboard = new THREE.Mesh(
      new THREE.TorusGeometry(18.25, 0.24, 6, 40),
      lightOakMat
    );
    baseboard.rotation.x = Math.PI / 2;
    baseboard.position.y = FLOOR_Y + 0.24;
    sceneryGroup.add(baseboard);

    // Wooden birch cube shelves filled with colorful board-game boxes & toy blocks
    const birchMat = new THREE.MeshStandardMaterial({ color: '#DEC29B', roughness: 0.55 });
    const boxColors = ['#EF4444', '#3B82F6', '#F59E0B', '#10B981', '#8B5CF6', '#EC4899', '#06B6D4'];
    const boxMats = boxColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })
    );
    const buildCubeShelf = (seedOffset: number): THREE.Group => {
      const sGrp = new THREE.Group();
      // 3x3 cube grid frame (width 5.4, height 5.4, depth 1.25)
      for (const y of [0.12, 1.85, 3.6, 5.35]) {
        const horiz = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 1.25), birchMat);
        horiz.position.y = y;
        sGrp.add(horiz);
      }
      for (const x of [-2.62, -0.88, 0.88, 2.62]) {
        const vert = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.4, 1.25), birchMat);
        vert.position.set(x, 2.74, 0);
        sGrp.add(vert);
      }
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(5.36, 5.36, 0.08),
        new THREE.MeshStandardMaterial({ color: '#C8A97E', roughness: 0.7 })
      );
      back.position.set(0, 2.74, -0.58);
      sGrp.add(back);

      // Populate each of the 9 cubes with colorful game boxes or stacked blocks
      const colCenters = [-1.75, 0, 1.75];
      const rowBottoms = [0.22, 1.95, 3.7];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c + seedOffset;
          const cx = colCenters[c];
          const by = rowBottoms[r];
          if (idx % 3 === 0) {
            // Stack of 3 flat board-game boxes
            for (let b = 0; b < 3; b++) {
              const gBox = new THREE.Mesh(
                new THREE.BoxGeometry(1.38 - b * 0.08, 0.24, 0.96),
                boxMats[(idx + b * 2) % boxMats.length]
              );
              gBox.position.set(cx, by + 0.12 + b * 0.25, 0.04);
              sGrp.add(gBox);
            }
          } else if (idx % 3 === 1) {
            // Upright vertical board-game boxes
            for (let b = 0; b < 3; b++) {
              const uBox = new THREE.Mesh(
                new THREE.BoxGeometry(0.32, 1.22 + (b % 2) * 0.16, 0.94),
                boxMats[(idx + b * 3) % boxMats.length]
              );
              uBox.position.set(cx - 0.38 + b * 0.38, by + 0.65, 0.04);
              sGrp.add(uBox);
            }
          } else {
            // Wooden toy blocks pyramid
            for (let b = 0; b < 2; b++) {
              const blk = new THREE.Mesh(
                new THREE.BoxGeometry(0.52, 0.52, 0.52),
                boxMats[(idx + b) % boxMats.length]
              );
              blk.position.set(cx - 0.32 + b * 0.62, by + 0.26, 0.06);
              sGrp.add(blk);
            }
            const topBlk = new THREE.Mesh(
              new THREE.BoxGeometry(0.48, 0.48, 0.48),
              boxMats[(idx + 4) % boxMats.length]
            );
            topBlk.position.set(cx, by + 0.76, 0.06);
            topBlk.rotation.y = 0.25;
            sGrp.add(topBlk);
          }
        }
      }
      return sGrp;
    };

    // Birch cube shelves placed cleanly inside frustum (x ≈ ±6.8 on rear arc, r = 17.4)
    const shelfAngles = [-2.74, -0.65, 0.65, 2.74];
    shelfAngles.forEach((ang, i) => {
      const shelf = buildCubeShelf(i * 2);
      const r = 17.4;
      shelf.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      shelf.lookAt(0, FLOOR_Y, 0);
      sceneryGroup.add(shelf);
    });

    // Potted green Monstera plants with sculpted split-lobed heart-shaped leaves on arched stems
    const potMat = new THREE.MeshStandardMaterial({ color: '#D97757', roughness: 0.78 });
    const soilMat = new THREE.MeshStandardMaterial({ color: '#3F2718', roughness: 0.95 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#15803D',
      roughness: 0.52,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.65 });

    // Sculpted split-lobed heart-shaped Monstera deliciosa leaf ShapeGeometry
    const monsteraShape = new THREE.Shape();
    monsteraShape.moveTo(0, 0);
    // Right basal heart lobe -> lower fenestration split -> mid lobe -> upper split -> pointed tip
    monsteraShape.bezierCurveTo(0.26, -0.14, 0.64, 0.02, 0.66, 0.32);
    monsteraShape.lineTo(0.32, 0.44);
    monsteraShape.lineTo(0.70, 0.56);
    monsteraShape.bezierCurveTo(0.74, 0.74, 0.66, 0.92, 0.56, 1.02);
    monsteraShape.lineTo(0.28, 1.02);
    monsteraShape.lineTo(0.48, 1.18);
    monsteraShape.bezierCurveTo(0.36, 1.38, 0.16, 1.52, 0, 1.62);
    // Left mirrored side
    monsteraShape.bezierCurveTo(-0.16, 1.52, -0.36, 1.38, -0.48, 1.18);
    monsteraShape.lineTo(-0.28, 1.02);
    monsteraShape.lineTo(-0.56, 1.02);
    monsteraShape.bezierCurveTo(-0.66, 0.92, -0.74, 0.74, -0.70, 0.56);
    monsteraShape.lineTo(-0.32, 0.44);
    monsteraShape.lineTo(-0.66, 0.32);
    monsteraShape.bezierCurveTo(-0.64, 0.02, -0.26, -0.14, 0, 0);
    const monsteraLeafGeo = new THREE.ShapeGeometry(monsteraShape, 10);

    const buildMonstera = (): THREE.Group => {
      const pGrp = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.62, 1.35, 16), potMat);
      pot.position.y = 0.675;
      const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.06, 8, 20), potMat);
      potRim.rotation.x = Math.PI / 2;
      potRim.position.y = 1.32;
      const soil = new THREE.Mesh(new THREE.CircleGeometry(0.78, 16), soilMat);
      soil.rotation.x = -Math.PI / 2;
      soil.position.y = 1.32;
      pGrp.add(pot, potRim, soil);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.15;
        const stemH = 1.55 + (i % 3) * 0.48;
        const reach = 0.72 + (i % 3) * 0.22;
        const stemPivot = new THREE.Group();
        stemPivot.position.set(0, 1.28, 0);
        stemPivot.rotation.y = -a + Math.PI / 2;

        // Arched curved stem
        const stemCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, stemH * 0.72, reach * 0.38),
          new THREE.Vector3(0, stemH, reach)
        );
        const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.036, 6, false), stemMat);
        stemPivot.add(stem);

        // Sculpted split-lobed heart leaf tilted outward from stem tip
        const leaf = new THREE.Mesh(monsteraLeafGeo, leafMat);
        const sc = 0.76 + (i % 3) * 0.12;
        leaf.scale.setScalar(sc);
        leaf.position.set(0, stemH, reach);
        leaf.rotation.set(0.92 + (i % 2) * 0.18, 0, (i % 2 === 0 ? 1 : -1) * 0.1);
        stemPivot.add(leaf);
        pGrp.add(stemPivot);
      }
      return pGrp;
    };

    // 2 front-facing Monsteras inside frustum (x ≈ ±10.6, r = 16.6) + 2 rear Monsteras
    for (const ang of [-2.44, -1.18, 1.18, 2.44]) {
      const plant = buildMonstera();
      const r = 16.6;
      plant.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      sceneryGroup.add(plant);
    }

    // Warm sunlit loft windows along the perimeter walls (r = 18.2)
    const loftFrameMat = new THREE.MeshStandardMaterial({ color: '#4A3728', roughness: 0.5 });
    const loftGlassMat = new THREE.MeshStandardMaterial({
      color: '#FEF9C3',
      emissive: '#FDE68A',
      emissiveIntensity: 0.52,
      roughness: 0.28,
    });
    for (const ang of [Math.PI, -Math.PI / 2, Math.PI / 2, 0]) {
      const wGrp = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.8, 0.14), loftGlassMat);
      pane.position.y = 5.4;
      wGrp.add(pane);
      for (const mx of [-2.85, -0.95, 0.95, 2.85]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.0, 0.28), loftFrameMat);
        bar.position.set(mx, 5.4, 0.04);
        wGrp.add(bar);
      }
      for (const my of [2.45, 4.4, 6.35, 8.35]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.18, 0.28), loftFrameMat);
        bar.position.set(0, my, 0.04);
        wGrp.add(bar);
      }
      const r = 18.2;
      wGrp.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      wGrp.lookAt(0, FLOOR_Y, 0);
      sceneryGroup.add(wGrp);
    }

    // Warm glowing overhead festoon string-light arc (Y = 8.9..10.4) gently twinkling in animate
    const festoonBulbs: Array<{ mat: THREE.MeshStandardMaterial; phase: number }> = [];
    const festoonWireMat = new THREE.MeshBasicMaterial({ color: '#4A3728' });
    const bulbGeo = new THREE.SphereGeometry(0.16, 10, 8);
    const festoonCount = 24;
    const festoonR = 17.0;
    const festoonPts: THREE.Vector3[] = [];
    for (let i = 0; i <= festoonCount; i++) {
      const ang = (i / festoonCount) * Math.PI * 2;
      // 4 gentle catenary swags dipping between Y = 8.9 and Y = 10.4
      const swag = Math.abs(Math.sin(ang * 2));
      const y = 8.9 + swag * 1.5;
      festoonPts.push(new THREE.Vector3(Math.sin(ang) * festoonR, y, Math.cos(ang) * festoonR));
      if (i < festoonCount) {
        const bMat = new THREE.MeshStandardMaterial({
          color: '#FEF3C7',
          emissive: '#FBBF24',
          emissiveIntensity: 1.3,
          roughness: 0.2,
        });
        const bulb = new THREE.Mesh(bulbGeo, bMat);
        bulb.position.set(Math.sin(ang) * festoonR, y - 0.18, Math.cos(ang) * festoonR);
        sceneryGroup.add(bulb);
        festoonBulbs.push({ mat: bMat, phase: i * 0.72 });
      }
    }
    const wireCurve = new THREE.CatmullRomCurve3(festoonPts, true);
    const wireMesh = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 72, 0.03, 6, true), festoonWireMat);
    sceneryGroup.add(wireMesh);

    // Walnut stand & feet
    const walnutTex = createWoodTexture('#5C3A21', '#2B1609', 2, 55);
    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnutTex,
      roughness: 0.4,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.28,
      metalness: 0.8,
    });

    const basePlinth = new THREE.Mesh(
      new RoundedBoxGeometry(FRAME_WIDTH + 1.1, 0.36, 1.45, 3, 0.06),
      walnutMat
    );
    basePlinth.position.set(0, 0.18, 0);
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    scene.add(basePlinth);

    // Upright Walnut side cradles
    for (const side of [-1, 1] as const) {
      const cradle = new THREE.Mesh(
        new RoundedBoxGeometry(0.36, FRAME_HEIGHT + 0.36, 0.72, 3, 0.06),
        walnutMat
      );
      cradle.position.set(
        side * (FRAME_WIDTH / 2 + 0.16),
        FRAME_BOTTOM_Y + FRAME_HEIGHT / 2 - 0.08,
        0
      );
      cradle.castShadow = true;
      cradle.receiveShadow = true;
      scene.add(cradle);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), brassMat);
      cap.position.set(
        side * (FRAME_WIDTH / 2 + 0.16),
        FRAME_BOTTOM_Y + FRAME_HEIGHT + 0.14,
        0
      );
      scene.add(cap);
    }

    // Iconic Sapphire-Blue slotted frame with 7x6 circular holes (front & back plates)
    const plateShape = new THREE.Shape();
    const halfW = FRAME_WIDTH / 2;
    const halfH = FRAME_HEIGHT / 2;
    const cornerR = 0.22;

    plateShape.moveTo(-halfW + cornerR, -halfH);
    plateShape.lineTo(halfW - cornerR, -halfH);
    plateShape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + cornerR);
    plateShape.lineTo(halfW, halfH - cornerR);
    plateShape.quadraticCurveTo(halfW, halfH, halfW - cornerR, halfH);
    plateShape.lineTo(-halfW + cornerR, halfH);
    plateShape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - cornerR);
    plateShape.lineTo(-halfW, -halfH + cornerR);
    plateShape.quadraticCurveTo(-halfW, -halfH, -halfW + cornerR, -halfH);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const hx = (c - 3) * CELL_PITCH;
        const hy = (ROWS - 1 - r + 0.5) * CELL_PITCH - (ROWS * CELL_PITCH) / 2;
        const hole = new THREE.Path();
        hole.absarc(hx, hy, HOLE_RADIUS, 0, Math.PI * 2, true);
        plateShape.holes.push(hole);
      }
    }

    const plateDepth = 0.08;
    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: plateDepth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 24,
    });

    const sapphireMat = new THREE.MeshStandardMaterial({
      color: '#1D4ED8',
      roughness: 0.26,
      metalness: 0.22,
    });

    const frontPlate = new THREE.Mesh(plateGeo, sapphireMat);
    frontPlate.position.set(0, FRAME_BOTTOM_Y + halfH, 0.11);
    frontPlate.castShadow = true;
    frontPlate.receiveShadow = true;
    scene.add(frontPlate);

    const backPlate = new THREE.Mesh(plateGeo, sapphireMat);
    backPlate.position.set(0, FRAME_BOTTOM_Y + halfH, -0.11 - plateDepth);
    backPlate.castShadow = true;
    backPlate.receiveShadow = true;
    scene.add(backPlate);

    // Bottom slot catcher rail inside the frame
    const bottomRail = new THREE.Mesh(
      new THREE.BoxGeometry(FRAME_WIDTH, 0.26, 0.36),
      sapphireMat
    );
    bottomRail.position.set(0, FRAME_BOTTOM_Y + 0.13, 0);
    scene.add(bottomRail);

    // Subtle column hover guide bar
    const hoverColBar = new THREE.Mesh(
      new THREE.BoxGeometry(CELL_PITCH * 0.94, FRAME_HEIGHT + 0.1, 0.44),
      new THREE.MeshBasicMaterial({
        color: '#93C5FD',
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      })
    );
    hoverColBar.position.set(0, FRAME_BOTTOM_Y + halfH, 0);
    hoverColBar.visible = false;
    scene.add(hoverColBar);
    hoverColBarRef.current = hoverColBar;

    // Invisible per-column hitboxes (including above-frame preview zone)
    const hitMeshes: THREE.Mesh[] = [];
    const hitGeo = new THREE.BoxGeometry(CELL_PITCH * 0.96, FRAME_HEIGHT + 1.2, 0.56);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let col = 0; col < COLS; col++) {
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set((col - 3) * CELL_PITCH, FRAME_BOTTOM_Y + halfH + 0.5, 0);
      hit.userData.col = col;
      scene.add(hit);
      hitMeshes.push(hit);
    }

    // Dynamic groups
    const discsGroup = new THREE.Group();
    scene.add(discsGroup);
    discsGroupRef.current = discsGroup;

    const lastMoveGroup = new THREE.Group();
    scene.add(lastMoveGroup);
    lastMoveGroupRef.current = lastMoveGroup;

    const winGroup = new THREE.Group();
    scene.add(winGroup);
    winGroupRef.current = winGroup;

    // Shared disc geometries & materials
    const discGeo = new THREE.CylinderGeometry(DISC_RADIUS, DISC_RADIUS, DISC_THICKNESS, 36);
    discGeo.rotateX(Math.PI / 2);

    const innerRingGeo = new THREE.TorusGeometry(DISC_RADIUS * 0.68, 0.016, 10, 32);

    const redMat = new THREE.MeshStandardMaterial({
      color: '#DC2626',
      roughness: 0.24,
      metalness: 0.16,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      roughness: 0.2,
      metalness: 0.48,
    });
    const ghostRedMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#DC2626',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.72,
      roughness: 0.25,
    });
    const ghostGoldMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#EAB308',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
      metalness: 0.35,
    });

    sharedRef.current = {
      discGeo,
      innerRingGeo,
      redMat,
      goldMat,
      ghostRedMat,
      ghostGoldMat,
      winRingGeo: new THREE.TorusGeometry(HOLE_RADIUS + 0.03, 0.042, 12, 32),
      winMat: new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#34D399',
        emissiveIntensity: 1.25,
        roughness: 0.18,
        metalness: 0.25,
      }),
      lastRingGeo: new THREE.TorusGeometry(HOLE_RADIUS + 0.015, 0.024, 10, 32),
      lastRingMat: new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.55,
      }),
    };

    // Subtle golden rim rings (front & back) marking the last-dropped disc
    const lastFrontRim = new THREE.Mesh(sharedRef.current.lastRingGeo, sharedRef.current.lastRingMat);
    lastFrontRim.position.z = 0.205;
    const lastBackRim = new THREE.Mesh(sharedRef.current.lastRingGeo, sharedRef.current.lastRingMat);
    lastBackRim.position.z = -0.205;
    lastMoveGroup.add(lastFrontRim, lastBackRim);
    lastMoveGroup.visible = false;

    // Floating ghost preview disc above hovered column (lowered to +0.40 so never clipped by top edge / HUD)
    const ghostDisc = new THREE.Mesh(discGeo, ghostRedMat);
    ghostDisc.position.set(0, FRAME_BOTTOM_Y + FRAME_HEIGHT + 0.40, 0);
    ghostDisc.visible = false;
    scene.add(ghostDisc);
    ghostDiscRef.current = ghostDisc;

    // Raycaster & < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downActive = false;

    const getColFromEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const col = hits[0].object.userData.col;
      return typeof col === 'number' ? col : null;
    };

    const isColPlayable = (col: number): boolean => {
      return boardRef.current[col] === null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
      downActive = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!canInteractRef.current) {
        ghostDisc.visible = false;
        hoverColBar.visible = false;
        renderer.domElement.style.cursor = 'grab';
        return;
      }
      const col = getColFromEvent(e);
      if (col !== null && isColPlayable(col)) {
        const cx = (col - 3) * CELL_PITCH;
        ghostDisc.position.x = cx;
        ghostDisc.material = turnRef.current === 'R' ? ghostRedMat : ghostGoldMat;
        ghostDisc.visible = true;
        hoverColBar.position.x = cx;
        hoverColBar.visible = true;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        ghostDisc.visible = false;
        hoverColBar.visible = false;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!downActive) return;
      downActive = false;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) return;
      if (!canInteractRef.current) return;
      const col = getColFromEvent(e);
      if (col !== null && isColPlayable(col)) {
        ghostDisc.visible = false;
        hoverColBar.visible = false;
        onColumnClickRef.current(col);
      }
    };

    const onPointerLeave = () => {
      downActive = false;
      ghostDisc.visible = false;
      hoverColBar.visible = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // ResizeObserver immediate render
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? Math.min(68, 43 / Math.pow(aspect, 0.55)) : 43;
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
        const t = Math.min(1, (now - introStart) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartCam, defaultCam, ease);
        if (t >= 1) introActive = false;
      }

      // Gravity + bounce-out drop animation (420ms)
      dropAnimsRef.current.forEach((anim, idx) => {
        const entry = discMapRef.current.get(idx);
        if (!entry) {
          dropAnimsRef.current.delete(idx);
          return;
        }
        const raw = (now - anim.startTime) / anim.duration;
        if (raw >= 1) {
          entry.mesh.position.y = anim.targetY;
          dropAnimsRef.current.delete(idx);
          return;
        }
        if (raw < 0) return;
        const p = bounceDropEase(raw);
        entry.mesh.position.y = anim.startY + (anim.targetY - anim.startY) * p;
      });

      // Gentle float on hover preview disc (centered at +0.40, clear of top HUD)
      if (ghostDisc.visible) {
        ghostDisc.position.y = FRAME_BOTTOM_Y + FRAME_HEIGHT + 0.40 + Math.sin(now * 0.0065) * 0.05;
      }

      // Sync golden rim ring with last-dropped disc (hide while mid-drop so it lights up on arrival)
      if (lastMoveGroupRef.current) {
        const lIdx = lastMoveIdxRef.current;
        if (lIdx !== null && !dropAnimsRef.current.has(lIdx)) {
          lastMoveGroupRef.current.visible = true;
        } else if (lIdx !== null && dropAnimsRef.current.has(lIdx)) {
          lastMoveGroupRef.current.visible = false;
        }
      }

      // Reveal delayed 3D win beam after winning disc lands (~380ms) & pulse emerald glow
      if (winGroupRef.current && winGroupRef.current.children.length > 0) {
        if (!winGroupRef.current.visible && winRevealAtRef.current > 0 && now >= winRevealAtRef.current) {
          winGroupRef.current.visible = true;
          winRevealAtRef.current = 0;
        }
        if (winGroupRef.current.visible && sharedRef.current) {
          sharedRef.current.winMat.emissiveIntensity = 1.05 + Math.sin(now * 0.007) * 0.4;
        }
      }

      // Gentle twinkle wave along overhead playroom festoon string lights
      const tSec = now * 0.001;
      for (const fb of festoonBulbs) {
        fb.mat.emissiveIntensity = 1.05 + Math.sin(tSec * 2.4 + fb.phase) * 0.42;
      }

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
      dropAnimsRef.current.clear();
      initializedRef.current = false;
      winRevealAtRef.current = 0;
      lastMoveIdxRef.current = null;
      lastMoveGroupRef.current = null;
      sharedRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    if (resetTrigger > 0) resetCamRef.current?.();
  }, [resetTrigger]);

  // Synchronize dropped discs, last-move golden rim & emerald win beam
  useEffect(() => {
    const discsGroup = discsGroupRef.current;
    const winGroup = winGroupRef.current;
    const lastMoveGroup = lastMoveGroupRef.current;
    const shared = sharedRef.current;
    if (!discsGroup || !winGroup || !shared) return;

    const now = performance.now();
    const spawnTopY = FRAME_BOTTOM_Y + FRAME_HEIGHT + 0.72;
    const isInitialMount = !initializedRef.current;
    let anyDiscDropped = false;

    // Remove cleared discs (new round)
    discMapRef.current.forEach((entry, idx) => {
      if (board[idx] !== entry.color) {
        discsGroup.remove(entry.mesh);
        discMapRef.current.delete(idx);
        dropAnimsRef.current.delete(idx);
      }
    });

    // Add newly dropped discs (skip drop animation on initial mount so 2D -> 3D mid-game doesn't replay drops)
    for (let idx = 0; idx < ROWS * COLS; idx++) {
      const color = board[idx];
      if (!color) continue;
      if (discMapRef.current.has(idx)) continue;

      const row = Math.floor(idx / COLS);
      const col = idx % COLS;
      const [x, targetY] = cellToPos3D(row, col);

      const discGroup = new THREE.Group();
      const mat = color === 'R' ? shared.redMat : shared.goldMat;

      const body = new THREE.Mesh(shared.discGeo, mat);
      body.castShadow = true;
      body.receiveShadow = true;

      const frontRim = new THREE.Mesh(shared.innerRingGeo, mat);
      frontRim.position.z = 0.072;
      const backRim = new THREE.Mesh(shared.innerRingGeo, mat);
      backRim.position.z = -0.072;

      discGroup.add(body, frontRim, backRim);
      const shouldAnimate = !isInitialMount && moveCount > 0;
      discGroup.position.set(x, shouldAnimate ? spawnTopY : targetY, 0);
      discsGroup.add(discGroup);
      discMapRef.current.set(idx, { mesh: discGroup, color });

      if (shouldAnimate) {
        anyDiscDropped = true;
        dropAnimsRef.current.set(idx, {
          startY: spawnTopY,
          targetY,
          startTime: now,
          duration: DROP_DURATION_MS,
        });
      }
    }
    initializedRef.current = true;

    // Position subtle golden rim ring on the last-dropped disc
    if (lastMoveGroup) {
      if (lastMove !== null) {
        const lastIdx = lastMove.row * COLS + lastMove.col;
        const [lx, ly] = cellToPos3D(lastMove.row, lastMove.col);
        lastMoveGroup.position.set(lx, ly, 0);
        lastMoveIdxRef.current = lastIdx;
        lastMoveGroup.visible = !dropAnimsRef.current.has(lastIdx);
      } else {
        lastMoveIdxRef.current = null;
        lastMoveGroup.visible = false;
      }
    }

    // Rebuild Emerald Win Beam + Rings
    while (winGroup.children.length > 0) {
      const obj = winGroup.children[0];
      winGroup.remove(obj);
      if (obj instanceof THREE.Mesh && obj.userData.disposeGeo) {
        obj.geometry.dispose();
      }
    }

    if (winCells && winCells.length >= 4) {
      for (let i = 0; i < winCells.length; i++) {
        const cellIdx = winCells[i];
        const [wx, wy] = cellToPos3D(Math.floor(cellIdx / COLS), cellIdx % COLS);
        const frontHalo = new THREE.Mesh(shared.winRingGeo, shared.winMat);
        frontHalo.position.set(wx, wy, 0.21);
        const backHalo = new THREE.Mesh(shared.winRingGeo, shared.winMat);
        backHalo.position.set(wx, wy, -0.21);
        winGroup.add(frontHalo, backHalo);
      }

      // Compute primary beam span across extreme win cells
      const firstIdx = winCells[0];
      const lastIdx = winCells[winCells.length - 1];
      const [x1, y1] = cellToPos3D(Math.floor(firstIdx / COLS), firstIdx % COLS);
      const [x2, y2] = cellToPos3D(Math.floor(lastIdx / COLS), lastIdx % COLS);

      const p1 = new THREE.Vector3(x1, y1, 0.25);
      const p2 = new THREE.Vector3(x2, y2, 0.25);
      const dist = p1.distanceTo(p2);
      if (dist > 0.1) {
        const beamGeo = new THREE.CylinderGeometry(0.06, 0.06, dist + 0.35, 16);
        const beam = new THREE.Mesh(beamGeo, shared.winMat);
        beam.userData.disposeGeo = true;
        beam.position.copy(p1).add(p2).multiplyScalar(0.5);
        beam.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          p2.clone().sub(p1).normalize()
        );
        winGroup.add(beam);
      }

      if (anyDiscDropped) {
        winGroup.visible = false;
        winRevealAtRef.current = now + 380;
      } else {
        winGroup.visible = true;
        winRevealAtRef.current = 0;
      }
    } else {
      winGroup.visible = true;
      winRevealAtRef.current = 0;
    }
  }, [board, winCells, lastMove, moveCount]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
}

export function ConnectFourView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const st = room.gameState as ConnectFourState;
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [hoverCol2D, setHoverCol2D] = useState<number | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const prevMoveCountRef = useRef(st.moveCount);
  const prevWinnerRef = useRef<number | null>(st.winnerSeat);

  const handleWebglError = useCallback(() => setViewMode('2d'), []);

  useEffect(() => {
    const dropped = st.moveCount > prevMoveCountRef.current;
    const winnerJustSet = st.winnerSeat !== null && prevWinnerRef.current === null;
    let winTimer: number | null = null;

    if (dropped) {
      playDiscDropSfx();
    }
    if (winnerJustSet) {
      const fireOutcome = () => {
        if (mySeatIndex >= 0 && st.winnerSeat === mySeatIndex) {
          playWinSfx();
        } else if (st.winnerSeat !== -1) {
          playLoseSfx();
        }
      };
      if (dropped) {
        winTimer = window.setTimeout(fireOutcome, 340);
      } else {
        fireOutcome();
      }
    }

    prevMoveCountRef.current = st.moveCount;
    prevWinnerRef.current = st.winnerSeat;

    return () => {
      if (winTimer !== null) window.clearTimeout(winTimer);
    };
  }, [st.moveCount, st.winnerSeat, mySeatIndex]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionError]);

  const myDisc: 'R' | 'Y' | null =
    mySeatIndex === 0 ? 'R' : mySeatIndex === 1 ? 'Y' : null;
  const isMyTurn = st.winnerSeat === null && myDisc !== null && st.turn === myDisc;

  const winSet = useMemo(() => new Set(st.winCells ?? []), [st.winCells]);
  const seat0 = room.seats[0];
  const seat1 = room.seats[1];
  const canRematch = room.mode === 'ai' || room.hostId === myPlayerId || mySeatIndex === 0;

  const handleDrop = useCallback(
    async (col: number) => {
      if (!isMyTurn) return;
      if (st.board[col] !== null) return;
      const err = await onAction({ type: 'DROP', col });
      if (err) setActionError(err);
    },
    [isMyTurn, st.board, onAction]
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
        : `${st.winnerSeat === 0 ? seat0?.name ?? 'Đỏ' : seat1?.name ?? 'Vàng'} thắng`
      : st.turn === 'R'
      ? `Lượt Đỏ (${seat0?.name ?? 'Đỏ'})`
      : `Lượt Vàng (${seat1?.name ?? 'Vàng'})`;

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {viewMode === '3d' ? (
        <ConnectFour3DCanvas
          board={st.board}
          turn={st.turn}
          winCells={st.winCells}
          lastMove={st.lastMove}
          moveCount={st.moveCount}
          canInteract={isMyTurn}
          onColumnClick={(col) => void handleDrop(col)}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#0E1626] px-3 pt-16 pb-14">
          <div className="w-full max-w-[440px]">
            {/* Top column drop indicator row */}
            <div className="mb-1.5 grid grid-cols-7 gap-1.5 px-2.5">
              {Array.from({ length: COLS }).map((_, col) => {
                const colOpen = isMyTurn && st.board[col] === null;
                const isHovered = colOpen && hoverCol2D === col;
                return (
                  <button
                    key={col}
                    type="button"
                    disabled={!colOpen}
                    onMouseEnter={() => setHoverCol2D(col)}
                    onMouseLeave={() => setHoverCol2D(null)}
                    onClick={() => void handleDrop(col)}
                    aria-label={`Thả vào cột ${col + 1}`}
                    className={`flex h-7 items-center justify-center rounded-lg transition-all ${
                      colOpen ? 'cursor-pointer hover:bg-white/10' : 'cursor-default opacity-35'
                    }`}
                  >
                    {isHovered ? (
                      <span
                        className={`h-5 w-5 rounded-full shadow-md ${
                          st.turn === 'R'
                            ? 'bg-gradient-to-br from-red-400 to-red-700'
                            : 'bg-gradient-to-br from-yellow-300 to-amber-500'
                        }`}
                      />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-sky-300/70" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Upright Sapphire-Blue 7x6 Frame */}
            <div className="rounded-2xl border-4 border-[#1E40AF] bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] p-2.5 shadow-2xl">
              <div className="relative grid grid-cols-7 gap-1.5 sm:gap-2">
                {Array.from({ length: ROWS * COLS }).map((_, idx) => {
                  const r = Math.floor(idx / COLS);
                  const c = idx % COLS;
                  const disc = st.board[idx];
                  const isWin = winSet.has(idx);
                  const isLast =
                    st.lastMove !== null && st.lastMove.row === r && st.lastMove.col === c;
                  const colOpen = isMyTurn && st.board[c] === null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={!colOpen}
                      onMouseEnter={() => setHoverCol2D(c)}
                      onMouseLeave={() => setHoverCol2D(null)}
                      onClick={() => void handleDrop(c)}
                      aria-label={`Hàng ${r + 1} Cột ${c + 1}`}
                      className={`relative aspect-square rounded-full border-2 border-[#1E3A8A] p-0.5 transition-all ${
                        colOpen ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        disc === null
                          ? hoverCol2D === c && colOpen
                            ? 'bg-[#172554]'
                            : 'bg-[#0B1220]'
                          : 'bg-[#0B1220]'
                      }`}
                    >
                      {disc && (
                        <span
                          key={isLast && st.moveCount > 0 ? `drop-${idx}-${st.moveCount}` : `disc-${idx}`}
                          style={
                            isLast && st.moveCount > 0
                              ? ({ '--drop-y': `-${(r + 1.25) * 100}%` } as CSSProperties)
                              : undefined
                          }
                          className={`block h-full w-full rounded-full shadow-inner ${
                            isLast && st.moveCount > 0 ? 'relative z-10 animate-fg-disc-drop' : ''
                          } ${
                            disc === 'R'
                              ? 'bg-gradient-to-br from-red-400 via-red-600 to-red-800'
                              : 'bg-gradient-to-br from-yellow-200 via-yellow-400 to-amber-600'
                          } ${
                            isWin
                              ? 'ring-4 ring-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.95)]'
                              : isLast
                              ? 'ring-2 ring-amber-300/90'
                              : ''
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                {/* Emerald SVG winning line overlay connecting winCells[0] -> winCells[last] */}
                {st.winCells && st.winCells.length >= 4 && (() => {
                  const first = st.winCells[0];
                  const last = st.winCells[st.winCells.length - 1];
                  const x1 = ((first % COLS) + 0.5) * 100;
                  const y1 = (Math.floor(first / COLS) + 0.5) * 100;
                  const x2 = ((last % COLS) + 0.5) * 100;
                  const y2 = (Math.floor(last / COLS) + 0.5) * 100;
                  return (
                    <svg
                      viewBox="0 0 700 600"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                      aria-hidden="true"
                    >
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#34D399"
                        strokeWidth="26"
                        strokeLinecap="round"
                        opacity="0.4"
                        pathLength={100}
                        className="animate-fg-stroke"
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#10B981"
                        strokeWidth="13"
                        strokeLinecap="round"
                        pathLength={100}
                        className="animate-fg-stroke"
                      />
                    </svg>
                  );
                })()}
              </div>
            </div>

            {/* Walnut stand base */}
            <div className="mx-auto mt-1 h-4 w-[92%] rounded-b-xl border-x-2 border-b-2 border-[#3B1F0E] bg-gradient-to-b from-[#6B3E23] to-[#4A2814] shadow-lg" />
          </div>
        </div>
      )}

      {/* Single Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                st.turn === 'R' ? 'bg-red-500' : 'bg-yellow-400'
              }`}
            />
            <span className="max-w-[130px] truncate sm:max-w-[195px]">{turnLabel}</span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
            <span className="flex items-center gap-1 text-red-400">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              {st.scores.R}
            </span>
            <span className="text-white/30">-</span>
            <span className="text-slate-300">{st.scores.DRAW}</span>
            <span className="text-white/30">-</span>
            <span className="flex items-center gap-1 text-yellow-300">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              {st.scores.Y}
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
              aria-label="Xem bàn Nối 4 Hàng 3D"
              onClick={() => setViewMode('3d')}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '3d' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D</span>
            </button>
            <button
              type="button"
              aria-label="Xem bàn Nối 4 Hàng 2D"
              onClick={() => setViewMode('2d')}
              className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3.5 w-3.5" />
              <span>2D</span>
            </button>
          </div>
        </div>
      </div>

      {/* Action Error Pill */}
      {actionError && (
        <div className="pointer-events-none absolute inset-x-3 bottom-14 z-20 flex justify-center">
          <div className="rounded-xl border border-red-400/40 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-100 shadow-lg backdrop-blur-md">
            {actionError}
          </div>
        </div>
      )}

      {/* Endgame Banner */}
      {st.winnerSeat !== null && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-[#0B1220]/94 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {st.winnerSeat === -1
                    ? 'Ván đấu hòa!'
                    : `${st.winnerSeat === 0 ? seat0?.name ?? 'Đĩa Đỏ' : seat1?.name ?? 'Đĩa Vàng'} chiến thắng!`}
                </div>
                <div className="text-xs text-slate-300">
                  {st.winReason ?? 'Kết thúc ván đấu.'}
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
