import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Compass, Crosshair } from 'lucide-react';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createBambooCluster,
  createBatTrangBrickTexture,
  createSeatProp,
  createSkyDomeMesh,
  createTableUnderframe,
} from '../sceneryBuilders';

export interface TicTacToe3DCanvasProps {
  board: ('X' | 'O' | null)[];
  boardSize: 3 | 25;
  winLine: number[] | null;
  lastMoveIndex: number | null;
  canInteract: boolean;
  onCellClick: (cellIndex: number) => void;
  onWebglError: () => void;
}

const DECK_TOP_Y = 0.16;

function createCaro25GridTexture(): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  // Warm Katsura / Bamboo board base
  ctx.fillStyle = '#F3DFBA';
  ctx.fillRect(0, 0, S, S);

  // Subtle horizontal wood grain streaks
  for (let y = 0; y < S; y += 8) {
    ctx.fillStyle = y % 24 === 0 ? 'rgba(139, 90, 43, 0.06)' : 'rgba(255, 252, 240, 0.04)';
    ctx.fillRect(0, y, S, 4);
  }

  const cellPx = S / 25;
  ctx.strokeStyle = '#5C3A1E';
  ctx.lineWidth = 2.4;

  for (let i = 0; i <= 25; i++) {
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

  // Outer bold frame line
  ctx.strokeStyle = '#3B200C';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);

  // Star points (Tengen at 12,12 + 8 symmetric Hoshi landmarks)
  ctx.fillStyle = '#4A2511';
  for (const r of [4, 12, 20]) {
    for (const c of [4, 12, 20]) {
      ctx.beginPath();
      ctx.arc((c + 0.5) * cellPx, (r + 0.5) * cellPx, r === 12 && c === 12 ? 12 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function TicTacToe3DCanvas({
  board,
  boardSize,
  winLine,
  lastMoveIndex,
  canInteract,
  onCellClick,
  onWebglError,
}: TicTacToe3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const boardRef = useRef(board);
  boardRef.current = board;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const piecesGroupRef = useRef<THREE.Group | null>(null);
  const effectsGroupRef = useRef<THREE.Group | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const sharedRef = useRef<{
    xBarGeo: THREE.BufferGeometry;
    oTorusGeo: THREE.BufferGeometry;
    xMat: THREE.MeshStandardMaterial;
    oMat: THREE.MeshStandardMaterial;
    cellSize: number;
  } | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const focusCellRef = useRef<((idx: number) => void) | null>(null);

  const prevBoardRef = useRef<Array<'X' | 'O' | null> | null>(null);
  const spawnTimesRef = useRef<Map<number, number>>(new Map());
  const pieceMeshesMapRef = useRef<Map<number, { obj: THREE.Object3D; mark: 'X' | 'O' }>>(new Map());
  const winLineRef = useRef<number[] | null>(winLine);
  winLineRef.current = winLine;
  const winBeamRef = useRef<THREE.Mesh | null>(null);
  const lastRingRef = useRef<THREE.Mesh | null>(null);
  const ripplesRef = useRef<Array<{ mesh: THREE.Mesh; startTime: number; duration: number }>>([]);

  const is25 = boardSize === 25;
  const cellSize = is25 ? 0.62 : 1.28;
  const gridSpan = boardSize * cellSize;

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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8D4B0');
    scene.fog = new THREE.Fog('#E8D4B0', is25 ? 32 : 18, is25 ? 82 : 54);

    const baseFov = is25 ? 45 : 44;
    const camera = new THREE.PerspectiveCamera(
      baseFov,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      175
    );
    const baseTarget = is25 ? new THREE.Vector3(0, 0.25, -0.45) : new THREE.Vector3(0, 0.35, -0.45);
    const baseCam = is25
      ? new THREE.Vector3(0, 14.0, 16.2)
      : new THREE.Vector3(0, 3.15, 6.0);
    const baseIntroCam = is25
      ? new THREE.Vector3(0.9, 15.8, 18.0)
      : new THREE.Vector3(0.6, 4.1, 7.1);
    const defaultCam = baseCam.clone();
    const introStartCam = baseIntroCam.clone();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = is25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = is25 ? 4.2 : 3.6;
    controls.maxDistance = is25 ? 30.0 : 10.5;
    controls.target.copy(baseTarget);

    let introActive = true;
    let userOrbited = false;
    const introStartTime = performance.now();
    const cancelIntro = () => {
      introActive = false;
      userOrbited = true;
    };
    controls.addEventListener('start', cancelIntro);

    const updateCameraFraming = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      const maxPScale = is25 ? 1.28 : 1.32;
      const pScale = aspect < 1.15 ? Math.min(maxPScale, 1.18 / Math.max(0.62, aspect)) : 1;
      defaultCam.copy(baseCam).multiplyScalar(pScale);
      introStartCam.copy(baseIntroCam).multiplyScalar(pScale);
      camera.aspect = aspect;
      camera.fov = aspect < 1.15 ? Math.min(66, baseFov / Math.pow(Math.max(0.55, aspect), 0.66)) : baseFov;
      camera.updateProjectionMatrix();
      if (!introActive && !userOrbited) {
        camera.position.copy(defaultCam);
        controls.update();
      }
    };
    updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);
    camera.position.copy(introStartCam);

    resetCamRef.current = () => {
      introActive = false;
      userOrbited = false;
      updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);
      camera.position.copy(defaultCam);
      controls.target.copy(baseTarget);
      controls.update();
    };

    focusCellRef.current = (idx: number) => {
      introActive = false;
      const r = Math.floor(idx / boardSize);
      const c = idx % boardSize;
      const wx = (c - (boardSize - 1) / 2) * cellSize;
      const wz = (r - (boardSize - 1) / 2) * cellSize;
      controls.target.set(wx, 0.1, wz);
      camera.position.set(wx, 8.2, wz + 5.2);
      controls.update();
    };

    // Warm Vietnamese afternoon porch lighting
    scene.add(new THREE.HemisphereLight('#FFFBEB', '#78350F', 1.15));
    const keyLight = new THREE.DirectionalLight('#FFF3D6', 1.5);
    keyLight.position.set(6, 14, 7);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    const sBound = is25 ? 10 : 4.5;
    keyLight.shadow.camera.left = -sBound;
    keyLight.shadow.camera.right = sBound;
    keyLight.shadow.camera.top = sBound;
    keyLight.shadow.camera.bottom = -sBound;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.48);
    rimLight.position.set(-7, 8, -7);
    scene.add(rimLight);

    // === VIETNAMESE BAMBOO TEA VERANDA & SCHOOLYARD PATIO (Hiên Trà Tre Quê Nhà) ===
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    sceneryGroup.add(createSkyDomeMesh('#0284C7', '#7DD3FC', '#FDE68A', 76));

    const tableSpan = is25 ? 19.6 : 7.8;
    const floorY = -2.25;
    const bambooTableMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture('#B6834B', '#7A4F22', 2, 83),
      roughness: 0.56,
    });

    const tableTop = new THREE.Mesh(
      new RoundedBoxGeometry(tableSpan, 0.24, tableSpan, 2, 0.05),
      bambooTableMat
    );
    tableTop.position.y = -0.32;
    tableTop.receiveShadow = true;
    sceneryGroup.add(tableTop);

    sceneryGroup.add(
      createTableUnderframe({
        width: tableSpan * 0.92,
        depth: tableSpan * 0.92,
        topY: -0.44,
        floorY,
        mat: bambooTableMat,
        style: 'four-leg',
      })
    );

    // Sunlit Bát Tràng terracotta patio floor
    const patioFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 42, 0.35, 48),
      new THREE.MeshStandardMaterial({
        map: createBatTrangBrickTexture(13),
        roughness: 0.88,
      })
    );
    patioFloor.position.y = floorY - 0.175;
    patioFloor.receiveShadow = true;
    sceneryGroup.add(patioFloor);

    // 2 Vietnamese wooden veranda stools flanking the table
    const stoolZ = is25 ? 11.4 : 5.1;
    for (const sz of [-stoolZ, stoolZ]) {
      const stool = createSeatProp('wood-stool');
      stool.position.set(0, floorY, sz);
      sceneryGroup.add(stool);
    }

    // Nostalgic low tabletop props strictly outside board clearance (tableTop top = -0.20)
    const propOffset = is25 ? 9.0 : 2.95;
    const coasterMat = new THREE.MeshStandardMaterial({ color: '#C9A461', roughness: 0.85 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#E0F2FE',
      transparent: true,
      opacity: 0.36,
      roughness: 0.08,
      metalness: 0.08,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const glassBaseMat = new THREE.MeshStandardMaterial({
      color: '#BAE6FD',
      transparent: true,
      opacity: 0.48,
      roughness: 0.1,
    });
    const teaLiquidMat = new THREE.MeshStandardMaterial({
      color: '#B45309',
      transparent: true,
      opacity: 0.72,
      roughness: 0.16,
    });
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#F0F9FF',
      transparent: true,
      opacity: 0.64,
      roughness: 0.08,
      metalness: 0.05,
    });
    const strawMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.38 });

    // Rebuilt Trà Đá: woven coaster + open-ended fluted glass + amber tea + 3 floating ice cubes + green straw
    for (let ci = 0; ci < 2; ci++) {
      const dz = ci === 0 ? -0.65 : 0.55;
      const cupGrp = new THREE.Group();

      const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.024, 18), coasterMat);
      coaster.position.y = 0.012;
      cupGrp.add(coaster);

      const glassBase = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.132, 0.032, 12), glassBaseMat);
      glassBase.position.y = 0.04;
      cupGrp.add(glassBase);

      const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.118, 0.3, 12), teaLiquidMat);
      tea.position.y = 0.205;
      cupGrp.add(tea);

      // 3 tilted translucent ice cubes floating near the top of the iced tea
      const iceSpecs: Array<[number, number, number, number, number]> = [
        [-0.045, 0.33, 0.035, 0.35, 0.4],
        [0.055, 0.34, -0.02, -0.28, 0.9],
        [-0.01, 0.355, -0.055, 0.45, -0.3],
      ];
      for (const [ix, iy, iz, rx, rz] of iceSpecs) {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.072, 0.082), iceMat);
        cube.position.set(ix, iy, iz);
        cube.rotation.set(rx, ci * 0.6 + rx, rz);
        cupGrp.add(cube);
      }

      // Open-ended fluted glass shell + rim ring
      const glassShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.135, 0.44, 12, 1, true),
        glassMat
      );
      glassShell.position.y = 0.255;
      glassShell.renderOrder = 3;
      const glassRim = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.01, 8, 16), glassBaseMat);
      glassRim.rotation.x = Math.PI / 2;
      glassRim.position.y = 0.472;
      cupGrp.add(glassShell, glassRim);

      // Green drinking straw
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.58, 8), strawMat);
      straw.position.set(0.045, 0.33, 0.02);
      straw.rotation.z = -0.22;
      straw.rotation.x = 0.1;
      cupGrp.add(straw);

      cupGrp.position.set(propOffset, -0.2, dz);
      sceneryGroup.add(cupGrp);
    }

    // Classic school notebook + detailed red & blue ballpoint pens resting flush on tableTop (y = -0.175)
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.05, 1.05),
      new THREE.MeshStandardMaterial({ color: '#FEF9C3', roughness: 0.78 })
    );
    notebook.position.set(-propOffset, -0.175, 0.25);
    notebook.rotation.y = 0.22;
    sceneryGroup.add(notebook);

    const penMetalMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.24,
      metalness: 0.78,
    });
    const penTipMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.3 });
    const buildDetailedPen = (bodyHex: string): THREE.Group => {
      const pGrp = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.32, metalness: 0.12 });
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 10), bodyMat);
      barrel.rotation.z = Math.PI / 2;
      const nib = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.13, 10), penMetalMat);
      nib.rotation.z = -Math.PI / 2;
      nib.position.x = 0.375;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), penTipMat);
      tip.position.x = 0.44;
      const capRing = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.05, 10), penMetalMat);
      capRing.rotation.z = Math.PI / 2;
      capRing.position.x = -0.32;
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.009, 0.014), penMetalMat);
      clip.position.set(-0.18, 0.028, 0);
      pGrp.add(barrel, nib, tip, capRing, clip);
      return pGrp;
    };

    const redPen = buildDetailedPen('#DC2626');
    redPen.position.set(-propOffset + 0.06, -0.175, -0.48);
    redPen.rotation.y = 0.38;
    const bluePen = buildDetailedPen('#2563EB');
    bluePen.position.set(-propOffset - 0.08, -0.175, -0.63);
    bluePen.rotation.y = 0.14;
    sceneryGroup.add(redPen, bluePen);

    // Outer Vietnamese garden perimeter (3x3: r = 10.6..12.2, 25x25: r = 24.5..26.5)
    const bambooR = is25 ? 24.8 : 10.8;
    const wallDist = is25 ? 25.8 : 11.7;
    const bambooList: Array<{ grp: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const grove = createBambooCluster(6, is25 ? 9.5 : 7.2, 19 + i * 13);
      grove.position.set(Math.cos(ang) * bambooR, floorY, Math.sin(ang) * bambooR);
      sceneryGroup.add(grove);
      bambooList.push({ grp: grove, phase: i * 1.15 });
    }

    // Rebuilt Giàn Hoa Giấy: brick wall + dark-timber pergola trellis + woody vines + organic faceted magenta/crimson/coral bracts
    const wallMat = new THREE.MeshStandardMaterial({
      map: createBatTrangBrickTexture(4),
      roughness: 0.88,
    });
    const copingMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#3E2212', roughness: 0.72 });
    const vineWoodMat = new THREE.MeshStandardMaterial({ color: '#5C3A21', roughness: 0.84 });
    const bractMats = [
      new THREE.MeshStandardMaterial({ color: '#DB2777', emissive: '#831843', emissiveIntensity: 0.18, roughness: 0.62 }),
      new THREE.MeshStandardMaterial({ color: '#EC4899', emissive: '#9D174D', emissiveIntensity: 0.2, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ color: '#F43F5E', emissive: '#881337', emissiveIntensity: 0.18, roughness: 0.62 }),
    ];
    const vineLeafMats = [
      new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.74 }),
      new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.78 }),
    ];

    const wallW = is25 ? 18.0 : 11.8;
    const bractGeoA = new THREE.DodecahedronGeometry(0.24, 0);
    const bractGeoB = new THREE.OctahedronGeometry(0.22, 0);
    const leafGeo = new THREE.DodecahedronGeometry(0.2, 0);

    for (const side of [-1, 1]) {
      const wallGrp = new THREE.Group();
      const wallH = is25 ? 3.2 : 2.1;
      const postH = is25 ? 5.0 : 3.4;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, 0.7), wallMat);
      wall.position.y = wallH / 2;
      const coping = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.25, 0.16, 0.86), copingMat);
      coping.position.y = wallH + 0.08;
      wallGrp.add(wall, coping);

      // Overhead dark-timber pergola trellis frame
      const postCount = 4;
      for (let p = 0; p < postCount; p++) {
        const px = -wallW * 0.44 + (p / (postCount - 1)) * (wallW * 0.88);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, postH, 0.22), timberMat);
        post.position.set(px, postH / 2, 0.1);
        wallGrp.add(post);

        // Climbing woody vine trunk twisting up each post
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, postH - 0.15, 6), vineWoodMat);
        vine.position.set(px + 0.14, (postH - 0.15) / 2, 0.34);
        vine.rotation.z = (p % 2 === 0 ? 1 : -1) * 0.08;
        wallGrp.add(vine);
      }

      // Main longitudinal pergola beams & forward-cantilevered cross-rafters
      for (const bz of [-0.45, 1.35]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.9, 0.2, 0.18), timberMat);
        beam.position.set(0, postH - 0.05, bz);
        wallGrp.add(beam);
      }
      const rafterCount = is25 ? 11 : 8;
      for (let r = 0; r < rafterCount; r++) {
        const rx = -wallW * 0.47 + (r / (rafterCount - 1)) * (wallW * 0.94);
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.55), timberMat);
        rafter.position.set(rx, postH + 0.1, 0.48);
        wallGrp.add(rafter);
      }

      // Organic deterministic cascading bougainvillea bract clusters + trailing green leaves
      let s = side === -1 ? 1337 : 4242;
      const rand = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
      const clusterCount = is25 ? 26 : 18;
      for (let c = 0; c < clusterCount; c++) {
        const cx = (rand() - 0.5) * (wallW * 0.92);
        const cascadeDepth = rand() * (is25 ? 1.65 : 1.15);
        const cz = 0.25 + rand() * 1.45;
        const baseY = postH + 0.15 - cascadeDepth * 0.85;
        const subCount = 4 + Math.floor(rand() * 4);
        for (let k = 0; k < subCount; k++) {
          const isFlower = rand() < 0.7;
          const ox = (rand() - 0.5) * 0.85;
          const oy = -k * 0.22 + (rand() - 0.5) * 0.28;
          const oz = (rand() - 0.5) * 0.65;
          const sc = 0.55 + rand() * 0.95;
          const mesh = new THREE.Mesh(
            isFlower ? (k % 2 === 0 ? bractGeoA : bractGeoB) : leafGeo,
            isFlower
              ? bractMats[Math.floor(rand() * bractMats.length)]
              : vineLeafMats[Math.floor(rand() * vineLeafMats.length)]
          );
          mesh.scale.set(sc * (0.9 + rand() * 0.35), sc * 0.78, sc * (0.9 + rand() * 0.35));
          mesh.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
          mesh.position.set(cx + ox, baseY + oy, cz + oz);
          wallGrp.add(mesh);
        }
      }

      wallGrp.position.set(0, floorY, side * wallDist);
      if (side === 1) wallGrp.rotation.y = Math.PI;
      sceneryGroup.add(wallGrp);
    }

    // Outer Walnut Frame
    const frameTex = createWoodTexture('#4E2814', '#261107', 2, 151);
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameTex,
      roughness: 0.44,
      metalness: 0.08,
    });
    const framePad = is25 ? 0.9 : 0.65;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(gridSpan + framePad, 0.32, gridSpan + framePad),
      frameMat
    );
    frame.position.y = -0.04;
    frame.receiveShadow = true;
    scene.add(frame);

    let boardHitPlane: THREE.Mesh;

    if (!is25) {
      // 3x3 Sculpted Oak Wells + Raised Walnut Grid Dividers
      const oakTex = createWoodTexture('#F3E2C6', '#D5B58B', 1, 163);
      const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.5 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(gridSpan, 0.08, gridSpan), oakMat);
      deck.position.y = DECK_TOP_Y - 0.04;
      deck.receiveShadow = true;
      scene.add(deck);
      boardHitPlane = deck;

      // 4 raised beveled wooden grid dividers creating 9 recessed wells
      const divGeoH = new RoundedBoxGeometry(gridSpan + 0.06, 0.14, 0.11, 2, 0.025);
      const divGeoV = new RoundedBoxGeometry(0.11, 0.14, gridSpan + 0.06, 2, 0.025);
      for (const offset of [-cellSize / 2, cellSize / 2]) {
        const barH = new THREE.Mesh(divGeoH, frameMat);
        barH.position.set(0, DECK_TOP_Y + 0.04, offset);
        barH.castShadow = true;
        barH.receiveShadow = true;
        const barV = new THREE.Mesh(divGeoV, frameMat);
        barV.position.set(offset, DECK_TOP_Y + 0.04, 0);
        barV.castShadow = true;
        barV.receiveShadow = true;
        scene.add(barH, barV);
      }
    } else {
      // 25x25 Fine Katsura / Bamboo Goban Tabletop
      const gridTex = createCaro25GridTexture();
      const sideMat = new THREE.MeshStandardMaterial({ color: '#B48345', roughness: 0.55 });
      const topMat = new THREE.MeshStandardMaterial({ map: gridTex, roughness: 0.48 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(gridSpan, 0.08, gridSpan), [
        sideMat,
        sideMat,
        topMat,
        sideMat,
        sideMat,
        sideMat,
      ]);
      deck.position.y = DECK_TOP_Y - 0.04;
      deck.receiveShadow = true;
      scene.add(deck);
      boardHitPlane = deck;
    }

    // Shared 3D X and O Geometries & Metallic Enamel Materials
    const xLen = is25 ? 0.44 : 0.84;
    const xThick = is25 ? 0.1 : 0.18;
    const xHeight = is25 ? 0.11 : 0.2;
    const oRadius = is25 ? 0.18 : 0.34;
    const oTube = is25 ? 0.055 : 0.1;

    sharedRef.current = {
      xBarGeo: new RoundedBoxGeometry(xLen, xHeight, xThick, 2, xThick * 0.25),
      oTorusGeo: new THREE.TorusGeometry(oRadius, oTube, 16, 32),
      xMat: new THREE.MeshStandardMaterial({
        color: '#DC2626',
        roughness: 0.24,
        metalness: 0.28,
      }),
      oMat: new THREE.MeshStandardMaterial({
        color: '#2563EB',
        roughness: 0.24,
        metalness: 0.28,
      }),
      cellSize,
    };

    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    piecesGroupRef.current = piecesGroup;

    const effectsGroup = new THREE.Group();
    scene.add(effectsGroup);
    effectsGroupRef.current = effectsGroup;

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    fxGroupRef.current = fxGroup;

    // Raycaster with < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      if (!canInteractRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObject(boardHitPlane, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const half = gridSpan / 2;
        const col = Math.floor((pt.x + half) / cellSize);
        const row = Math.floor((pt.z + half) / cellSize);
        if (row >= 0 && row < boardSize && col >= 0 && col < boardSize) {
          const idx = row * boardSize + col;
          if (boardRef.current[idx] === null) {
            onCellClickRef.current(idx);
          }
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      updateCameraFraming(w, h);
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const basePieceY = is25 ? DECK_TOP_Y + 0.065 : DECK_TOP_Y + 0.11;
    const dropOffset = is25 ? 0.42 : 0.72;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartCam, defaultCam, ease);
        if (t >= 1) introActive = false;
      }

      // Elastic drop-in + spin settle for newly placed X/O pieces & wave-bob for winLine
      const curWinLine = winLineRef.current;
      pieceMeshesMapRef.current.forEach(({ obj, mark }, idx) => {
        const spawnedAt = spawnTimesRef.current.get(idx);
        if (spawnedAt !== undefined) {
          const rawT = Math.min(1, Math.max(0, (now - spawnedAt) / 380));
          // Elastic out-back curve for snappy spring pop-in
          const c1 = 2.1;
          const c3 = c1 + 1;
          const springScale =
            rawT >= 1 ? 1 : Math.max(0.08, 1 + c3 * Math.pow(rawT - 1, 3) + c1 * Math.pow(rawT - 1, 2));
          const easeOut = 1 - Math.pow(1 - rawT, 3);
          obj.scale.setScalar(springScale);
          obj.position.y = basePieceY + (1 - easeOut) * dropOffset;
          if (mark === 'X') {
            obj.rotation.y = (1 - easeOut) * (Math.PI * 0.5);
          }
          if (rawT >= 1) {
            obj.scale.setScalar(1);
            obj.position.y = basePieceY;
            if (mark === 'X') obj.rotation.y = 0;
            spawnTimesRef.current.delete(idx);
          }
        } else if (curWinLine) {
          const order = curWinLine.indexOf(idx);
          if (order >= 0) {
            obj.position.y = basePieceY + (is25 ? 0.05 : 0.08) + Math.sin(now * 0.008 + order * 0.65) * 0.04;
          }
        }
      });

      // Pulse last move golden ring
      if (lastRingRef.current) {
        const s = 0.96 + 0.06 * Math.sin(now * 0.008);
        lastRingRef.current.scale.set(s, s, 1);
      }

      // Pulse glowing Emerald Victory Beam
      if (winBeamRef.current) {
        const mat = winBeamRef.current.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = 1.05 + 0.55 * Math.sin(now * 0.01);
      }

      // Expanding landing halo ripples
      if (ripplesRef.current.length > 0 && fxGroupRef.current) {
        const alive: typeof ripplesRef.current = [];
        for (const rip of ripplesRef.current) {
          const t = Math.min(1, (now - rip.startTime) / rip.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const sc = 0.4 + ease * 1.3;
          rip.mesh.scale.set(sc, sc, 1);
          (rip.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
          if (t < 1) {
            alive.push(rip);
          } else {
            fxGroupRef.current.remove(rip.mesh);
            rip.mesh.geometry.dispose();
            (rip.mesh.material as THREE.Material).dispose();
          }
        }
        ripplesRef.current = alive;
      }

      const tSec = now * 0.001;
      for (const b of bambooList) {
        b.grp.rotation.z = Math.sin(tSec * 0.9 + b.phase) * 0.032;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelIntro);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      pieceMeshesMapRef.current.clear();
      spawnTimesRef.current.clear();
      ripplesRef.current = [];
      winBeamRef.current = null;
      lastRingRef.current = null;
      fxGroupRef.current = null;
      if (sharedRef.current) {
        sharedRef.current.xBarGeo.dispose();
        sharedRef.current.oTorusGeo.dispose();
        sharedRef.current.xMat.dispose();
        sharedRef.current.oMat.dispose();
        sharedRef.current = null;
      }
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, [boardSize, cellSize, gridSpan, is25]);

  // Sync 3D X / O Pieces, Last Move Halo & Glowing Emerald Win Beam
  useEffect(() => {
    const piecesGroup = piecesGroupRef.current;
    const effectsGroup = effectsGroupRef.current;
    const shared = sharedRef.current;
    if (!piecesGroup || !effectsGroup || !shared) return;

    while (piecesGroup.children.length > 0) {
      piecesGroup.remove(piecesGroup.children.pop()!);
    }
    while (effectsGroup.children.length > 0) {
      const c = effectsGroup.children.pop()!;
      disposeSceneResources(c);
      effectsGroup.remove(c);
    }
    pieceMeshesMapRef.current.clear();
    winBeamRef.current = null;
    lastRingRef.current = null;

    const cellToWorld = (idx: number) => {
      const r = Math.floor(idx / boardSize);
      const c = idx % boardSize;
      return {
        x: (c - (boardSize - 1) / 2) * shared.cellSize,
        z: (r - (boardSize - 1) / 2) * shared.cellSize,
      };
    };

    const pieceY = is25 ? DECK_TOP_Y + 0.065 : DECK_TOP_Y + 0.11;
    const prevBoard = prevBoardRef.current;
    const nowTs = performance.now();
    const isBoardReset = board.every((c) => c === null);
    if (isBoardReset) {
      spawnTimesRef.current.clear();
    }

    board.forEach((cell, idx) => {
      if (!cell) return;
      const { x, z } = cellToWorld(idx);
      const isFresh =
        prevBoard !== null && prevBoard.length === board.length && prevBoard[idx] === null;
      if (isFresh) {
        spawnTimesRef.current.set(idx, nowTs);
        if (fxGroupRef.current) {
          const ripMesh = new THREE.Mesh(
            new THREE.RingGeometry(shared.cellSize * 0.28, shared.cellSize * 0.44, 28),
            new THREE.MeshBasicMaterial({
              color: cell === 'X' ? '#DC2626' : '#3B82F6',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.85,
            })
          );
          ripMesh.rotation.x = -Math.PI / 2;
          ripMesh.position.set(x, DECK_TOP_Y + 0.018, z);
          fxGroupRef.current.add(ripMesh);
          ripplesRef.current.push({ mesh: ripMesh, startTime: nowTs, duration: 420 });
        }
      }

      const animating = spawnTimesRef.current.has(idx);
      if (cell === 'X') {
        const xGrp = new THREE.Group();
        const b1 = new THREE.Mesh(shared.xBarGeo, shared.xMat);
        b1.rotation.y = Math.PI / 4;
        b1.castShadow = true;
        b1.receiveShadow = true;
        const b2 = new THREE.Mesh(shared.xBarGeo, shared.xMat);
        b2.rotation.y = -Math.PI / 4;
        b2.castShadow = true;
        b2.receiveShadow = true;
        xGrp.add(b1, b2);
        xGrp.position.set(x, animating ? pieceY + (is25 ? 0.42 : 0.72) : pieceY, z);
        if (animating) xGrp.scale.setScalar(0.08);
        piecesGroup.add(xGrp);
        pieceMeshesMapRef.current.set(idx, { obj: xGrp, mark: 'X' });
      } else {
        const oMesh = new THREE.Mesh(shared.oTorusGeo, shared.oMat);
        oMesh.rotation.x = Math.PI / 2;
        oMesh.position.set(x, animating ? pieceY + (is25 ? 0.42 : 0.72) : pieceY, z);
        if (animating) oMesh.scale.setScalar(0.08);
        oMesh.castShadow = true;
        oMesh.receiveShadow = true;
        piecesGroup.add(oMesh);
        pieceMeshesMapRef.current.set(idx, { obj: oMesh, mark: 'O' });
      }
    });
    prevBoardRef.current = [...board];

    // Last Move Golden Ring (strictly inside 3x3 raised dividers: 0.42..0.52 < 0.585)
    if (lastMoveIndex !== null && board[lastMoveIndex]) {
      const { x, z } = cellToWorld(lastMoveIndex);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(
          is25 ? shared.cellSize * 0.39 : 0.42,
          is25 ? shared.cellSize * 0.47 : 0.52,
          28
        ),
        new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, DECK_TOP_Y + 0.012, z);
      effectsGroup.add(ring);
      lastRingRef.current = ring;
    }

    // Glowing Emerald 3D Win Beam connecting winLine endpoints
    if (winLine && winLine.length >= 2) {
      const pStart = cellToWorld(winLine[0]);
      const pEnd = cellToWorld(winLine[winLine.length - 1]);
      const dx = pEnd.x - pStart.x;
      const dz = pEnd.z - pStart.z;
      const len = Math.hypot(dx, dz) + shared.cellSize * 0.45;
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(is25 ? 0.065 : 0.11, is25 ? 0.065 : 0.11, len, 16),
        new THREE.MeshStandardMaterial({
          color: '#10B981',
          emissive: '#059669',
          emissiveIntensity: 1.15,
          roughness: 0.2,
        })
      );
      beam.position.set((pStart.x + pEnd.x) / 2, pieceY + (is25 ? 0.14 : 0.24), (pStart.z + pEnd.z) / 2);
      beam.rotation.z = Math.PI / 2;
      beam.rotation.y = -Math.atan2(dz, dx);
      effectsGroup.add(beam);
      winBeamRef.current = beam;

      // Emerald glow plates under each winning cell (1.10 on 3x3 clears the 0.11 dividers)
      const padSize = is25 ? shared.cellSize * 0.92 : 1.1;
      for (const idx of winLine) {
        const { x, z } = cellToWorld(idx);
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(padSize, padSize),
          new THREE.MeshBasicMaterial({
            color: '#10B981',
            transparent: true,
            opacity: 0.35,
          })
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(x, DECK_TOP_Y + 0.01, z);
        effectsGroup.add(pad);
      }
    }
  }, [board, boardSize, is25, lastMoveIndex, winLine]);

  return (
    <div className="relative h-full w-full bg-[#0E1626]">
      <div
        ref={mountRef}
        className="h-full w-full"
        aria-label={`Bàn Cờ Ca-rô 3D ${boardSize}×${boardSize}`}
      />
      <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5">
        {is25 && (
          <button
            type="button"
            onClick={() => focusCellRef.current?.(lastMoveIndex ?? 12 * 25 + 12)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
            aria-label="Tập trung vào nước cuối trên bàn 3D"
          >
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
            {lastMoveIndex !== null ? 'Nước cuối' : 'Giữa bàn'}
          </button>
        )}
        <button
          type="button"
          onClick={() => resetCamRef.current?.()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
          aria-label="Đặt lại góc nhìn Cờ Ca-rô 3D"
        >
          <Compass className="h-3.5 w-3.5" />
          Góc chuẩn
        </button>
      </div>
      <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 z-10 rounded-xl border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] text-neutral-200 backdrop-blur-md">
        {is25 ? 'Kéo xoay/dịch · Cuộn thu phóng · Bấm ô trống để đánh' : 'Kéo xoay · Bấm ô trống để đặt quân'}
      </div>
    </div>
  );
}
