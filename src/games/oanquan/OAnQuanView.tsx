import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Compass,
  FastForward,
  Flag,
  Grid2X2,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  getOAnQuanNetScore,
  type OAnQuanPit,
  type OAnQuanState,
  type OAnQuanStep,
} from '@shared/games/oanquan';
import {
  playCaptureSfx,
  playLoseSfx,
  playMoveSfx,
  playPebbleSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';
import {
  createBambooCluster,
  createBanyanTree,
  createBatTrangBrickTexture,
  createBrickVillageWell,
  createCeramicTeaTray,
  createConicalHat,
  createDinhLangPavilion,
  createSedgeMatTexture,
  createSeatProp,
  createSkyDomeMesh,
  createVillageGate,
} from '../sceneryBuilders';

const PIT_PITCH_X = 1.24;
const ROW_OFFSET_Z = 0.78;
const QUAN_OFFSET_X = 3.55;
const DECK_Y = 0.21;
const WELL_FLOOR_Y = 0.12;

const PEBBLE_COLORS = [0xd6d3d1, 0xa8a29e, 0xe7e5e4, 0xcbd5e1, 0xd4c3a3, 0x94a3b8];

function pitCenter3D(idx: number): [number, number] {
  if (idx >= 0 && idx <= 4) {
    return [(idx - 2) * PIT_PITCH_X, ROW_OFFSET_Z];
  }
  if (idx === 5) {
    return [QUAN_OFFSET_X, 0];
  }
  if (idx >= 6 && idx <= 10) {
    // 6 is rightmost top (near pit 5), 10 is leftmost top (near pit 11)
    return [(8 - idx) * PIT_PITCH_X, -ROW_OFFSET_Z];
  }
  // idx === 11
  return [-QUAN_OFFSET_X, 0];
}

function createCountBadgeTexture(
  dan: number,
  quan: number,
  isQuanSlot: boolean,
  highlighted: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 192, 96);

  ctx.fillStyle = highlighted
    ? 'rgba(245, 158, 11, 0.96)'
    : isQuanSlot
    ? 'rgba(15, 23, 42, 0.9)'
    : 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(14, 14, 164, 68, 22);
  ctx.fill();

  ctx.strokeStyle = highlighted
    ? '#FEF08A'
    : isQuanSlot
    ? 'rgba(251, 191, 36, 0.75)'
    : 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const label = isQuanSlot
    ? quan > 0
      ? dan > 0
        ? `Q+${dan}`
        : 'QUAN'
      : `${dan}`
    : `${dan}`;

  ctx.fillStyle = highlighted ? '#1E1B4B' : isQuanSlot && quan > 0 ? '#FDE68A' : '#FFFFFF';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 96, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStepLabelTexture(text: string, variant: 'hand' | 'relay' | 'capture'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 88);

  const bg =
    variant === 'capture'
      ? 'rgba(220, 38, 38, 0.96)'
      : variant === 'relay'
      ? 'rgba(5, 150, 105, 0.96)'
      : 'rgba(245, 158, 11, 0.96)';
  const stroke =
    variant === 'capture' ? '#FDE047' : variant === 'relay' ? '#A7F3D0' : '#FEF08A';
  const ink = variant === 'hand' ? '#1E1B4B' : '#FFFFFF';

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 68, 22);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 45);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface OAnQuan3DCanvasProps {
  pits: OAnQuanPit[];
  mySeatIndex: number;
  selectedPit: number | null;
  lastPath: number[];
  activeStep: OAnQuanStep | null;
  stepTick: number;
  canInteract: boolean;
  onPitClick: (pitIndex: number) => void;
  onWebglError: () => void;
  resetTrigger: number;
}

function OAnQuan3DCanvas({
  pits,
  mySeatIndex,
  selectedPit,
  lastPath,
  activeStep,
  stepTick,
  canInteract,
  onPitClick,
  onWebglError,
  resetTrigger,
}: OAnQuan3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onPitClickRef = useRef(onPitClick);
  onPitClickRef.current = onPitClick;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const mySeatRef = useRef(mySeatIndex);
  mySeatRef.current = mySeatIndex;
  const pitsRef = useRef(pits);
  pitsRef.current = pits;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  const stonesGroupRef = useRef<THREE.Group | null>(null);
  const badgesGroupRef = useRef<THREE.Group | null>(null);
  const pathGroupRef = useRef<THREE.Group | null>(null);
  const selectRingRef = useRef<THREE.Mesh | null>(null);
  const hoverRingRef = useRef<THREE.Mesh | null>(null);
  const activeRingRef = useRef<THREE.Mesh | null>(null);
  const handGroupRef = useRef<THREE.Group | null>(null);
  const handTargetPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, DECK_Y + 0.95, 0));
  const handHopStartRef = useRef<number>(0);
  const dropPebbleRef = useRef<{ mesh: THREE.Mesh; start: number; from: THREE.Vector3; to: THREE.Vector3 } | null>(null);
  const captureWaveRef = useRef<{ mesh: THREE.Mesh; start: number } | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const popStartTimeRef = useRef<number>(0);
  const animatedPitsRef = useRef<Map<number, { group: THREE.Group; delay: number }>>(new Map());

  const sharedRef = useRef<{
    pebbleGeo: THREE.BufferGeometry;
    pebbleMats: THREE.MeshStandardMaterial[];
    quanGeo: THREE.BufferGeometry;
    bezelGeo: THREE.TorusGeometry;
    bezelMat: THREE.MeshStandardMaterial;
    jadeMat: THREE.MeshStandardMaterial;
    amberMat: THREE.MeshStandardMaterial;
    pathRingGeo: THREE.RingGeometry;
    pathRingMat: THREE.MeshStandardMaterial;
  } | null>(null);

  const flipView = mySeatIndex === 1;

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
    scene.background = new THREE.Color('#E8D5B5');
    scene.fog = new THREE.Fog('#E8D5B5', 22, 64);

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      165
    );
    const zSign = flipView ? -1 : 1;
    const defaultCam = new THREE.Vector3(0, 4.15, 8.55 * zSign);
    const introStartCam = new THREE.Vector3(0.6 * zSign, 5.4, 9.8 * zSign);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 4.8;
    controls.maxDistance = 17.5;
    controls.target.set(0, 0.72, -0.55 * zSign);

    let introActive = true;
    let userOrbited = false;
    const introStart = performance.now();
    const cancelIntro = () => {
      introActive = false;
      userOrbited = true;
    };
    controls.addEventListener('start', cancelIntro);

    const updateCameraFraming = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      const pScale = aspect < 1.25 ? Math.min(1.62, 1.18 / Math.max(0.58, aspect)) : 1;
      defaultCam.set(0, 4.15 * pScale, 8.55 * pScale * zSign);
      introStartCam.set(0.6 * zSign, 5.4 * pScale, 9.8 * pScale * zSign);
      camera.aspect = aspect;
      camera.fov = aspect < 1.25 ? Math.min(62, 46 / Math.pow(Math.max(0.55, aspect), 0.72)) : 46;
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
      controls.target.set(0, 0.72, -0.55 * zSign);
      controls.update();
    };

    // Warm late-afternoon Vietnamese courtyard sunlight
    const hemi = new THREE.HemisphereLight('#FFFBEB', '#78350F', 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFE8B6', 1.55);
    keyLight.position.set(5, 11, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    const d = 6.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.48);
    rimLight.position.set(-6, 7, -6);
    scene.add(rimLight);

    // === VIETNAMESE FOLK COURTYARD DIORAMA (Sân Đình Làng Việt & Chiếu Cói) ===
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Golden-hour Vietnamese countryside sky dome
    sceneryGroup.add(createSkyDomeMesh('#2563EB', '#93C5FD', '#FDE68A', 76));

    // Bát Tràng Red-Brick Courtyard Floor (Sân gạch đỏ)
    const brickTex = createBatTrangBrickTexture(12);
    const courtyardFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(36, 36, 0.32, 48),
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.02 })
    );
    courtyardFloor.position.y = -0.45;
    courtyardFloor.receiveShadow = true;
    sceneryGroup.add(courtyardFloor);

    // Traditional Woven Sedge Mat with crimson borders (Chiếu cói hoa văn đỏ) — spans Y in [-0.29, -0.25]
    const sedgeTex = createSedgeMatTexture();
    const sedgeMat = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.04, 6.6),
      new THREE.MeshStandardMaterial({ map: sedgeTex, roughness: 0.86 })
    );
    sedgeMat.position.y = -0.27;
    sedgeMat.receiveShadow = true;
    sceneryGroup.add(sedgeMat);

    // Low tabletop / mat folk props resting flush on sedge mat (Y = -0.25) inside desktop & mobile frames
    const teaTray = createCeramicTeaTray('#F1F5F9', '#1D4ED8');
    teaTray.position.set(-4.85, -0.25, -2.35);
    teaTray.rotation.y = 0.35;
    sceneryGroup.add(teaTray);

    const nonLa = createConicalHat(0.95);
    nonLa.position.set(4.85, -0.25, 2.15);
    nonLa.rotation.y = -0.5;
    sceneryGroup.add(nonLa);

    // Woven rush floor cushions (đệm cói tròn) on both player sides
    for (const sz of [-3.65, 3.65]) {
      const cushion = createSeatProp('rush-cushion');
      cushion.position.set(0, -0.29, sz);
      sceneryGroup.add(cushion);
    }

    // Outer Village Ring (r >= 14.8, cleanly outside default camera, full roof + golden ridge in frame)
    const dinh = createDinhLangPavilion();
    dinh.group.scale.setScalar(0.55);
    dinh.group.position.set(0, -0.29, -15.6);
    sceneryGroup.add(dinh.group);

    const gate = createVillageGate();
    gate.position.set(0, -0.29, 15.6);
    sceneryGroup.add(gate);

    const banyan = createBanyanTree();
    banyan.position.set(-13.2, -0.29, -9.2);
    sceneryGroup.add(banyan);

    const well = createBrickVillageWell();
    well.position.set(13.0, -0.29, -8.8);
    sceneryGroup.add(well);

    const bambooGroves: Array<{ grp: THREE.Group; phase: number }> = [];
    const bambooCoords: Array<[number, number, number, number]> = [
      [-11.5, -10.8, 7.2, 11],
      [11.5, -10.8, 7.4, 23],
      [-14.6, 2.5, 8.0, 37],
      [14.6, 2.5, 8.2, 41],
      [-11.2, 11.2, 6.8, 53],
      [11.2, 11.2, 7.0, 67],
    ];
    for (let i = 0; i < bambooCoords.length; i++) {
      const [bx, bz, bh, seed] = bambooCoords[i];
      const grove = createBambooCluster(6, bh, seed);
      grove.position.set(bx, -0.29, bz);
      sceneryGroup.add(grove);
      bambooGroves.push({ grp: grove, phase: i * 1.1 });
    }

    // Subtle warm sunlight dust motes floating above the courtyard
    const moteGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const moteMat = new THREE.MeshBasicMaterial({
      color: '#FEF3C7',
      transparent: true,
      opacity: 0.55,
    });
    const motes: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }> = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const rad = 7.5 + (i % 4) * 2.4;
      const m = new THREE.Mesh(moteGeo, moteMat);
      const bx = Math.cos(ang) * rad;
      const by = 1.6 + (i % 5) * 0.7;
      const bz = Math.sin(ang) * rad;
      m.position.set(bx, by, bz);
      sceneryGroup.add(m);
      motes.push({ mesh: m, baseX: bx, baseY: by, baseZ: bz, phase: i * 0.9 });
    }

    // Carved Rosewood outer base + Bamboo deck (stadium silhouette with semicircular ends)
    const rosewoodTex = createWoodTexture('#6B341E', '#3A180B', 2, 33);
    const bambooTex = createWoodTexture('#CFA36E', '#9B6B3B', 2, 77);
    const carvedWellTex = createWoodTexture('#8A552A', '#4E2A12', 1, 51);

    const rosewoodMat = new THREE.MeshStandardMaterial({
      map: rosewoodTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const bambooMat = new THREE.MeshStandardMaterial({
      map: bambooTex,
      roughness: 0.48,
      metalness: 0.05,
    });
    const wellMat = new THREE.MeshStandardMaterial({
      map: carvedWellTex,
      roughness: 0.65,
      metalness: 0.04,
    });
    const brassRimMat = new THREE.MeshStandardMaterial({
      color: '#D4A24C',
      roughness: 0.34,
      metalness: 0.72,
    });

    // Stadium outer frame using ExtrudeGeometry — spans Y in [-0.25, +0.16] (bottom flush on sedge mat, rim below innerDeck)
    const outerHalfW = 3.25;
    const outerR = 1.98;
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-outerHalfW, -outerR);
    outerShape.lineTo(outerHalfW, -outerR);
    outerShape.absarc(outerHalfW, 0, outerR, -Math.PI / 2, Math.PI / 2, false);
    outerShape.lineTo(-outerHalfW, outerR);
    outerShape.absarc(-outerHalfW, 0, outerR, Math.PI / 2, (Math.PI * 3) / 2, false);

    const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.04,
      bevelSegments: 3,
      curveSegments: 32,
    });
    outerGeo.rotateX(Math.PI / 2);
    const outerBoard = new THREE.Mesh(outerGeo, rosewoodMat);
    outerBoard.position.y = 0.125;
    outerBoard.castShadow = true;
    outerBoard.receiveShadow = true;
    scene.add(outerBoard);

    // Solid dark carved well floor slab exposed inside all 12 recessed pits (top Y = WELL_FLOOR_Y = 0.12)
    const innerHalfW = 3.05;
    const innerR = 1.62;
    const buildInnerStadiumShape = () => {
      const s = new THREE.Shape();
      s.moveTo(-innerHalfW, -innerR);
      s.lineTo(innerHalfW, -innerR);
      s.absarc(innerHalfW, 0, innerR, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-innerHalfW, innerR);
      s.absarc(-innerHalfW, 0, innerR, Math.PI / 2, (Math.PI * 3) / 2, false);
      return s;
    };

    const wellFloorGeo = new THREE.ExtrudeGeometry(buildInnerStadiumShape(), {
      depth: 0.04,
      bevelEnabled: false,
      curveSegments: 32,
    });
    wellFloorGeo.rotateX(Math.PI / 2);
    const wellFloor = new THREE.Mesh(wellFloorGeo, wellMat);
    wellFloor.position.y = WELL_FLOOR_Y;
    wellFloor.receiveShadow = true;
    scene.add(wellFloor);

    // Inner honey-bamboo deck WITH 12 true recessed cutouts (10 circular Dân pits + 2 semicircular Quan basins)
    // Spans Y in [0.12, 0.21]; under rotateX(+PI/2), shape (x, y) -> world (x, -z, +y) so shape Y = +pz maps to world Z = +pz.
    const innerShape = buildInnerStadiumShape();
    for (let idx = 0; idx < 12; idx++) {
      if (idx === 5 || idx === 11) continue;
      const [px, pz] = pitCenter3D(idx);
      const danHole = new THREE.Path();
      danHole.absarc(px, pz, 0.45, 0, Math.PI * 2, true);
      innerShape.holes.push(danHole);
    }

    // Right Quan basin hole (Pit 5, x >= +3.08, radius 1.32)
    const quanHoleRight = new THREE.Path();
    quanHoleRight.moveTo(3.08, 1.32);
    quanHoleRight.absarc(3.08, 0, 1.32, Math.PI / 2, -Math.PI / 2, true);
    quanHoleRight.closePath();
    innerShape.holes.push(quanHoleRight);

    // Left Quan basin hole (Pit 11, x <= -3.08, radius 1.32)
    const quanHoleLeft = new THREE.Path();
    quanHoleLeft.moveTo(-3.08, -1.32);
    quanHoleLeft.absarc(-3.08, 0, 1.32, -Math.PI / 2, Math.PI / 2, true);
    quanHoleLeft.closePath();
    innerShape.holes.push(quanHoleLeft);

    const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.09,
      bevelEnabled: false,
      curveSegments: 32,
    });
    innerGeo.rotateX(Math.PI / 2);
    const innerDeck = new THREE.Mesh(innerGeo, bambooMat);
    innerDeck.position.y = DECK_Y;
    innerDeck.receiveShadow = true;
    scene.add(innerDeck);

    // Center divider ridge between Seat 0 and Seat 1 rows (Y = 0.228, h = 0.055 -> bottom 0.2005)
    const centerBar = new THREE.Mesh(
      new RoundedBoxGeometry(6.16, 0.055, 0.1, 2, 0.018),
      rosewoodMat
    );
    centerBar.position.set(0, 0.228, 0);
    centerBar.castShadow = true;
    scene.add(centerBar);

    // Vertical dividers between the 5 Dan columns and Quan arches
    for (let i = 0; i <= 5; i++) {
      const x = (i - 2.5) * PIT_PITCH_X;
      const divBar = new THREE.Mesh(
        new RoundedBoxGeometry(0.08, 0.055, 3.16, 2, 0.018),
        i === 0 || i === 5 ? brassRimMat : rosewoodMat
      );
      divBar.position.set(x, 0.228, 0);
      divBar.castShadow = true;
      scene.add(divBar);
    }

    // 10 Brass pit rims & clickable hitboxes framing the 9cm-deep recessed Dan wells
    const hitMeshes: THREE.Mesh[] = [];
    const danRimGeo = new THREE.TorusGeometry(0.455, 0.022, 8, 28);
    const hitGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.12, 24);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let idx = 0; idx < 12; idx++) {
      if (idx === 5 || idx === 11) continue;
      const [px, pz] = pitCenter3D(idx);

      const rim = new THREE.Mesh(danRimGeo, brassRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, 0.213, pz);
      scene.add(rim);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(px, DECK_Y + 0.08, pz);
      hit.userData.pitIndex = idx;
      scene.add(hit);
      hitMeshes.push(hit);
    }

    // Selection & hover rings
    const selectRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.57, 32),
      new THREE.MeshStandardMaterial({
        color: '#FACC15',
        emissive: '#F59E0B',
        emissiveIntensity: 0.95,
        side: THREE.DoubleSide,
      })
    );
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.226;
    selectRing.visible = false;
    scene.add(selectRing);
    selectRingRef.current = selectRing;

    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.49, 0.55, 32),
      new THREE.MeshStandardMaterial({
        color: '#6EE7B7',
        emissive: '#10B981',
        emissiveIntensity: 0.85,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = 0.222;
    hoverRing.visible = false;
    scene.add(hoverRing);
    hoverRingRef.current = hoverRing;

    // Dynamic groups
    const stonesGroup = new THREE.Group();
    scene.add(stonesGroup);
    stonesGroupRef.current = stonesGroup;

    const badgesGroup = new THREE.Group();
    scene.add(badgesGroup);
    badgesGroupRef.current = badgesGroup;

    const pathGroup = new THREE.Group();
    scene.add(pathGroup);
    pathGroupRef.current = pathGroup;

    // Active sowing pit halo ring + floating hand pebble cluster + drop pebble + capture shockwave
    const activeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.59, 32),
      new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 1.25,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      })
    );
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = 0.231;
    activeRing.visible = false;
    scene.add(activeRing);
    activeRingRef.current = activeRing;

    const handGroup = new THREE.Group();
    handGroup.visible = false;
    scene.add(handGroup);
    handGroupRef.current = handGroup;

    const captureWave = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.55, 32),
      new THREE.MeshBasicMaterial({
        color: '#FBBF24',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    captureWave.rotation.x = -Math.PI / 2;
    captureWave.position.y = DECK_Y + 0.04;
    captureWave.visible = false;
    scene.add(captureWave);
    captureWaveRef.current = { mesh: captureWave, start: -9999 };

    // Shared pebble & Quan gemstone resources
    const pebbleGeo = new THREE.IcosahedronGeometry(0.115, 2);
    pebbleGeo.scale(1.08, 0.64, 0.96);

    const dropPebbleMesh = new THREE.Mesh(
      pebbleGeo,
      new THREE.MeshStandardMaterial({
        color: '#FEF3C7',
        emissive: '#F59E0B',
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.15,
      })
    );
    dropPebbleMesh.castShadow = true;
    dropPebbleMesh.visible = false;
    scene.add(dropPebbleMesh);
    dropPebbleRef.current = {
      mesh: dropPebbleMesh,
      start: -9999,
      from: new THREE.Vector3(),
      to: new THREE.Vector3(),
    };

    const quanGeo = new THREE.DodecahedronGeometry(0.32, 1);
    quanGeo.scale(1.05, 0.78, 1.28);

    sharedRef.current = {
      pebbleGeo,
      pebbleMats: PEBBLE_COLORS.map(
        (hex) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            roughness: 0.36,
            metalness: 0.08,
          })
      ),
      quanGeo,
      bezelGeo: new THREE.TorusGeometry(0.28, 0.035, 8, 20),
      bezelMat: new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#92400E',
        emissiveIntensity: 0.18,
        roughness: 0.28,
        metalness: 0.78,
      }),
      jadeMat: new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#065F46',
        emissiveIntensity: 0.32,
        roughness: 0.18,
        metalness: 0.18,
      }),
      amberMat: new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#92400E',
        emissiveIntensity: 0.32,
        roughness: 0.18,
        metalness: 0.22,
      }),
      pathRingGeo: new THREE.RingGeometry(0.42, 0.48, 28),
      pathRingMat: new THREE.MeshStandardMaterial({
        color: '#38BDF8',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      }),
    };

    // Raycaster & < 6px drag guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downActive = false;

    const isOwnSelectablePit = (idx: number): boolean => {
      if (!canInteractRef.current) return false;
      const seat = mySeatRef.current;
      if (seat === 0 && (idx < 0 || idx > 4)) return false;
      if (seat === 1 && (idx < 6 || idx > 10)) return false;
      if (seat !== 0 && seat !== 1) return false;
      return (pitsRef.current[idx]?.dan ?? 0) > 0;
    };

    const getPitFromEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const idx = hits[0].object.userData.pitIndex;
      return typeof idx === 'number' ? idx : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      downX = e.clientX;
      downY = e.clientY;
      downActive = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      const idx = getPitFromEvent(e);
      if (idx !== null && isOwnSelectablePit(idx)) {
        const [px, pz] = pitCenter3D(idx);
        hoverRing.position.set(px, 0.222, pz);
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
      const idx = getPitFromEvent(e);
      if (idx !== null && isOwnSelectablePit(idx)) {
        onPitClickRef.current(idx);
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

    // ResizeObserver immediate render
    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        updateCameraFraming(w, h);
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

      if (selectRingRef.current && selectRingRef.current.visible) {
        const s = 1 + Math.sin(now * 0.0065) * 0.05;
        selectRingRef.current.scale.set(s, s, 1);
      }

      // Smoothly glide floating hand cluster across pits during sowing
      if (handGroupRef.current && handGroupRef.current.visible) {
        const hopElapsed = now - handHopStartRef.current;
        const hopT = Math.min(1, Math.max(0, hopElapsed / 145));
        const hopArc = Math.sin(hopT * Math.PI) * 0.26;
        const target = handTargetPosRef.current;
        handGroupRef.current.position.x += (target.x - handGroupRef.current.position.x) * 0.32;
        handGroupRef.current.position.z += (target.z - handGroupRef.current.position.z) * 0.32;
        handGroupRef.current.position.y = target.y + hopArc + Math.sin(now * 0.01) * 0.03;
      }

      if (activeRingRef.current && activeRingRef.current.visible) {
        const s = 1 + Math.sin(now * 0.014) * 0.08;
        activeRingRef.current.scale.set(s, s, 1);
      }

      if (dropPebbleRef.current && dropPebbleRef.current.mesh.visible) {
        const dtMs = now - dropPebbleRef.current.start;
        const t = Math.min(1, Math.max(0, dtMs / 135));
        const ease = t * t;
        dropPebbleRef.current.mesh.position.lerpVectors(
          dropPebbleRef.current.from,
          dropPebbleRef.current.to,
          ease
        );
        if (t >= 1) {
          dropPebbleRef.current.mesh.visible = false;
        }
      }

      if (captureWaveRef.current && captureWaveRef.current.mesh.visible) {
        const dtMs = now - captureWaveRef.current.start;
        const t = Math.min(1, Math.max(0, dtMs / 360));
        const sc = 0.65 + t * 2.1;
        captureWaveRef.current.mesh.scale.set(sc, sc, 1);
        (captureWaveRef.current.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        if (t >= 1) {
          captureWaveRef.current.mesh.visible = false;
        }
      }

      // Ripple settle animation for active pit touched by sow step
      animatedPitsRef.current.forEach((entry, pitIdx) => {
        const elapsed = now - (popStartTimeRef.current + entry.delay);
        if (elapsed < 0) return;
        const t = Math.min(1, elapsed / 220);
        entry.group.position.y = Math.sin(t * Math.PI) * 0.16;
        if (t >= 1) {
          entry.group.position.y = 0;
          animatedPitsRef.current.delete(pitIdx);
        }
      });

      // Gentle Vietnamese village breeze: sway lanterns, bamboo groves, and warm motes
      const tSec = now * 0.001;
      for (let i = 0; i < dinh.lanterns.length; i++) {
        dinh.lanterns[i].rotation.z = Math.sin(tSec * 1.45 + i * 0.9) * 0.08;
      }
      for (const b of bambooGroves) {
        b.grp.rotation.z = Math.sin(tSec * 0.95 + b.phase) * 0.032;
      }
      for (const m of motes) {
        m.mesh.position.y = m.baseY + Math.sin(tSec * 0.8 + m.phase) * 0.35;
        m.mesh.position.x = m.baseX + Math.cos(tSec * 0.55 + m.phase) * 0.25;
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
      animatedPitsRef.current.clear();
      activeRingRef.current = null;
      handGroupRef.current = null;
      dropPebbleRef.current = null;
      captureWaveRef.current = null;
      sharedRef.current = null;
      disposeSceneResources(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [flipView]);

  useEffect(() => {
    if (resetTrigger > 0) resetCamRef.current?.();
  }, [resetTrigger]);

  // Synchronize pebbles, Mandarin gems, numeric sprites & path rings
  useEffect(() => {
    const stonesGroup = stonesGroupRef.current;
    const badgesGroup = badgesGroupRef.current;
    const pathGroup = pathGroupRef.current;
    const shared = sharedRef.current;
    if (!stonesGroup || !badgesGroup || !pathGroup || !shared) return;

    // Clear previous stones
    while (stonesGroup.children.length > 0) {
      stonesGroup.remove(stonesGroup.children[0]);
    }

    // Dispose previous badge sprite materials/textures to prevent GPU leaks
    while (badgesGroup.children.length > 0) {
      const child = badgesGroup.children[0] as THREE.Sprite;
      badgesGroup.remove(child);
      if (child.material instanceof THREE.SpriteMaterial) {
        child.material.map?.dispose();
        child.material.dispose();
      }
    }

    // Clear path rings
    while (pathGroup.children.length > 0) {
      pathGroup.remove(pathGroup.children[0]);
    }

    const pathIndexMap = new Map<number, number>();
    for (let i = 0; i < lastPath.length; i++) {
      pathIndexMap.set(lastPath[i], i);
    }

    animatedPitsRef.current.clear();
    popStartTimeRef.current = performance.now();

    for (let idx = 0; idx < 12; idx++) {
      const pit = pits[idx] ?? { dan: 0, quan: 0 };
      const [cx, cz] = pitCenter3D(idx);
      const isQuan = idx === 5 || idx === 11;

      const pitStoneGroup = new THREE.Group();
      stonesGroup.add(pitStoneGroup);

      // Render Quan Mandarin gemstone seated on a decorative gold lotus bezel ring
      if (pit.quan > 0) {
        const qx = cx + (idx === 5 ? 0.16 : -0.16);
        const bezel = new THREE.Mesh(shared.bezelGeo, shared.bezelMat);
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(qx, WELL_FLOOR_Y + 0.04, cz);
        bezel.receiveShadow = true;
        pitStoneGroup.add(bezel);

        const qMesh = new THREE.Mesh(
          shared.quanGeo,
          idx === 11 ? shared.jadeMat : shared.amberMat
        );
        qMesh.position.set(qx, WELL_FLOOR_Y + 0.24, cz);
        qMesh.rotation.set(0.18, idx * 0.7, 0.12);
        qMesh.castShadow = true;
        qMesh.receiveShadow = true;
        pitStoneGroup.add(qMesh);
      }

      // Render smooth river pebbles deterministically resting on the carved well floor
      const visibleDan = Math.min(pit.dan, 24);
      for (let i = 0; i < visibleDan; i++) {
        const layer = Math.floor(i / 7);
        const slotInLayer = i % 7;
        const maxR = isQuan ? 0.52 : 0.26;
        const angle = slotInLayer * 2.39996 + idx * 1.13 + layer * 0.9;
        const r =
          slotInLayer === 0 && layer === 0 && !isQuan
            ? 0.03
            : Math.min(maxR, (0.14 + (slotInLayer / 7) * maxR) * (layer > 0 ? 0.78 : 1));

        const ox = isQuan ? (idx === 5 ? -0.04 : 0.04) + Math.cos(angle) * r * 0.68 : Math.cos(angle) * r;
        const oz = isQuan ? Math.sin(angle) * r * 1.3 : Math.sin(angle) * r;
        let px = cx + ox;
        if (idx === 5) px = Math.max(3.24, px);
        else if (idx === 11) px = Math.min(-3.24, px);
        const py = WELL_FLOOR_Y + 0.08 + layer * 0.1;

        const mat = shared.pebbleMats[(idx * 5 + i) % shared.pebbleMats.length];
        const pebble = new THREE.Mesh(shared.pebbleGeo, mat);
        pebble.position.set(px, py, cz + oz);
        pebble.rotation.set((i % 3) * 0.25, angle, ((i + idx) % 4) * 0.2);
        pebble.castShadow = true;
        pebble.receiveShadow = true;
        pitStoneGroup.add(pebble);
      }

      if (activeStep && activeStep.pit === idx && activeStep.kind === 'DROP') {
        animatedPitsRef.current.set(idx, {
          group: pitStoneGroup,
          delay: 0,
        });
      }

      // Numeric count badge sprite positioned on pit rim (offset outward on Quan so Mandarin gem stays 100% visible)
      const badgeTex = createCountBadgeTexture(
        pit.dan,
        pit.quan,
        isQuan,
        selectedPit === idx || (activeStep?.pit === idx)
      );
      const spriteMat = new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      const badgeZ = isQuan ? 0 : idx <= 4 ? cz + 0.72 : cz - 0.72;
      const badgeX = isQuan ? cx + (idx === 5 ? 0.66 : -0.66) : cx;
      const badgeY = isQuan ? 0.56 : DECK_Y + 0.24;
      sprite.position.set(badgeX, badgeY, badgeZ);
      sprite.scale.set(0.62, 0.31, 1);
      badgesGroup.add(sprite);

      // Highlight pits along lastMove path
      if (!isQuan && pathIndexMap.has(idx)) {
        const ring = new THREE.Mesh(shared.pathRingGeo, shared.pathRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(cx, 0.218, cz);
        pathGroup.add(ring);
      }
    }

    // Selection ring
    if (selectRingRef.current) {
      if (selectedPit !== null) {
        const [sx, sz] = pitCenter3D(selectedPit);
        selectRingRef.current.position.set(sx, 0.226, sz);
        selectRingRef.current.visible = true;
      } else {
        selectRingRef.current.visible = false;
      }
    }

    // Active sowing hand cluster, pit highlight ring, pebble drop & capture burst
    const handGroup = handGroupRef.current;
    const activeRing = activeRingRef.current;
    if (handGroup && activeRing) {
      // Dispose any previous label sprite in handGroup before rebuilding
      while (handGroup.children.length > 0) {
        const child = handGroup.children.pop()!;
        if (child instanceof THREE.Sprite && child.material instanceof THREE.SpriteMaterial) {
          child.material.map?.dispose();
          child.material.dispose();
        }
      }

      if (activeStep && activeStep.pit >= 0) {
        const [ax, az] = pitCenter3D(activeStep.pit);
        const prevVisible = handGroup.visible;
        handTargetPosRef.current.set(ax, DECK_Y + 0.96, az);
        handHopStartRef.current = performance.now();
        if (!prevVisible) {
          handGroup.position.set(ax, DECK_Y + 0.96, az);
        }
        handGroup.visible = true;

        // Orbiting pebbles remaining in hand
        const handVis = Math.min(activeStep.handAfter, 10);
        for (let i = 0; i < handVis; i++) {
          const ang = (i / Math.max(1, handVis)) * Math.PI * 2 + stepTick * 0.4;
          const rad = handVis === 1 ? 0 : 0.16 + (i % 2) * 0.08;
          const pMesh = new THREE.Mesh(
            shared.pebbleGeo,
            shared.pebbleMats[i % shared.pebbleMats.length]
          );
          pMesh.position.set(Math.cos(ang) * rad, (i % 3) * 0.04, Math.sin(ang) * rad);
          pMesh.castShadow = true;
          handGroup.add(pMesh);
        }

        // Floating step caption sprite above hand
        const labelText =
          activeStep.kind === 'CAPTURE'
            ? activeStep.capturedQuanDelta > 0
              ? `Ăn Quan +${activeStep.capturedPointsDelta}!`
              : `Ăn +${activeStep.capturedPointsDelta}đ!`
            : activeStep.kind === 'RELAY_PICKUP'
            ? `Rải tiếp (${activeStep.handAfter})`
            : activeStep.kind === 'PICKUP'
            ? `Bốc ${activeStep.handAfter} quân`
            : activeStep.handAfter > 0
            ? `Cầm: ${activeStep.handAfter}`
            : 'Thả viên cuối';
        const variant =
          activeStep.kind === 'CAPTURE'
            ? 'capture'
            : activeStep.kind === 'RELAY_PICKUP'
            ? 'relay'
            : 'hand';
        const lblTex = createStepLabelTexture(labelText, variant);
        const lblSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: lblTex, transparent: true, depthTest: false })
        );
        lblSprite.position.set(0, 0.42, 0);
        lblSprite.scale.set(1.38, 0.48, 1);
        handGroup.add(lblSprite);

        // Active pit rim ring color
        activeRing.position.set(ax, 0.231, az);
        const ringMat = activeRing.material as THREE.MeshStandardMaterial;
        if (activeStep.kind === 'CAPTURE') {
          ringMat.color.set('#F97316');
          ringMat.emissive.set('#DC2626');
        } else if (activeStep.kind === 'RELAY_PICKUP') {
          ringMat.color.set('#34D399');
          ringMat.emissive.set('#059669');
        } else {
          ringMat.color.set('#FDE047');
          ringMat.emissive.set('#F59E0B');
        }
        activeRing.visible = true;

        // Animate pebble dropping from hand into pit on DROP
        if (activeStep.kind === 'DROP' && dropPebbleRef.current) {
          dropPebbleRef.current.from.set(ax, DECK_Y + 0.85, az);
          dropPebbleRef.current.to.set(ax, WELL_FLOOR_Y + 0.22, az);
          dropPebbleRef.current.start = performance.now();
          dropPebbleRef.current.mesh.position.copy(dropPebbleRef.current.from);
          dropPebbleRef.current.mesh.visible = true;
        }

        // Expanding golden burst on CAPTURE
        if (activeStep.kind === 'CAPTURE' && captureWaveRef.current) {
          captureWaveRef.current.mesh.position.set(ax, DECK_Y + 0.045, az);
          captureWaveRef.current.mesh.scale.set(0.65, 0.65, 1);
          captureWaveRef.current.start = performance.now();
          captureWaveRef.current.mesh.visible = true;
        }
      } else {
        handGroup.visible = false;
        activeRing.visible = false;
      }
    }
  }, [pits, selectedPit, lastPath, activeStep, stepTick]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
}

interface QueuedSowPlayback {
  moveCount: number;
  seat: 0 | 1;
  steps: OAnQuanStep[];
  stepIdx: number;
}

interface ActivePlaybackView {
  moveCount: number;
  seat: 0 | 1;
  step: OAnQuanStep;
  stepIdx: number;
  totalSteps: number;
  tick: number;
}

export function OAnQuanView({
  room,
  myPlayerId,
  mySeatIndex,
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const st = room.gameState as OAnQuanState;
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedPit, setSelectedPit] = useState<number | null>(null);
  const [resetTrigger, setResetTrigger] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [playback, setPlayback] = useState<ActivePlaybackView | null>(null);

  const queueRef = useRef<QueuedSowPlayback[]>([]);
  const timerRef = useRef<number | null>(null);
  const lastQueuedMoveRef = useRef<number>(st.moveCount);
  const tickCounterRef = useRef<number>(0);
  const winnerRef = useRef<number | null>(st.winnerSeat);
  const mySeatRef = useRef<number>(mySeatIndex);
  winnerRef.current = st.winnerSeat;
  mySeatRef.current = mySeatIndex;

  const handleWebglError = useCallback(() => setViewMode('2d'), []);

  const clearPlaybackTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const skipPlayback = useCallback(() => {
    clearPlaybackTimer();
    queueRef.current = [];
    setPlayback(null);
  }, [clearPlaybackTimer]);

  const runNextPlaybackFrame = useCallback(() => {
    clearPlaybackTimer();
    const head = queueRef.current[0];
    if (!head) {
      setPlayback(null);
      if (winnerRef.current !== null) {
        if (winnerRef.current === -1) playMoveSfx();
        else if (winnerRef.current === mySeatRef.current) playWinSfx();
        else playLoseSfx();
      }
      return;
    }

    const step = head.steps[head.stepIdx];
    if (!step) {
      queueRef.current.shift();
      runNextPlaybackFrame();
      return;
    }

    tickCounterRef.current += 1;
    setPlayback({
      moveCount: head.moveCount,
      seat: head.seat,
      step,
      stepIdx: head.stepIdx,
      totalSteps: head.steps.length,
      tick: tickCounterRef.current,
    });

    if (step.kind === 'DROP') {
      playPebbleSfx(head.stepIdx);
    } else if (step.kind === 'CAPTURE') {
      playCaptureSfx(step.capturedQuanDelta > 0);
    } else {
      playMoveSfx();
    }

    const fastMode = head.steps.length > 18 || queueRef.current.length > 1;
    const durationMs =
      step.kind === 'CAPTURE'
        ? fastMode
          ? 240
          : 380
        : step.kind === 'RELAY_PICKUP'
        ? fastMode
          ? 180
          : 270
        : step.kind === 'PICKUP'
        ? fastMode
          ? 150
          : 230
        : step.kind === 'RESEED'
        ? 260
        : fastMode
        ? 95
        : 155;

    head.stepIdx += 1;
    timerRef.current = window.setTimeout(() => {
      if (head.stepIdx >= head.steps.length) {
        queueRef.current.shift();
      }
      runNextPlaybackFrame();
    }, durationMs);
  }, [clearPlaybackTimer]);

  useEffect(() => {
    if (st.moveCount === 0) {
      clearPlaybackTimer();
      queueRef.current = [];
      lastQueuedMoveRef.current = 0;
      setPlayback(null);
      return;
    }
    if (st.moveCount > lastQueuedMoveRef.current) {
      lastQueuedMoveRef.current = st.moveCount;
      setSelectedPit(null);
      const steps = st.lastMove?.steps;
      if (steps && steps.length > 0 && st.lastMove) {
        const wasIdle = queueRef.current.length === 0 && timerRef.current === null;
        queueRef.current.push({
          moveCount: st.moveCount,
          seat: st.lastMove.seat,
          steps,
          stepIdx: 0,
        });
        if (wasIdle) {
          runNextPlaybackFrame();
        }
      } else {
        if (st.winnerSeat !== null) {
          if (st.winnerSeat === -1) playMoveSfx();
          else if (st.winnerSeat === mySeatIndex) playWinSfx();
          else playLoseSfx();
        } else {
          playMoveSfx();
        }
      }
    }
  }, [st.moveCount, st.lastMove, st.winnerSeat, mySeatIndex, clearPlaybackTimer, runNextPlaybackFrame]);

  useEffect(() => {
    return () => {
      clearPlaybackTimer();
    };
  }, [clearPlaybackTimer]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionError]);

  const isAnimating = playback !== null;
  const displayPits = playback ? playback.step.pitsSnapshot : st.pits;
  const isMyTurn =
    st.winnerSeat === null &&
    (mySeatIndex === 0 || mySeatIndex === 1) &&
    st.turnSeat === mySeatIndex;
  const canInteractNow = isMyTurn && !isAnimating;

  // Clear selection if turn switches away or selected pit becomes empty
  useEffect(() => {
    if (!canInteractNow) {
      setSelectedPit(null);
    } else if (selectedPit !== null && (st.pits[selectedPit]?.dan ?? 0) <= 0) {
      setSelectedPit(null);
    }
  }, [canInteractNow, selectedPit, st.pits]);

  const score0 = getOAnQuanNetScore(st, 0);
  const score1 = getOAnQuanNetScore(st, 1);
  const seat0 = room.seats[0];
  const seat1 = room.seats[1];
  const canRematch = room.mode === 'ai' || room.hostId === myPlayerId || mySeatIndex === 0;
  const lastPathSet = useMemo(() => new Set(st.lastMove?.path ?? []), [st.lastMove]);

  const handlePitClick = useCallback(
    (pitIdx: number) => {
      if (!canInteractNow) return;
      const isMine =
        (mySeatIndex === 0 && pitIdx >= 0 && pitIdx <= 4) ||
        (mySeatIndex === 1 && pitIdx >= 6 && pitIdx <= 10);
      if (!isMine || (st.pits[pitIdx]?.dan ?? 0) <= 0) return;
      setSelectedPit((prev) => (prev === pitIdx ? null : pitIdx));
    },
    [canInteractNow, mySeatIndex, st.pits]
  );

  const handleSow = useCallback(
    async (dir: 1 | -1) => {
      if (selectedPit === null || !canInteractNow) return;
      const pit = selectedPit;
      setSelectedPit(null);
      const err = await onAction({ type: 'SOW', pit, dir });
      if (err) setActionError(err);
    },
    [selectedPit, canInteractNow, onAction]
  );

  const handleResign = useCallback(async () => {
    if (st.winnerSeat !== null || mySeatIndex < 0) return;
    const err = await onAction({ type: 'RESIGN' });
    if (err) setActionError(err);
  }, [st.winnerSeat, mySeatIndex, onAction]);

  // Orientation for 2D view: local player's own 5 Dan pits always sit on the bottom row
  // so dir=-1 is always Left ("Rải Trái") and dir=+1 is always Right ("Rải Phải")!
  const flip2D = mySeatIndex === 1;
  const topRowPits = flip2D ? [4, 3, 2, 1, 0] : [10, 9, 8, 7, 6];
  const bottomRowPits = flip2D ? [6, 7, 8, 9, 10] : [0, 1, 2, 3, 4];
  const leftQuanIdx = flip2D ? 5 : 11;
  const rightQuanIdx = flip2D ? 11 : 5;

  const activeActorName = playback
    ? playback.seat === 0
      ? seat0?.name ?? 'Bên 1'
      : seat1?.name ?? 'Bên 2'
    : null;

  const turnLabel = playback
    ? `${activeActorName} đang rải...`
    : st.winnerSeat !== null
    ? st.winnerSeat === -1
      ? 'Hòa điểm'
      : `${st.winnerSeat === 0 ? seat0?.name ?? 'Bên 1' : seat1?.name ?? 'Bên 2'} thắng`
    : `Lượt ${st.turnSeat === 0 ? seat0?.name ?? 'Bên 1' : seat1?.name ?? 'Bên 2'}`;

  const renderStepFloatingBadge = (idx: number) => {
    if (!playback || playback.step.pit !== idx) return null;
    const step = playback.step;
    const text =
      step.kind === 'CAPTURE'
        ? step.capturedQuanDelta > 0
          ? `Ăn Quan +${step.capturedPointsDelta}!`
          : `+${step.capturedPointsDelta}đ!`
        : step.kind === 'RELAY_PICKUP'
        ? `Rải tiếp (${step.handAfter})`
        : step.kind === 'PICKUP'
        ? `Bốc ${step.handAfter}`
        : step.handAfter > 0
        ? `Cầm ${step.handAfter}`
        : 'Viên cuối';
    const tone =
      step.kind === 'CAPTURE'
        ? 'bg-red-600 text-yellow-200 border-yellow-300'
        : step.kind === 'RELAY_PICKUP'
        ? 'bg-emerald-600 text-white border-emerald-200'
        : 'bg-amber-400 text-slate-950 border-amber-100';
    return (
      <span
        key={playback.tick}
        className={`pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-extrabold shadow-lg animate-fg-pop ${tone}`}
      >
        {text}
      </span>
    );
  };

  const render2DPit = (idx: number, isBottom: boolean) => {
    const pit = displayPits[idx] ?? { dan: 0, quan: 0 };
    const isSelectable = canInteractNow && isBottom && pit.dan > 0;
    const isSelected = selectedPit === idx;
    const isActivePit = playback?.step.pit === idx;
    const activeKind = isActivePit ? playback?.step.kind : null;
    const inPath = !playback && lastPathSet.has(idx);
    const dotCount = Math.min(pit.dan, 14);

    return (
      <button
        key={idx}
        type="button"
        disabled={!isSelectable}
        onClick={() => handlePitClick(idx)}
        aria-label={`Ô dân ${idx + 1}: ${pit.dan} quân`}
        className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-1.5 sm:p-2 transition-all duration-150 shadow-[inset_0_3px_8px_rgba(0,0,0,0.45)] ${
          activeKind === 'CAPTURE'
            ? 'border-orange-300 bg-[#882C13] ring-4 ring-orange-400/75 scale-[1.07] z-10'
            : activeKind === 'RELAY_PICKUP'
            ? 'border-emerald-300 bg-[#1B5E3F] ring-4 ring-emerald-400/75 scale-[1.07] z-10'
            : isActivePit
            ? 'border-amber-200 bg-[#663616] ring-4 ring-amber-300/80 scale-[1.06] z-10'
            : isSelected
            ? 'border-amber-300 bg-[#5A3218] shadow-[0_0_16px_rgba(251,191,36,0.5)] scale-[1.04]'
            : inPath
            ? 'border-sky-400/70 bg-[#6A3D1F]'
            : 'border-[#542D14] bg-gradient-to-b from-[#784623] to-[#613619]'
        } ${isSelectable ? 'cursor-pointer hover:border-amber-300/85 hover:brightness-110' : 'cursor-default'}`}
      >
        {renderStepFloatingBadge(idx)}
        <div className="flex flex-wrap items-center justify-center gap-0.5 max-w-[48px] min-h-[28px]">
          {Array.from({ length: dotCount }).map((_, i) => (
            <span
              key={i}
              className={`h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-gradient-to-br from-stone-100 via-stone-200 to-stone-400 shadow-xs ${
                isActivePit && activeKind === 'DROP' && i === dotCount - 1 ? 'animate-fg-pop' : ''
              }`}
            />
          ))}
        </div>
        <span
          className={`mt-1 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${
            isActivePit
              ? 'bg-amber-400 text-slate-950'
              : 'bg-black/55 text-amber-100'
          }`}
        >
          {pit.dan}
        </span>
      </button>
    );
  };

  const render2DQuan = (idx: number, side: 'left' | 'right') => {
    const pit = displayPits[idx] ?? { dan: 0, quan: 0 };
    const isJade = idx === 11;
    const isActivePit = playback?.step.pit === idx;
    const activeKind = isActivePit ? playback?.step.kind : null;
    const inPath = !playback && lastPathSet.has(idx);
    return (
      <div
        className={`relative flex flex-col items-center justify-center border-2 px-2 py-3 transition-all duration-150 shadow-[inset_0_4px_10px_rgba(0,0,0,0.48)] ${
          side === 'left' ? 'rounded-l-[64px] rounded-r-2xl' : 'rounded-r-[64px] rounded-l-2xl'
        } ${
          activeKind === 'CAPTURE'
            ? 'border-orange-300 bg-[#882C13] ring-4 ring-orange-400/75 scale-[1.04] z-10'
            : isActivePit
            ? 'border-amber-200 bg-[#663616] ring-4 ring-amber-300/80 scale-[1.04] z-10'
            : inPath
            ? 'border-sky-400/70 bg-[#6A3D1F]'
            : 'border-[#542D14] bg-gradient-to-b from-[#73411F] to-[#5B3116]'
        }`}
      >
        {renderStepFloatingBadge(idx)}
        {pit.quan > 0 && (
          <div
            className={`mb-1.5 h-8 w-8 sm:h-9 sm:w-9 rounded-full shadow-lg ring-2 ring-white/35 ${
              isJade
                ? 'bg-gradient-to-br from-emerald-200 via-emerald-500 to-emerald-800'
                : 'bg-gradient-to-br from-amber-200 via-amber-500 to-amber-800'
            }`}
          />
        )}
        {pit.dan > 0 && (
          <div className="mb-1 flex flex-wrap justify-center gap-0.5 max-w-[38px]">
            {Array.from({ length: Math.min(pit.dan, 10) }).map((_, i) => (
              <span key={i} className="h-2 w-2 rounded-full bg-gradient-to-br from-stone-100 to-stone-400" />
            ))}
          </div>
        )}
        <span
          className={`rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${
            isActivePit ? 'bg-amber-400 text-slate-950' : 'bg-black/60 text-amber-200'
          }`}
        >
          {pit.quan > 0 ? (pit.dan > 0 ? `Q+${pit.dan}` : 'QUAN') : pit.dan}
        </span>
      </div>
    );
  };

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {viewMode === '3d' ? (
        <OAnQuan3DCanvas
          pits={displayPits}
          mySeatIndex={mySeatIndex}
          selectedPit={selectedPit}
          lastPath={playback ? [] : st.lastMove?.path ?? []}
          activeStep={playback?.step ?? null}
          stepTick={playback?.tick ?? 0}
          canInteract={canInteractNow}
          onPitClick={handlePitClick}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#1A2742_0%,#0E1626_78%)] px-3 pt-16 pb-20">
          <div
            className="w-full max-w-[620px] rounded-[46px] border-4 border-[#5E2E14] bg-gradient-to-b from-[#B9824D] via-[#9D6837] to-[#804F25] p-3.5 sm:p-4 shadow-[0_24px_54px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,232,190,0.3)]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(6deg, rgba(255,235,200,0.06) 0px, rgba(255,235,200,0.06) 2px, transparent 2px, transparent 10px), linear-gradient(180deg, #B9824D 0%, #9D6837 52%, #804F25 100%)',
            }}
          >
            <div className="grid grid-cols-[76px_1fr_76px] sm:grid-cols-[96px_1fr_96px] gap-2 sm:gap-2.5">
              {render2DQuan(leftQuanIdx, 'left')}
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {topRowPits.map((idx) => render2DPit(idx, false))}
                </div>
                <div className="h-1 w-full rounded-full bg-gradient-to-r from-[#D4A24C]/70 via-[#4A2511]/80 to-[#D4A24C]/70" />
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {bottomRowPits.map((idx) => render2DPit(idx, true))}
                </div>
              </div>
              {render2DQuan(rightQuanIdx, 'right')}
            </div>
          </div>
        </div>
      )}

      {/* Single Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex flex-wrap items-center justify-between gap-1.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                (playback ? playback.seat : st.turnSeat) === 0 ? 'bg-amber-400' : 'bg-emerald-400'
              } ${playback ? 'animate-ping' : ''}`}
            />
            <span className="max-w-[135px] truncate sm:max-w-[205px]">{turnLabel}</span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B1220]/85 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
            <span className="text-amber-300" title={`Quan: ${st.capturedQuan[0]}, Dân: ${st.capturedDan[0]}, Nợ: ${st.borrowed[0]}`}>
              {seat0?.name?.slice(0, 8) ?? 'B1'}: {score0}
            </span>
            <span className="text-white/30">|</span>
            <span className="text-emerald-300" title={`Quan: ${st.capturedQuan[1]}, Dân: ${st.capturedDan[1]}, Nợ: ${st.borrowed[1]}`}>
              {seat1?.name?.slice(0, 8) ?? 'B2'}: {score1}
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
              aria-label="Xem Ô Ăn Quan 3D"
              onClick={() => setViewMode('3d')}
              className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '3d' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="h-3 w-3" />
              3D
            </button>
            <button
              type="button"
              aria-label="Xem Ô Ăn Quan 2D"
              onClick={() => setViewMode('2d')}
              className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                viewMode === '2d' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Grid2X2 className="h-3 w-3" />
              2D
            </button>
          </div>
        </div>
      </div>

      {/* Direction Selector Controls when a Dan pit is selected */}
      {st.winnerSeat === null && selectedPit !== null && canInteractNow && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-[#0B1220]/92 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
            <span className="text-xs font-semibold text-amber-200">
              Ô đã chọn ({st.pits[selectedPit]?.dan ?? 0} dân):
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleSow(-1)}
              className="min-h-[38px] bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400"
            >
              <ArrowLeft className="h-4 w-4" />
              Rải Trái
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleSow(1)}
              className="min-h-[38px] bg-emerald-500 text-slate-950 border-emerald-400 hover:bg-emerald-400"
            >
              Rải Phải
              <ArrowRight className="h-4 w-4" />
            </Button>
            <button
              type="button"
              onClick={() => setSelectedPit(null)}
              aria-label="Hủy chọn ô"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Live Step-by-Step Sowing Progress Bar + Skip button */}
      {playback && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex items-center gap-2.5 rounded-2xl border border-amber-400/40 bg-[#0B1220]/92 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow-2xl backdrop-blur-md">
            <span>
              {playback.step.kind === 'CAPTURE'
                ? `${activeActorName} ăn được +${playback.step.capturedPointsDelta} điểm!`
                : playback.step.kind === 'RELAY_PICKUP'
                ? `${activeActorName} bốc tiếp ${playback.step.handAfter} quân rải tiếp...`
                : playback.step.kind === 'RESEED'
                ? 'Tự động rải lại 5 quân dân...'
                : `${activeActorName} đang rải quân (còn ${playback.step.handAfter} trên tay)`}
            </span>
            <button
              type="button"
              onClick={skipPlayback}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              <FastForward className="h-3 w-3" />
              Tua nhanh
            </button>
          </div>
        </div>
      )}

      {/* Subtle hint or last move notice when no pit is selected */}
      {!playback && st.winnerSeat === null && selectedPit === null && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
          <div className="rounded-xl border border-white/10 bg-[#0B1220]/82 px-3 py-1.5 text-center text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md">
            {st.lastNotice
              ? st.lastNotice
              : st.lastMove && st.lastMove.capturedPoints > 0
              ? `Nước vừa rồi ăn được +${st.lastMove.capturedPoints} điểm.`
              : isMyTurn
              ? 'Nhấn vào một ô dân có quân ở hàng của bạn rồi chọn Rải Trái / Rải Phải.'
              : 'Đang chờ đối thủ rải quân...'}
          </div>
        </div>
      )}

      {/* Action Error Pill */}
      {actionError && (
        <div className="pointer-events-none absolute inset-x-3 bottom-14 z-20 flex justify-center">
          <div className="rounded-xl border border-red-400/40 bg-red-950/90 px-3 py-1.5 text-xs font-semibold text-red-100 shadow-lg backdrop-blur-md">
            {actionError}
          </div>
        </div>
      )}

      {/* Endgame Banner */}
      {!playback && st.winnerSeat !== null && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 bg-[#0B1220]/94 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">
                  {st.winnerSeat === -1
                    ? 'Ván đấu hòa!'
                    : `${st.winnerSeat === 0 ? seat0?.name ?? 'Bên 1' : seat1?.name ?? 'Bên 2'} chiến thắng!`}
                </div>
                <div className="text-xs text-slate-300">
                  {st.winReason ?? `Điểm tổng: ${score0} - ${score1}`}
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

      <VictoryCelebration active={!playback && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
