import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Building2,
  Compass,
  Dices,
  Home,
  Landmark,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import {
  canBuildHouseOn,
  canSellHouseOn,
  GROUP_HEX,
  MONOPOLY_SPACES,
  type MonopolyGameState,
  type MonopolySpace,
} from '@shared/games/monopoly';
import { playCaptureSfx, playDiceSfx, playLoseSfx, playMoveSfx, playWinSfx } from '@/lib/sound';
import {
  createBadgeTexture,
  createBeveledDieMesh,
  createCornerTileTexture,
  createDieMaterials,
  createFeltTexture,
  createTextTileTexture,
  createWoodTexture,
  disposeSceneResources,
  rotationForDieTop,
  type MonopolyTileIconKind,
} from '../threeHelpers';
import {
  createMarbleCheckerTexture,
  createSeatProp,
  createSkyDomeMesh,
  createSkyscraperWindowTexture,
  createTableUnderframe,
} from '../sceneryBuilders';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

interface Props {
  room: PublicRoomState;
  mySeatIndex: number;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

const CORNER_SIZE = 1.6;
const TILE_W = 0.96;
const TILE_D = 1.6;
const INNER_HALF = 4.32;
const RING_CENTER = 5.12;
const TILE_H = 0.16;

interface SpaceTransform {
  x: number;
  z: number;
  rotY: number;
  isCorner: boolean;
}

function getSpaceBoardPosition(index: number): SpaceTransform {
  if (index === 0) return { x: RING_CENTER, z: RING_CENTER, rotY: 0, isCorner: true };
  if (index < 10) {
    return {
      x: INNER_HALF - (index - 0.5) * TILE_W,
      z: RING_CENTER,
      rotY: 0,
      isCorner: false,
    };
  }
  if (index === 10) return { x: -RING_CENTER, z: RING_CENTER, rotY: 0, isCorner: true };
  if (index < 20) {
    return {
      x: -RING_CENTER,
      z: INNER_HALF - (index - 10 - 0.5) * TILE_W,
      rotY: -Math.PI / 2,
      isCorner: false,
    };
  }
  if (index === 20) return { x: -RING_CENTER, z: -RING_CENTER, rotY: 0, isCorner: true };
  if (index < 30) {
    return {
      x: -INNER_HALF + (index - 20 - 0.5) * TILE_W,
      z: -RING_CENTER,
      rotY: Math.PI,
      isCorner: false,
    };
  }
  if (index === 30) return { x: RING_CENTER, z: -RING_CENTER, rotY: 0, isCorner: true };
  return {
    x: RING_CENTER,
    z: -INNER_HALF + (index - 30 - 0.5) * TILE_W,
    rotY: Math.PI / 2,
    isCorner: false,
  };
}

function tileLocalToWorld(pos: SpaceTransform, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(pos.rotY);
  const s = Math.sin(pos.rotY);
  return {
    x: pos.x + lx * c + lz * s,
    z: pos.z - lx * s + lz * c,
  };
}

function getSpaceIcon(sp: MonopolySpace): MonopolyTileIconKind | undefined {
  if (sp.type === 'RAILROAD') return 'RAILROAD';
  if (sp.type === 'CHANCE') return 'CHANCE';
  if (sp.type === 'CHEST') return 'CHEST';
  if (sp.type === 'TAX') return 'TAX';
  if (sp.type === 'UTILITY') {
    return sp.name.toLowerCase().includes('nước') ? 'WATER' : 'ELECTRIC';
  }
  return undefined;
}

function createDeckCardTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  symbol: string
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 292);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(26, 26, 460, 268);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.arc(256, 152, 82, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px Georgia, serif';
  ctx.fillText(symbol, 256, 134);

  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(title, 256, 226);

  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(subtitle, 256, 262);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#FEF9E7';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 14;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.stroke();
  }
  // Hour & minute hands (10:10)
  ctx.strokeStyle = '#0F172A';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 96);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 86);
  ctx.stroke();
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#FEF08A';
  ctx.font = '900 132px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', 128, 134);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCenterLogoTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#B91C1C';
  ctx.beginPath();
  ctx.roundRect(12, 16, 744, 224, 24);
  ctx.fill();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(26, 30, 716, 196, 16);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 74px Georgia, serif';
  ctx.fillText('CỜ TỶ PHÚ', 384, 108);

  ctx.fillStyle = '#FEF08A';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('FAST GAMES · MONOPOLY EDITION', 384, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createMonopolyHouseMesh(): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.42, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.48, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#ECFDF5', roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.16), wallMat);
  body.position.y = 0.07;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.11, 0);
  roofShape.lineTo(0, 0.1);
  roofShape.lineTo(0.11, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.185, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.0925);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.135;
  roof.castShadow = true;
  group.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.01), trimMat);
  door.position.set(0, 0.038, 0.082);
  group.add(door);

  return group;
}

function createMonopolyHotelMesh(): THREE.Group {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.36, metalness: 0.08 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.45, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.28, metalness: 0.55 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.35 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.26), wallMat);
  body.position.y = 0.12;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.155, 0);
  roofShape.lineTo(0, 0.125);
  roofShape.lineTo(0.155, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 0.5, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.25);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.235;
  roof.castShadow = true;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.085), roofMat);
  chimney.position.set(0.1, 0.35, -0.02);
  chimney.castShadow = true;
  group.add(chimney);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.07), goldMat);
  awning.position.set(0, 0.09, 0.155);
  group.add(awning);

  for (const wx of [-0.14, 0, 0.14]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.01), winMat);
    win.position.set(wx, 0.175, 0.132);
    group.add(win);
  }

  return group;
}

function createMonopolyToken(seatIndex: number, colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const primaryMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.24, metalness: 0.52 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.22, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.22, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.2 });

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.06, 24), primaryMat);
  pedestal.position.y = 0.03;
  pedestal.castShadow = true;
  group.add(pedestal);

  const kind = seatIndex % 4;
  if (kind === 0) {
    const hatPoints = [
      new THREE.Vector2(0.001, 0.06),
      new THREE.Vector2(0.24, 0.06),
      new THREE.Vector2(0.25, 0.095),
      new THREE.Vector2(0.16, 0.115),
      new THREE.Vector2(0.15, 0.18),
      new THREE.Vector2(0.185, 0.44),
      new THREE.Vector2(0.16, 0.46),
      new THREE.Vector2(0.001, 0.46),
    ];
    const hat = new THREE.Mesh(new THREE.LatheGeometry(hatPoints, 28), primaryMat);
    hat.castShadow = true;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.156, 0.065, 24), goldMat);
    ribbon.position.y = 0.145;
    group.add(hat, ribbon);
  } else if (kind === 1) {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.44), primaryMat);
    chassis.position.y = 0.13;
    chassis.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.09, 0.19), trimMat);
    canopy.position.set(0, 0.21, -0.02);
    canopy.castShadow = true;
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.08), goldMat);
    spoiler.position.set(0, 0.23, -0.19);
    group.add(chassis, canopy, spoiler);

    const wheelGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.055, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.135, 0.14],
      [0.135, 0.14],
      [-0.135, -0.14],
      [0.135, -0.14],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.position.set(wx, 0.1, wz);
      wheel.castShadow = true;
      group.add(wheel);
    }
  } else if (kind === 2) {
    const hullShape = new THREE.Shape();
    hullShape.moveTo(0, 0.24);
    hullShape.quadraticCurveTo(0.16, 0.1, 0.13, -0.2);
    hullShape.lineTo(-0.13, -0.2);
    hullShape.quadraticCurveTo(-0.16, 0.1, 0, 0.24);
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, primaryMat);
    hull.position.y = 0.18;
    hull.castShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.22), trimMat);
    cabin.position.set(0, 0.23, -0.02);
    cabin.castShadow = true;

    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.14, 14), goldMat);
    funnel.position.set(0, 0.34, -0.05);
    funnel.rotation.x = -0.18;
    funnel.castShadow = true;
    group.add(hull, cabin, funnel);
  } else {
    const cupPoints = [
      new THREE.Vector2(0.001, 0.06),
      new THREE.Vector2(0.15, 0.06),
      new THREE.Vector2(0.065, 0.14),
      new THREE.Vector2(0.075, 0.22),
      new THREE.Vector2(0.19, 0.38),
      new THREE.Vector2(0.16, 0.4),
      new THREE.Vector2(0.11, 0.27),
      new THREE.Vector2(0.001, 0.25),
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPoints, 24), primaryMat);
    cup.castShadow = true;
    group.add(cup);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), goldMat);
      jewel.position.set(Math.cos(ang) * 0.175, 0.41, Math.sin(ang) * 0.175);
      group.add(jewel);
    }
  }

  const turnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.33, 24),
    new THREE.MeshBasicMaterial({
      color: '#FACC15',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  turnRing.rotation.x = -Math.PI / 2;
  turnRing.position.y = 0.015;
  turnRing.name = 'turnRing';
  group.add(turnRing);

  return group;
}

export function Monopoly3DView({ room, mySeatIndex, onAction, onRematch }: Props) {
  const st = room.gameState as MonopolyGameState;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedSpaceIdx, setSelectedSpaceIdx] = useState<number | null>(null);
  const [showMyProps, setShowMyProps] = useState(false);
  const [dismissedCardId, setDismissedCardId] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [cashDeltas, setCashDeltas] = useState<Record<number, { delta: number; key: number }>>({});

  const stateRef = useRef(st);
  stateRef.current = st;
  const mySeatRef = useRef(mySeatIndex);
  mySeatRef.current = mySeatIndex;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const prevRollRef = useRef(st.rollCount ?? 0);
  const prevActionRef = useRef(st.actionCount ?? 0);
  const prevWinnerRef = useRef<number | null>(st.winnerSeat);
  const prevCashRef = useRef<Record<number, number>>({});
  const tokenGroupsRef = useRef<Map<number, THREE.Group>>(new Map());
  const tokenMotionRef = useRef<
    Map<
      number,
      {
        currentSpace: number;
        queue: number[];
        segT: number;
        highArc: boolean;
        segDur: number;
      }
    >
  >(new Map());
  const prevHousesRef = useRef<Record<number, number>>({});
  const buildingSpawnRef = useRef<Map<number, number>>(new Map());
  const diceMeshesRef = useRef<[THREE.Mesh, THREE.Mesh] | null>(null);
  const diceRollCueRef = useRef<{ ring: THREE.Mesh; sprite: THREE.Sprite } | null>(null);
  const buildingsGroupRef = useRef<THREE.Group | null>(null);
  const buildableBeaconsRef = useRef<THREE.Group | null>(null);
  const ownerBarsRef = useRef<Map<number, THREE.Mesh>>(new Map());
  const selectHighlightRef = useRef<THREE.Mesh | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const diceSpinTimerRef = useRef(0);

  useEffect(() => {
    const curRoll = st.rollCount ?? 0;
    const curAction = st.actionCount ?? 0;

    if (curRoll < prevRollRef.current) prevRollRef.current = curRoll;
    if (curAction < prevActionRef.current) prevActionRef.current = curAction;

    if (curRoll > prevRollRef.current) {
      diceSpinTimerRef.current = 0.68;
      playDiceSfx();
      prevRollRef.current = curRoll;
      prevActionRef.current = curAction;
    } else if (curAction > prevActionRef.current) {
      if (
        st.turnPhase === 'DEBT_RESOLUTION' ||
        /mua|xây|PHÁ SẢN|nợ|Tù/i.test(st.lastActionText)
      ) {
        playCaptureSfx();
      } else {
        playMoveSfx();
      }
      prevActionRef.current = curAction;
    }

    if (prevWinnerRef.current === null && st.winnerSeat !== null) {
      if (st.winnerSeat === mySeatIndex) playWinSfx();
      else if (mySeatIndex >= 0) playLoseSfx();
    }
    prevWinnerRef.current = st.winnerSeat;
  }, [st.rollCount, st.actionCount, st.turnPhase, st.winnerSeat, st.lastActionText, mySeatIndex]);

  // Track cash deltas per player for floating +$ / -$ HUD pills
  useEffect(() => {
    const prev = prevCashRef.current;
    const updates: Record<number, { delta: number; key: number }> = {};
    const nowTs = Date.now();
    let hasChange = false;

    for (const p of st.players) {
      const oldVal = prev[p.seatIndex];
      if (oldVal !== undefined && oldVal !== p.cash) {
        updates[p.seatIndex] = { delta: p.cash - oldVal, key: nowTs + p.seatIndex };
        hasChange = true;
      }
      prev[p.seatIndex] = p.cash;
    }

    if (hasChange) {
      setCashDeltas((cur) => ({ ...cur, ...updates }));
      const timer = window.setTimeout(() => {
        setCashDeltas((cur) => {
          const next = { ...cur };
          for (const seatStr of Object.keys(updates)) {
            const seatNum = Number(seatStr);
            if (next[seatNum]?.key === updates[seatNum].key) {
              delete next[seatNum];
            }
          }
          return next;
        });
      }, 1550);
      return () => window.clearTimeout(timer);
    }
  }, [st.players]);

  useEffect(() => {
    if (st.lastCard && st.lastCard.id !== dismissedCardId) {
      setDismissedCardId(null);
    }
  }, [st.lastCard, dismissedCardId]);

  // Setup Three.js 3D Scene with direct 3D Dice Roll & Tile Click Raycasting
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
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#16243D');
    scene.fog = new THREE.Fog('#16243D', 34, 92);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      195
    );
    const defaultCamPos = new THREE.Vector3(0, 9.8, 16.2);
    const introStartPos = new THREE.Vector3(1.1, 11.4, 18.0);
    camera.position.copy(introStartPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.22;
    controls.minDistance = 7.5;
    controls.maxDistance = 20.0;
    controls.target.set(0, 0.2, -0.8);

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
      controls.target.set(0, 0.2, -0.8);
      controls.update();
    };

    // Three-point studio tabletop lighting
    scene.add(new THREE.HemisphereLight('#F8FAFC', '#1E293B', 1.15));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    keyLight.position.set(9, 17, 11);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 44;
    keyLight.shadow.camera.left = -10.5;
    keyLight.shadow.camera.right = 10.5;
    keyLight.shadow.camera.top = 10.5;
    keyLight.shadow.camera.bottom = -10.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.45);
    rimLight.position.set(-10, 9, -10);
    scene.add(rimLight);

    // Beveled Mahogany Table Frame
    const woodTex = createWoodTexture('#5A2E1A', '#2B1308', 2, 11);
    const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.48, metalness: 0.08 });

    // === VIETNAMESE HERITAGE & METROPOLIS PENTHOUSE DIORAMA (Đô Thị Di Sản Việt Nam) ===
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    sceneryGroup.add(createSkyDomeMesh('#0B152C', '#1D3557', '#C07A48', 88));

    const floorY = -2.55;
    sceneryGroup.add(
      createTableUnderframe({
        width: 12.6,
        depth: 12.6,
        topY: -0.56,
        floorY,
        mat: woodMat,
        style: 'four-leg',
      })
    );

    // Circular Luxury Honed Cream-Travertine Penthouse Terrace + Curb + 28 Brass Stanchions + Brass Rail
    const terraceR = 18.0;
    const railR = 17.6;
    const terraceFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(terraceR, terraceR + 0.65, 0.55, 48),
      new THREE.MeshStandardMaterial({
        map: createMarbleCheckerTexture('#DFD7C8', '#CFC5B3', '#C6993B', 6),
        roughness: 0.48,
        metalness: 0.08,
      })
    );
    terraceFloor.position.y = floorY - 0.275;
    terraceFloor.receiveShadow = true;
    sceneryGroup.add(terraceFloor);

    const curbMat = new THREE.MeshStandardMaterial({ color: '#B8AD9B', roughness: 0.65, metalness: 0.06 });
    const stoneCurb = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.16, 8, 48), curbMat);
    stoneCurb.rotation.x = Math.PI / 2;
    stoneCurb.scale.set(1, 1, 0.55);
    stoneCurb.position.y = floorY + 0.08;
    sceneryGroup.add(stoneCurb);

    const brassRailMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.28,
      metalness: 0.82,
    });
    const terraceRail = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.085, 8, 48), brassRailMat);
    terraceRail.rotation.x = Math.PI / 2;
    terraceRail.position.y = floorY + 0.78;
    sceneryGroup.add(terraceRail);

    const stanchionGeo = new THREE.CylinderGeometry(0.052, 0.064, 0.78, 8);
    const stanchionCapGeo = new THREE.SphereGeometry(0.075, 8, 8);
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const sx = Math.cos(ang) * railR;
      const sz = Math.sin(ang) * railR;
      const post = new THREE.Mesh(stanchionGeo, brassRailMat);
      post.position.set(sx, floorY + 0.39, sz);
      const cap = new THREE.Mesh(stanchionCapGeo, brassRailMat);
      cap.position.set(sx, floorY + 0.78, sz);
      sceneryGroup.add(post, cap);
    }

    // 4 Executive Leather Chairs around the Monopoly table
    for (const [cx, cz, ry] of [
      [0, 8.4, Math.PI],
      [0, -8.4, 0],
      [8.4, 0, -Math.PI / 2],
      [-8.4, 0, Math.PI / 2],
    ]) {
      const chair = createSeatProp('leather-chair', '#1E293B');
      chair.position.set(cx, floorY, cz);
      chair.rotation.y = ry;
      sceneryGroup.add(chair);
    }

    // Shimmering Saigon River & Halong Bay water plane surrounding the terrace
    const riverY = floorY - 0.65;
    const riverWater = new THREE.Mesh(
      new THREE.CylinderGeometry(58, 58, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: '#0B2E4E', roughness: 0.18, metalness: 0.45 })
    );
    riverWater.position.y = riverY - 0.15;
    sceneryGroup.add(riverWater);

    // Outer 360° Vietnamese Skyline & Landmarks Ring (r = 22.0..26.5, outside maxDistance = 20.0, crowning horizon on load!)
    const l81WinTex = createSkyscraperWindowTexture(6, 26, '#0C2340', '#FEF08A');
    const l81GlassMat = new THREE.MeshStandardMaterial({
      map: l81WinTex,
      emissiveMap: l81WinTex,
      emissive: '#93C5FD',
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.45,
    });
    const bitexcoWinTex = createSkyscraperWindowTexture(12, 22, '#0B2847', '#FDE68A');
    const bitexcoGlassMat = new THREE.MeshStandardMaterial({
      map: bitexcoWinTex,
      emissiveMap: bitexcoWinTex,
      emissive: '#7DD3FC',
      emissiveIntensity: 0.52,
      roughness: 0.18,
      metalness: 0.5,
    });
    const towerFacadeMats = [
      (() => {
        const tex = createSkyscraperWindowTexture(8, 18, '#0F1F38', '#FDE68A');
        return new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: '#FDE68A',
          emissiveIntensity: 0.42,
          roughness: 0.3,
          metalness: 0.38,
        });
      })(),
      (() => {
        const tex = createSkyscraperWindowTexture(7, 20, '#13263E', '#BAE6FD');
        return new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: '#7DD3FC',
          emissiveIntensity: 0.44,
          roughness: 0.28,
          metalness: 0.42,
        });
      })(),
      (() => {
        const tex = createSkyscraperWindowTexture(6, 16, '#18253A', '#FCD34D');
        return new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: '#FBBF24',
          emissiveIntensity: 0.38,
          roughness: 0.34,
          metalness: 0.35,
        });
      })(),
    ];
    const roofDarkMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.52, metalness: 0.35 });
    const spireMat = new THREE.MeshBasicMaterial({ color: '#E0F2FE' });
    const windowGoldMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });

    // 1) Landmark 81 Tiered Bundled Glass Spire (r = 24.1)
    const l81 = new THREE.Group();
    const l81Tubes: Array<[number, number, number]> = [
      [0, 0, 14.8],
      [-1.05, 0, 12.0],
      [1.05, 0, 11.4],
      [0, -1.05, 10.6],
      [0, 1.05, 9.8],
      [-1.05, 1.05, 8.2],
      [1.05, -1.05, 7.6],
      [-1.05, -1.05, 6.8],
      [1.05, 1.05, 6.4],
    ];
    for (const [tx, tz, th] of l81Tubes) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.04, th, 1.04), [
        l81GlassMat,
        l81GlassMat,
        roofDarkMat,
        roofDarkMat,
        l81GlassMat,
        l81GlassMat,
      ]);
      col.position.set(tx, th / 2, tz);
      const crownTrim = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 1.08), spireMat);
      crownTrim.position.set(tx, th + 0.04, tz);
      l81.add(col, crownTrim);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 3.4, 8), spireMat);
    spire.position.y = 16.5;
    const spireTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), windowGoldMat);
    spireTip.position.y = 18.2;
    l81.add(spire, spireTip);
    l81.position.set(-7.6, riverY, -22.8);
    sceneryGroup.add(l81);

    // 2) Bitexco Lotus Tower + Helipad Disc with painted "H" (r = 23.8)
    const bitexco = new THREE.Group();
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.72, 11.6, 18), [
      bitexcoGlassMat,
      roofDarkMat,
      roofDarkMat,
    ]);
    bBody.position.y = 5.8;
    const bCrown = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.08, 8, 18), spireMat);
    bCrown.rotation.x = Math.PI / 2;
    bCrown.position.y = 11.6;
    const helipadTopMat = new THREE.MeshStandardMaterial({
      map: createHelipadTexture(),
      roughness: 0.35,
      metalness: 0.25,
    });
    const helipad = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.18, 20), [
      brassRailMat,
      helipadTopMat,
      brassRailMat,
    ]);
    helipad.position.set(1.42, 8.6, 0);
    const helipadStrut = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.45), roofDarkMat);
    helipadStrut.position.set(0.95, 8.42, 0);
    bitexco.add(bBody, bCrown, helipad, helipadStrut);
    bitexco.position.set(8.4, riverY, -22.3);
    sceneryGroup.add(bitexco);

    // 3) Chợ Bến Thành Heritage Clock Tower with Clock-Face Dial & 3 Arched Portals (r = 23.4)
    const benThanh = new THREE.Group();
    const marketWallMat = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.7 });
    const marketRoofMat = new THREE.MeshStandardMaterial({ color: '#9A2E1B', roughness: 0.65 });
    const archDarkMat = new THREE.MeshStandardMaterial({ color: '#29170B', roughness: 0.8 });
    const marketHall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.5, 4.4), marketWallMat);
    marketHall.position.y = 1.75;
    const marketRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.62, 4.8), marketRoofMat);
    marketRoof.position.y = 3.75;
    const clockTower = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 6.2, 1.65),
      new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.62 })
    );
    clockTower.position.y = 3.1;
    const towerCap = new THREE.Mesh(new THREE.ConeGeometry(1.22, 1.05, 4), marketRoofMat);
    towerCap.rotation.y = Math.PI / 4;
    towerCap.position.y = 6.72;
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 20),
      new THREE.MeshBasicMaterial({ map: createClockFaceTexture() })
    );
    clockFace.position.set(-0.84, 4.95, 0);
    clockFace.rotation.y = -Math.PI / 2;
    // 3 grand arched entrance portals on the board-facing (-X) facade
    for (const az of [-1.25, 0, 1.25]) {
      const archRect = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.82), archDarkMat);
      archRect.position.set(-3.36, 0.68, az);
      const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.14, 14), archDarkMat);
      archTop.rotation.z = Math.PI / 2;
      archTop.position.set(-3.36, 1.35, az);
      benThanh.add(archRect, archTop);
    }
    benThanh.add(marketHall, marketRoof, clockTower, towerCap, clockFace);
    benThanh.position.set(23.1, riverY, -3.6);
    sceneryGroup.add(benThanh);

    // 4) Golden Cable-Stayed Bridge Span with Diagonal Golden Stay Cables (r = 23.4)
    const bridge = new THREE.Group();
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.45, 21.0), roofDarkMat);
    bridgeDeck.position.y = 3.2;
    const deckStrip = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 21.0), windowGoldMat);
    deckStrip.position.y = 3.44;
    bridge.add(bridgeDeck, deckStrip);

    const stayCableMat = new THREE.MeshStandardMaterial({
      color: '#FDE047',
      emissive: '#CA8A04',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.65,
    });
    const upVec = new THREE.Vector3(0, 1, 0);
    const addStayCable = (from: THREE.Vector3, to: THREE.Vector3) => {
      const dir = to.clone().sub(from);
      const len = dir.length();
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6), stayCableMat);
      cable.position.copy(from).addScaledVector(dir, 0.5);
      cable.quaternion.setFromUnitVectors(upVec, dir.normalize());
      bridge.add(cable);
    };

    for (const pz of [-5.2, 5.2]) {
      const pylon = new THREE.Mesh(new THREE.ConeGeometry(0.55, 9.6, 4), brassRailMat);
      pylon.position.set(0, 4.8, pz);
      bridge.add(pylon);
      // 4 pairs of diagonal golden stay cables fanning out on both sides of each pylon
      for (const sideDir of [-1, 1]) {
        for (let k = 1; k <= 4; k++) {
          const anchorTop = new THREE.Vector3(0, 6.2 + k * 0.72, pz);
          const anchorDeckL = new THREE.Vector3(-0.78, 3.4, pz + sideDir * (k * 1.25));
          const anchorDeckR = new THREE.Vector3(0.78, 3.4, pz + sideDir * (k * 1.25));
          addStayCable(anchorTop, anchorDeckL);
          addStayCable(anchorTop, anchorDeckR);
        }
      }
    }
    bridge.position.set(-23.2, riverY, -3.2);
    sceneryGroup.add(bridge);

    // 5) Halong Bay Limestone Karsts (r = 24.5) + 10 Illuminated Glass Skyline Towers (r = 24.0..26.5)
    const karstMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const lushMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78 });
    for (let i = 0; i < 6; i++) {
      const ang = Math.PI * 0.18 + (i / 5) * Math.PI * 0.64;
      const rx = Math.cos(ang) * 24.8;
      const rz = Math.sin(ang) * 24.8;
      const h = 3.8 + (i % 3) * 1.6;
      const islet = new THREE.Mesh(new THREE.ConeGeometry(2.4, h, 7), karstMat);
      islet.position.set(rx, riverY + h / 2, rz);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), lushMat);
      crown.scale.set(1.2, 0.55, 1.2);
      crown.position.set(rx, riverY + h * 0.82, rz);
      sceneryGroup.add(islet, crown);
    }

    const towerAngles = [-2.82, -2.56, -2.3, -1.78, -1.57, -1.36, -0.88, -0.64, -0.4, -0.18];
    for (let i = 0; i < towerAngles.length; i++) {
      const ang = towerAngles[i];
      const dist = 24.4 + (i % 2) * 2.0;
      const th = 5.6 + ((i * 7) % 5) * 1.55;
      const tw = 1.85 + (i % 3) * 0.45;
      const facadeMat = towerFacadeMats[i % towerFacadeMats.length];
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), [
        facadeMat,
        facadeMat,
        roofDarkMat,
        roofDarkMat,
        facadeMat,
        facadeMat,
      ]);
      tower.position.set(Math.cos(ang) * dist, riverY + th / 2, Math.sin(ang) * dist);
      tower.lookAt(0, riverY + th / 2, 0);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.84, 0.35, tw * 0.84), roofDarkMat);
      crown.position.set(tower.position.x, riverY + th + 0.18, tower.position.z);
      crown.rotation.copy(tower.rotation);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.72, 0.14, tw * 0.72), windowGoldMat);
      beacon.position.set(tower.position.x, riverY + th + 0.4, tower.position.z);
      beacon.rotation.copy(tower.rotation);
      sceneryGroup.add(tower, crown, beacon);
    }

    // 3 Upgraded Saigon River Cruise Boats with pointed bows & lit cabin windows
    const boatHullMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.38 });
    const boatTrimMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.45 });
    const boatDeckMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.45 });
    const boatHullShape = new THREE.Shape();
    boatHullShape.moveTo(0, 1.35);
    boatHullShape.quadraticCurveTo(0.46, 0.75, 0.42, -1.05);
    boatHullShape.lineTo(-0.42, -1.05);
    boatHullShape.quadraticCurveTo(-0.46, 0.75, 0, 1.35);
    const boatHullGeo = new THREE.ExtrudeGeometry(boatHullShape, {
      depth: 0.34,
      bevelEnabled: false,
    });
    boatHullGeo.rotateX(Math.PI / 2);

    const boats: Array<{ grp: THREE.Group; radius: number; speed: number; offset: number }> = [];
    for (let i = 0; i < 3; i++) {
      const bGrp = new THREE.Group();
      const hull = new THREE.Mesh(boatHullGeo, boatHullMat);
      hull.position.y = 0.34;
      const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 1.32), boatDeckMat);
      cabinBody.position.set(0, 0.5, -0.1);
      const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 1.15), boatTrimMat);
      cabinRoof.position.set(0, 0.7, -0.12);
      // Warm lit cabin window strips along both sides & front bridge
      const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 1.12), windowGoldMat);
      sideWindows.position.set(0, 0.52, -0.1);
      const bowWindow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.06), windowGoldMat);
      bowWindow.position.set(0, 0.54, 0.56);
      bGrp.add(hull, cabinBody, cabinRoof, sideWindows, bowWindow);
      sceneryGroup.add(bGrp);
      boats.push({ grp: bGrp, radius: 19.9 + i * 1.15, speed: 0.085 + i * 0.022, offset: i * 2.1 });
    }
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.48, 13.2), woodMat);
    tableBase.position.y = -0.32;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    for (const [rx, rz, w, d] of [
      [0, 6.14, 12.68, 0.42],
      [0, -6.14, 12.68, 0.42],
      [6.14, 0, 0.42, 12.68],
      [-6.14, 0, 0.42, 12.68],
    ]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), woodMat);
      rail.position.set(rx, 0.01, rz);
      rail.castShadow = true;
      rail.receiveShadow = true;
      scene.add(rail);
    }

    // Center Green Baize Felt
    const feltTex = createFeltTexture('#14532D', '#0A3622', 3);
    const feltCenter = new THREE.Mesh(
      new THREE.BoxGeometry(INNER_HALF * 2, 0.14, INNER_HALF * 2),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.88 })
    );
    feltCenter.position.y = -0.01;
    feltCenter.receiveShadow = true;
    scene.add(feltCenter);

    // Center Embossed Gold-Trimmed Logo Plaque
    const logoTex = createCenterLogoTexture();
    const logoPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(5.1, 1.7),
      new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.42, transparent: true })
    );
    logoPlaque.rotation.x = -Math.PI / 2;
    logoPlaque.rotation.z = Math.PI / 4;
    logoPlaque.position.set(0, 0.065, 0);
    logoPlaque.receiveShadow = true;
    scene.add(logoPlaque);

    // Diagonal 3D Chance & Community Chest Card Stacks
    const goldFrameMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.35, metalness: 0.5 });
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.65 });

    const buildCardDeck = (
      x: number,
      z: number,
      title: string,
      subtitle: string,
      bgHex: string,
      accentHex: string,
      symbol: string
    ) => {
      const deckGroup = new THREE.Group();
      deckGroup.position.set(x, 0.06, z);
      deckGroup.rotation.y = Math.PI / 4;

      const tray = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.04, 1.38), goldFrameMat);
      tray.position.y = 0.02;
      tray.receiveShadow = true;
      deckGroup.add(tray);

      const topTex = createDeckCardTexture(title, subtitle, bgHex, accentHex, symbol);
      const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.42 });
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 1.22), [
        cardEdgeMat,
        cardEdgeMat,
        topMat,
        cardEdgeMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);
      stack.position.y = 0.13;
      stack.castShadow = true;
      stack.receiveShadow = true;
      deckGroup.add(stack);
      scene.add(deckGroup);
    };

    buildCardDeck(-2.3, -2.3, 'CƠ HỘI', 'RÚT THẺ NGẪU NHIÊN', '#EA580C', '#FDE047', '?');
    buildCardDeck(2.3, 2.3, 'KHÍ VẬN', 'QUỸ CỘNG ĐỒNG', '#0284C7', '#BAE6FD', '★');

    // 40 Flush Board Spaces
    const clickableTiles: THREE.Mesh[] = [];
    const tileSideMat = new THREE.MeshStandardMaterial({ color: '#E2DDD1', roughness: 0.65 });
    ownerBarsRef.current.clear();

    for (const sp of MONOPOLY_SPACES) {
      const pos = getSpaceBoardPosition(sp.index);
      let topTex: THREE.CanvasTexture;
      if (sp.index === 0) topTex = createCornerTileTexture('GO');
      else if (sp.index === 10) topTex = createCornerTileTexture('JAIL');
      else if (sp.index === 20) topTex = createCornerTileTexture('FREE_PARKING');
      else if (sp.index === 30) topTex = createCornerTileTexture('GO_TO_JAIL');
      else {
        const bandColor = sp.group ? GROUP_HEX[sp.group] : undefined;
        const sub = sp.price ? `$${sp.price}` : sp.taxAmount ? `-$${sp.taxAmount}` : '';
        topTex = createTextTileTexture(sp.name, sub, bandColor, { icon: getSpaceIcon(sp) });
      }

      const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.52 });
      const tileGeo = pos.isCorner
        ? new THREE.BoxGeometry(CORNER_SIZE, TILE_H, CORNER_SIZE)
        : new THREE.BoxGeometry(TILE_W, TILE_H, TILE_D);

      const tile = new THREE.Mesh(tileGeo, [
        tileSideMat,
        tileSideMat,
        topMat,
        tileSideMat,
        tileSideMat,
        tileSideMat,
      ]);
      tile.position.set(pos.x, 0, pos.z);
      tile.rotation.y = pos.rotY;
      tile.receiveShadow = true;
      tile.userData = { spaceIndex: sp.index };
      scene.add(tile);
      clickableTiles.push(tile);

      if (sp.price) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(TILE_W * 0.84, 0.04, 0.1),
          new THREE.MeshStandardMaterial({
            color: '#FFFFFF',
            roughness: 0.3,
            transparent: true,
            opacity: 0.96,
          })
        );
        const worldBarPos = tileLocalToWorld(pos, 0, TILE_D / 2 - 0.07);
        bar.position.set(worldBarPos.x, TILE_H / 2 + 0.02, worldBarPos.z);
        bar.rotation.y = pos.rotY;
        bar.visible = false;
        scene.add(bar);
        ownerBarsRef.current.set(sp.index, bar);
      }
    }

    // 3D Steel Jail Cell Bars on Corner #10
    const jailGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.82 });
    const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10);
    const cellMinX = -5.42;
    const cellMaxX = -4.36;
    const cellMinZ = 4.36;
    const cellMaxZ = 5.42;
    const barBaseY = TILE_H / 2 + 0.22;

    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const bWest = new THREE.Mesh(barGeo, steelMat);
      bWest.position.set(cellMinX, barBaseY, cellMinZ + t * (cellMaxZ - cellMinZ));
      bWest.castShadow = true;
      jailGroup.add(bWest);
      if (i > 0) {
        const bSouth = new THREE.Mesh(barGeo, steelMat);
        bSouth.position.set(cellMinX + t * (cellMaxX - cellMinX), barBaseY, cellMaxZ);
        bSouth.castShadow = true;
        jailGroup.add(bSouth);
      }
    }
    const railWest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, cellMaxZ - cellMinZ + 0.04), steelMat);
    railWest.position.set(cellMinX, TILE_H / 2 + 0.44, (cellMinZ + cellMaxZ) / 2);
    const railSouth = new THREE.Mesh(new THREE.BoxGeometry(cellMaxX - cellMinX + 0.04, 0.04, 0.04), steelMat);
    railSouth.position.set((cellMinX + cellMaxX) / 2, TILE_H / 2 + 0.44, cellMaxZ);
    jailGroup.add(railWest, railSouth);
    scene.add(jailGroup);

    // Inspected space selection outline
    const selHighlight = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_W + 0.04, 0.025, TILE_D + 0.04),
      new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: 0.35 })
    );
    selHighlight.visible = false;
    scene.add(selHighlight);
    selectHighlightRef.current = selHighlight;

    // Clickable 3D Beveled Resin Dice Pair flush on +0.06 felt (size = 0.68 -> center y = 0.40)
    const diceMats = createDieMaterials();
    const d1Mesh = createBeveledDieMesh(0.68, diceMats);
    d1Mesh.position.set(-2.15, 0.4, 2.05);
    d1Mesh.userData = { rollDice: true };
    const d2Mesh = createBeveledDieMesh(0.68, diceMats);
    d2Mesh.position.set(-1.15, 0.4, 2.55);
    d2Mesh.userData = { rollDice: true };
    scene.add(d1Mesh, d2Mesh);
    diceMeshesRef.current = [d1Mesh, d2Mesh];

    const diceHitPad = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 1.0, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    diceHitPad.position.set(-1.65, 0.5, 2.3);
    diceHitPad.userData = { rollDice: true };
    scene.add(diceHitPad);

    const diceRollRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.28, 36),
      new THREE.MeshBasicMaterial({
        color: '#FACC15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      })
    );
    diceRollRing.rotation.x = -Math.PI / 2;
    diceRollRing.position.set(-1.65, 0.075, 2.3);
    scene.add(diceRollRing);

    const rollPromptTex = createBadgeTexture('BẤM XÚC XẮC', '#DC2626', '#FFFFFF');
    const rollPromptSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: rollPromptTex, transparent: true })
    );
    rollPromptSprite.scale.set(2.2, 0.72, 1);
    rollPromptSprite.position.set(-1.65, 1.42, 2.3);
    rollPromptSprite.userData = { rollDice: true };
    rollPromptSprite.visible = false;
    scene.add(rollPromptSprite);
    diceRollCueRef.current = { ring: diceRollRing, sprite: rollPromptSprite };

    const diceClickTargets: THREE.Object3D[] = [d1Mesh, d2Mesh, diceHitPad, rollPromptSprite];

    // Buildings & Buildable Upgrade Markers groups
    const buildingsGroup = new THREE.Group();
    scene.add(buildingsGroup);
    buildingsGroupRef.current = buildingsGroup;

    const buildableGroup = new THREE.Group();
    scene.add(buildableGroup);
    buildableBeaconsRef.current = buildableGroup;

    // 4 Sculpted Player Tokens + Step-by-Step Perimeter Hop Queue
    tokenGroupsRef.current.clear();
    tokenMotionRef.current.clear();
    for (const p of stateRef.current.players) {
      const token = createMonopolyToken(p.seatIndex, p.color);
      const startPos = getSpaceBoardPosition(p.position);
      token.position.set(startPos.x, TILE_H / 2, startPos.z);
      scene.add(token);
      tokenGroupsRef.current.set(p.seatIndex, token);
      tokenMotionRef.current.set(p.seatIndex, {
        currentSpace: p.position,
        queue: [],
        segT: 0,
        highArc: false,
        segDur: 0.11,
      });
    }

    // Raycaster: prioritize 3D Dice roll during PRE_ROLL, then 3D Board Tiles (< 6px drag guard)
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

      const cur = stateRef.current;
      const canRollNow =
        cur.currentSeat === mySeatRef.current && cur.turnPhase === 'PRE_ROLL';

      if (canRollNow) {
        const diceHits = raycaster.intersectObjects(diceClickTargets, false);
        if (diceHits.length > 0) {
          void onActionRef.current({ type: 'ROLL_DICE' });
          return;
        }
      }

      const tileHits = raycaster.intersectObjects(clickableTiles, false);
      if (tileHits.length > 0) {
        const idx = tileHits[0].object.userData.spaceIndex as number;
        setSelectedSpaceIdx((prev) => (prev === idx ? null : idx));
        setShowMyProps(false);
      } else {
        setSelectedSpaceIdx(null);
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
        cur.currentSeat === mySeatRef.current && cur.turnPhase === 'PRE_ROLL';

      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 650);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartPos, defaultCamPos, ease);
        if (t >= 1) introActive = false;
      }

      // Pulse 3D Roll Dice Prompt directly over the 3D dice when it's your turn to roll
      if (diceRollCueRef.current) {
        const { ring, sprite } = diceRollCueRef.current;
        sprite.visible = canRollNow;
        if (canRollNow) {
          const pulse = 0.55 + 0.4 * Math.sin(now * 0.007);
          (ring.material as THREE.MeshBasicMaterial).opacity = pulse;
          ring.scale.setScalar(0.96 + 0.06 * Math.sin(now * 0.007));
          sprite.position.y = 1.42 + Math.sin(now * 0.005) * 0.1;
        } else {
          (ring.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }

      // Elastic spring pop-up for newly built 3D Green Houses & Red Hotels
      if (buildingsGroupRef.current && buildingSpawnRef.current.size > 0) {
        buildingsGroupRef.current.children.forEach((child) => {
          const spaceIdx = child.userData.spaceIndex as number | undefined;
          if (spaceIdx === undefined) return;
          const startedAt = buildingSpawnRef.current.get(spaceIdx);
          if (startedAt === undefined) return;
          const rawT = Math.min(1, Math.max(0, (now - startedAt) / 380));
          const c1 = 2.0;
          const c3 = c1 + 1;
          const sc =
            rawT >= 1 ? 1 : Math.max(0.05, 1 + c3 * Math.pow(rawT - 1, 3) + c1 * Math.pow(rawT - 1, 2));
          child.scale.setScalar(sc);
        });
        buildingSpawnRef.current.forEach((startedAt, spaceIdx) => {
          if (now - startedAt >= 420) buildingSpawnRef.current.delete(spaceIdx);
        });
      }

      // Gently bob buildable 3D emerald upgrade beacons
      if (buildableBeaconsRef.current) {
        buildableBeaconsRef.current.children.forEach((child, i) => {
          child.position.y = 0.58 + Math.sin(now * 0.006 + i) * 0.08;
          child.rotation.y += dt * 1.8;
        });
      }

      const getTokenSpaceXY = (
        spaceIdx: number,
        idx: number,
        totalPlayers: number,
        inJail: boolean
      ) => {
        const base = getSpaceBoardPosition(spaceIdx);
        const angle = (idx / Math.max(1, totalPlayers)) * Math.PI * 2 + Math.PI / 4;
        if (spaceIdx === 10) {
          if (inJail) {
            return { x: -4.88 + Math.cos(angle) * 0.2, z: 4.88 + Math.sin(angle) * 0.2 };
          }
          const visitorSpots: [number, number][] = [
            [-5.66, 5.66],
            [-5.66, 5.15],
            [-5.15, 5.66],
            [-5.66, 4.68],
          ];
          const spot = visitorSpots[idx % visitorSpots.length];
          return { x: spot[0], z: spot[1] };
        }
        if (base.isCorner) {
          return { x: base.x + Math.cos(angle) * 0.34, z: base.z + Math.sin(angle) * 0.34 };
        }
        const spreadX = (idx - (totalPlayers - 1) / 2) * 0.22;
        const spreadZ = 0.22 + (idx % 2 === 0 ? -0.14 : 0.14);
        const worldPt = tileLocalToWorld(base, spreadX, spreadZ);
        return { x: worldPt.x, z: worldPt.z };
      };

      // Step-by-step perimeter corner hopping for player tokens
      cur.players.forEach((p, idx) => {
        const token = tokenGroupsRef.current.get(p.seatIndex);
        if (!token) return;
        token.visible = !p.bankrupt;

        let motion = tokenMotionRef.current.get(p.seatIndex);
        if (!motion) {
          motion = { currentSpace: p.position, queue: [], segT: 0, highArc: false, segDur: 0.11 };
          tokenMotionRef.current.set(p.seatIndex, motion);
        }

        const lastQueued =
          motion.queue.length > 0 ? motion.queue[motion.queue.length - 1] : motion.currentSpace;
        if (p.position !== lastQueued) {
          const backSteps = (lastQueued - p.position + 40) % 40;
          const fwd = (p.position - lastQueued + 40) % 40;
          if (p.inJail) {
            motion.queue = [p.position];
            motion.segT = 0;
            motion.highArc = true;
            motion.segDur = 0.48;
          } else if (backSteps >= 1 && backSteps <= 4) {
            for (let step = 1; step <= backSteps; step++) {
              motion.queue.push((lastQueued - step + 40) % 40);
            }
            motion.highArc = false;
            motion.segDur = 0.11;
          } else if (fwd > 0) {
            for (let step = 1; step <= fwd; step++) {
              motion.queue.push((lastQueued + step) % 40);
            }
            motion.highArc = false;
            motion.segDur = fwd > 14 ? 0.055 : 0.11;
          }
        }

        const isCurrent = cur.currentSeat === p.seatIndex && cur.turnPhase !== 'GAME_OVER';
        if (motion.queue.length > 0) {
          const nextSpace = motion.queue[0];
          const isFinal = motion.queue.length === 1;
          const fromXY = getTokenSpaceXY(
            motion.currentSpace,
            idx,
            cur.players.length,
            p.inJail && motion.currentSpace === 10
          );
          const toXY = getTokenSpaceXY(
            nextSpace,
            idx,
            cur.players.length,
            isFinal ? p.inJail : false
          );
          const segDur = motion.highArc ? 0.48 : motion.segDur;
          motion.segT += dt / segDur;
          const t = Math.min(1, motion.segT);
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const hopH = motion.highArc ? 1.35 : 0.36;

          token.position.x = fromXY.x + (toXY.x - fromXY.x) * ease;
          token.position.z = fromXY.z + (toXY.z - fromXY.z) * ease;
          token.position.y = TILE_H / 2 + Math.sin(t * Math.PI) * hopH;

          const dx = toXY.x - fromXY.x;
          const dz = toXY.z - fromXY.z;
          if (Math.hypot(dx, dz) > 0.05) {
            const desiredRot = Math.atan2(dx, dz);
            let diff = desiredRot - token.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            token.rotation.y += diff * 0.28;
          }

          if (motion.segT >= 1) {
            motion.currentSpace = nextSpace;
            motion.queue.shift();
            motion.segT = 0;
            if (motion.queue.length === 0) motion.highArc = false;
          }
        } else {
          const restXY = getTokenSpaceXY(p.position, idx, cur.players.length, p.inJail);
          token.position.x += (restXY.x - token.position.x) * 0.2;
          token.position.z += (restXY.z - token.position.z) * 0.2;
          const targetY = isCurrent
            ? TILE_H / 2 + 0.04 + Math.abs(Math.sin(now * 0.005)) * 0.07
            : TILE_H / 2;
          token.position.y += (targetY - token.position.y) * 0.2;
        }

        const ring = token.getObjectByName('turnRing') as THREE.Mesh | undefined;
        if (ring) {
          (ring.material as THREE.MeshBasicMaterial).opacity = isCurrent
            ? 0.65 + 0.3 * Math.sin(now * 0.007)
            : 0;
        }
      });

      // Multi-bounce tumbling 3D beveled dice physics
      if (diceMeshesRef.current) {
        const [m1, m2] = diceMeshesRef.current;
        if (diceSpinTimerRef.current > 0) {
          diceSpinTimerRef.current = Math.max(0, diceSpinTimerRef.current - dt);
          const progress = 1 - diceSpinTimerRef.current / 0.68;
          const decay = Math.max(0, 1 - progress);
          const bounce1 = Math.abs(Math.sin(progress * Math.PI * 2)) * decay * 1.05;
          const bounce2 = Math.abs(Math.sin(progress * Math.PI * 2 + 0.35)) * decay * 0.92;
          m1.position.set(
            -2.15 + Math.sin(progress * Math.PI * 3) * 0.22 * decay,
            0.4 + bounce1,
            2.05 + Math.cos(progress * Math.PI * 2) * 0.16 * decay
          );
          m2.position.set(
            -1.15 - Math.cos(progress * Math.PI * 3) * 0.22 * decay,
            0.4 + bounce2,
            2.55 - Math.sin(progress * Math.PI * 2) * 0.16 * decay
          );
          m1.rotation.x += dt * 18;
          m1.rotation.y += dt * 14;
          m2.rotation.x += dt * 16;
          m2.rotation.z += dt * 15;
        } else {
          m1.position.x += (-2.15 - m1.position.x) * 0.22;
          m1.position.y += (0.4 - m1.position.y) * 0.22;
          m1.position.z += (2.05 - m1.position.z) * 0.22;
          m2.position.x += (-1.15 - m2.position.x) * 0.22;
          m2.position.y += (0.4 - m2.position.y) * 0.22;
          m2.position.z += (2.55 - m2.position.z) * 0.22;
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

      // Animate gliding river cruise boats around the penthouse bay
      const tSec = now * 0.001;
      for (const b of boats) {
        const a = tSec * b.speed + b.offset;
        b.grp.position.set(Math.cos(a) * b.radius, riverY + 0.06, Math.sin(a) * b.radius);
        b.grp.rotation.y = -a;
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
      tokenMotionRef.current.clear();
      buildingSpawnRef.current.clear();
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, []);

  // Sync inspected tile highlight
  useEffect(() => {
    const mesh = selectHighlightRef.current;
    if (!mesh) return;
    if (selectedSpaceIdx === null) {
      mesh.visible = false;
      return;
    }
    const pos = getSpaceBoardPosition(selectedSpaceIdx);
    mesh.visible = true;
    mesh.position.set(pos.x, TILE_H / 2 + 0.015, pos.z);
    mesh.rotation.y = pos.rotY;
    mesh.scale.set(pos.isCorner ? CORNER_SIZE / TILE_W : 1, 1, 1);
  }, [selectedSpaceIdx]);

  // Sync ownership bars, 3D houses/hotels & 3D buildable emerald beacons
  useEffect(() => {
    for (const [idxStr, prop] of Object.entries(st.properties)) {
      const idx = Number(idxStr);
      const bar = ownerBarsRef.current.get(idx);
      if (bar) {
        const mat = bar.material as THREE.MeshStandardMaterial;
        if (prop.ownerSeat !== null) {
          const owner = st.players.find((p) => p.seatIndex === prop.ownerSeat);
          mat.color.set(owner?.color ?? '#FFFFFF');
          mat.opacity = prop.mortgaged ? 0.35 : 0.96;
          bar.visible = true;
        } else {
          bar.visible = false;
        }
      }
    }

    const group = buildingsGroupRef.current;
    if (group) {
      while (group.children.length > 0) {
        const child = group.children.pop()!;
        disposeSceneResources(child);
        group.remove(child);
      }

      const nowTs = performance.now();
      for (const [idxStr, prop] of Object.entries(st.properties)) {
        const idx = Number(idxStr);
        const prevH = prevHousesRef.current[idx] ?? 0;
        if (prop.houses > prevH) {
          buildingSpawnRef.current.set(idx, nowTs);
        }
        prevHousesRef.current[idx] = prop.houses;

        if (prop.houses <= 0) continue;
        const pos = getSpaceBoardPosition(idx);
        const bandLocalZ = -0.58;
        const isPopping = buildingSpawnRef.current.has(idx);

        if (prop.houses === 5) {
          const hotel = createMonopolyHotelMesh();
          const wp = tileLocalToWorld(pos, 0, bandLocalZ);
          hotel.position.set(wp.x, TILE_H / 2, wp.z);
          hotel.rotation.y = pos.rotY;
          hotel.userData = { spaceIndex: idx };
          if (isPopping) hotel.scale.setScalar(0.05);
          group.add(hotel);
        } else {
          for (let h = 0; h < prop.houses; h++) {
            const house = createMonopolyHouseMesh();
            const localX = (h - (prop.houses - 1) / 2) * 0.215;
            const wp = tileLocalToWorld(pos, localX, bandLocalZ);
            house.position.set(wp.x, TILE_H / 2, wp.z);
            house.rotation.y = pos.rotY;
            house.userData = { spaceIndex: idx };
            if (isPopping) house.scale.setScalar(0.05);
            group.add(house);
          }
        }
      }
    }

    // 3D buildable emerald beacons above properties the active player can upgrade right now
    const beacons = buildableBeaconsRef.current;
    if (beacons) {
      while (beacons.children.length > 0) {
        const c = beacons.children.pop()!;
        disposeSceneResources(c);
        beacons.remove(c);
      }
      if (st.currentSeat === mySeatIndex && st.turnPhase !== 'GAME_OVER') {
        const beaconGeo = new THREE.OctahedronGeometry(0.11, 0);
        const beaconMat = new THREE.MeshStandardMaterial({
          color: '#10B981',
          emissive: '#059669',
          emissiveIntensity: 1.2,
          roughness: 0.2,
        });
        for (const sp of MONOPOLY_SPACES) {
          if (canBuildHouseOn(st, mySeatIndex, sp.index)) {
            const pos = getSpaceBoardPosition(sp.index);
            const wp = tileLocalToWorld(pos, 0, -0.58);
            const diamond = new THREE.Mesh(beaconGeo, beaconMat);
            diamond.position.set(wp.x, 0.58, wp.z);
            beacons.add(diamond);
          }
        }
      }
    }
  }, [mySeatIndex, st]);

  const myPlayer = st.players.find((p) => p.seatIndex === mySeatIndex);
  const currentPlayer = st.players.find((p) => p.seatIndex === st.currentSeat);
  const isMyTurn = st.currentSeat === mySeatIndex && st.turnPhase !== 'GAME_OVER';
  const currentSpace = currentPlayer ? MONOPOLY_SPACES[currentPlayer.position] : MONOPOLY_SPACES[0];
  const inspectedSpace = selectedSpaceIdx !== null ? MONOPOLY_SPACES[selectedSpaceIdx] : null;
  const inspectedProp = selectedSpaceIdx !== null ? st.properties[selectedSpaceIdx] : null;
  const myOwnedSpaces = MONOPOLY_SPACES.filter(
    (s) => st.properties[s.index]?.ownerSeat === mySeatIndex
  );

  const canBuildInspected =
    inspectedSpace !== null && isMyTurn && canBuildHouseOn(st, mySeatIndex, inspectedSpace.index);
  const canSellInspected =
    inspectedSpace !== null && isMyTurn && canSellHouseOn(st, mySeatIndex, inspectedSpace.index);
  const isMyInspectedProp = inspectedProp?.ownerSeat === mySeatIndex;

  return (
    <div className="relative h-[470px] sm:h-[620px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl">
      {/* Full-Screen Interactive 3D Viewport */}
      {webglError ? (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-white">
          Trình duyệt không hỗ trợ WebGL 3D.
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" aria-label="Bàn cờ Tỷ Phú 3D" />
      )}

      {/* TOP-LEFT IN-SCREEN HUD: Player Wallets Chips + Quick Portfolio Toggle */}
      <div className="pointer-events-none absolute left-2.5 right-24 top-2.5 sm:left-3 sm:right-40 sm:top-3 flex flex-wrap items-center gap-1.5">
        {st.players.map((p) => {
          const isTurn = st.currentSeat === p.seatIndex && st.turnPhase !== 'GAME_OVER';
          const isMe = p.seatIndex === mySeatIndex;
          const ownedCount = Object.values(st.properties).filter(
            (pr) => pr.ownerSeat === p.seatIndex
          ).length;
          const deltaInfo = cashDeltas[p.seatIndex];
          return (
            <div key={p.seatIndex} className="relative pointer-events-auto">
              <button
                type="button"
                onClick={() => {
                  if (isMe) {
                    setShowMyProps((v) => !v);
                    setSelectedSpaceIdx(null);
                  }
                }}
                title={isMe ? 'Bấm để mở danh sách đất của bạn' : p.name}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-[11px] backdrop-blur-md transition-all ${
                  p.bankrupt
                    ? 'border-red-900/60 bg-black/50 text-neutral-400 line-through opacity-60'
                    : isTurn
                    ? 'border-[#DC2626] bg-[#DC2626]/90 text-white shadow-md'
                    : 'border-white/15 bg-black/65 text-white hover:border-white/35'
                } ${isMe ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-white/50"
                  style={{ backgroundColor: p.color }}
                />
                <span className="font-bold max-w-[72px] sm:max-w-[100px] truncate">{p.name}</span>
                <span className="font-mono-code font-extrabold text-amber-300">${p.cash}</span>
                {ownedCount > 0 && (
                  <span className="hidden sm:inline text-[10px] opacity-80">· {ownedCount}</span>
                )}
                {p.inJail && (
                  <span className="rounded bg-amber-500/30 px-1 text-[9px] font-bold text-amber-200">
                    Tù
                  </span>
                )}
              </button>
              {deltaInfo && (
                <span
                  key={deltaInfo.key}
                  className={`pointer-events-none absolute -bottom-5 right-1 z-20 rounded-full px-1.5 py-0.5 font-mono-code text-[10px] font-extrabold shadow-md animate-fg-delta ${
                    deltaInfo.delta > 0
                      ? 'bg-emerald-500 text-white'
                      : 'bg-[#DC2626] text-white'
                  }`}
                >
                  {deltaInfo.delta > 0 ? `+$${deltaInfo.delta}` : `-$${Math.abs(deltaInfo.delta)}`}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* TOP-RIGHT IN-SCREEN HUD: Dice Chip + Portfolio Shortcut + Camera Reset */}
      <div className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 flex items-center gap-1.5">
        <span className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono-code text-xs font-bold text-white backdrop-blur-md">
          <Dices className="h-3.5 w-3.5 text-amber-400" />
          {st.dice[0]}+{st.dice[1]}
        </span>
        {myOwnedSpaces.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowMyProps((v) => !v);
              setSelectedSpaceIdx(null);
            }}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md cursor-pointer ${
              showMyProps
                ? 'border-[#DC2626] bg-[#DC2626] text-white'
                : 'border-white/15 bg-black/70 text-white hover:bg-black/85'
            }`}
            aria-label="Quản lý đất của bạn"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Đất ({myOwnedSpaces.length})</span>
            <span className="sm:hidden">{myOwnedSpaces.length}</span>
          </button>
        )}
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

      {/* LAST CHANCE / CHEST CARD TOAST INSIDE SCREEN */}
      {st.lastCard && st.lastCard.id !== dismissedCardId && !inspectedSpace && !showMyProps && (
        <div
          key={st.lastCard.id}
          className="absolute left-2.5 top-14 sm:left-3 sm:top-14 max-w-[260px] sm:max-w-xs rounded-xl border-2 border-[#DC2626] bg-white/95 p-2.5 shadow-xl animate-fg-scale-in"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{st.lastCard.deck === 'CHANCE' ? 'Cơ Hội' : 'Khí Vận'}: {st.lastCard.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedCardId(st.lastCard!.id)}
              aria-label="Đóng thẻ"
              className="text-neutral-400 hover:text-neutral-800 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-[11px] text-[#0f172a] leading-snug">{st.lastCard.description}</p>
        </div>
      )}

      {/* FLOATING IN-SCREEN DEED & DIRECT BUILD POPOVER (when clicking any 3D tile) */}
      {inspectedSpace && (
        <div
          key={inspectedSpace.index}
          className="absolute left-2.5 bottom-16 sm:left-3 sm:bottom-16 z-20 w-[calc(100%-20px)] max-w-[300px] rounded-2xl border border-white/20 bg-white/95 p-3 text-[#0f172a] shadow-2xl backdrop-blur-md animate-fg-scale-in"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {inspectedSpace.group && (
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: GROUP_HEX[inspectedSpace.group] }}
                />
              )}
              <span className="text-xs font-extrabold truncate">
                #{inspectedSpace.index} · {inspectedSpace.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSpaceIdx(null)}
              aria-label="Đóng thông tin ô đất"
              className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {inspectedSpace.price ? (
            <div className="mt-2 flex flex-col gap-1 text-[11px] text-[#475569]">
              <div className="flex items-center justify-between">
                <span>
                  Giá: <strong className="text-[#0f172a]">${inspectedSpace.price}</strong>
                  {inspectedSpace.houseCost ? ` · Nhà $${inspectedSpace.houseCost}` : ''}
                </span>
                <strong className="text-[#DC2626]">
                  {inspectedProp?.ownerSeat !== null && inspectedProp?.ownerSeat !== undefined
                    ? st.players.find((p) => p.seatIndex === inspectedProp.ownerSeat)?.name
                    : 'Đất trống'}
                </strong>
              </div>
              {inspectedSpace.rents && (
                <div className="font-mono-code text-[10px] text-[#475569]">
                  Thuê: ${inspectedSpace.rents.join(' / $')}
                </div>
              )}
              {inspectedProp && inspectedProp.ownerSeat !== null && (
                <div className="text-[11px] font-semibold text-[#0f172a]">
                  {inspectedProp.mortgaged
                    ? 'Đang thế chấp'
                    : inspectedProp.houses === 5
                    ? '1 Khách Sạn Đỏ'
                    : inspectedProp.houses > 0
                    ? `${inspectedProp.houses} Nhà Xanh`
                    : 'Chưa xây nhà'}
                </div>
              )}

              {/* Direct In-Tile Property Management Actions */}
              {isMyTurn && isMyInspectedProp && inspectedProp && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-neutral-200">
                  {canBuildInspected && (
                    <Button
                      size="sm"
                      variant="primary"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => onAction({ type: 'BUILD_HOUSE', spaceIndex: inspectedSpace.index })}
                    >
                      <Home className="h-3 w-3" />
                      {inspectedProp.houses === 4 ? 'Xây Khách sạn' : 'Xây Nhà'}
                    </Button>
                  )}
                  {canSellInspected && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => onAction({ type: 'SELL_HOUSE', spaceIndex: inspectedSpace.index })}
                    >
                      Bán Nhà
                    </Button>
                  )}
                  {!inspectedProp.mortgaged && inspectedProp.houses === 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => onAction({ type: 'MORTGAGE', spaceIndex: inspectedSpace.index })}
                    >
                      Thế chấp
                    </Button>
                  )}
                  {inspectedProp.mortgaged && (
                    <Button
                      size="sm"
                      variant="accent"
                      className="h-8 px-2.5 text-[11px]"
                      onClick={() => onAction({ type: 'UNMORTGAGE', spaceIndex: inspectedSpace.index })}
                    >
                      Chuộc lại
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-1.5 text-[11px] text-[#475569]">Ô chức năng đặc biệt trên bàn cờ.</p>
          )}
        </div>
      )}

      {/* IN-SCREEN MY PROPERTIES QUICK DRAWER */}
      {showMyProps && (
        <div className="absolute right-2.5 top-14 sm:right-3 sm:top-14 z-20 w-[calc(100%-20px)] max-w-[310px] rounded-2xl border border-white/20 bg-white/95 p-3 text-[#0f172a] shadow-2xl backdrop-blur-md animate-fg-scale-in">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200">
            <span className="text-xs font-extrabold flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#DC2626]" />
              Tài sản của bạn ({myOwnedSpaces.length})
            </span>
            <button
              type="button"
              onClick={() => setShowMyProps(false)}
              aria-label="Đóng danh sách đất"
              className="rounded-lg p-1 text-neutral-500 hover:bg-neutral-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 max-h-[210px] overflow-y-auto flex flex-col gap-1.5">
            {myOwnedSpaces.length === 0 ? (
              <p className="text-xs text-[#64748b]">Chưa sở hữu ô đất nào.</p>
            ) : (
              myOwnedSpaces.map((sp) => {
                const prop = st.properties[sp.index];
                const canBuild = isMyTurn && canBuildHouseOn(st, mySeatIndex, sp.index);
                const canSell = isMyTurn && canSellHouseOn(st, mySeatIndex, sp.index);
                return (
                  <div
                    key={sp.index}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSpaceIdx(sp.index);
                        setShowMyProps(false);
                      }}
                      className="min-w-0 text-left cursor-pointer"
                    >
                      <p className="font-bold text-[#0f172a] truncate">{sp.name}</p>
                      <p className="text-[10px] text-[#64748b]">
                        {prop.mortgaged
                          ? 'Thế chấp'
                          : prop.houses === 5
                          ? '1 Khách sạn'
                          : prop.houses > 0
                          ? `${prop.houses} Nhà`
                          : 'Đất trống'}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {canBuild && (
                        <Button
                          size="sm"
                          variant="primary"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => onAction({ type: 'BUILD_HOUSE', spaceIndex: sp.index })}
                        >
                          <Home className="h-3 w-3" />+
                        </Button>
                      )}
                      {canSell && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => onAction({ type: 'SELL_HOUSE', spaceIndex: sp.index })}
                        >
                          Bán
                        </Button>
                      )}
                      {isMyTurn && !prop.mortgaged && prop.houses === 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => onAction({ type: 'MORTGAGE', spaceIndex: sp.index })}
                        >
                          Cầm
                        </Button>
                      )}
                      {isMyTurn && prop.mortgaged && (
                        <Button
                          size="sm"
                          variant="accent"
                          className="h-7 px-2 text-[10px]"
                          onClick={() => onAction({ type: 'UNMORTGAGE', spaceIndex: sp.index })}
                        >
                          Chuộc
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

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
                Chơi lại
              </Button>
            </>
          ) : isMyTurn ? (
            <>
              {st.turnPhase === 'PRE_ROLL' && (
                <>
                  <span className="hidden sm:inline text-neutral-300">
                    Bấm thẳng vào 2 Xúc Xắc 3D hoặc:
                  </span>
                  {myPlayer?.inJail && myPlayer.jailFreeCards > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onAction({ type: 'USE_JAIL_CARD' })}
                    >
                      Thẻ Ra Tù
                    </Button>
                  )}
                  {myPlayer?.inJail && myPlayer.cash >= 50 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="bg-white/95 text-[#0f172a]"
                      onClick={() => onAction({ type: 'PAY_JAIL_FINE' })}
                    >
                      Nộp $50 ra Tù
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onAction({ type: 'ROLL_DICE' })}
                  >
                    <Dices className="h-3.5 w-3.5" />
                    Tung Xúc Xắc
                  </Button>
                </>
              )}

              {st.turnPhase === 'BUY_DECISION' && (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={(myPlayer?.cash ?? 0) < (currentSpace.price ?? 0)}
                    onClick={() => onAction({ type: 'BUY_PROPERTY' })}
                  >
                    <Landmark className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Mua {currentSpace.name} (${currentSpace.price})
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="bg-white/95 text-[#0f172a]"
                    onClick={() => onAction({ type: 'SKIP_BUY' })}
                  >
                    Bỏ qua
                  </Button>
                </>
              )}

              {st.turnPhase === 'DEBT_RESOLUTION' && st.pendingDebt && (
                <>
                  <span className="inline-flex items-center gap-1 font-bold text-red-300">
                    <ShieldAlert className="h-4 w-4 text-red-400" />
                    Nợ ${st.pendingDebt.amount}
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={(myPlayer?.cash ?? 0) < st.pendingDebt.amount}
                    onClick={() => onAction({ type: 'PAY_DEBT' })}
                  >
                    Trả nợ
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => onAction({ type: 'DECLARE_BANKRUPTCY' })}
                  >
                    Phá sản
                  </Button>
                </>
              )}

              {st.turnPhase === 'END_TURN_READY' && (
                <>
                  <span className="hidden sm:inline text-neutral-300">
                    Bấm ô đất trên bàn để xây nhà ·
                  </span>
                  <Button variant="primary" size="sm" onClick={() => onAction({ type: 'END_TURN' })}>
                    {st.hasExtraTurn ? 'Tung tiếp (Đổ Đôi)!' : 'Kết thúc lượt'}
                  </Button>
                </>
              )}
            </>
          ) : (
            <span className="text-neutral-200 truncate max-w-[300px] sm:max-w-[560px]">
              {st.lastActionText || `Đang chờ ${currentPlayer?.name} thao tác...`}
            </span>
          )}
        </div>
      </div>

      <VictoryCelebration active={st.turnPhase === 'GAME_OVER' && st.winnerSeat !== null && st.winnerSeat === mySeatIndex} />
    </div>
  );
}
