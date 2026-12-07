import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Compass, Dices, RotateCcw, Trophy } from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import {
  CANGUA_COLOR_HEX,
  getGlobalTrackIndex,
  getHomeStepCoords,
  getStableCoords,
  TRACK_COORDS,
  type CaNguaGameState,
  type CaNguaMoveOption,
  type CaNguaPlayer,
} from '@shared/games/cangua';
import { playCaptureSfx, playDiceSfx, playLoseSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
import {
  createBadgeTexture,
  createBeveledDieMesh,
  createDieMaterials,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
  rotationForDieTop,
} from '../threeHelpers';
import {
  createCeramicTeaTray,
  createDinhLangPavilion,
  createEncausticTileTexture,
  createHoiAnLantern,
  createSeatProp,
  createSkyDomeMesh,
  createTableUnderframe,
  createTetBlossomTree,
} from '../sceneryBuilders';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

interface Props {
  room: PublicRoomState;
  mySeatIndex: number;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

const TILE_SCALE = 0.88;

function createTrackMedallionTexture(
  bgHex: string,
  symbol: 'START' | 'GATE' | 'PLAIN',
  arrowAngleRad = 0
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  if (symbol === 'START') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 64 : 28;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const x = 128 + Math.cos(ang) * r;
      const y = 128 + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  } else if (symbol === 'GATE') {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(arrowAngleRad);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(54, 4);
    ctx.lineTo(22, 4);
    ctx.lineTo(22, 64);
    ctx.lineTo(-22, 64);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-54, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createStepTopTexture(colorHex: string, stepNum: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.arc(128, 128, 76, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 116px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(stepNum), 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

let sharedHorseBaseGeo: THREE.BufferGeometry | null = null;
let sharedHorseBodyGeo: THREE.BufferGeometry | null = null;
let sharedHorseManeGeo: THREE.BufferGeometry | null = null;

function getHorseGeometries() {
  if (!sharedHorseBaseGeo) {
    const lathePts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.285, 0),
      new THREE.Vector2(0.295, 0.045),
      new THREE.Vector2(0.245, 0.075),
      new THREE.Vector2(0.255, 0.115),
      new THREE.Vector2(0.195, 0.145),
      new THREE.Vector2(0.185, 0.175),
      new THREE.Vector2(0.001, 0.175),
    ];
    sharedHorseBaseGeo = new THREE.LatheGeometry(lathePts, 28);
  }

  if (!sharedHorseBodyGeo) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.14, 0.16);
    shape.lineTo(0.15, 0.16);
    shape.bezierCurveTo(0.2, 0.27, 0.14, 0.39, 0.09, 0.45);
    shape.bezierCurveTo(0.16, 0.43, 0.25, 0.44, 0.28, 0.48);
    shape.bezierCurveTo(0.31, 0.52, 0.29, 0.58, 0.23, 0.61);
    shape.bezierCurveTo(0.16, 0.65, 0.11, 0.72, 0.04, 0.77);
    shape.bezierCurveTo(-0.04, 0.79, -0.11, 0.74, -0.15, 0.64);
    shape.bezierCurveTo(-0.21, 0.5, -0.2, 0.3, -0.14, 0.16);
    shape.closePath();

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.036,
      bevelSegments: 4,
    });
    extrude.translate(0, 0, -0.065);
    extrude.rotateY(-Math.PI / 2);
    sharedHorseBodyGeo = extrude;
  }

  if (!sharedHorseManeGeo) {
    const maneShape = new THREE.Shape();
    maneShape.moveTo(-0.13, 0.2);
    maneShape.bezierCurveTo(-0.23, 0.33, -0.25, 0.54, -0.17, 0.69);
    maneShape.lineTo(-0.1, 0.74);
    maneShape.bezierCurveTo(-0.15, 0.56, -0.15, 0.36, -0.08, 0.2);
    maneShape.closePath();

    const extrude = new THREE.ExtrudeGeometry(maneShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    extrude.translate(0, 0, -0.03);
    extrude.rotateY(-Math.PI / 2);
    sharedHorseManeGeo = extrude;
  }

  return {
    baseGeo: sharedHorseBaseGeo,
    bodyGeo: sharedHorseBodyGeo,
    maneGeo: sharedHorseManeGeo,
  };
}

function createSculptedHorseMesh(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const { baseGeo, bodyGeo, maneGeo } = getHorseGeometries();

  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.14 });
  const maneColor = new THREE.Color(colorHex).multiplyScalar(0.68);
  const maneMat = new THREE.MeshStandardMaterial({ color: maneColor, roughness: 0.36, metalness: 0.1 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.26, metalness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#090D16', roughness: 0.12, metalness: 0.2 });

  const base = new THREE.Mesh(baseGeo, bodyMat);
  base.castShadow = true;
  base.receiveShadow = true;

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 10, 24), goldTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.175;

  const bust = new THREE.Mesh(bodyGeo, bodyMat);
  bust.castShadow = true;
  bust.receiveShadow = true;

  const mane = new THREE.Mesh(maneGeo, maneMat);
  mane.castShadow = true;

  const earGeo = new THREE.ConeGeometry(0.036, 0.12, 10);
  const leftEar = new THREE.Mesh(earGeo, bodyMat);
  leftEar.position.set(-0.056, 0.8, 0.015);
  leftEar.rotation.set(0.18, 0, 0.18);
  leftEar.castShadow = true;

  const rightEar = new THREE.Mesh(earGeo, bodyMat);
  rightEar.position.set(0.056, 0.8, 0.015);
  rightEar.rotation.set(0.18, 0, -0.18);
  rightEar.castShadow = true;

  const eyeGeo = new THREE.SphereGeometry(0.023, 10, 10);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.088, 0.65, 0.115);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.088, 0.65, 0.115);

  const nostrilGeo = new THREE.SphereGeometry(0.015, 8, 8);
  const leftNostril = new THREE.Mesh(nostrilGeo, eyeMat);
  leftNostril.position.set(-0.05, 0.515, 0.25);
  const rightNostril = new THREE.Mesh(nostrilGeo, eyeMat);
  rightNostril.position.set(0.05, 0.515, 0.25);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.42, 24),
    new THREE.MeshBasicMaterial({
      color: '#FACC15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.018;
  ring.name = 'highlightRing';

  group.add(
    base,
    collar,
    bust,
    mane,
    leftEar,
    rightEar,
    leftEye,
    rightEye,
    leftNostril,
    rightNostril,
    ring
  );
  return group;
}

function createCoupletTexture(lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, 0, 128, 512);

  // Inner gold calligraphic frame
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 492);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 92, 476);

  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 44px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = 420 / Math.max(1, lines.length);
  lines.forEach((word, i) => {
    ctx.fillText(word, 64, 58 + i * step + step * 0.42);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function getStableSlotWorldXZ(colorIndex: number, horseId: number): { x: number; z: number } {
  const stable = getStableCoords(colorIndex)[horseId];
  const centerGx = Math.sign(stable.gx) * 4.5;
  const centerGz = Math.sign(stable.gz) * 4.5;
  const offX = Math.sign(stable.gx - centerGx) * 0.68;
  const offZ = Math.sign(stable.gz - centerGz) * 0.68;
  return {
    x: centerGx * TILE_SCALE + offX,
    z: centerGz * TILE_SCALE + offZ,
  };
}

function getHorseTargetTransform(
  player: CaNguaPlayer,
  relPos: number,
  horseId: number
): { pos: THREE.Vector3; rotY: number } {
  if (relPos === -1) {
    const slot = getStableSlotWorldXZ(player.colorIndex, horseId);
    const pos = new THREE.Vector3(slot.x, 0.2, slot.z);
    return { pos, rotY: Math.atan2(-pos.x, -pos.z) };
  }
  if (relPos >= 0 && relPos <= 55) {
    const globalIdx = getGlobalTrackIndex(player.colorIndex, relPos);
    const c = TRACK_COORDS[globalIdx];
    const pos = new THREE.Vector3(c.gx * TILE_SCALE, 0.14, c.gz * TILE_SCALE);
    const nextCoord =
      relPos === 55 ? getHomeStepCoords(player.colorIndex)[0] : TRACK_COORDS[(globalIdx + 1) % 56];
    const dx = (nextCoord.gx - c.gx) * TILE_SCALE;
    const dz = (nextCoord.gz - c.gz) * TILE_SCALE;
    return { pos, rotY: Math.atan2(dx, dz) };
  }
  const step = relPos - 55;
  const c = getHomeStepCoords(player.colorIndex)[step - 1];
  const height = 0.14 + step * 0.13;
  const pos = new THREE.Vector3(c.gx * TILE_SCALE, height, c.gz * TILE_SCALE);
  return { pos, rotY: Math.atan2(-pos.x, -pos.z) };
}

function shortestAngleLerp(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * factor;
}

function shortBeaconLabel(move: CaNguaMoveOption): string {
  if (move.kicksEnemy) return 'ĐÁ!';
  if (move.kind === 'DEPLOY') return 'XUẤT';
  if (move.kind === 'HOME_ENTER' || move.kind === 'HOME_CLIMB') {
    return `BẬC ${move.targetRelPos - 55}`;
  }
  return `+${move.steps}`;
}

export function CaNgua3DView({ room, mySeatIndex, onAction, onRematch }: Props) {
  const st = room.gameState as CaNguaGameState;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedHorseId, setSelectedHorseId] = useState<number | null>(null);
  const [webglError, setWebglError] = useState(false);

  const stateRef = useRef(st);
  stateRef.current = st;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const mySeatRef = useRef(mySeatIndex);
  mySeatRef.current = mySeatIndex;
  const selectedHorseRef = useRef<number | null>(selectedHorseId);
  selectedHorseRef.current = selectedHorseId;

  const horseMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const horseMotionRef = useRef<
    Map<
      string,
      {
        currentRel: number;
        queue: number[];
        segT: number;
        mode: 'hop' | 'launch' | 'kicked';
        delayLeft: number;
        pendingKickPos: THREE.Vector3 | null;
      }
    >
  >(new Map());
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const shockwavesRef = useRef<Array<{ mesh: THREE.Mesh; startTime: number; duration: number }>>([]);
  const diceMeshesRef = useRef<[THREE.Mesh, THREE.Mesh] | null>(null);
  const bowlCueRef = useRef<{ ring: THREE.Mesh; sprite: THREE.Sprite } | null>(null);
  const targetBeaconsRef = useRef<THREE.Group | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const diceSpinTimerRef = useRef(0);
  const prevRollRef = useRef(st.rollCount ?? 0);
  const prevMoveRef = useRef(st.moveCount ?? 0);
  const prevWinnerRef = useRef<number | null>(st.winnerSeat);

  useEffect(() => {
    const curRoll = st.rollCount ?? 0;
    const curMove = st.moveCount ?? 0;

    if (curRoll < prevRollRef.current) prevRollRef.current = curRoll;
    if (curMove < prevMoveRef.current) prevMoveRef.current = curMove;

    if (curRoll > prevRollRef.current) {
      diceSpinTimerRef.current = 0.62;
      playDiceSfx();
      prevRollRef.current = curRoll;
    }

    if (curMove > prevMoveRef.current) {
      playMoveSfx();
      prevMoveRef.current = curMove;
    }

    if (prevWinnerRef.current === null && st.winnerSeat !== null) {
      if (st.winnerSeat === mySeatIndex) playWinSfx();
      else if (mySeatIndex >= 0) playLoseSfx();
    }
    prevWinnerRef.current = st.winnerSeat;

    setSelectedHorseId(null);
  }, [st.rollCount, st.moveCount, st.turnPhase, st.winnerSeat, st.currentSeat, mySeatIndex]);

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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2D7AD');
    scene.fog = new THREE.Fog('#F2D7AD', 34, 82);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      185
    );
    const defaultCamPos = new THREE.Vector3(0, 10.2, 15.8);
    const introStartPos = new THREE.Vector3(1.1, 11.8, 17.5);
    camera.position.copy(introStartPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minDistance = 7.5;
    controls.maxDistance = 19.2;
    controls.target.set(0, 0.25, -0.6);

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
      camera.fov = aspect < 1.15 ? Math.min(64, 45 / Math.pow(Math.max(0.55, aspect), 0.62)) : 45;
      camera.updateProjectionMatrix();
      if (!introActive && !userOrbited) {
        camera.position.copy(defaultCamPos);
        controls.update();
      }
    };
    updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);

    resetCamRef.current = () => {
      introActive = false;
      userOrbited = false;
      updateCameraFraming(container.clientWidth || 640, container.clientHeight || 480);
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0.25, -0.6);
      controls.update();
    };

    scene.add(new THREE.HemisphereLight('#FFFBEB', '#78350F', 1.2));
    const sun = new THREE.DirectionalLight('#FFF3D6', 1.5);
    sun.position.set(7, 17, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 42;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#BAE6FD', 0.45);
    rim.position.set(-9, 8, -9);
    scene.add(rim);

    // Rosewood outer frame + cream playing deck
    const woodTex = createWoodTexture('#6B341C', '#34160A', 2, 27);
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.46, metalness: 0.08 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.62 });

    // === FESTIVE VIETNAMESE TẾT COURTYARD & SẬP GỤ DIORAMA ===
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    sceneryGroup.add(createSkyDomeMesh('#3B82F6', '#93C5FD', '#FDE68A', 84));

    const floorY = -2.35;
    // Carved Rosewood Sập Gụ platform supporting the Cá Ngựa board
    const sapTop = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.3, 16.4), woodMat);
    sapTop.position.y = -0.6;
    sapTop.receiveShadow = true;
    sceneryGroup.add(sapTop);
    sceneryGroup.add(
      createTableUnderframe({
        width: 15.6,
        depth: 15.6,
        topY: -0.75,
        floorY,
        mat: woodMat,
        style: 'sap-gu',
      })
    );

    // Patterned Vietnamese Indochine encaustic tile courtyard floor (Gạch bông, realistic tile scale)
    const courtyardFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(46, 46, 0.36, 48),
      new THREE.MeshStandardMaterial({
        map: createEncausticTileTexture(26),
        roughness: 0.82,
      })
    );
    courtyardFloor.position.y = floorY - 0.18;
    courtyardFloor.receiveShadow = true;
    sceneryGroup.add(courtyardFloor);

    // 4 Crimson & Gold silk floor cushions (đệm ngồi gấm đỏ)
    const cushionCoords: Array<[number, number]> = [
      [0, 9.6],
      [0, -9.6],
      [9.6, 0],
      [-9.6, 0],
    ];
    for (const [cx, cz] of cushionCoords) {
      const cush = createSeatProp('silk-cushion', '#991B1B');
      cush.position.set(cx, floorY, cz);
      sceneryGroup.add(cush);
    }

    // 3 Tết side stands cleanly outside sapTop (±8.2): Bánh Chưng xanh, Bộ Trà Tết & Khay Mứt Tết
    const standTopY = floorY + 1.5;
    for (const [sx, sz, isBanhChung] of [
      [-9.8, -9.0, true],
      [9.8, 9.0, false],
    ] as const) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.88, 1.5, 16), woodMat);
      stand.position.set(sx, floorY + 0.75, sz);
      sceneryGroup.add(stand);

      if (isBanhChung) {
        const banhGrp = new THREE.Group();
        const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.62 });
        const latGiangMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.55 });
        const sealRedMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.42 });
        const sealGoldMat = new THREE.MeshStandardMaterial({
          color: '#FACC15',
          roughness: 0.35,
          metalness: 0.45,
        });

        const cake = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.96), leafMat);
        cake.position.y = 0.17;
        banhGrp.add(cake);

        // 4 criss-cross ivory bamboo lạt giang strips
        for (const off of [-0.22, 0.22]) {
          const stripX = new THREE.Mesh(new THREE.BoxGeometry(0.985, 0.36, 0.045), latGiangMat);
          stripX.position.set(0, 0.17, off);
          const stripZ = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.985), latGiangMat);
          stripZ.position.set(off, 0.17, 0);
          banhGrp.add(stripX, stripZ);
        }

        // Traditional red Tết diamond paper seal on top
        const sealBorder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.28), sealGoldMat);
        sealBorder.position.y = 0.353;
        sealBorder.rotation.y = Math.PI / 4;
        const seal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.24), sealRedMat);
        seal.position.y = 0.356;
        seal.rotation.y = Math.PI / 4;
        banhGrp.add(sealBorder, seal);

        banhGrp.position.set(sx, standTopY, sz);
        banhGrp.rotation.y = 0.25;
        sceneryGroup.add(banhGrp);
      } else {
        const mutBox = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.62, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.25, metalness: 0.12 })
        );
        mutBox.position.set(sx, standTopY + 0.11, sz);
        const knob = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 10, 8),
          new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.6 })
        );
        knob.position.set(sx, standTopY + 0.25, sz);
        sceneryGroup.add(mutBox, knob);
      }
    }
    const teaStand = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.88, 1.5, 16), woodMat);
    teaStand.position.set(9.8, floorY + 0.75, -9.0);
    const teaSet = createCeramicTeaTray('#F8FAFC', '#DC2626');
    teaSet.position.set(9.8, standTopY, -9.0);
    sceneryGroup.add(teaStand, teaSet);

    // Outer Festive Tết Veranda Ring (cleanly outside controls.maxDistance = 19.2, framing upper screen on load)
    const veranda = createDinhLangPavilion();
    veranda.group.scale.setScalar(1.22);
    veranda.group.position.set(0, floorY, -21.5);
    sceneryGroup.add(veranda.group);

    // Calligraphic Red Tết Couplets (Câu đối đỏ) flanking ancestral house porch at Z = -19.0
    const goldFrameMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.5 });
    const coupletLeftMat = new THREE.MeshStandardMaterial({
      map: createCoupletTexture(['AN', 'KHANG', 'THỊNH', 'VƯỢNG']),
      roughness: 0.42,
    });
    const coupletRightMat = new THREE.MeshStandardMaterial({
      map: createCoupletTexture(['VẠN', 'SỰ', 'NHƯ', 'Ý']),
      roughness: 0.42,
    });
    const coupletBackMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.5 });
    for (const [cx, frontMat] of [
      [-6.4, coupletLeftMat],
      [6.4, coupletRightMat],
    ] as const) {
      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.88, 4.1, 0.14), [
        coupletBackMat,
        coupletBackMat,
        coupletBackMat,
        coupletBackMat,
        frontMat,
        coupletBackMat,
      ]);
      banner.position.set(cx, floorY + 4.0, -19.0);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 4.26, 0.09), goldFrameMat);
      trim.position.set(cx, floorY + 4.0, -19.05);
      sceneryGroup.add(trim, banner);
    }

    // Alternating Hoa Mai (yellow) & Hoa Đào (pink) multi-branching blossom trees (r = 20.8..22.8)
    const blossomSpecs: Array<[number, number, 'mai' | 'dao', number]> = [
      [-15.8, -14.2, 'dao', 1.45],
      [15.8, -14.2, 'mai', 1.45],
      [-21.2, 2.0, 'mai', 1.38],
      [21.2, 2.0, 'dao', 1.38],
      [-15.4, 15.6, 'dao', 1.4],
      [15.4, 15.6, 'mai', 1.4],
      [0, 22.4, 'mai', 1.45],
    ];
    for (const [bx, bz, kind, sc] of blossomSpecs) {
      const tree = createTetBlossomTree(kind, sc);
      tree.position.set(bx, floorY, bz);
      sceneryGroup.add(tree);
    }

    // Perimeter festive silk lantern posts (r = 20.5) & gently drifting spring petals
    const tetLanterns: THREE.Group[] = [...veranda.lanterns];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const lx = Math.cos(ang) * 20.5;
      const lz = Math.sin(ang) * 20.5;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.0, 8), woodMat);
      post.position.set(lx, floorY + 3.5, lz);
      const lan = createHoiAnLantern(i % 2 === 0 ? '#DC2626' : '#F59E0B', 1.2);
      lan.position.set(lx * 0.94, floorY + 6.1, lz * 0.94);
      sceneryGroup.add(post, lan);
      tetLanterns.push(lan);
    }

    const petalGeo = new THREE.CircleGeometry(0.14, 5);
    const petalMats = [
      new THREE.MeshBasicMaterial({ color: '#FACC15', side: THREE.DoubleSide }),
      new THREE.MeshBasicMaterial({ color: '#F472B6', side: THREE.DoubleSide }),
    ];
    const petals: Array<{ mesh: THREE.Mesh; bx: number; bz: number; speed: number; phase: number }> = [];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const rad = 12 + (i % 5) * 3.8;
      const mesh = new THREE.Mesh(petalGeo, petalMats[i % 2]);
      const bx = Math.cos(ang) * rad;
      const bz = Math.sin(ang) * rad;
      mesh.position.set(bx, 2 + (i % 7) * 1.1, bz);
      sceneryGroup.add(mesh);
      petals.push({ mesh, bx, bz, speed: 0.45 + (i % 4) * 0.14, phase: i * 0.7 });
    }

    const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.42, 14.8), woodMat);
    outerFrame.position.y = -0.24;
    outerFrame.receiveShadow = true;
    scene.add(outerFrame);

    const playDeck = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.1, 13.6), deckMat);
    playDeck.position.y = -0.02;
    playDeck.receiveShadow = true;
    scene.add(playDeck);

    for (const [rx, rz, w, d] of [
      [0, 7.1, 14.8, 0.6],
      [0, -7.1, 14.8, 0.6],
      [7.1, 0, 0.6, 13.6],
      [-7.1, 0, 0.6, 13.6],
    ]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), woodMat);
      lip.position.set(rx, 0.05, rz);
      lip.castShadow = true;
      lip.receiveShadow = true;
      scene.add(lip);
    }

    // 4 Fenced 3D Corner Stables
    const stablePads = [
      { colorIndex: 0, x: 4.5, z: 4.5 },
      { colorIndex: 1, x: 4.5, z: -4.5 },
      { colorIndex: 2, x: -4.5, z: -4.5 },
      { colorIndex: 3, x: -4.5, z: 4.5 },
    ];
    const colorOrder = ['#DC2626', '#2563EB', '#16A34A', '#CA8A04'];
    const lightPadOrder = ['#FEE2E2', '#DBEAFE', '#DCFCE7', '#FEF9C3'];
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
    const postGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.44, 12);
    const finialGeo = new THREE.SphereGeometry(0.085, 12, 12);

    for (const pad of stablePads) {
      const cx = pad.x * TILE_SCALE;
      const cz = pad.z * TILE_SCALE;
      // 3.16m pad spans [2.38, 5.54], clearing both inner (2.14) and outer (5.78) track medallions by 24cm
      const padW = 3.16;
      const colMat = new THREE.MeshStandardMaterial({ color: colorOrder[pad.colorIndex], roughness: 0.45, metalness: 0.08 });
      const innerPadMat = new THREE.MeshStandardMaterial({ color: lightPadOrder[pad.colorIndex], roughness: 0.6 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.14, padW), colMat);
      base.position.set(cx, 0.07, cz);
      base.receiveShadow = true;
      scene.add(base);

      const inner = new THREE.Mesh(new THREE.BoxGeometry(padW - 0.44, 0.04, padW - 0.44), innerPadMat);
      inner.position.set(cx, 0.15, cz);
      inner.receiveShadow = true;
      scene.add(inner);

      const half = padW / 2 - 0.12;
      for (const [ox, oz] of [
        [-half, -half],
        [half, -half],
        [half, half],
        [-half, half],
      ]) {
        const post = new THREE.Mesh(postGeo, colMat);
        post.position.set(cx + ox, 0.28, cz + oz);
        post.castShadow = true;
        const cap = new THREE.Mesh(finialGeo, whiteMat);
        cap.position.set(cx + ox, 0.51, cz + oz);
        scene.add(post, cap);
      }

      const railSpan = half * 2;
      for (const [rx, rz, rw, rd] of [
        [0, -half, railSpan, 0.055],
        [0, half, railSpan, 0.055],
        [-half, 0, 0.055, railSpan],
        [half, 0, 0.055, railSpan],
      ]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.06, rd), whiteMat);
        rail.position.set(cx + rx, 0.34, cz + rz);
        rail.castShadow = true;
        scene.add(rail);
      }

      for (let horseId = 0; horseId < 4; horseId++) {
        const slot = getStableSlotWorldXZ(pad.colorIndex, horseId);
        const ringOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.39, 0.04, 24), colMat);
        ringOuter.position.set(slot.x, 0.17, slot.z);
        const slotInner = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.045, 24), whiteMat);
        slotInner.position.set(slot.x, 0.173, slot.z);
        scene.add(ringOuter, slotInner);
      }
    }

    // 56 Perimeter Track Medallions
    const plainTex = createTrackMedallionTexture('#F1EFE9', 'PLAIN');
    const plainTopMat = new THREE.MeshStandardMaterial({ map: plainTex, roughness: 0.45 });
    const plainSideMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.55 });
    const tileGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.14, 24);

    TRACK_COORDS.forEach((coord, idx) => {
      const isStart = idx % 14 === 0;
      const isGate = idx % 14 === 13;
      const startColorIdx = Math.floor(idx / 14);
      const gateColorIdx = (Math.floor(idx / 14) + 1) % 4;

      let mats: THREE.Material[];
      if (isStart) {
        const col = colorOrder[startColorIdx];
        const tex = createTrackMedallionTexture(col, 'START');
        const side = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 });
        const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
        mats = [side, top, side];
      } else if (isGate) {
        const col = colorOrder[gateColorIdx];
        const step1 = getHomeStepCoords(gateColorIdx)[0];
        const dx = step1.gx - coord.gx;
        const dz = step1.gz - coord.gz;
        const arrowAng = Math.atan2(dx, -dz) - Math.PI / 2;
        const tex = createTrackMedallionTexture(col, 'GATE', arrowAng);
        const side = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 });
        const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
        mats = [side, top, side];
      } else {
        mats = [plainSideMat, plainTopMat, plainSideMat];
      }

      const tile = new THREE.Mesh(tileGeo, mats);
      tile.position.set(coord.gx * TILE_SCALE, 0.07, coord.gz * TILE_SCALE);
      tile.receiveShadow = true;
      tile.castShadow = true;
      scene.add(tile);
    });

    // 24 Numbered Home Staircase Blocks
    for (let c = 0; c < 4; c++) {
      const coords = getHomeStepCoords(c);
      const sideMat = new THREE.MeshStandardMaterial({ color: colorOrder[c], roughness: 0.42, metalness: 0.08 });
      coords.forEach((coord, idx) => {
        const stepNum = idx + 1;
        const height = 0.14 + stepNum * 0.13;
        const topTex = createStepTopTexture(colorOrder[c], stepNum);
        const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.36 });
        const stepBox = new THREE.Mesh(new THREE.BoxGeometry(0.66, height, 0.66), [
          sideMat,
          sideMat,
          topMat,
          sideMat,
          sideMat,
          sideMat,
        ]);
        stepBox.position.set(coord.gx * TILE_SCALE, height / 2, coord.gz * TILE_SCALE);
        stepBox.receiveShadow = true;
        stepBox.castShadow = true;
        scene.add(stepBox);
      });
    }

    // Elevated Clickable Central Octagonal Ceramic & Velvet Dice Bowl
    const bowlGroup = new THREE.Group();
    const porcelainMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.25, metalness: 0.12 });
    const goldRimMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.25, metalness: 0.7 });
    const velvetTex = createFeltTexture('#991B1B', '#7F1D1D', 1);
    const velvetMat = new THREE.MeshStandardMaterial({ map: velvetTex, roughness: 0.9 });

    const pedestalStem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.98, 8), porcelainMat);
    pedestalStem.position.y = 0.49;
    pedestalStem.castShadow = true;
    pedestalStem.receiveShadow = true;
    const dishBody = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.38, 0.16, 8), porcelainMat);
    dishBody.position.y = 1.03;
    dishBody.castShadow = true;
    dishBody.receiveShadow = true;
    const dishRim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.04, 10, 8), goldRimMat);
    dishRim.rotation.x = Math.PI / 2;
    dishRim.rotation.z = Math.PI / 8;
    dishRim.position.y = 1.12;
    const velvetPad = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.03, 8), velvetMat);
    velvetPad.position.y = 1.115;
    velvetPad.receiveShadow = true;

    const bowlHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 1.5, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bowlHitbox.position.y = 1.05;

    bowlGroup.add(pedestalStem, dishBody, dishRim, velvetPad, bowlHitbox);
    bowlGroup.traverse((o) => {
      o.userData = { rollBowl: true };
    });
    scene.add(bowlGroup);

    // Pulsing Golden Roll Cue + Floating Sprite above Central Dice Bowl
    const bowlRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.72, 32),
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    bowlRing.rotation.x = -Math.PI / 2;
    bowlRing.position.y = 1.14;
    scene.add(bowlRing);

    const rollPromptTex = createBadgeTexture('BẤM ĐĨA XÍ NGẦU', '#DC2626', '#FFFFFF');
    const rollPromptSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: rollPromptTex, transparent: true })
    );
    rollPromptSprite.scale.set(2.35, 0.72, 1);
    rollPromptSprite.position.set(0, 2.02, 0);
    rollPromptSprite.userData = { rollBowl: true };
    rollPromptSprite.visible = false;
    scene.add(rollPromptSprite);
    bowlCueRef.current = { ring: bowlRing, sprite: rollPromptSprite };

    const diceMats = createDieMaterials();
    const d1Mesh = createBeveledDieMesh(0.34, diceMats);
    d1Mesh.position.set(-0.18, 1.3, 0.03);
    d1Mesh.userData = { rollBowl: true };
    const d2Mesh = createBeveledDieMesh(0.34, diceMats);
    d2Mesh.position.set(0.18, 1.3, -0.03);
    d2Mesh.userData = { rollBowl: true };
    scene.add(d1Mesh, d2Mesh);
    diceMeshesRef.current = [d1Mesh, d2Mesh];

    const bowlClickTargets: THREE.Object3D[] = [bowlGroup, d1Mesh, d2Mesh, rollPromptSprite];

    // Clickable 3D Destination Beacons & Shockwave FX Groups
    const targetBeaconsGroup = new THREE.Group();
    scene.add(targetBeaconsGroup);
    targetBeaconsRef.current = targetBeaconsGroup;

    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    fxGroupRef.current = fxGroup;

    // Spawn Sculpted 3D Horses & initialize step-by-step motion queue
    horseMeshesRef.current.clear();
    horseMotionRef.current.clear();
    const clickableHorses: THREE.Object3D[] = [];
    for (const p of stateRef.current.players) {
      const hex = CANGUA_COLOR_HEX[p.color];
      for (const h of p.horses) {
        const mesh = createSculptedHorseMesh(hex);
        const { pos, rotY } = getHorseTargetTransform(p, h.relPos, h.id);
        mesh.position.copy(pos);
        mesh.rotation.y = rotY;
        mesh.userData = { seatIndex: p.seatIndex, horseId: h.id };
        mesh.traverse((child) => {
          child.userData = { seatIndex: p.seatIndex, horseId: h.id };
        });
        scene.add(mesh);
        const key = `${p.seatIndex}-${h.id}`;
        horseMeshesRef.current.set(key, mesh);
        horseMotionRef.current.set(key, {
          currentRel: h.relPos,
          queue: [],
          segT: 0,
          mode: 'hop',
          delayLeft: 0,
          pendingKickPos: null,
        });
        clickableHorses.push(mesh);
      }
    }

    // Direct 3D Raycaster: 1. Central Dice Bowl (WAIT_ROLL) -> 2. Target Beacons -> 3. Movable 3D Horses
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
      const cur = stateRef.current;
      if (cur.currentSeat !== mySeatRef.current || cur.turnPhase === 'GAME_OVER') return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      if (cur.turnPhase === 'WAIT_ROLL') {
        const bowlHits = raycaster.intersectObjects(bowlClickTargets, true);
        if (bowlHits.length > 0) {
          void onActionRef.current({ type: 'ROLL' });
        }
        return;
      }

      if (cur.turnPhase === 'SELECT_MOVE') {
        // 1. Direct click on a glowing 3D Destination Beacon
        const beaconHits = raycaster.intersectObjects(targetBeaconsGroup.children, true);
        if (beaconHits.length > 0) {
          const moveId = beaconHits[0].object.userData.moveId as string | undefined;
          if (moveId) {
            void onActionRef.current({ type: 'MOVE', moveId });
            return;
          }
        }

        // 2. Direct click on a movable 3D Horse
        const horseHits = raycaster.intersectObjects(clickableHorses, true);
        if (horseHits.length > 0) {
          const { seatIndex, horseId } = horseHits[0].object.userData as {
            seatIndex: number;
            horseId: number;
          };
          if (seatIndex === mySeatRef.current) {
            const horseMoves = cur.legalMoves.filter((m) => m.horseId === horseId);
            if (horseMoves.length === 1) {
              void onActionRef.current({ type: 'MOVE', moveId: horseMoves[0].id });
            } else if (horseMoves.length > 1) {
              setSelectedHorseId((prev) => (prev === horseId ? null : horseId));
            }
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
    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden && now - lastTime < 500) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = stateRef.current;
      const canRollNow =
        cur.currentSeat === mySeatRef.current && cur.turnPhase === 'WAIT_ROLL';

      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartPos, defaultCamPos, ease);
        if (t >= 1) introActive = false;
      }

      if (bowlCueRef.current) {
        const { ring, sprite } = bowlCueRef.current;
        sprite.visible = canRollNow;
        if (canRollNow) {
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.sin(now * 0.008);
          ring.scale.setScalar(0.95 + 0.07 * Math.sin(now * 0.008));
          sprite.position.y = 2.02 + Math.sin(now * 0.005) * 0.1;
        } else {
          (ring.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      // Pulse target beacons gently
      if (targetBeaconsRef.current) {
        const pulse = 1 + Math.sin(now * 0.008) * 0.08;
        targetBeaconsRef.current.children.forEach((b) => {
          b.scale.set(pulse, 1, pulse);
        });
      }

      const movableHorseIds = new Set(
        cur.currentSeat === mySeatRef.current && cur.turnPhase === 'SELECT_MOVE'
          ? cur.legalMoves.map((m) => `${cur.currentSeat}-${m.horseId}`)
          : []
      );

      // Pass 1: enqueue non-kick movements first so attacker queue lengths are ready
      for (const p of cur.players) {
        for (const h of p.horses) {
          const key = `${p.seatIndex}-${h.id}`;
          let motion = horseMotionRef.current.get(key);
          if (!motion) {
            motion = {
              currentRel: h.relPos,
              queue: [],
              segT: 0,
              mode: 'hop',
              delayLeft: 0,
              pendingKickPos: null,
            };
            horseMotionRef.current.set(key, motion);
          }

          const lastQueued =
            motion.queue.length > 0 ? motion.queue[motion.queue.length - 1] : motion.currentRel;
          if (h.relPos !== lastQueued && !(lastQueued >= 0 && h.relPos === -1)) {
            if (lastQueued >= 0 && h.relPos > lastQueued && h.relPos - lastQueued <= 14) {
              for (let step = lastQueued + 1; step <= h.relPos; step++) {
                motion.queue.push(step);
              }
              if (motion.queue.length === h.relPos - lastQueued) motion.mode = 'hop';
            } else if (lastQueued === -1 && h.relPos >= 0) {
              motion.queue.push(0);
              for (let step = 1; step <= Math.min(h.relPos, 14); step++) {
                motion.queue.push(step);
              }
              if (h.relPos > 14) motion.queue.push(h.relPos);
              motion.mode = 'launch';
            } else {
              motion.queue = [h.relPos];
              motion.segT = 0;
              motion.mode = 'hop';
            }
          }
        }
      }

      // Pass 2: enqueue kicked horses delayed until attacker lands
      for (const p of cur.players) {
        for (const h of p.horses) {
          const key = `${p.seatIndex}-${h.id}`;
          const motion = horseMotionRef.current.get(key);
          if (!motion) continue;
          const lastQueued =
            motion.queue.length > 0 ? motion.queue[motion.queue.length - 1] : motion.currentRel;
          if (lastQueued >= 0 && h.relPos === -1) {
            let attackerSegCount = 0;
            if (lastQueued <= 55) {
              const victimGlobal = getGlobalTrackIndex(p.colorIndex, lastQueued);
              for (const p2 of cur.players) {
                if (p2.seatIndex === p.seatIndex) continue;
                for (const h2 of p2.horses) {
                  if (
                    h2.relPos >= 0 &&
                    h2.relPos <= 55 &&
                    getGlobalTrackIndex(p2.colorIndex, h2.relPos) === victimGlobal
                  ) {
                    const am = horseMotionRef.current.get(`${p2.seatIndex}-${h2.id}`);
                    if (am) attackerSegCount = Math.max(attackerSegCount, am.queue.length);
                  }
                }
              }
            }
            const delaySec = Math.min(0.95, Math.max(0.15, attackerSegCount * 0.095));
            const kickedFrom = getHorseTargetTransform(p, lastQueued, h.id).pos;
            motion.queue = [-1];
            motion.segT = 0;
            motion.mode = 'kicked';
            motion.delayLeft = delaySec;
            motion.pendingKickPos = kickedFrom.clone();
          }
        }
      }

      // Pass 3: interpolate all horses and trigger delayed kick impact
      for (const p of cur.players) {
        for (const h of p.horses) {
          const key = `${p.seatIndex}-${h.id}`;
          const mesh = horseMeshesRef.current.get(key);
          const motion = horseMotionRef.current.get(key);
          if (!mesh || !motion) continue;

          const isMovable = movableHorseIds.has(key);
          const isSel =
            cur.currentSeat === mySeatRef.current &&
            p.seatIndex === mySeatRef.current &&
            selectedHorseRef.current === h.id;
          const isWinnerHorse = cur.turnPhase === 'GAME_OVER' && cur.winnerSeat === p.seatIndex;

          if (motion.queue.length > 0) {
            const nextRel = motion.queue[0];
            const fromT = getHorseTargetTransform(p, motion.currentRel, h.id);
            const toT = getHorseTargetTransform(p, nextRel, h.id);

            if (motion.delayLeft > 0) {
              motion.delayLeft = Math.max(0, motion.delayLeft - dt);
              mesh.position.x += (fromT.pos.x - mesh.position.x) * 0.25;
              mesh.position.z += (fromT.pos.z - mesh.position.z) * 0.25;
              mesh.position.y += (fromT.pos.y - mesh.position.y) * 0.25;
              if (motion.delayLeft <= 0 && motion.pendingKickPos) {
                if (fxGroupRef.current) {
                  const sw = new THREE.Mesh(
                    new THREE.RingGeometry(0.24, 0.44, 32),
                    new THREE.MeshBasicMaterial({
                      color: '#DC2626',
                      side: THREE.DoubleSide,
                      transparent: true,
                      opacity: 0.92,
                    })
                  );
                  sw.rotation.x = -Math.PI / 2;
                  sw.position.set(
                    motion.pendingKickPos.x,
                    motion.pendingKickPos.y + 0.04,
                    motion.pendingKickPos.z
                  );
                  fxGroupRef.current.add(sw);
                  shockwavesRef.current.push({ mesh: sw, startTime: now, duration: 560 });
                }
                playCaptureSfx(true);
                motion.pendingKickPos = null;
              }
            } else {
              const isLaunchOrKick =
                motion.currentRel === -1 || nextRel === -1 || motion.mode === 'kicked';
              const segDuration = isLaunchOrKick ? 0.36 : nextRel >= 56 ? 0.14 : 0.095;
              motion.segT += dt / segDuration;

              const t = Math.min(1, motion.segT);
              const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
              const jumpH = isLaunchOrKick ? 1.15 : nextRel >= 56 ? 0.48 : 0.34;

              mesh.position.x = fromT.pos.x + (toT.pos.x - fromT.pos.x) * ease;
              mesh.position.z = fromT.pos.z + (toT.pos.z - fromT.pos.z) * ease;
              const baseY = fromT.pos.y + (toT.pos.y - fromT.pos.y) * ease;
              mesh.position.y = baseY + Math.sin(t * Math.PI) * jumpH;
              mesh.rotation.y = shortestAngleLerp(mesh.rotation.y, toT.rotY, 0.28);
              mesh.rotation.x = -Math.sin(t * Math.PI) * (isLaunchOrKick ? 0.34 : 0.24);

              if (motion.segT >= 1) {
                motion.currentRel = nextRel;
                motion.queue.shift();
                motion.segT = 0;
                if (motion.queue.length === 0) {
                  motion.mode = 'hop';
                  motion.pendingKickPos = null;
                  mesh.rotation.x = 0;
                }
              }
            }
          } else {
            const { pos: target, rotY: targetRotY } = getHorseTargetTransform(p, h.relPos, h.id);
            mesh.position.x += (target.x - mesh.position.x) * 0.22;
            mesh.position.z += (target.z - mesh.position.z) * 0.22;
            mesh.rotation.y = shortestAngleLerp(mesh.rotation.y, targetRotY, 0.18);
            mesh.rotation.x += (0 - mesh.rotation.x) * 0.22;

            const bob = isWinnerHorse
              ? Math.abs(Math.sin(now * 0.01 + h.id * 0.9)) * 0.26
              : isSel
              ? 0.22 + Math.sin(now * 0.009) * 0.06
              : isMovable
              ? Math.abs(Math.sin(now * 0.008)) * 0.12
              : 0;
            mesh.position.y += (target.y + bob - mesh.position.y) * 0.22;
          }

          const ring = mesh.getObjectByName('highlightRing') as THREE.Mesh | undefined;
          if (ring) {
            const mat = ring.material as THREE.MeshBasicMaterial;
            mat.color.set(isSel ? '#22C55E' : '#FACC15');
            mat.opacity = isSel ? 0.98 : isMovable ? 0.65 + 0.3 * Math.sin(now * 0.009) : 0;
          }
        }
      }

      // Expanding kick shockwave rings
      if (shockwavesRef.current.length > 0 && fxGroupRef.current) {
        const alive: typeof shockwavesRef.current = [];
        for (const sw of shockwavesRef.current) {
          const t = Math.min(1, (now - sw.startTime) / sw.duration);
          const ease = 1 - Math.pow(1 - t, 3);
          const sc = 0.4 + ease * 2.2;
          sw.mesh.scale.set(sc, sc, 1);
          (sw.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - t);
          if (t < 1) {
            alive.push(sw);
          } else {
            fxGroupRef.current.remove(sw.mesh);
            sw.mesh.geometry.dispose();
            (sw.mesh.material as THREE.Material).dispose();
          }
        }
        shockwavesRef.current = alive;
      }

      // Energetic ceramic bowl vibration + twin-dice bounce on roll
      if (diceMeshesRef.current) {
        const [m1, m2] = diceMeshesRef.current;
        if (diceSpinTimerRef.current > 0) {
          diceSpinTimerRef.current = Math.max(0, diceSpinTimerRef.current - dt);
          const progress = 1 - diceSpinTimerRef.current / 0.62;
          const decay = Math.max(0, 1 - progress);
          const bounce = Math.abs(Math.sin(progress * Math.PI * 2)) * decay * 0.78;
          bowlGroup.rotation.z = Math.sin(now * 0.055) * 0.075 * decay;
          bowlGroup.rotation.x = Math.cos(now * 0.048) * 0.045 * decay;

          m1.position.set(
            -0.18 + Math.sin(now * 0.03) * 0.06 * decay,
            1.3 + bounce,
            0.03 + Math.cos(now * 0.035) * 0.05 * decay
          );
          m2.position.set(
            0.18 + Math.cos(now * 0.032) * 0.06 * decay,
            1.3 + bounce * 0.88,
            -0.03 + Math.sin(now * 0.028) * 0.05 * decay
          );
          m1.rotation.x += dt * 18;
          m1.rotation.y += dt * 14;
          m2.rotation.x += dt * 16;
          m2.rotation.z += dt * 15;
        } else {
          bowlGroup.rotation.z += (0 - bowlGroup.rotation.z) * 0.2;
          bowlGroup.rotation.x += (0 - bowlGroup.rotation.x) * 0.2;
          m1.position.x += (-0.18 - m1.position.x) * 0.22;
          m1.position.y += (1.3 - m1.position.y) * 0.22;
          m1.position.z += (0.03 - m1.position.z) * 0.22;
          m2.position.x += (0.18 - m2.position.x) * 0.22;
          m2.position.y += (1.3 - m2.position.y) * 0.22;
          m2.position.z += (-0.03 - m2.position.z) * 0.22;
          const [rx1, ry1, rz1] = rotationForDieTop(cur.dice[0]);
          const [rx2, ry2, rz2] = rotationForDieTop(cur.dice[1]);
          m1.rotation.x += (rx1 - m1.rotation.x) * 0.22;
          m1.rotation.y += (ry1 - m1.rotation.y) * 0.22;
          m1.rotation.z += (rz1 - m1.rotation.z) * 0.22;
          m2.rotation.x += (rx2 - m2.rotation.x) * 0.22;
          m2.rotation.y += (ry2 - m2.rotation.y) * 0.22;
          m2.rotation.z += (rz2 - m2.rotation.z) * 0.22;
        }
      }

      // Gentle Tết lantern sway & falling Mai/Đào blossom petals
      const tSec = now * 0.001;
      for (let i = 0; i < tetLanterns.length; i++) {
        tetLanterns[i].rotation.z = Math.sin(tSec * 1.35 + i * 0.8) * 0.08;
      }
      for (const p of petals) {
        const dropY = 8.5 - ((tSec * p.speed + p.phase) % 10.5);
        p.mesh.position.set(
          p.bx + Math.sin(tSec * 0.9 + p.phase) * 0.85,
          dropY,
          p.bz + Math.cos(tSec * 0.7 + p.phase) * 0.65
        );
        p.mesh.rotation.x = tSec * 1.4 + p.phase;
        p.mesh.rotation.y = tSec * 1.1 + p.phase;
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
      horseMotionRef.current.clear();
      shockwavesRef.current = [];
      fxGroupRef.current = null;
      sharedHorseBaseGeo = null;
      sharedHorseBodyGeo = null;
      sharedHorseManeGeo = null;
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, []);

  // Rebuild clickable 3D Destination Beacons whenever legal moves or selected horse changes
  useEffect(() => {
    const group = targetBeaconsRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      const c = group.children.pop()!;
      disposeSceneResources(c);
      group.remove(c);
    }

    const isMySelect = st.currentSeat === mySeatIndex && st.turnPhase === 'SELECT_MOVE';
    if (!isMySelect) return;
    const myPlayer = st.players.find((p) => p.seatIndex === mySeatIndex);
    if (!myPlayer) return;

    const movesToShow =
      selectedHorseId !== null
        ? st.legalMoves.filter((m) => m.horseId === selectedHorseId)
        : st.legalMoves;

    // Group beacons by targetRelPos so overlapping moves from multiple horses are ALL preserved without Z-fighting
    const byTarget = new Map<number, CaNguaMoveOption[]>();
    for (const m of movesToShow) {
      const list = byTarget.get(m.targetRelPos);
      if (list) list.push(m);
      else byTarget.set(m.targetRelPos, [m]);
    }

    byTarget.forEach((moves) => {
      const multi = moves.length > 1;
      moves.forEach((move, idx) => {
        const { pos } = getHorseTargetTransform(myPlayer, move.targetRelPos, move.horseId);
        const beacon = new THREE.Group();
        const fanRadius = multi ? 0.24 : 0;
        const fanAngle = multi ? (idx / moves.length) * Math.PI * 2 + Math.PI / 4 : 0;
        const offsetX = Math.cos(fanAngle) * fanRadius;
        const offsetZ = Math.sin(fanAngle) * fanRadius;
        beacon.position.set(pos.x + offsetX, pos.y + 0.02 + idx * 0.004, pos.z + offsetZ);

        const accent = move.kicksEnemy ? '#DC2626' : '#16A34A';
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(multi ? 0.18 : 0.28, multi ? 0.29 : 0.44, 24),
          new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;

        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(multi ? 0.17 : 0.26, multi ? 0.17 : 0.26, 0.04, 20),
          new THREE.MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.7,
            roughness: 0.3,
          })
        );

        const labelText = multi ? `#${move.horseId + 1} ${shortBeaconLabel(move)}` : shortBeaconLabel(move);
        const labelTex = createBadgeTexture(labelText, accent, '#FFFFFF');
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: labelTex, transparent: true })
        );
        sprite.scale.set(multi ? 1.05 : 0.95, 0.34, 1);
        sprite.position.y = 0.56 + idx * 0.3;

        const hitCyl = new THREE.Mesh(
          new THREE.CylinderGeometry(multi ? 0.32 : 0.46, multi ? 0.32 : 0.46, 0.8 + idx * 0.2, 12),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitCyl.position.y = 0.35 + idx * 0.12;

        beacon.add(ring, disc, sprite, hitCyl);
        beacon.traverse((o) => {
          o.userData = { moveId: move.id };
        });
        group.add(beacon);
      });
    });
  }, [mySeatIndex, selectedHorseId, st.currentSeat, st.legalMoves, st.players, st.turnPhase]);

  const currentPlayer = st.players.find((p) => p.seatIndex === st.currentSeat);
  const isMyTurn = st.currentSeat === mySeatIndex && st.turnPhase !== 'GAME_OVER';
  const visibleMoves =
    selectedHorseId !== null
      ? st.legalMoves.filter((m) => m.horseId === selectedHorseId)
      : st.legalMoves;

  return (
    <div className="relative h-[470px] sm:h-[620px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {webglError ? (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-white">
          Trình duyệt không hỗ trợ WebGL 3D.
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" aria-label="Bàn Cờ Cá Ngựa 3D" />
      )}

      {/* TOP-LEFT IN-SCREEN HUD: Player Progress Chips */}
      <div className="pointer-events-none absolute left-2.5 right-28 top-2.5 sm:left-3 sm:right-40 sm:top-3 flex flex-wrap items-center gap-1.5">
        {st.players.map((p) => {
          const isTurn = st.currentSeat === p.seatIndex && st.turnPhase !== 'GAME_OVER';
          const homeCount = p.horses.filter((h) => h.relPos >= 56).length;
          return (
            <div
              key={p.seatIndex}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] backdrop-blur-md ${
                isTurn
                  ? 'border-[#DC2626] bg-[#DC2626]/90 text-white shadow-md'
                  : 'border-white/15 bg-black/65 text-white'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-white/50"
                style={{ backgroundColor: CANGUA_COLOR_HEX[p.color] }}
              />
              <span className="font-bold max-w-[72px] sm:max-w-[96px] truncate">{p.name}</span>
              <span className="font-mono-code text-amber-300 font-bold">{homeCount}/4</span>
            </div>
          );
        })}
      </div>

      {/* TOP-RIGHT IN-SCREEN HUD: Dice + Camera Reset */}
      <div className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono-code text-xs font-bold text-white backdrop-blur-md">
          <Dices className="h-3.5 w-3.5 text-amber-400" />
          {st.dice[0]}&amp;{st.dice[1]}
        </span>
        {!webglError && (
          <button
            type="button"
            onClick={() => resetCamRef.current?.()}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/85 backdrop-blur-md cursor-pointer"
            aria-label="Đặt lại góc nhìn 3D"
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Góc chuẩn</span>
          </button>
        )}
      </div>

      {/* BOTTOM-CENTER FLOATING IN-SCREEN CONTEXTUAL ACTION BAR */}
      <div className="pointer-events-none absolute bottom-3 left-2.5 right-2.5 z-10 flex justify-center">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-black/80 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md max-w-full">
          {st.turnPhase === 'GAME_OVER' ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                <Trophy className="h-4 w-4" />
                {st.players.find((p) => p.seatIndex === st.winnerSeat)?.name} chiến thắng!
              </span>
              <Button variant="primary" size="sm" onClick={onRematch}>
                <RotateCcw className="h-3.5 w-3.5" />
                Chơi ván mới
              </Button>
            </>
          ) : isMyTurn ? (
            <>
              {st.turnPhase === 'WAIT_ROLL' && (
                <>
                  <span className="hidden sm:inline text-neutral-300">
                    Bấm thẳng vào Đĩa Xí Ngầu 3D ở giữa bàn hoặc:
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onAction({ type: 'ROLL' })}
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Tung 2 Xúc Xắc
                  </Button>
                </>
              )}
              {st.turnPhase === 'SELECT_MOVE' && (
                <div className="flex flex-col items-center gap-1.5 max-w-full">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-amber-300 font-semibold">
                      {selectedHorseId !== null
                        ? `Ngựa #${selectedHorseId + 1}: Bấm ô phát sáng trên bàn`
                        : 'Bấm Ngựa sáng vàng hoặc Ô đích phát sáng trên bàn:'}
                    </span>
                    {selectedHorseId !== null && (
                      <button
                        type="button"
                        onClick={() => setSelectedHorseId(null)}
                        className="text-[11px] text-neutral-300 hover:text-white underline px-1 cursor-pointer shrink-0"
                      >
                        Bỏ chọn
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-[calc(100vw-48px)] sm:max-w-[740px] pb-0.5">
                    {visibleMoves.map((move) => (
                      <Button
                        key={move.id}
                        variant={move.kicksEnemy ? 'primary' : 'accent'}
                        size="sm"
                        className="h-7 px-2.5 text-[11px] shrink-0"
                        onClick={() => onAction({ type: 'MOVE', moveId: move.id })}
                      >
                        {move.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <span className="text-neutral-200 truncate max-w-[300px] sm:max-w-[540px]">
              {st.lastActionText || `Đang chờ ${currentPlayer?.name} đi...`}
            </span>
          )}
        </div>
      </div>

      <VictoryCelebration active={st.turnPhase === 'GAME_OVER' && st.winnerSeat !== null && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
