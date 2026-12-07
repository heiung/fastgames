import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { Compass } from 'lucide-react';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createBankersLamp,
  createBookshelfWall,
  createChessClock,
  createOrientalRugTexture,
  createParquetTexture,
  createSeatProp,
  createSkyDomeMesh,
  createStoneHearth,
  createTableUnderframe,
} from '../sceneryBuilders';

export interface Chess3DCanvasProps {
  fen: string;
  flipped: boolean;
  selectedSq: Square | null;
  legalTargets: Set<string>;
  lastMove: { from: string; to: string } | null;
  inCheck: boolean;
  turn: Color;
  onSquareClick: (sq: Square) => void;
  onWebglError: () => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
const BOARD_TOP_Y = 0.14;

function squareToWorld(sq: string): { x: number; z: number } {
  const fIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  return { x: fIdx - 3.5, z: rIdx - 3.5 };
}

function createCoordinateStripTexture(labels: readonly string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 1024, 96);
  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  labels.forEach((lbl, idx) => {
    const x = (idx + 0.5) * (1024 / labels.length);
    ctx.fillText(lbl, x, 50);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Official FIDE Staunton Piece Builders (Height ratios: K 1.52 : Q 1.36 : B 1.12 : N 0.98 : R 0.88 : P 0.78)
function createStauntonPiece(
  type: PieceSymbol,
  color: Color,
  mat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  feltMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();

  // Weighted tournament green felt pad underneath base
  const baseR =
    type === 'k'
      ? 0.37
      : type === 'q'
      ? 0.34
      : type === 'b'
      ? 0.31
      : type === 'n'
      ? 0.305
      : type === 'r'
      ? 0.305
      : 0.265;
  const felt = new THREE.Mesh(new THREE.CylinderGeometry(baseR, baseR, 0.016, 24), feltMat);
  felt.position.y = 0.008;
  group.add(felt);

  if (type === 'p') {
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.27, 0.016),
      new THREE.Vector2(0.275, 0.065),
      new THREE.Vector2(0.22, 0.11),
      new THREE.Vector2(0.23, 0.155),
      new THREE.Vector2(0.165, 0.21),
      new THREE.Vector2(0.115, 0.44),
      new THREE.Vector2(0.165, 0.48),
      new THREE.Vector2(0.11, 0.53),
      new THREE.Vector2(0.001, 0.53),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 18), mat);
    head.position.y = 0.635;
    head.castShadow = true;
    group.add(body, head);
  } else if (type === 'r') {
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.31, 0.016),
      new THREE.Vector2(0.315, 0.075),
      new THREE.Vector2(0.255, 0.125),
      new THREE.Vector2(0.265, 0.175),
      new THREE.Vector2(0.195, 0.235),
      new THREE.Vector2(0.165, 0.58),
      new THREE.Vector2(0.23, 0.64),
      new THREE.Vector2(0.23, 0.77),
      new THREE.Vector2(0.16, 0.77),
      new THREE.Vector2(0.16, 0.7),
      new THREE.Vector2(0.001, 0.7),
    ];
    const tower = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    // 4 raised crenellated battlement merlons
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.08), mat);
      merlon.position.set(Math.cos(ang) * 0.185, 0.825, Math.sin(ang) * 0.185);
      merlon.rotation.y = -ang + Math.PI / 2;
      merlon.castShadow = true;
      group.add(merlon);
    }
  } else if (type === 'n') {
    // Turned Staunton pedestal (0..0.24)
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.31, 0.016),
      new THREE.Vector2(0.315, 0.075),
      new THREE.Vector2(0.255, 0.125),
      new THREE.Vector2(0.265, 0.175),
      new THREE.Vector2(0.2, 0.235),
      new THREE.Vector2(0.001, 0.235),
    ];
    const ped = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat);
    ped.castShadow = true;
    ped.receiveShadow = true;
    group.add(ped);

    // Sculpted Staunton Knight head profile facing +Z (neck base ±0.135 fits cleanly inside r = 0.20 pedestal)
    const shape = new THREE.Shape();
    shape.moveTo(-0.135, 0.22);
    shape.lineTo(0.135, 0.22);
    shape.bezierCurveTo(0.185, 0.35, 0.15, 0.5, 0.11, 0.58);
    shape.bezierCurveTo(0.19, 0.56, 0.28, 0.58, 0.32, 0.63);
    shape.bezierCurveTo(0.35, 0.68, 0.32, 0.74, 0.25, 0.78);
    shape.bezierCurveTo(0.17, 0.82, 0.11, 0.88, 0.04, 0.94);
    shape.bezierCurveTo(-0.05, 0.96, -0.13, 0.9, -0.18, 0.78);
    shape.bezierCurveTo(-0.21, 0.62, -0.195, 0.38, -0.135, 0.22);
    shape.closePath();

    const horseGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.15,
      bevelEnabled: true,
      bevelThickness: 0.046,
      bevelSize: 0.04,
      bevelSegments: 4,
    });
    horseGeo.translate(0, 0, -0.075);
    horseGeo.rotateY(-Math.PI / 2);
    const horseHead = new THREE.Mesh(horseGeo, mat);
    horseHead.castShadow = true;
    horseHead.receiveShadow = true;
    group.add(horseHead);

    // Two pointed Staunton Knight ears + eyes (eyes at x = ±0.122 outside ±0.121 bevel)
    const earGeo = new THREE.ConeGeometry(0.036, 0.12, 8);
    const lEar = new THREE.Mesh(earGeo, mat);
    lEar.position.set(-0.06, 0.96, 0.02);
    lEar.rotation.set(0.18, 0, 0.18);
    const rEar = new THREE.Mesh(earGeo, mat);
    rEar.position.set(0.06, 0.96, 0.02);
    rEar.rotation.set(0.18, 0, -0.18);

    const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
    const lEye = new THREE.Mesh(eyeGeo, accentMat);
    lEye.position.set(-0.122, 0.81, 0.13);
    const rEye = new THREE.Mesh(eyeGeo, accentMat);
    rEye.position.set(0.122, 0.81, 0.13);

    group.add(lEar, rEar, lEye, rEye);
    // White Knights face Black (-Z), Black Knights face White (+Z)
    group.rotation.y = color === 'w' ? Math.PI : 0;
  } else if (type === 'b') {
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.32, 0.016),
      new THREE.Vector2(0.325, 0.08),
      new THREE.Vector2(0.26, 0.13),
      new THREE.Vector2(0.27, 0.18),
      new THREE.Vector2(0.19, 0.24),
      new THREE.Vector2(0.125, 0.62),
      new THREE.Vector2(0.195, 0.67),
      new THREE.Vector2(0.145, 0.72),
      new THREE.Vector2(0.185, 0.86),
      new THREE.Vector2(0.12, 0.98),
      new THREE.Vector2(0.035, 1.05),
      new THREE.Vector2(0.001, 1.05),
    ];
    const mitre = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat);
    mitre.castShadow = true;
    mitre.receiveShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), mat);
    finial.position.y = 1.095;
    finial.castShadow = true;

    // Carved Bishop collar ring (clean smooth mitre without intersecting cleft speckles)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.016, 10, 24), accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.67;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.012, 8, 22), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.85;
    group.add(mitre, finial, collar, band);
  } else if (type === 'q') {
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.35, 0.016),
      new THREE.Vector2(0.355, 0.085),
      new THREE.Vector2(0.285, 0.14),
      new THREE.Vector2(0.295, 0.195),
      new THREE.Vector2(0.21, 0.26),
      new THREE.Vector2(0.135, 0.78),
      new THREE.Vector2(0.225, 0.84),
      new THREE.Vector2(0.165, 0.9),
      new THREE.Vector2(0.245, 1.18),
      new THREE.Vector2(0.18, 1.2),
      new THREE.Vector2(0.14, 1.12),
      new THREE.Vector2(0.001, 1.12),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 30), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 8-pearl Staunton Coronet crown + central dome finial
    const pearlGeo = new THREE.SphereGeometry(0.042, 10, 10);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const p = new THREE.Mesh(pearlGeo, mat);
      p.position.set(Math.cos(ang) * 0.22, 1.23, Math.sin(ang) * 0.22);
      p.castShadow = true;
      group.add(p);
    }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), mat);
    dome.position.y = 1.21;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), mat);
    tip.position.y = 1.33;
    group.add(dome, tip);
  } else {
    // King (h = 1.52, r = 0.38)
    const pts = [
      new THREE.Vector2(0.001, 0.016),
      new THREE.Vector2(0.38, 0.016),
      new THREE.Vector2(0.385, 0.09),
      new THREE.Vector2(0.31, 0.15),
      new THREE.Vector2(0.32, 0.21),
      new THREE.Vector2(0.225, 0.28),
      new THREE.Vector2(0.145, 0.86),
      new THREE.Vector2(0.245, 0.93),
      new THREE.Vector2(0.18, 0.99),
      new THREE.Vector2(0.245, 1.24),
      new THREE.Vector2(0.185, 1.29),
      new THREE.Vector2(0.001, 1.29),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat);
    body.castShadow = true;
    body.receiveShadow = true;

    // Classic Staunton King 3D Cross Finial
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.25, 0.068), mat);
    crossV.position.y = 1.405;
    crossV.castShadow = true;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.062, 0.068), mat);
    crossH.position.y = 1.435;
    crossH.castShadow = true;
    group.add(body, crossV, crossH);
  }

  return group;
}

export function Chess3DCanvas({
  fen,
  flipped,
  selectedSq,
  legalTargets,
  lastMove,
  inCheck,
  turn,
  onSquareClick,
  onWebglError,
}: Chess3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onSquareClickRef = useRef(onSquareClick);
  onSquareClickRef.current = onSquareClick;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const piecesGroupRef = useRef<THREE.Group | null>(null);
  const highlightsGroupRef = useRef<THREE.Group | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<{
    whiteMat: THREE.MeshStandardMaterial;
    blackMat: THREE.MeshStandardMaterial;
    whiteAccent: THREE.MeshStandardMaterial;
    blackAccent: THREE.MeshStandardMaterial;
    feltMat: THREE.MeshStandardMaterial;
  } | null>(null);
  const pieceObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const selectedSqRef = useRef<Square | null>(selectedSq);
  selectedSqRef.current = selectedSq;
  const resetCamRef = useRef<(() => void) | null>(null);

  const prevFenRef = useRef<string | null>(null);
  const prevPieceCountRef = useRef<number>(32);
  const activeMovesRef = useRef<
    Array<{
      sq: string;
      fromX: number;
      fromZ: number;
      toX: number;
      toZ: number;
      startTime: number;
      duration: number;
      peakY: number;
    }>
  >([]);
  const ripplesRef = useRef<
    Array<{
      mesh: THREE.Mesh;
      startTime: number;
      duration: number;
    }>
  >([]);
  const checkedPlateRef = useRef<THREE.Mesh | null>(null);
  const legalPulseMeshesRef = useRef<THREE.Mesh[]>([]);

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
    scene.background = new THREE.Color('#1B130E');
    scene.fog = new THREE.Fog('#1B130E', 22, 54);

    const initAspect = container.clientWidth / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      initAspect < 1 ? Math.min(68, 45 / Math.pow(initAspect, 0.55)) : 45,
      initAspect,
      0.1,
      160
    );
    const zSign = flipped ? -1 : 1;
    const defaultPos = new THREE.Vector3(0, 6.6, 10.6 * zSign);
    const introStartPos = new THREE.Vector3(0.7 * zSign, 8.2, 12.2 * zSign);
    const defaultTarget = new THREE.Vector3(0, 0.3, -0.5 * zSign);
    camera.position.copy(introStartPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 6.2;
    controls.maxDistance = 14.2;
    controls.target.copy(defaultTarget);

    let introActive = true;
    const introStartTime = performance.now();
    const cancelIntro = () => {
      introActive = false;
    };
    controls.addEventListener('start', cancelIntro);

    resetCamRef.current = () => {
      introActive = false;
      camera.position.copy(defaultPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Warm classical library lighting (gives crisp edge speculars on dark ebony pieces!)
    scene.add(new THREE.HemisphereLight('#FFFBEB', '#3B2314', 1.2));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.48);
    keyLight.position.set(7, 15, flipped ? -8 : 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.camera.left = -6.5;
    keyLight.shadow.camera.right = 6.5;
    keyLight.shadow.camera.top = 6.5;
    keyLight.shadow.camera.bottom = -6.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#CBD5E1', 0.65);
    rimLight.position.set(-8, 10, flipped ? 8 : -8);
    scene.add(rimLight);

    const frontFillLight = new THREE.DirectionalLight('#FDE68A', 0.55);
    frontFillLight.position.set(-5.5, 6.8, 9.5 * zSign);
    scene.add(frontFillLight);

    // =========================================================================
    // Grand European Classical Library Environment (Thư Viện Hoàng Gia Châu Âu)
    // =========================================================================
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Warm candlelit library sky dome (disposed cleanly with scene)
    sceneryGroup.add(createSkyDomeMesh('#160E09', '#2D1C12', '#472B1B', 74));

    const FLOOR_Y = -2.45;

    // Warm herringbone oak parquet floor & crimson/gold Persian circular rug
    const parquetTex = createParquetTexture('#6E4226', '#482916', 10);
    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(32, 56),
      new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.6, metalness: 0.05 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = FLOOR_Y;
    floorMesh.receiveShadow = true;
    sceneryGroup.add(floorMesh);

    const rugTex = createOrientalRugTexture('#7F1D1D', '#D97706', '#1E293B');
    const rugMesh = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 56),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.9, metalness: 0.02 })
    );
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.y = -2.42;
    rugMesh.receiveShadow = true;
    sceneryGroup.add(rugMesh);

    // Carved mahogany tournament table (top flush with board bottom Y = -0.23)
    const mahoganyTex = createWoodTexture('#572916', '#2D1208', 2, 109);
    const mahoganyMat = new THREE.MeshStandardMaterial({
      map: mahoganyTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.32, 12.2), mahoganyMat);
    tableTop.position.y = -0.39;
    tableTop.receiveShadow = true;
    sceneryGroup.add(tableTop);

    // Carved stepped apron & subtle gold trim bezel around table edge (top Y = -0.225 > -0.230, zero Z-fighting)
    const tableTrimMat = new THREE.MeshStandardMaterial({
      color: '#C9962E',
      roughness: 0.32,
      metalness: 0.72,
    });
    const tableApron = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 11.6), mahoganyMat);
    tableApron.position.y = -0.64;
    sceneryGroup.add(tableApron);

    for (const [tx, tz, tw, td] of [
      [0, -6.12, 12.28, 0.06],
      [0, 6.12, 12.28, 0.06],
      [-6.12, 0, 0.06, 12.28],
      [6.12, 0, 0.06, 12.28],
    ]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.06, td), tableTrimMat);
      strip.position.set(tx, -0.255, tz);
      sceneryGroup.add(strip);
    }

    const underframe = createTableUnderframe({
      width: 12.2,
      depth: 12.2,
      topY: -0.55,
      floorY: FLOOR_Y,
      mat: mahoganyMat,
      style: 'pedestal',
    });
    sceneryGroup.add(underframe);

    // Two tufted leather armchairs facing the board
    const southChair = createSeatProp('leather-chair', '#5C1A1B');
    southChair.position.set(0, FLOOR_Y, 6.8);
    southChair.rotation.y = Math.PI;
    sceneryGroup.add(southChair);

    const northChair = createSeatProp('leather-chair', '#5C1A1B');
    northChair.position.set(0, FLOOR_Y, -6.8);
    northChair.rotation.y = 0;
    sceneryGroup.add(northChair);

    // Low tabletop props strictly outside board (±4.70)
    const chessClock = createChessClock();
    chessClock.position.set(5.35, -0.23, 0);
    chessClock.rotation.y = -Math.PI / 2;
    sceneryGroup.add(chessClock);

    const bankersLamp = createBankersLamp();
    bankersLamp.position.set(-5.35, -0.23, -2.6);
    bankersLamp.rotation.y = 0.65;
    sceneryGroup.add(bankersLamp);

    const lampLight = new THREE.PointLight('#FDE68A', 1.15, 11, 1.8);
    lampLight.position.set(-5.15, 0.42, -2.4);
    sceneryGroup.add(lampLight);

    // Leather-bound chess treatise resting neatly on corner
    const treatiseGrp = new THREE.Group();
    const bookCoverMat = new THREE.MeshStandardMaterial({ color: '#451A1A', roughness: 0.65 });
    const bookPageMat = new THREE.MeshStandardMaterial({ color: '#F5E9CE', roughness: 0.85 });
    const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.32), bookCoverMat);
    bookCover.position.y = 0.07;
    const bookPages = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 1.24), bookPageMat);
    bookPages.position.set(0.03, 0.07, 0);
    treatiseGrp.add(bookCover, bookPages);
    treatiseGrp.position.set(5.3, -0.23, -3.55);
    treatiseGrp.rotation.y = -0.22;
    sceneryGroup.add(treatiseGrp);

    // Outer Library Perimeter Ring (r = 16.0..17.8, strictly outside maxDistance = 14.2, castShadow = false)
    const wallBackdrop = new THREE.Mesh(
      new THREE.CylinderGeometry(17.8, 17.8, 13.6, 48, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#4E2A16',
        roughness: 0.74,
        side: THREE.BackSide,
      })
    );
    wallBackdrop.position.y = FLOOR_Y + 6.8;
    sceneryGroup.add(wallBackdrop);

    // Warm lower oak wainscoting dado band
    const wainscotBand = new THREE.Mesh(
      new THREE.CylinderGeometry(17.65, 17.65, 3.4, 48, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#3B1E0E',
        roughness: 0.62,
        side: THREE.BackSide,
      })
    );
    wainscotBand.position.y = FLOOR_Y + 1.7;
    sceneryGroup.add(wainscotBand);

    // Upper crown molding & wainscot chair rail trim rings
    const crownRing = new THREE.Mesh(
      new THREE.TorusGeometry(17.55, 0.26, 8, 48),
      mahoganyMat
    );
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = FLOOR_Y + 9.2;
    sceneryGroup.add(crownRing);

    const chairRailRing = new THREE.Mesh(
      new THREE.TorusGeometry(17.55, 0.14, 8, 48),
      tableTrimMat
    );
    chairRailRing.rotation.x = Math.PI / 2;
    chairRailRing.position.y = FLOOR_Y + 3.45;
    sceneryGroup.add(chairRailRing);

    // Stone fireplace hearth at north wall (0, -2.45, -16.3)
    const { group: hearthGroup, flame: hearthFlame } = createStoneHearth();
    hearthGroup.position.set(0, FLOOR_Y, -16.3);
    hearthGroup.rotation.y = 0;
    sceneryGroup.add(hearthGroup);

    const hearthLight = new THREE.PointLight('#FB923C', 2.2, 22, 1.65);
    hearthLight.position.set(0, FLOOR_Y + 2.2, -14.7);
    sceneryGroup.add(hearthLight);

    // 6 tall classical bookshelf walls around perimeter (r = 16.6)
    const shelfAngles = [-2.66, -1.38, -0.44, 0.44, 1.38, 2.66];
    for (const ang of shelfAngles) {
      const shelf = createBookshelfWall();
      const r = 16.6;
      shelf.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      shelf.lookAt(0, FLOOR_Y, 0);
      sceneryGroup.add(shelf);
    }

    // Warm mullioned tall arched library windows (flat XY arch + curved molding + moon behind glass)
    const windowFrameMat = new THREE.MeshStandardMaterial({ color: '#4A2614', roughness: 0.52 });
    const windowNightMat = new THREE.MeshBasicMaterial({ color: '#131D33' });
    const windowPaneMat = new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      emissive: '#D97706',
      emissiveIntensity: 0.42,
      roughness: 0.3,
      transparent: true,
      opacity: 0.48,
    });
    const moonGlowMat = new THREE.MeshBasicMaterial({ color: '#FEF3C7' });
    const buildArchedWindow = (): THREE.Group => {
      const wGrp = new THREE.Group();

      // Deep night sky recess behind the window glass (local z = -0.42)
      const nightRect = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), windowNightMat);
      nightRect.position.set(0, 4.6, -0.42);
      const nightArch = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24, 0, Math.PI), windowNightMat);
      nightArch.position.set(0, 7.7, -0.42);
      wGrp.add(nightRect, nightArch);

      // Glowing crescent moon cleanly BEHIND the window glass (local z = -0.35)
      const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20), moonGlowMat);
      moonDisc.position.set(0.42, 7.95, -0.35);
      const moonMask = new THREE.Mesh(new THREE.CircleGeometry(0.39, 20), windowNightMat);
      moonMask.position.set(0.6, 8.05, -0.33);
      wGrp.add(moonDisc, moonMask);

      // Flush rectangular + semicircular window glass in the XY plane (local z = 0)
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), windowPaneMat);
      pane.position.set(0, 4.6, 0);
      const arch = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24, 0, Math.PI), windowPaneMat);
      arch.position.set(0, 7.7, 0);
      wGrp.add(pane, arch);

      // Curved semicircular wooden arch molding in XY plane
      const archMolding = new THREE.Mesh(
        new THREE.TorusGeometry(1.72, 0.12, 10, 28, Math.PI),
        windowFrameMat
      );
      archMolding.position.set(0, 7.7, 0.06);
      wGrp.add(archMolding);

      // Vertical & horizontal mullions
      for (const mx of [-1.75, -0.58, 0.58, 1.75]) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.4, 0.24), windowFrameMat);
        mull.position.set(mx, 4.6, 0.05);
        wGrp.add(mull);
      }
      for (const my of [1.45, 3.5, 5.6, 7.65]) {
        const trans = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.18, 0.24), windowFrameMat);
        trans.position.set(0, my, 0.05);
        wGrp.add(trans);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.3, 0.65), windowFrameMat);
      sill.position.set(0, 1.35, 0.18);
      wGrp.add(sill);
      return wGrp;
    };

    for (const ang of [0, -2.14, 2.14]) {
      const win = buildArchedWindow();
      const r = 17.3;
      win.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      win.lookAt(0, FLOOR_Y, 0);
      sceneryGroup.add(win);
    }

    // Classical marble bust pedestals in library alcoves (r = 16.0)
    const marbleMat = new THREE.MeshStandardMaterial({ color: '#E7E2D8', roughness: 0.36 });
    const pedDarkMat = new THREE.MeshStandardMaterial({ color: '#4B2E1C', roughness: 0.48 });
    const buildBustPedestal = (): THREE.Group => {
      const pGrp = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 1.3), pedDarkMat);
      plinth.position.y = 0.175;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 2.5, 16), marbleMat);
      col.position.y = 1.6;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 1.15), marbleMat);
      cap.position.y = 2.95;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.68, 14), marbleMat);
      torso.position.y = 3.42;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.22, 10), marbleMat);
      neck.position.y = 3.84;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), marbleMat);
      head.scale.set(0.92, 1.12, 0.96);
      head.position.y = 4.14;
      pGrp.add(plinth, col, cap, torso, neck, head);
      return pGrp;
    };

    for (const ang of [-2.38, -0.88, 0.88, 2.38]) {
      const bust = buildBustPedestal();
      const r = 16.0;
      bust.position.set(Math.sin(ang) * r, FLOOR_Y, Math.cos(ang) * r);
      bust.lookAt(0, FLOOR_Y, 0);
      sceneryGroup.add(bust);
    }

    // Beveled Walnut Frame with Gold Inlay Strip (top Y = +0.141 flush around BOARD_TOP_Y = 0.140)
    const frameWoodTex = createWoodTexture('#4B2613', '#231007', 2, 61);
    const frameMat = new THREE.MeshStandardMaterial({
      map: frameWoodTex,
      roughness: 0.44,
      metalness: 0.08,
    });
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.36, 9.4), frameMat);
    frameMesh.position.y = -0.05;
    frameMesh.receiveShadow = true;
    scene.add(frameMesh);

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      roughness: 0.28,
      metalness: 0.68,
    });
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(8.14, 0.02, 8.14), brassMat);
    inlay.position.y = 0.125; // Top at +0.135: cleanly above frameMesh (+0.130) and strictly below 64 squares (+0.140)
    scene.add(inlay);

    // Coordinate labels along all 4 frame borders
    const fileTex = createCoordinateStripTexture(FILES);
    const fileTexRev = createCoordinateStripTexture([...FILES].reverse());
    const rankTex = createCoordinateStripTexture(RANKS);
    const rankTexRev = createCoordinateStripTexture([...RANKS].reverse());

    const makeStrip = (tex: THREE.CanvasTexture, x: number, z: number, rotZ: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(8.0, 0.56),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true })
      );
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotZ;
      m.position.set(x, 0.138, z);
      scene.add(m);
    };
    makeStrip(fileTex, 0, 4.38, 0);
    makeStrip(fileTexRev, 0, -4.38, Math.PI);
    makeStrip(rankTex, -4.38, 0, -Math.PI / 2);
    makeStrip(rankTexRev, 4.38, 0, Math.PI / 2);

    // 8x8 Maple & Walnut Wood-Grain Squares
    const lightSqTex = createWoodTexture('#F2DEC0', '#D9BC92', 1, 71);
    const darkSqTex = createWoodTexture('#8A5830', '#5A3619', 1, 83);
    const lightSqMat = new THREE.MeshStandardMaterial({ map: lightSqTex, roughness: 0.52 });
    const darkSqMat = new THREE.MeshStandardMaterial({ map: darkSqTex, roughness: 0.54 });
    const sqGeo = new THREE.BoxGeometry(1.0, 0.04, 1.0);
    const clickableSquares: THREE.Mesh[] = [];

    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const sq = `${FILES[fIdx]}${RANKS[rIdx]}` as Square;
        const isLight = (fIdx + rIdx) % 2 === 0;
        const tile = new THREE.Mesh(sqGeo, isLight ? lightSqMat : darkSqMat);
        tile.position.set(fIdx - 3.5, BOARD_TOP_Y - 0.02, rIdx - 3.5);
        tile.receiveShadow = true;
        tile.userData = { square: sq };
        scene.add(tile);
        clickableSquares.push(tile);
      }
    }

    // Shared Staunton Piece Materials
    materialsRef.current = {
      whiteMat: new THREE.MeshStandardMaterial({
        color: '#FAF0DC',
        roughness: 0.3,
        metalness: 0.06,
      }),
      blackMat: new THREE.MeshStandardMaterial({
        color: '#2E3846',
        roughness: 0.24,
        metalness: 0.2,
      }),
      whiteAccent: new THREE.MeshStandardMaterial({ color: '#5C4026', roughness: 0.45 }),
      blackAccent: new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35 }),
      feltMat: new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.92 }),
    };

    const highlightsGroup = new THREE.Group();
    scene.add(highlightsGroup);
    highlightsGroupRef.current = highlightsGroup;

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    fxGroupRef.current = fxGroup;

    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);
    piecesGroupRef.current = piecesGroup;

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
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const pieceHits = raycaster.intersectObjects(piecesGroup.children, true);
      if (pieceHits.length > 0) {
        const sq = pieceHits[0].object.userData.square as Square | undefined;
        if (sq) {
          onSquareClickRef.current(sq);
          return;
        }
      }
      const sqHits = raycaster.intersectObjects(clickableSquares, false);
      if (sqHits.length > 0) {
        const sq = sqHits[0].object.userData.square as Square | undefined;
        if (sq) onSquareClickRef.current(sq);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 45 / Math.pow(aspect, 0.55)) : 45;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      // Smooth initial camera settle (yields immediately when user drags)
      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartPos, defaultPos, ease);
        if (t >= 1) introActive = false;
      }

      // Smooth parabolic glide & Knight leap for recently moved pieces
      const movingSqs = new Set<string>();
      const remainingMoves: typeof activeMovesRef.current = [];
      for (const mv of activeMovesRef.current) {
        const grp = pieceObjectsRef.current.get(mv.sq);
        if (!grp) continue;
        const rawT = Math.min(1, Math.max(0, (now - mv.startTime) / mv.duration));
        const ease = 1 - Math.pow(1 - rawT, 3);
        grp.position.x = mv.fromX + (mv.toX - mv.fromX) * ease;
        grp.position.z = mv.fromZ + (mv.toZ - mv.fromZ) * ease;
        grp.position.y = BOARD_TOP_Y + Math.sin(rawT * Math.PI) * mv.peakY;
        grp.rotation.x = Math.sin(rawT * Math.PI) * 0.12;
        if (rawT < 1) {
          movingSqs.add(mv.sq);
          remainingMoves.push(mv);
        } else {
          grp.position.set(mv.toX, BOARD_TOP_Y, mv.toZ);
          grp.rotation.x = 0;
        }
      }
      activeMovesRef.current = remainingMoves;

      // Gently elevate selected piece (skip pieces mid-flight)
      pieceObjectsRef.current.forEach((grp, sq) => {
        if (movingSqs.has(sq)) return;
        const isSel = selectedSqRef.current === sq;
        const targetY = isSel
          ? BOARD_TOP_Y + 0.18 + Math.sin(now * 0.007) * 0.035
          : BOARD_TOP_Y;
        grp.position.y += (targetY - grp.position.y) * 0.22;
      });

      // Pulse checked King plate & legal target indicators
      if (checkedPlateRef.current) {
        const mat = checkedPlateRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.52 + 0.3 * Math.sin(now * 0.01);
      }
      if (legalPulseMeshesRef.current.length > 0) {
        const s = 0.94 + 0.08 * Math.sin(now * 0.007);
        for (const m of legalPulseMeshesRef.current) {
          m.scale.set(s, 1, s);
        }
      }

      // Expanding landing / capture shockwave ripples (wait until piece arrival time)
      if (ripplesRef.current.length > 0 && fxGroupRef.current) {
        const aliveRipples: typeof ripplesRef.current = [];
        for (const rip of ripplesRef.current) {
          if (now < rip.startTime) {
            rip.mesh.visible = false;
            aliveRipples.push(rip);
            continue;
          }
          rip.mesh.visible = true;
          const t = Math.min(1, (now - rip.startTime) / rip.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const sc = 0.35 + ease * 1.2;
          rip.mesh.scale.set(sc, sc, 1);
          (rip.mesh.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - t);
          if (t < 1) {
            aliveRipples.push(rip);
          } else {
            fxGroupRef.current.remove(rip.mesh);
            rip.mesh.geometry.dispose();
            (rip.mesh.material as THREE.Material).dispose();
          }
        }
        ripplesRef.current = aliveRipples;
      }

      // Subtle library fireplace flame & warm ember flicker
      const tSec = now * 0.001;
      hearthFlame.scale.set(
        0.95 + Math.cos(tSec * 8.4) * 0.07,
        0.92 + Math.sin(tSec * 7.2) * 0.16 + Math.cos(tSec * 12.8) * 0.06,
        0.95 + Math.sin(tSec * 9.1) * 0.06
      );
      hearthLight.intensity = 2.05 + Math.sin(tSec * 7.8) * 0.32 + Math.cos(tSec * 13.5) * 0.12;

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
      pieceObjectsRef.current.clear();
      activeMovesRef.current = [];
      ripplesRef.current = [];
      checkedPlateRef.current = null;
      legalPulseMeshesRef.current = [];
      fxGroupRef.current = null;
      materialsRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, [flipped]);

  // Sync 3D Staunton pieces ONLY when board state, orientation, or lastMove changes
  useEffect(() => {
    const piecesGroup = piecesGroupRef.current;
    const mats = materialsRef.current;
    if (!piecesGroup || !mats) return;

    // Clear previous pieces (keep shared materials intact)
    while (piecesGroup.children.length > 0) {
      const child = piecesGroup.children.pop()!;
      child.traverse((obj) => {
        const m = obj as { geometry?: THREE.BufferGeometry };
        m.geometry?.dispose();
      });
      piecesGroup.remove(child);
    }
    pieceObjectsRef.current.clear();

    const chess = new Chess(fen);
    let pieceCount = 0;

    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const sq = `${FILES[fIdx]}${RANKS[rIdx]}` as Square;
        const piece = chess.get(sq);
        if (!piece) continue;
        pieceCount++;

        const pMat = piece.color === 'w' ? mats.whiteMat : mats.blackMat;
        const aMat = piece.color === 'w' ? mats.whiteAccent : mats.blackAccent;
        const group = createStauntonPiece(piece.type, piece.color, pMat, aMat, mats.feltMat);
        const { x, z } = squareToWorld(sq);
        group.position.set(x, BOARD_TOP_Y, z);
        group.userData = { square: sq };
        group.traverse((obj) => {
          obj.userData = { square: sq };
        });
        piecesGroup.add(group);
        pieceObjectsRef.current.set(sq, group);
      }
    }

    // Trigger smooth 3D piece glide/leap + arrival landing ripple when FEN updates via a move
    const didFenChange = prevFenRef.current !== null && prevFenRef.current !== fen;
    if (didFenChange && lastMove) {
      const movedPiece = chess.get(lastMove.to as Square);
      const movedGroup = pieceObjectsRef.current.get(lastMove.to);
      if (movedPiece && movedGroup) {
        const isCapture = pieceCount < prevPieceCountRef.current;
        const isKnight = movedPiece.type === 'n';
        const fromW = squareToWorld(lastMove.from);
        const toW = squareToWorld(lastMove.to);
        const startNow = performance.now();
        const moveDuration = isKnight ? 430 : 330;

        movedGroup.position.set(fromW.x, BOARD_TOP_Y, fromW.z);
        const nextMoves = [
          {
            sq: lastMove.to,
            fromX: fromW.x,
            fromZ: fromW.z,
            toX: toW.x,
            toZ: toW.z,
            startTime: startNow,
            duration: moveDuration,
            peakY: isKnight ? 0.95 : isCapture ? 0.42 : 0.26,
          },
        ];

        // Simultaneously animate castled Rook when King moves 2 files
        if (movedPiece.type === 'k') {
          const fromF = (FILES as readonly string[]).indexOf(lastMove.from[0]);
          const toF = (FILES as readonly string[]).indexOf(lastMove.to[0]);
          if (Math.abs(fromF - toF) === 2) {
            const rank = lastMove.from[1];
            const rookFrom = `${toF > fromF ? 'h' : 'a'}${rank}`;
            const rookTo = `${toF > fromF ? 'f' : 'd'}${rank}`;
            const rookGrp = pieceObjectsRef.current.get(rookTo);
            if (rookGrp) {
              const rfW = squareToWorld(rookFrom);
              const rtW = squareToWorld(rookTo);
              rookGrp.position.set(rfW.x, BOARD_TOP_Y, rfW.z);
              nextMoves.push({
                sq: rookTo,
                fromX: rfW.x,
                fromZ: rfW.z,
                toX: rtW.x,
                toZ: rtW.z,
                startTime: startNow,
                duration: 360,
                peakY: 0.48,
              });
            }
          }
        }
        activeMovesRef.current = nextMoves;

        // Spawn expanding landing / capture ripple ring delayed until piece arrival (~300-310ms)
        if (fxGroupRef.current) {
          const rippleMesh = new THREE.Mesh(
            new THREE.RingGeometry(0.28, 0.46, 32),
            new THREE.MeshBasicMaterial({
              color: isCapture ? '#DC2626' : '#FACC15',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.88,
            })
          );
          rippleMesh.rotation.x = -Math.PI / 2;
          rippleMesh.position.set(toW.x, BOARD_TOP_Y + 0.02, toW.z);
          rippleMesh.visible = false;
          fxGroupRef.current.add(rippleMesh);
          ripplesRef.current.push({
            mesh: rippleMesh,
            startTime: startNow + (isKnight ? 390 : isCapture ? 310 : 300),
            duration: isCapture ? 520 : 440,
          });
        }
      }
    }
    prevFenRef.current = fen;
    prevPieceCountRef.current = pieceCount;
  }, [fen, flipped, lastMove]);

  // Decoupled 3D square highlights & legal target indicators (never rebuilds 32 pieces on click)
  useEffect(() => {
    const highlightsGroup = highlightsGroupRef.current;
    if (!highlightsGroup) return;

    while (highlightsGroup.children.length > 0) {
      const c = highlightsGroup.children.pop()!;
      disposeSceneResources(c);
      highlightsGroup.remove(c);
    }
    checkedPlateRef.current = null;
    legalPulseMeshesRef.current = [];

    const chess = new Chess(fen);
    let checkedKingSq: string | null = null;
    if (inCheck) {
      for (let rIdx = 0; rIdx < 8; rIdx++) {
        for (let fIdx = 0; fIdx < 8; fIdx++) {
          const sq = `${FILES[fIdx]}${RANKS[rIdx]}` as Square;
          const piece = chess.get(sq);
          if (piece && piece.type === 'k' && piece.color === turn) {
            checkedKingSq = sq;
            break;
          }
        }
        if (checkedKingSq) break;
      }
    }

    const addPlate = (sq: string, colorHex: string, opacity: number, yOffset: number) => {
      const { x, z } = squareToWorld(sq);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.96, 0.96),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
        })
      );
      plate.rotation.x = -Math.PI / 2;
      plate.position.set(x, BOARD_TOP_Y + yOffset, z);
      highlightsGroup.add(plate);
      return plate;
    };

    if (lastMove) {
      addPlate(lastMove.from, '#F59E0B', 0.38, 0.006);
      addPlate(lastMove.to, '#F59E0B', 0.48, 0.006);
    }
    if (selectedSq) {
      addPlate(selectedSq, '#FACC15', 0.62, 0.009);
    }
    if (checkedKingSq) {
      checkedPlateRef.current = addPlate(checkedKingSq, '#DC2626', 0.72, 0.012);
    }

    legalTargets.forEach((sq) => {
      const { x, z } = squareToWorld(sq);
      const hasPiece = Boolean(chess.get(sq as Square));
      if (hasPiece) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.36, 0.46, 28),
          new THREE.MeshBasicMaterial({ color: '#DC2626', side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, BOARD_TOP_Y + 0.014, z);
        highlightsGroup.add(ring);
        legalPulseMeshesRef.current.push(ring);
      } else {
        const dot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.03, 20),
          new THREE.MeshStandardMaterial({
            color: '#16A34A',
            emissive: '#15803D',
            emissiveIntensity: 0.4,
            roughness: 0.35,
          })
        );
        dot.position.set(x, BOARD_TOP_Y + 0.016, z);
        highlightsGroup.add(dot);
        legalPulseMeshesRef.current.push(dot);
      }
    });
  }, [fen, flipped, inCheck, lastMove, legalTargets, selectedSq, turn]);

  return (
    <div className="relative h-full w-full bg-[#1B130E]">
      <div ref={mountRef} className="h-full w-full" aria-label="Bàn Cờ Vua 3D Staunton" />
      <button
        type="button"
        onClick={() => resetCamRef.current?.()}
        className="absolute bottom-3 right-3 z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
        aria-label="Đặt lại góc nhìn Cờ Vua 3D"
      >
        <Compass className="h-3.5 w-3.5" />
        Góc chuẩn
      </button>
      <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 z-10 rounded-xl border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] text-neutral-200 backdrop-blur-md">
        Kéo xoay · Bấm quân &amp; ô để đi
      </div>
    </div>
  );
}
