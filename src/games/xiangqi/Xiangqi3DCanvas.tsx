import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Compass } from 'lucide-react';
import {
  XIANGQI_LABELS,
  type XiangqiBoard,
  type XiangqiColor,
  type XiangqiCoord,
  type XiangqiPieceType,
} from '@shared/games/xiangqi';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createBambooCluster,
  createCeramicTeaTray,
  createLotusPatch,
  createSeatProp,
  createSkyDomeMesh,
  createStoneLantern,
  createTableUnderframe,
} from '../sceneryBuilders';

export interface Xiangqi3DCanvasProps {
  board: XiangqiBoard;
  flipped: boolean;
  labelMode: 'hanzi' | 'vi';
  selected: XiangqiCoord | null;
  legalTargets: XiangqiCoord[];
  lastMove: { from: XiangqiCoord; to: XiangqiCoord } | null;
  inCheck: boolean;
  turn: XiangqiColor;
  onIntersectionClick: (r: number, c: number) => void;
  onWebglError: () => void;
}

const CELL = 0.92;
const BOARD_W = 8 * CELL + 0.96; // 8.32 (margin = 0.48 per side)
const BOARD_D = 9 * CELL + 0.96; // 9.24
const DECK_TOP_Y = 0.14;

function coordToWorld(r: number, c: number): { x: number; z: number } {
  return {
    x: (c - 4) * CELL,
    z: (r - 4.5) * CELL,
  };
}

function createXiangqiBoardTexture(flipped: boolean): THREE.CanvasTexture {
  const W = 1472;
  const H = 1656;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Warm Golden Bamboo wood base
  ctx.fillStyle = '#E6C080';
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal bamboo grain bands
  for (let y = 0; y < H; y += 6) {
    ctx.fillStyle = y % 18 === 0 ? 'rgba(139, 90, 43, 0.08)' : 'rgba(255, 250, 235, 0.05)';
    ctx.fillRect(0, y, W, 3);
  }

  // Exact pixel mapping matching world BOARD_W (8.32) & BOARD_D (9.24)
  const px = (c: number) => ((c - 4) * CELL / BOARD_W + 0.5) * W;
  const py = (r: number) => ((r - 4.5) * CELL / BOARD_D + 0.5) * H;

  const ink = '#4A220A';
  ctx.strokeStyle = ink;
  ctx.lineCap = 'square';

  // Decorative outer double border
  const left = px(0);
  const right = px(8);
  const top = py(0);
  const bottom = py(9);
  ctx.lineWidth = 8;
  ctx.strokeRect(left - 20, top - 20, right - left + 40, bottom - top + 40);

  // 10 horizontal lines
  ctx.lineWidth = 4;
  for (let r = 0; r < 10; r++) {
    ctx.beginPath();
    ctx.moveTo(left, py(r));
    ctx.lineTo(right, py(r));
    ctx.stroke();
  }

  // 9 vertical lines (inner 7 split across the river between r=4 and r=5)
  for (let c = 0; c < 9; c++) {
    const x = px(c);
    if (c === 0 || c === 8) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, py(4));
      ctx.moveTo(x, py(5));
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
  }

  // 3x3 Imperial Palace X diagonals (top r=0..2, bottom r=7..9)
  ctx.beginPath();
  ctx.moveTo(px(3), py(0));
  ctx.lineTo(px(5), py(2));
  ctx.moveTo(px(5), py(0));
  ctx.lineTo(px(3), py(2));
  ctx.moveTo(px(3), py(7));
  ctx.lineTo(px(5), py(9));
  ctx.moveTo(px(5), py(7));
  ctx.lineTo(px(3), py(9));
  ctx.stroke();

  // Traditional 14 L-shaped Cannon & Soldier fiducial corner marks
  const drawFiducial = (r: number, c: number) => {
    const cx = px(c);
    const cy = py(r);
    const g = 13;
    const len = 26;
    ctx.lineWidth = 3.5;

    const corners: [number, number][] = [];
    if (c > 0) corners.push([-1, -1], [-1, 1]);
    if (c < 8) corners.push([1, -1], [1, 1]);

    for (const [sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * g, cy + sy * (g + len));
      ctx.lineTo(cx + sx * g, cy + sy * g);
      ctx.lineTo(cx + sx * (g + len), cy + sy * g);
      ctx.stroke();
    }
  };

  // 4 Cannon starting intersections
  for (const [r, c] of [
    [2, 1],
    [2, 7],
    [7, 1],
    [7, 7],
  ]) {
    drawFiducial(r, c);
  }
  // 10 Soldier starting intersections
  for (const r of [3, 6]) {
    for (const c of [0, 2, 4, 6, 8]) {
      drawFiducial(r, c);
    }
  }

  // River calligraphy ("楚 河" & "漢 界")
  const riverY = (py(4) + py(5)) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(74, 34, 10, 0.82)';
  ctx.font = '700 80px Georgia, "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (flipped) {
    ctx.translate(W / 2, riverY);
    ctx.rotate(Math.PI);
    ctx.fillText('楚 河', -W * 0.21, 0);
    ctx.fillText('漢 界', W * 0.21, 0);
  } else {
    ctx.fillText('楚 河', W * 0.29, riverY + 4);
    ctx.fillText('漢 界', W * 0.71, riverY + 4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createXiangqiPuckTexture(
  color: XiangqiColor,
  type: XiangqiPieceType,
  labelMode: 'hanzi' | 'vi'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Warm polished boxwood radial sheen
  const bgGrad = ctx.createRadialGradient(210, 190, 30, 256, 256, 256);
  bgGrad.addColorStop(0, '#FFFDF5');
  bgGrad.addColorStop(0.75, '#F5E4BE');
  bgGrad.addColorStop(1, '#DFC18A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);

  const ink = color === 'red' ? '#B91C1C' : '#0F172A';

  // Double concentric engraved lacquer rings
  ctx.strokeStyle = ink;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 188, 0, Math.PI * 2);
  ctx.stroke();

  // Incised character calligraphy with subtle light emboss edge
  const label = XIANGQI_LABELS[color][type][labelMode];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font =
    labelMode === 'hanzi'
      ? '900 220px "Noto Serif SC", "Songti SC", Georgia, serif'
      : '900 102px system-ui, -apple-system, sans-serif';

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(label, 259, 266);

  ctx.fillStyle = ink;
  ctx.fillText(label, 256, 262);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function Xiangqi3DCanvas({
  board,
  flipped,
  labelMode,
  selected,
  legalTargets,
  lastMove,
  inCheck,
  turn,
  onIntersectionClick,
  onWebglError,
}: Xiangqi3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onClickRef = useRef(onIntersectionClick);
  onClickRef.current = onIntersectionClick;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const piecesGroupRef = useRef<THREE.Group | null>(null);
  const highlightsGroupRef = useRef<THREE.Group | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const puckBaseGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const puckCapGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const puckWoodMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const puckTexCacheRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const puckObjectsRef = useRef<Map<string, THREE.Group>>(new Map());
  const selectedRef = useRef<XiangqiCoord | null>(selected);
  selectedRef.current = selected;
  const resetCamRef = useRef<(() => void) | null>(null);

  const prevBoardSigRef = useRef<string | null>(null);
  const prevPieceCountRef = useRef<number>(32);
  const activeMoveRef = useRef<{
    key: string;
    fromX: number;
    fromZ: number;
    toX: number;
    toZ: number;
    startTime: number;
    duration: number;
    peakY: number;
  } | null>(null);
  const ripplesRef = useRef<Array<{ mesh: THREE.Mesh; startTime: number; duration: number }>>([]);
  const checkedRingRef = useRef<THREE.Mesh | null>(null);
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
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1B2F38');
    scene.fog = new THREE.Fog('#1B2F38', 26, 68);

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      175
    );
    const zSign = flipped ? -1 : 1;
    const defaultPos = new THREE.Vector3(0, 7.8, 11.4 * zSign);
    const introStartPos = new THREE.Vector3(-0.9, 9.2, 13.0 * zSign);
    camera.position.copy(introStartPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = 6.5;
    controls.maxDistance = 15.2;
    controls.target.set(0, 0.15, -0.45 * zSign);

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
      camera.aspect = aspect;
      camera.fov = aspect < 1.15 ? Math.min(62, 44 / Math.pow(Math.max(0.55, aspect), 0.6)) : 44;
      camera.updateProjectionMatrix();
      if (!introActive && !userOrbited) {
        camera.position.copy(defaultPos);
        controls.update();
      }
    };
    updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);

    resetCamRef.current = () => {
      introActive = false;
      userOrbited = false;
      updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);
      camera.position.copy(defaultPos);
      controls.target.set(0, 0.15, -0.45 * zSign);
      controls.update();
    };

    // Warm Rosewood gallery lighting
    scene.add(new THREE.HemisphereLight('#FFFBEB', '#1E293B', 1.2));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.4);
    keyLight.position.set(7, 16, flipped ? -8 : 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 38;
    keyLight.shadow.camera.left = -9.2;
    keyLight.shadow.camera.right = 9.2;
    keyLight.shadow.camera.top = 9.2;
    keyLight.shadow.camera.bottom = -9.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#CBD5E1', 0.45);
    fillLight.position.set(-8, 9, flipped ? 8 : -8);
    scene.add(fillLight);

    // Carved Rosewood Frame + Brass Corner Brackets
    const rosewoodTex = createWoodTexture('#551F13', '#270B05', 2, 105);
    const rosewoodMat = new THREE.MeshStandardMaterial({
      map: rosewoodTex,
      roughness: 0.42,
      metalness: 0.08,
    });

    // === VIETNAMESE LOTUS POND PAVILION & TEA VERANDA (Thủy Đình Hồ Sen) ===
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    sceneryGroup.add(createSkyDomeMesh('#0F172A', '#1E3A5F', '#B45309', 80));

    const deckFloorY = -2.42;
    const pondY = -2.74;
    const pondBedY = -3.15;

    // Carved Rosewood Scholar Table underneath the Xiangqi board
    const scholarTop = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.28, 12.6), rosewoodMat);
    scholarTop.position.y = -0.37;
    scholarTop.receiveShadow = true;
    sceneryGroup.add(scholarTop);
    sceneryGroup.add(
      createTableUnderframe({
        width: 11.8,
        depth: 11.8,
        topY: -0.51,
        floorY: deckFloorY,
        mat: rosewoodMat,
        style: 'sap-gu',
      })
    );

    // Tabletop Celadon Tea Tray + Tripod Bronze Đông Sơn Incense Burner (strictly outside X: ±4.67)
    const celadonTea = createCeramicTeaTray('#A7F3D0', '#047857');
    celadonTea.position.set(-5.45, -0.23, -1.8);
    celadonTea.rotation.y = Math.PI / 2;
    sceneryGroup.add(celadonTea);

    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#926728',
      roughness: 0.34,
      metalness: 0.74,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: '#573D16',
      roughness: 0.42,
      metalness: 0.68,
    });
    const censerGrp = new THREE.Group();
    // 3 curved bronze tripod legs resting flush on scholarTop (y = 0)
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const legUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.14, 8), darkBronzeMat);
      legUpper.position.set(Math.cos(ang) * 0.16, 0.09, Math.sin(ang) * 0.16);
      legUpper.rotation.z = -Math.cos(ang) * 0.24;
      legUpper.rotation.x = Math.sin(ang) * 0.24;
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), bronzeMat);
      foot.position.set(Math.cos(ang) * 0.175, 0.025, Math.sin(ang) * 0.175);
      censerGrp.add(legUpper, foot);
    }
    const censerBowl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), bronzeMat);
    censerBowl.scale.set(1, 0.72, 1);
    censerBowl.position.y = 0.24;
    const censerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 20), bronzeMat);
    censerCollar.rotation.x = Math.PI / 2;
    censerCollar.position.y = 0.37;
    // 2 bronze side ring handles
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 14), bronzeMat);
      ear.position.set(sx * 0.26, 0.31, 0);
      ear.rotation.y = Math.PI / 2;
      censerGrp.add(ear);
    }
    // Pierced domed lid with lotus-bud finial
    const censerLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      darkBronzeMat
    );
    censerLid.position.y = 0.37;
    for (let v = 0; v < 6; v++) {
      const vang = (v / 6) * Math.PI * 2;
      const vent = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), bronzeMat);
      vent.position.set(Math.cos(vang) * 0.12, 0.51, Math.sin(vang) * 0.12);
      censerGrp.add(vent);
    }
    const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), bronzeMat);
    lidKnob.scale.set(0.9, 1.35, 0.9);
    lidKnob.position.y = 0.59;
    censerGrp.add(censerBowl, censerCollar, censerLid, lidKnob);
    censerGrp.position.set(5.45, -0.23, 1.8);
    sceneryGroup.add(censerGrp);

    // Rising delicate incense wisps — each with its own cloned material for smooth sin-fade opacity
    const smokeBaseMat = new THREE.MeshBasicMaterial({
      color: '#E2E8F0',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const smokeWisps: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
    for (let i = 0; i < 4; i++) {
      const wMat = smokeBaseMat.clone();
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.075 + i * 0.022, 8, 6), wMat);
      w.position.set(5.45, 0.42 + i * 0.32, 1.8);
      sceneryGroup.add(w);
      smokeWisps.push({ mesh: w, mat: wMat });
    }
    smokeBaseMat.dispose();

    // 2 Wooden drum stools on Red & Black player sides
    for (const sz of [-7.1, 7.1]) {
      const stool = createSeatProp('velvet-stool', '#7F1D1D');
      stool.position.set(0, deckFloorY, sz);
      sceneryGroup.add(stool);
    }

    // Octagonal Wooden Thủy Đình Deck + low railings + 8 submerged wooden water pilings down to pondBedY (-3.15)
    const deckWoodMat = new THREE.MeshStandardMaterial({
      map: createWoodTexture('#5D3118', '#2E1408', 4, 121),
      roughness: 0.64,
    });
    const pavilionDeck = new THREE.Mesh(new THREE.CylinderGeometry(10.35, 10.55, 0.42, 8), deckWoodMat);
    pavilionDeck.position.y = deckFloorY - 0.21;
    pavilionDeck.receiveShadow = true;
    sceneryGroup.add(pavilionDeck);

    const pilingH = Math.abs(pondBedY - (deckFloorY - 0.15));
    const pilingGeo = new THREE.CylinderGeometry(0.24, 0.28, pilingH, 10);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, 0.26), rosewoodMat);
      post.position.set(Math.cos(ang) * 9.75, deckFloorY + 0.42, Math.sin(ang) * 9.75);
      sceneryGroup.add(post);

      const piling = new THREE.Mesh(pilingGeo, deckWoodMat);
      piling.position.set(
        Math.cos(ang) * 9.55,
        pondBedY + pilingH / 2,
        Math.sin(ang) * 9.55
      );
      sceneryGroup.add(piling);
    }
    const lowRail = new THREE.Mesh(new THREE.TorusGeometry(9.75, 0.08, 8, 8), rosewoodMat);
    lowRail.rotation.x = Math.PI / 2;
    lowRail.rotation.z = Math.PI / 8;
    lowRail.position.y = deckFloorY + 0.78;
    sceneryGroup.add(lowRail);

    // Dark Emerald Pond Bed (Y = -3.15) + Translucent Glossy Water Surface (Y = -2.74)
    const pondBed = new THREE.Mesh(
      new THREE.CylinderGeometry(44, 44, 0.2, 48),
      new THREE.MeshStandardMaterial({
        color: '#062629',
        roughness: 0.92,
        metalness: 0.05,
      })
    );
    pondBed.position.y = pondBedY - 0.1;
    sceneryGroup.add(pondBed);

    const pondSurface = new THREE.Mesh(
      new THREE.CircleGeometry(44, 48),
      new THREE.MeshStandardMaterial({
        color: '#0D5A60',
        transparent: true,
        opacity: 0.48,
        roughness: 0.14,
        metalness: 0.22,
        depthWrite: false,
      })
    );
    pondSurface.rotation.x = -Math.PI / 2;
    pondSurface.position.y = pondY;
    pondSurface.renderOrder = 2;
    sceneryGroup.add(pondSurface);

    // Floating Lotus Patches strictly on rings r = 12.8 and r = 16.4 (clear of Koi lanes 11.2 & 14.5)
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.2;
      const rad = i % 2 === 0 ? 12.8 : 16.4;
      const patch = createLotusPatch(41 + i * 17);
      patch.position.set(Math.cos(ang) * rad, pondY + 0.015, Math.sin(ang) * rad);
      sceneryGroup.add(patch);
    }

    // Sculpted Multi-Segment Submerged Koi Fish (Kohaku white/vermilion & Yamabuki gold) gliding at Y = -2.83
    const koiWhiteMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#E2E8F0',
      emissiveIntensity: 0.42,
      roughness: 0.24,
    });
    const koiRedMat = new THREE.MeshStandardMaterial({
      color: '#FB923C',
      emissive: '#EA580C',
      emissiveIntensity: 0.55,
      roughness: 0.24,
    });
    const koiGoldMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#EAB308',
      emissiveIntensity: 0.48,
      roughness: 0.22,
    });
    const koiFinMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      transparent: true,
      opacity: 0.86,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });

    const koiSpecs: Array<{ radius: number; speed: number; offset: number; kohaku: boolean }> = [
      { radius: 11.1, speed: 0.2, offset: -1.85, kohaku: true },
      { radius: 11.4, speed: 0.18, offset: -1.15, kohaku: false },
      { radius: 14.3, speed: 0.15, offset: -2.2, kohaku: true },
      { radius: 14.5, speed: 0.16, offset: 0.85, kohaku: false },
    ];
    const koiList: Array<{ grp: THREE.Group; tail: THREE.Group; radius: number; speed: number; offset: number }> = [];
    for (const spec of koiSpecs) {
      const k = new THREE.Group();
      const baseMat = spec.kohaku ? koiWhiteMat : koiGoldMat;
      const accentMat = spec.kohaku ? koiRedMat : koiGoldMat;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), accentMat);
      head.scale.set(0.84, 0.58, 1.15);
      head.position.z = 0.24;

      const mid = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), baseMat);
      mid.scale.set(0.82, 0.58, 1.48);

      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), accentMat);
      spot.scale.set(0.88, 0.45, 1.25);
      spot.position.set(0, 0.055, -0.05);

      const tailTaper = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.44, 10), baseMat);
      tailTaper.rotation.x = -Math.PI / 2;
      tailTaper.scale.set(0.75, 1, 0.6);
      tailTaper.position.z = -0.34;

      // Flat pectoral fins
      for (const sx of [-1, 1]) {
        const pec = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), koiFinMat);
        pec.scale.set(1, 1, 0.22);
        pec.rotation.z = sx * (Math.PI * 0.42);
        pec.rotation.y = sx * 0.35;
        pec.position.set(sx * 0.2, -0.02, 0.08);
        k.add(pec);
      }

      // Dorsal ridge fin
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.34), koiFinMat);
      dorsal.position.set(0, 0.13, -0.04);

      // Forked swaying caudal tail fin
      const tailGrp = new THREE.Group();
      tailGrp.position.z = -0.52;
      for (const sy of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 4), koiFinMat);
        lobe.scale.set(0.25, 1, 0.9);
        lobe.rotation.x = -Math.PI / 2 + sy * 0.38;
        lobe.position.set(0, sy * 0.05, -0.11);
        tailGrp.add(lobe);
      }

      k.add(head, mid, spot, tailTaper, dorsal, tailGrp);
      k.scale.setScalar(1.38);
      sceneryGroup.add(k);
      koiList.push({ grp: k, tail: tailGrp, radius: spec.radius, speed: spec.speed, offset: spec.offset });
    }

    // Outer Pond Garden Ring — Sculpted multi-peak karst Hòn Non Bộ limestone crags with miniature bonsai tufts
    const karstMat = new THREE.MeshStandardMaterial({ color: '#526071', roughness: 0.9, flatShading: true });
    const karstDarkMat = new THREE.MeshStandardMaterial({ color: '#394554', roughness: 0.92, flatShading: true });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.82 });
    const bonsaiLeafMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.76 });
    const bonsaiTrunkMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.88 });
    const rockSpecs: Array<[number, number, number]> = [
      [-12.2, -11.4, 3.0],
      [12.2, -11.4, 3.2],
      [-13.8, 8.9, 2.8],
      [13.8, 8.9, 3.0],
    ];
    for (let ri = 0; ri < rockSpecs.length; ri++) {
      const [rx, rz, rh] = rockSpecs[ri];
      const cragGrp = new THREE.Group();
      cragGrp.position.set(rx, pondBedY, rz);
      cragGrp.rotation.y = ri * 1.35;

      // Craggy faceted central peak + flanking sharp limestone spires (flatShading: true, detail 0)
      const mainPeak = new THREE.Mesh(new THREE.ConeGeometry(rh * 0.68, rh * 2.15, 6), karstMat);
      mainPeak.scale.set(1.15, 1, 0.82);
      mainPeak.position.set(0, rh * 1.05, 0);
      const leftSpire = new THREE.Mesh(new THREE.ConeGeometry(rh * 0.5, rh * 1.55, 5), karstDarkMat);
      leftSpire.position.set(-rh * 0.55, rh * 0.76, 0.35);
      leftSpire.rotation.z = 0.18;
      const rightSpire = new THREE.Mesh(new THREE.ConeGeometry(rh * 0.44, rh * 1.25, 5), karstMat);
      rightSpire.position.set(rh * 0.58, rh * 0.62, -0.25);
      rightSpire.rotation.z = -0.22;
      const baseBoulder = new THREE.Mesh(new THREE.DodecahedronGeometry(rh * 0.72, 0), karstDarkMat);
      baseBoulder.scale.set(1.45, 0.52, 1.22);
      baseBoulder.position.set(0.1, rh * 0.34, 0.15);

      // Mossy ledge & miniature bonsai pine perched on the Hòn Non Bộ
      const mossLedge = new THREE.Mesh(new THREE.DodecahedronGeometry(rh * 0.34, 0), mossMat);
      mossLedge.scale.set(1.4, 0.36, 1.2);
      mossLedge.position.set(-rh * 0.42, rh * 1.22, 0.25);
      const bTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.85, 6), bonsaiTrunkMat);
      bTrunk.position.set(-rh * 0.42, rh * 1.62, 0.25);
      bTrunk.rotation.z = 0.25;
      const bCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), bonsaiLeafMat);
      bCrown.scale.set(1.35, 0.55, 1.15);
      bCrown.position.set(-rh * 0.55, rh * 2.02, 0.25);

      cragGrp.add(mainPeak, leftSpire, rightSpire, baseBoulder, mossLedge, bTrunk, bCrown);
      sceneryGroup.add(cragGrp);
    }

    // Glowing stone lanterns (r = 16.8) & upgraded bamboo groves (r = 18.0) around the pond shore
    const bambooGroves: Array<{ grp: THREE.Group; phase: number }> = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.18;
      const lx = Math.cos(ang) * 16.8;
      const lz = Math.sin(ang) * 16.8;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.5, 8), karstMat);
      plinth.position.set(lx, pondBedY + 0.25, lz);
      const lantern = createStoneLantern(1.22);
      lantern.position.set(lx, pondY + 0.02, lz);
      sceneryGroup.add(plinth, lantern);

      const grove = createBambooCluster(6, 8.2, 91 + i * 11);
      grove.position.set(Math.cos(ang + 0.28) * 18.0, pondBedY + 0.15, Math.sin(ang + 0.28) * 18.0);
      sceneryGroup.add(grove);
      bambooGroves.push({ grp: grove, phase: i * 1.1 });
    }
    const frameW = BOARD_W + 0.96;
    const frameD = BOARD_D + 0.96;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.34, frameD), rosewoodMat);
    frame.position.y = -0.05;
    frame.receiveShadow = true;
    scene.add(frame);

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D97706',
      roughness: 0.25,
      metalness: 0.72,
    });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.45), brassMat);
        bracket.position.set(sx * (frameW / 2 - 0.2), -0.045, sz * (frameD / 2 - 0.2));
        scene.add(bracket);
      }
    }

    // Golden Bamboo Playing Deck (engraved 9x10 grid + River + Palaces + 14 fiducial marks)
    const boardTex = createXiangqiBoardTexture(flipped);
    const deckSideMat = new THREE.MeshStandardMaterial({ color: '#B48345', roughness: 0.55 });
    const deckTopMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.46 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.06, BOARD_D), [
      deckSideMat,
      deckSideMat,
      deckTopMat,
      deckSideMat,
      deckSideMat,
      deckSideMat,
    ]);
    deck.position.y = DECK_TOP_Y - 0.03;
    deck.receiveShadow = true;
    scene.add(deck);

    // Invisible intersection click hitboxes for all 90 intersections
    const hitGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitboxes: THREE.Mesh[] = [];
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const { x, z } = coordToWorld(r, c);
        const hb = new THREE.Mesh(hitGeo, hitMat);
        hb.position.set(x, DECK_TOP_Y + 0.02, z);
        hb.userData = { r, c };
        scene.add(hb);
        hitboxes.push(hb);
      }
    }

    // Shared Turned Barrel-Chamfered Wooden Puck Geometries (LatheGeometry)
    const lathePts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.35, 0),
      new THREE.Vector2(0.39, 0.05),
      new THREE.Vector2(0.4, 0.115),
      new THREE.Vector2(0.385, 0.18),
      new THREE.Vector2(0.345, 0.23),
      new THREE.Vector2(0.001, 0.23),
    ];
    puckBaseGeoRef.current = new THREE.LatheGeometry(lathePts, 32);
    puckCapGeoRef.current = new THREE.CircleGeometry(0.342, 32);
    puckCapGeoRef.current.rotateX(-Math.PI / 2);

    const puckWoodTex = createWoodTexture('#E3BE82', '#B78748', 1, 131);
    puckWoodMatRef.current = new THREE.MeshStandardMaterial({
      map: puckWoodTex,
      roughness: 0.34,
      metalness: 0.05,
    });
    puckTexCacheRef.current.clear();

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
        const { r, c } = pieceHits[0].object.userData as { r?: number; c?: number };
        if (typeof r === 'number' && typeof c === 'number') {
          onClickRef.current(r, c);
          return;
        }
      }
      const hits = raycaster.intersectObjects(hitboxes, false);
      if (hits.length > 0) {
        const { r, c } = hits[0].object.userData as { r: number; c: number };
        onClickRef.current(r, c);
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
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartPos, defaultPos, ease);
        if (t >= 1) introActive = false;
      }

      // Smooth 3D parabolic glide for moved wooden puck
      let movingKey: string | null = null;
      const mv = activeMoveRef.current;
      if (mv) {
        const grp = puckObjectsRef.current.get(mv.key);
        if (grp) {
          const rawT = Math.min(1, Math.max(0, (now - mv.startTime) / mv.duration));
          const ease = 1 - Math.pow(1 - rawT, 3);
          grp.position.x = mv.fromX + (mv.toX - mv.fromX) * ease;
          grp.position.z = mv.fromZ + (mv.toZ - mv.fromZ) * ease;
          grp.position.y = DECK_TOP_Y + Math.sin(rawT * Math.PI) * mv.peakY;
          if (rawT < 1) {
            movingKey = mv.key;
          } else {
            grp.position.set(mv.toX, DECK_TOP_Y, mv.toZ);
            activeMoveRef.current = null;
          }
        } else {
          activeMoveRef.current = null;
        }
      }

      const sel = selectedRef.current;
      puckObjectsRef.current.forEach((grp, key) => {
        if (key === movingKey) return;
        const isSel = sel !== null && key === `${sel.r}-${sel.c}`;
        const targetY = isSel
          ? DECK_TOP_Y + 0.16 + Math.sin(now * 0.007) * 0.03
          : DECK_TOP_Y;
        grp.position.y += (targetY - grp.position.y) * 0.22;
      });

      if (checkedRingRef.current) {
        const s = 1 + 0.1 * Math.sin(now * 0.01);
        checkedRingRef.current.scale.set(s, s, 1);
      }
      if (legalPulseMeshesRef.current.length > 0) {
        const s = 0.94 + 0.08 * Math.sin(now * 0.007);
        for (const m of legalPulseMeshesRef.current) {
          m.scale.set(s, 1, s);
        }
      }

      if (ripplesRef.current.length > 0 && fxGroupRef.current) {
        const alive: typeof ripplesRef.current = [];
        for (const rip of ripplesRef.current) {
          if (now < rip.startTime) {
            rip.mesh.visible = false;
            alive.push(rip);
            continue;
          }
          rip.mesh.visible = true;
          const t = Math.min(1, (now - rip.startTime) / rip.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const sc = 0.4 + ease * 1.35;
          rip.mesh.scale.set(sc, sc, 1);
          (rip.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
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

      // Animate submerged Koi fish, smoothly fading incense wisps & swaying bamboo
      const tSec = now * 0.001;
      for (const koi of koiList) {
        const a = tSec * koi.speed + koi.offset;
        koi.grp.position.set(Math.cos(a) * koi.radius, -2.83, Math.sin(a) * koi.radius);
        koi.grp.rotation.y = -a;
        koi.tail.rotation.y = Math.sin(tSec * 5.2 + koi.offset) * 0.34;
      }
      for (let i = 0; i < smokeWisps.length; i++) {
        const phase = (tSec * 0.48 + i * 0.25) % 1;
        smokeWisps[i].mesh.position.y = 0.36 + phase * 1.4;
        smokeWisps[i].mesh.position.x = 5.45 + Math.sin(tSec * 1.5 + i) * 0.1;
        smokeWisps[i].mesh.position.z = 1.8 + Math.cos(tSec * 1.2 + i) * 0.05;
        smokeWisps[i].mesh.scale.setScalar(0.68 + phase * 0.92);
        smokeWisps[i].mat.opacity = Math.sin(phase * Math.PI) * 0.24;
      }
      for (const b of bambooGroves) {
        b.grp.rotation.z = Math.sin(tSec * 0.9 + b.phase) * 0.03;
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
      puckTexCacheRef.current.forEach((mat) => {
        mat.map?.dispose();
        mat.dispose();
      });
      puckTexCacheRef.current.clear();
      puckBaseGeoRef.current?.dispose();
      puckCapGeoRef.current?.dispose();
      puckBaseGeoRef.current = null;
      puckCapGeoRef.current = null;
      puckWoodMatRef.current = null;
      puckObjectsRef.current.clear();
      activeMoveRef.current = null;
      ripplesRef.current = [];
      checkedRingRef.current = null;
      legalPulseMeshesRef.current = [];
      fxGroupRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, [flipped]);

  // Sync 32 Turned Wooden Pucks ONLY when board, labelMode, flipped, or lastMove changes
  useEffect(() => {
    const piecesGroup = piecesGroupRef.current;
    const baseGeo = puckBaseGeoRef.current;
    const capGeo = puckCapGeoRef.current;
    const woodMat = puckWoodMatRef.current;
    if (!piecesGroup || !baseGeo || !capGeo || !woodMat) return;

    while (piecesGroup.children.length > 0) {
      piecesGroup.remove(piecesGroup.children.pop()!);
    }
    puckObjectsRef.current.clear();

    let pieceCount = 0;
    let boardSig = '';

    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const piece = board[r]?.[c];
        if (!piece) {
          boardSig += '.';
          continue;
        }
        pieceCount++;
        boardSig += `${piece.color[0]}${piece.type}`;

        const cacheKey = `${piece.color}-${piece.type}-${labelMode}`;
        let topMat = puckTexCacheRef.current.get(cacheKey);
        if (!topMat) {
          const tex = createXiangqiPuckTexture(piece.color, piece.type, labelMode);
          topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.34, metalness: 0.04 });
          puckTexCacheRef.current.set(cacheKey, topMat);
        }

        const grp = new THREE.Group();
        const body = new THREE.Mesh(baseGeo, woodMat);
        body.castShadow = true;
        body.receiveShadow = true;
        const cap = new THREE.Mesh(capGeo, topMat);
        cap.position.y = 0.233;
        if (flipped) {
          cap.rotation.y = Math.PI;
        }
        grp.add(body, cap);

        const { x, z } = coordToWorld(r, c);
        grp.position.set(x, DECK_TOP_Y, z);
        grp.userData = { r, c };
        grp.traverse((obj) => {
          obj.userData = { r, c };
        });
        piecesGroup.add(grp);
        puckObjectsRef.current.set(`${r}-${c}`, grp);
      }
    }

    // Trigger smooth 3D wooden puck arc + arrival landing/capture ripple on new move
    const didBoardChange = prevBoardSigRef.current !== null && prevBoardSigRef.current !== boardSig;
    if (didBoardChange && lastMove) {
      const toKey = `${lastMove.to.r}-${lastMove.to.c}`;
      const movedGrp = puckObjectsRef.current.get(toKey);
      if (movedGrp) {
        const isCapture = pieceCount < prevPieceCountRef.current;
        const fromW = coordToWorld(lastMove.from.r, lastMove.from.c);
        const toW = coordToWorld(lastMove.to.r, lastMove.to.c);
        const startNow = performance.now();
        movedGrp.position.set(fromW.x, DECK_TOP_Y, fromW.z);
        activeMoveRef.current = {
          key: toKey,
          fromX: fromW.x,
          fromZ: fromW.z,
          toX: toW.x,
          toZ: toW.z,
          startTime: startNow,
          duration: isCapture ? 380 : 330,
          peakY: isCapture ? 0.55 : 0.26,
        };

        if (fxGroupRef.current) {
          const rippleMesh = new THREE.Mesh(
            new THREE.RingGeometry(0.32, 0.48, 32),
            new THREE.MeshBasicMaterial({
              color: isCapture ? '#DC2626' : '#F59E0B',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
            })
          );
          rippleMesh.rotation.x = -Math.PI / 2;
          rippleMesh.position.set(toW.x, DECK_TOP_Y + 0.022, toW.z);
          rippleMesh.visible = false;
          fxGroupRef.current.add(rippleMesh);
          ripplesRef.current.push({
            mesh: rippleMesh,
            startTime: startNow + (isCapture ? 310 : 300),
            duration: isCapture ? 520 : 440,
          });
        }
      }
    }
    prevBoardSigRef.current = boardSig;
    prevPieceCountRef.current = pieceCount;
  }, [board, flipped, labelMode, lastMove]);

  // Decoupled 3D intersection highlight rings & legal target dots (never rebuilds 32 pucks on click)
  useEffect(() => {
    const highlightsGroup = highlightsGroupRef.current;
    if (!highlightsGroup) return;

    while (highlightsGroup.children.length > 0) {
      const c = highlightsGroup.children.pop()!;
      disposeSceneResources(c);
      highlightsGroup.remove(c);
    }
    checkedRingRef.current = null;
    legalPulseMeshesRef.current = [];

    let checkedKingCoord: XiangqiCoord | null = null;
    if (inCheck) {
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
          const piece = board[r]?.[c];
          if (piece && piece.type === 'K' && piece.color === turn) {
            checkedKingCoord = { r, c };
            break;
          }
        }
        if (checkedKingCoord) break;
      }
    }

    const addRing = (coord: XiangqiCoord, colorHex: string, innerR: number, outerR: number, yOff = 0.012) => {
      const { x, z } = coordToWorld(coord.r, coord.c);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(innerR, outerR, 28),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, DECK_TOP_Y + yOff, z);
      highlightsGroup.add(ring);
      return ring;
    };

    if (lastMove) {
      addRing(lastMove.from, '#D97706', 0.37, 0.44);
      addRing(lastMove.to, '#F59E0B', 0.38, 0.46);
    }
    if (selected) {
      addRing(selected, '#FACC15', 0.38, 0.48, 0.015);
    }
    if (checkedKingCoord) {
      checkedRingRef.current = addRing(checkedKingCoord, '#DC2626', 0.39, 0.5, 0.018);
    }

    for (const target of legalTargets) {
      const hasPiece = Boolean(board[target.r]?.[target.c]);
      if (hasPiece) {
        const ring = addRing(target, '#DC2626', 0.39, 0.49, 0.016);
        legalPulseMeshesRef.current.push(ring);
      } else {
        const { x, z } = coordToWorld(target.r, target.c);
        const dot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20),
          new THREE.MeshStandardMaterial({
            color: '#16A34A',
            emissive: '#15803D',
            emissiveIntensity: 0.45,
            roughness: 0.3,
          })
        );
        dot.position.set(x, DECK_TOP_Y + 0.016, z);
        highlightsGroup.add(dot);
        legalPulseMeshesRef.current.push(dot);
      }
    }
  }, [board, flipped, inCheck, lastMove, legalTargets, selected, turn]);

  return (
    <div className="relative h-full w-full bg-[#0E1626]">
      <div ref={mountRef} className="h-full w-full" aria-label="Bàn Cờ Tướng 3D" />
      <button
        type="button"
        onClick={() => resetCamRef.current?.()}
        className="absolute bottom-3 right-3 z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/90 backdrop-blur-md cursor-pointer"
        aria-label="Đặt lại góc nhìn Cờ Tướng 3D"
      >
        <Compass className="h-3.5 w-3.5" />
        Góc chuẩn
      </button>
      <div className="pointer-events-none hidden sm:block absolute bottom-3 left-3 z-10 rounded-xl border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] text-neutral-200 backdrop-blur-md">
        Kéo xoay · Bấm quân &amp; giao điểm để đi
      </div>
    </div>
  );
}
