import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  AlertTriangle,
  Check,
  Clock,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  MapPin,
  Mic,
  RotateCcw,
  ShieldAlert,
  Trophy,
  UserCheck,
  Vote,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import type { SpyfallAccusationResult, SpyfallViewState } from '@shared/games/spyfall';
import {
  playCheckAlertSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createBadgeTexture,
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';
import {
  createOrientalRugTexture,
  createParquetTexture,
  createSeatProp,
  createSkyDomeMesh,
} from '../sceneryBuilders';

function formatCountdown(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildTrenchcoatAgent(colorHex: string, name: string): {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  voiceRingMesh: THREE.Mesh;
  voiceRingMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    roughness: 0.72,
    metalness: 0.08,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    roughness: 0.62,
    metalness: 0.1,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: colorHex || '#38BDF8',
    roughness: 0.45,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#E6C7A8',
    roughness: 0.7,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: '#27303F',
    roughness: 0.6,
  });

  // Base pedestal ring (highlights active questioner / accused / selected)
  const ringMat = new THREE.MeshStandardMaterial({
    color: colorHex || '#38BDF8',
    emissive: '#000000',
    emissiveIntensity: 0,
    roughness: 0.35,
    metalness: 0.4,
  });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 12, 32), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.06;
  group.add(ringMesh);

  // Voice speaking ring
  const voiceRingMat = new THREE.MeshStandardMaterial({
    color: '#22C55E',
    emissive: '#22C55E',
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0,
  });
  const voiceRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.04, 10, 32),
    voiceRingMat
  );
  voiceRingMesh.rotation.x = Math.PI / 2;
  voiceRingMesh.position.y = 0.08;
  group.add(voiceRingMesh);

  // Trenchcoat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 1.05, 16), coatMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  // Raised noir collar & sharp lighter lapels
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.31, 0.22, 14, 1, true, Math.PI * 0.25, Math.PI * 1.5),
    lapelMat
  );
  collar.position.y = 1.08;
  group.add(collar);

  for (const sx of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.07), lapelMat);
    lapel.position.set(sx * 0.12, 0.82, 0.32);
    lapel.rotation.z = sx * 0.22;
    group.add(lapel);
  }

  // Colored agent tie / scarf lapel
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.52, 0.08), accentMat);
  tie.position.set(0, 0.72, 0.34);
  group.add(tie);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), skinMat);
  head.position.y = 1.28;
  head.castShadow = true;
  group.add(head);

  // Noir sunglasses visor
  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.075, 0.14),
    new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.15, metalness: 0.85 })
  );
  shades.position.set(0, 1.3, 0.18);
  group.add(shades);

  // Fedora hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.41, 0.04, 20), hatMat);
  brim.position.y = 1.46;
  brim.rotation.x = 0.08;
  brim.castShadow = true;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.24, 16), hatMat);
  crown.position.y = 1.58;
  crown.rotation.x = 0.08;
  crown.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.055, 16), accentMat);
  band.position.y = 1.5;
  band.rotation.x = 0.08;
  group.add(brim, crown, band);

  // Floating nameplate sprite
  const badgeTex = createBadgeTexture(name, '#0F172A', '#F8FAFC');
  const spriteMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.position.set(0, 2.02, 0);
  sprite.scale.set(1.48, 0.48, 1);
  group.add(sprite);

  // Generous invisible raycast cylinder
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 1.9, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.95;
  group.add(hitMesh);

  return { group, ringMesh, ringMat, voiceRingMesh, voiceRingMat, hitMesh };
}

interface AgentVisualRecord {
  playerId: string;
  seatIndex: number;
  x: number;
  z: number;
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  voiceRingMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
}

export function Spyfall3DView({
  room,
  myPlayerId,
  speakingIds = {},
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as SpyfallViewState | null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const agentRecordsRef = useRef<AgentVisualRecord[]>([]);
  const stateRef = useRef<SpyfallViewState | null>(state);
  const speakingRef = useRef<Record<string, boolean>>(speakingIds);
  const selectedIdRef = useRef<string | null>(null);
  const onActionRef = useRef(onAction);

  const [webglFailed, setWebglFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [showDossier, setShowDossier] = useState(true);
  const [showLocations, setShowLocations] = useState(false);
  const [confirmGuessLoc, setConfirmGuessLoc] = useState<string | null>(null);
  const [voteBreakdown, setVoteBreakdown] = useState<SpyfallAccusationResult | null>(null);
  const [crossedLocations, setCrossedLocations] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  stateRef.current = state;
  speakingRef.current = speakingIds;
  selectedIdRef.current = selectedTargetId;
  onActionRef.current = onAction;

  // Countdown tick every second
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Reset local notes on new game
  const gameSig = state ? `${state.roundDeadline}-${state.players.length}` : '';
  useEffect(() => {
    setCrossedLocations({});
    setSelectedTargetId(null);
    setConfirmGuessLoc(null);
    setErrorMsg(null);
  }, [gameSig]);

  // Reset 2-step confirmation when locations drawer closes
  useEffect(() => {
    if (!showLocations) setConfirmGuessLoc(null);
  }, [showLocations]);

  const prevWinnerRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<SpyfallViewState['phase'] | null>(null);
  const prevRoundRef = useRef<number | null>(null);
  const prevAccVoteCountRef = useRef<number | null>(null);
  const prevFinalVoteCountRef = useRef<number | null>(null);
  const prevAccResultSeqRef = useRef<number | null>(null);
  const voteToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (voteToastTimerRef.current !== null) {
        window.clearTimeout(voteToastTimerRef.current);
      }
    };
  }, []);

  // Remote & local audio + 3.5s Accusation Vote Breakdown Toast
  useEffect(() => {
    if (!state) return;

    const win = state.winnerTeam ?? null;
    if (win && win !== prevWinnerRef.current) {
      if (state.winningPlayerIds.includes(myPlayerId)) {
        playWinSfx();
      } else {
        playLoseSfx();
      }
    }
    prevWinnerRef.current = win;

    // 3.5s Vote Breakdown Toast on new lastAccusationResult
    const accRes = state.lastAccusationResult;
    if (accRes && prevAccResultSeqRef.current !== null && accRes.seq > prevAccResultSeqRef.current) {
      setVoteBreakdown(accRes);
      if (voteToastTimerRef.current !== null) {
        window.clearTimeout(voteToastTimerRef.current);
      }
      voteToastTimerRef.current = window.setTimeout(() => {
        setVoteBreakdown(null);
        voteToastTimerRef.current = null;
      }, 3500);
      if (state.phase !== 'GAME_OVER') {
        playCheckAlertSfx();
      }
    }
    prevAccResultSeqRef.current = accRes ? accRes.seq : 0;

    // Phase & vote audio for remote & local changes
    const accVoteCount = state.accusation ? Object.keys(state.accusation.votes).length : 0;
    const finalVoteCount = Object.keys(state.finalVotes).length;
    if (prevPhaseRef.current !== null) {
      if (state.phase === 'ACCUSATION_VOTE' && prevPhaseRef.current !== 'ACCUSATION_VOTE') {
        playCheckAlertSfx();
      } else if (state.phase === 'FINAL_VOTE' && prevPhaseRef.current !== 'FINAL_VOTE') {
        playCheckAlertSfx();
      } else if (
        (prevRoundRef.current !== null && state.roundNumber > prevRoundRef.current) ||
        (prevAccVoteCountRef.current !== null && accVoteCount > prevAccVoteCountRef.current) ||
        (prevFinalVoteCountRef.current !== null && finalVoteCount > prevFinalVoteCountRef.current)
      ) {
        if (state.phase !== 'GAME_OVER') {
          playMoveSfx();
        }
      }
    }
    prevPhaseRef.current = state.phase;
    prevRoundRef.current = state.roundNumber;
    prevAccVoteCountRef.current = accVoteCount;
    prevFinalVoteCountRef.current = finalVoteCount;
  }, [state, myPlayerId]);

  const myPlayer = useMemo(
    () => state?.players.find((p) => p.playerId === myPlayerId) ?? null,
    [state?.players, myPlayerId]
  );

  const selectedPlayer = useMemo(
    () => state?.players.find((p) => p.playerId === selectedTargetId) ?? null,
    [state?.players, selectedTargetId]
  );

  const questionerPlayer = useMemo(
    () => state?.players.find((p) => p.seatIndex === state.questionerSeat) ?? null,
    [state?.players, state?.questionerSeat]
  );

  const isMyQuestionTurn =
    !!state &&
    state.phase === 'QUESTIONING' &&
    myPlayer?.seatIndex === state.questionerSeat;

  const isSpy = Boolean(state?.mySecret?.isSpy);

  const handleAction = useCallback(
    async (payload: Record<string, unknown>) => {
      if (busy) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const err = await onActionRef.current(payload);
        if (err) {
          setErrorMsg(err);
        }
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  const resetCamera = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 6.2, 11.8);
    controlsRef.current.target.set(0, 1.25, -0.8);
    controlsRef.current.update();
  }, []);

  const playersKey = useMemo(
    () =>
      state?.players
        .map((p) => `${p.seatIndex}:${p.playerId}:${p.name}:${p.color}`)
        .join('|') ?? '',
    [state?.players]
  );

  // Build Three.js Noir Secret Agency Round Table
  useEffect(() => {
    const container = containerRef.current;
    const current = stateRef.current;
    if (!container || !current) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090E1A');
    scene.fog = new THREE.Fog('#090E1A', 26, 62);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 165);
    camera.position.set(0, 6.2, 11.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.25, -0.8);
    controls.minDistance = 6.5;
    controls.maxDistance = 13.8;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minPolarAngle = 0.25;
    controls.update();
    controlsRef.current = controls;

    // Noir room lighting (boosted hemi 0.85 so un-spotlighted agents keep crisp noir silhouettes)
    const hemi = new THREE.HemisphereLight('#CBD5E1', '#1E293B', 0.85);
    scene.add(hemi);

    const rimBlue = new THREE.DirectionalLight('#38BDF8', 0.55);
    rimBlue.position.set(-8, 9, -8);
    scene.add(rimBlue);

    const rimAmber = new THREE.DirectionalLight('#F59E0B', 0.3);
    rimAmber.position.set(8, 6, 8);
    scene.add(rimAmber);

    // Overhead swinging noir lamp & interrogation spotlight
    const lampPivot = new THREE.Group();
    lampPivot.position.set(0, 7.6, 0);
    scene.add(lampPivot);

    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.7, roughness: 0.4 })
    );
    cable.position.y = -1.1;
    lampPivot.add(cable);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 0.48, 20, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#1E293B',
        metalness: 0.75,
        roughness: 0.3,
        side: THREE.DoubleSide,
      })
    );
    shade.position.y = -2.25;
    lampPivot.add(shade);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#FEF3C7',
        emissive: '#FBBF24',
        emissiveIntensity: 2.2,
      })
    );
    bulb.position.y = -2.36;
    lampPivot.add(bulb);

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 1.1, 0);
    scene.add(spotTarget);

    const interrogationSpot = new THREE.SpotLight('#FDE68A', 4.5, 24, Math.PI / 5.2, 0.55, 1.1);
    interrogationSpot.position.set(0, 5.25, 0);
    interrogationSpot.target = spotTarget;
    interrogationSpot.castShadow = true;
    interrogationSpot.shadow.mapSize.set(1024, 1024);
    scene.add(interrogationSpot);

    // Translucent volumetric beam cone connecting lamp to active questioner
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(1.45, 5.4, 24, 1, true), beamMat);
    beamCone.geometry.translate(0, -2.7, 0);
    beamCone.position.set(0, 5.2, 0);
    scene.add(beamCone);

    // Room floor (warm walnut herringbone parquet, r = 32)
    const parquetTex = createParquetTexture('#4E3320', '#352012', 9);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(32, 64),
      new THREE.MeshStandardMaterial({ map: parquetTex, roughness: 0.78, metalness: 0.06 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // 1960s Noir Detective Safe-House Environment (isolated sceneryGroup)
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Moody noir sky dome
    sceneryGroup.add(createSkyDomeMesh('#050811', '#0D1528', '#17223B', 82));

    // Vintage Crimson Oriental Rug beneath round table & agents (r = 6.4 at Y = 0.008)
    const rugTex = createOrientalRugTexture('#6B1818', '#CA8A04', '#0F172A');
    const orientalRug = new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 64),
      new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.92 })
    );
    orientalRug.rotation.x = -Math.PI / 2;
    orientalRug.position.y = 0.008;
    orientalRug.receiveShadow = true;
    sceneryGroup.add(orientalRug);

    // Outer Noir Office (r = 15.2..16.8, strictly outside maxDistance = 13.8, castShadow = false)
    const noirWallMat = new THREE.MeshStandardMaterial({
      color: '#20293D',
      roughness: 0.86,
      side: THREE.BackSide,
    });
    const wainscotMat = new THREE.MeshStandardMaterial({
      color: '#3E2618',
      roughness: 0.6,
      side: THREE.BackSide,
    });
    const officeWoodMat = new THREE.MeshStandardMaterial({ color: '#4F301C', roughness: 0.54 });
    const steelFileMat = new THREE.MeshStandardMaterial({
      color: '#3B4A60',
      roughness: 0.44,
      metalness: 0.62,
    });
    const noirBrassMat = new THREE.MeshStandardMaterial({
      color: '#CA8A04',
      roughness: 0.32,
      metalness: 0.78,
    });

    // Cylindrical safe-house upper plaster wall + wooden wainscoting lower band (r = 16.8)
    const upperWall = new THREE.Mesh(
      new THREE.CylinderGeometry(16.8, 16.8, 9.6, 24, 1, true),
      noirWallMat
    );
    upperWall.position.y = 7.0;
    const lowerWainscot = new THREE.Mesh(
      new THREE.CylinderGeometry(16.68, 16.68, 2.3, 24, 1, true),
      wainscotMat
    );
    lowerWainscot.position.y = 1.15;
    sceneryGroup.add(upperWall, lowerWainscot);

    // Structural pilasters around the office wall (r = 16.45)
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + Math.PI / 10;
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.85, 11.8, 0.75), officeWoodMat);
      pilaster.position.set(Math.cos(ang) * 16.45, 5.9, Math.sin(ang) * 16.45);
      pilaster.lookAt(0, 5.9, 0);
      sceneryGroup.add(pilaster);
    }

    // Tall Backlit Venetian-Blind Noir Windows (r = 15.8..16.4, center rear + left & right walls)
    const blindGlowMat = new THREE.MeshStandardMaterial({
      color: '#93C5FD',
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });
    const blindSlatMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.7 });
    const windowCoords: Array<[number, number, number]> = [
      [0, 4.4, -16.1],
      [-15.4, 4.4, -4.4],
      [15.4, 4.4, -4.4],
    ];
    for (const [wx, wy, wz] of windowCoords) {
      const win = new THREE.Group();
      win.position.set(wx, wy, wz);
      win.lookAt(0, wy, 0);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6.4, 0.34), officeWoodMat);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 5.85), blindGlowMat);
      pane.position.z = 0.2;
      win.add(frame, pane);

      // Horizontal venetian blind slats casting iconic noir stripes
      for (let s = 0; s < 13; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.13, 0.15), blindSlatMat);
        slat.position.set(0, -2.65 + s * 0.44, 0.27);
        slat.rotation.x = 0.35;
        win.add(slat);
      }
      sceneryGroup.add(win);
    }

    // Conspiracy Evidence Pinboard at (-6.2, 3.0, -15.2)
    const pinboard = new THREE.Group();
    pinboard.position.set(-6.2, 3.0, -15.2);
    pinboard.lookAt(0, 3.0, 0);

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 0.24), officeWoodMat);
    const corkMat = new THREE.MeshStandardMaterial({ color: '#9C683B', roughness: 0.9 });
    const corkBack = new THREE.Mesh(new THREE.BoxGeometry(5.18, 3.18, 0.28), corkMat);
    pinboard.add(boardFrame, corkBack);

    const noteMat = new THREE.MeshStandardMaterial({ color: '#FEF3C7', roughness: 0.85 });
    const photoMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.65 });
    const pinMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#991B1B',
      emissiveIntensity: 0.45,
    });
    const noteCoords: Array<[number, number, number, number]> = [
      [-1.9, 0.9, 0.82, 0.6],
      [-0.8, 0.98, 0.68, 0.82],
      [0.42, 0.88, 0.86, 0.58],
      [1.72, 0.92, 0.72, 0.78],
      [-1.62, -0.14, 0.74, 0.68],
      [-0.14, 0.02, 0.96, 0.72],
      [1.36, -0.1, 0.78, 0.64],
      [-1.02, -0.98, 0.88, 0.58],
      [0.8, -0.95, 0.8, 0.6],
    ];
    noteCoords.forEach(([nx, ny, nw, nh], idx) => {
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(nw, nh, 0.04),
        idx % 3 === 0 ? photoMat : noteMat
      );
      card.position.set(nx, ny, 0.16);
      card.rotation.z = ((idx % 5) - 2) * 0.06;
      const tack = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pinMat);
      tack.position.set(nx, ny + nh * 0.36, 0.2);
      pinboard.add(card, tack);
    });

    // Red conspiracy yarn connecting pinned evidence cards
    const yarnPairs: Array<[number, number]> = [
      [0, 5],
      [1, 5],
      [2, 5],
      [3, 6],
      [4, 5],
      [5, 6],
      [5, 7],
      [5, 8],
      [4, 7],
      [2, 3],
    ];
    const yarnPoints: THREE.Vector3[] = [];
    for (const [a, b] of yarnPairs) {
      const na = noteCoords[a];
      const nb = noteCoords[b];
      yarnPoints.push(
        new THREE.Vector3(na[0], na[1] + na[3] * 0.36, 0.21),
        new THREE.Vector3(nb[0], nb[1] + nb[3] * 0.36, 0.21)
      );
    }
    const yarnGeo = new THREE.BufferGeometry().setFromPoints(yarnPoints);
    const yarnLines = new THREE.LineSegments(
      yarnGeo,
      new THREE.LineBasicMaterial({ color: '#EF4444' })
    );
    pinboard.add(yarnLines);
    sceneryGroup.add(pinboard);

    // Reel-to-Reel Wiretap Recorder on a Vintage Detective Desk at (6.4, 0, -14.8)
    const wiretapDesk = new THREE.Group();
    wiretapDesk.position.set(6.4, 0, -14.8);
    wiretapDesk.lookAt(0, 0, 0);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 2.1), officeWoodMat);
    deskTop.position.y = 2.05;
    wiretapDesk.add(deskTop);
    for (const dx of [-1.55, 1.55]) {
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.0, 1.85), officeWoodMat);
      pedestal.position.set(dx, 1.0, 0);
      wiretapDesk.add(pedestal);
    }

    // Brushed-steel reel-to-reel wiretap chassis atop desk
    const deckChassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.05, 1.1), steelFileMat);
    deckChassis.position.set(-0.25, 2.68, 0);
    const vuMeter = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.24, 0.08),
      new THREE.MeshStandardMaterial({
        color: '#FEF08A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.95,
      })
    );
    vuMeter.position.set(-0.25, 2.52, 0.56);
    wiretapDesk.add(deckChassis, vuMeter);

    // Spinning wiretap tape reels
    const wiretapReels: THREE.Group[] = [];
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.24,
      metalness: 0.88,
    });
    const tapeBlackMat = new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.55 });
    for (const rx of [-0.82, 0.32]) {
      const reel = new THREE.Group();
      reel.position.set(rx, 3.02, 0.62);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 18), chromeMat);
      wheel.rotation.x = Math.PI / 2;
      const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.09, 14), tapeBlackMat);
      spool.rotation.x = Math.PI / 2;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.1), tapeBlackMat);
      reel.add(wheel, spool, bar);
      wiretapDesk.add(reel);
      wiretapReels.push(reel);
    }

    // Vintage desk microphone beside wiretap recorder
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 12), steelFileMat);
    micBase.position.set(1.38, 2.19, 0.25);
    const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8), chromeMat);
    micStem.position.set(1.38, 2.44, 0.25);
    const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), chromeMat);
    micHead.position.set(1.38, 2.72, 0.25);
    wiretapDesk.add(micBase, micStem, micHead);
    sceneryGroup.add(wiretapDesk);

    // Tall metal filing cabinets flanking the safe-house (r = 15.8..16.2)
    const fileCabinets: Array<[number, number]> = [
      [10.4, -12.0],
      [11.7, -10.7],
      [-14.6, 5.4],
      [14.6, 5.4],
      [-11.2, 11.4],
      [11.2, 11.4],
    ];
    for (const [fx, fz] of fileCabinets) {
      const cab = new THREE.Group();
      cab.position.set(fx, 0, fz);
      cab.lookAt(0, 0, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 4.4, 1.6), steelFileMat);
      body.position.y = 2.2;
      cab.add(body);
      for (let d = 0; d < 4; d++) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), noirBrassMat);
        handle.position.set(0, 0.72 + d * 1.02, 0.84);
        cab.add(handle);
      }
      sceneryGroup.add(cab);
    }

    // Vintage Coat Stand with Noir Fedora Silhouette at (-9.8, 0, -12.6)
    const coatStand = new THREE.Group();
    coatStand.position.set(-9.8, 0, -12.6);
    const standPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.1, 10), officeWoodMat);
    standPole.position.y = 2.55;
    coatStand.add(standPole);
    for (let l = 0; l < 4; l++) {
      const la = (l / 4) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), officeWoodMat);
      leg.position.set(Math.cos(la) * 0.45, 0.25, Math.sin(la) * 0.45);
      leg.rotation.y = -la;
      leg.rotation.x = 0.28;
      coatStand.add(leg);
    }
    const drapedCoat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.62, 2.7, 12),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 })
    );
    drapedCoat.position.set(0.18, 2.7, 0.08);
    drapedCoat.rotation.z = -0.06;
    const fedoraMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.65 });
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.06, 18), fedoraMat);
    hatBrim.position.set(0, 5.15, 0);
    hatBrim.rotation.z = 0.18;
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.36, 16), fedoraMat);
    hatCrown.position.set(-0.04, 5.34, 0);
    hatCrown.rotation.z = 0.18;
    coatStand.add(drapedCoat, hatBrim, hatCrown);
    sceneryGroup.add(coatStand);

    // Round Noir Agency Table
    const woodTex = createWoodTexture('#3D2212', '#1B0D06', 2, 31);
    const feltTex = createFeltTexture('#0F2D28', '#081C19', 2);

    const tablePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.85, 0.92, 24),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 })
    );
    tablePedestal.position.y = 0.46;
    tablePedestal.receiveShadow = true;
    scene.add(tablePedestal);

    const tableRim = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.55, 0.24, 48),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.42, metalness: 0.1 })
    );
    tableRim.position.y = 0.96;
    tableRim.castShadow = true;
    tableRim.receiveShadow = true;
    scene.add(tableRim);

    const tableFelt = new THREE.Mesh(
      new THREE.CylinderGeometry(3.08, 3.08, 0.05, 48),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.92 })
    );
    tableFelt.position.y = 1.07;
    tableFelt.receiveShadow = true;
    scene.add(tableFelt);

    // Brass center ring & classified manila dossiers
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4A54A',
      roughness: 0.28,
      metalness: 0.82,
    });
    const centerRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.035, 10, 40), brassMat);
    centerRing.rotation.x = Math.PI / 2;
    centerRing.position.y = 1.11;
    scene.add(centerRing);

    const folderMat = new THREE.MeshStandardMaterial({ color: '#D6B882', roughness: 0.82 });
    const stampMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.6 });
    for (let f = 0; f < 3; f++) {
      const folder = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.68), folderMat);
      folder.position.set((f - 1) * 0.14, 1.12 + f * 0.042, (f % 2 === 0 ? 1 : -1) * 0.08);
      folder.rotation.y = (f - 1) * 0.38;
      folder.castShadow = true;
      scene.add(folder);
    }
    const topStamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 0.14), stampMat);
    topStamp.position.set(0.14, 1.24, 0.08);
    topStamp.rotation.y = 0.38;
    scene.add(topStamp);

    // Seated 3D trenchcoat agents around the table
    const radius = 4.6;
    const count = Math.max(1, current.players.length);
    const records: AgentVisualRecord[] = [];
    const hitTargets: THREE.Mesh[] = [];

    current.players.forEach((p, idx) => {
      const angle = (idx / count) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const built = buildTrenchcoatAgent(p.color, p.name);
      built.group.position.set(x, 0, z);
      built.group.lookAt(0, 0, 0);
      built.hitMesh.userData = { playerId: p.playerId };
      scene.add(built.group);

      // Low-back leather swivel chair placed at r = 5.58 (seats r in [5.16, 6.00], cleanly behind trenchcoat 5.06 & rings)
      const seat = createSeatProp('swivel-chair', '#4A2C1A');
      seat.position.set(Math.cos(angle) * 5.58, 0, Math.sin(angle) * 5.58);
      seat.lookAt(0, 0, 0);
      seat.scale.set(0.9, 0.82, 0.9);
      sceneryGroup.add(seat);

      hitTargets.push(built.hitMesh);
      records.push({
        playerId: p.playerId,
        seatIndex: p.seatIndex,
        x,
        z,
        group: built.group,
        ringMat: built.ringMat,
        voiceRingMat: built.voiceRingMat,
        hitMesh: built.hitMesh,
      });
    });

    agentRecordsRef.current = records;

    // Raycasting with < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getAgentAtEvent = (e: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length === 0) return null;
      const pid = hits[0].object.userData.playerId;
      return typeof pid === 'string' ? pid : null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pid = getAgentAtEvent(e);
      renderer.domElement.style.cursor = pid && pid !== myPlayerId ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist >= 6) return;
      const pid = getAgentAtEvent(e);
      if (!pid || pid === myPlayerId) return;
      const st = stateRef.current;
      if (!st || st.phase === 'GAME_OVER') return;

      if (st.phase === 'FINAL_VOTE') {
        onActionRef.current({ type: 'FINAL_VOTE_CAST', targetId: pid }).then((err) => {
          if (err) setErrorMsg(err);
          else setErrorMsg(null);
        });
      } else {
        setSelectedTargetId((prev) => (prev === pid ? null : pid));
        playMoveSfx();
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver immediate render with portrait FOV scaling
    const resize = () => {
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 280);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? Math.min(68, 44 / Math.pow(aspect, 0.55)) : 44;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.render(scene, camera);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const targetVec = new THREE.Vector3(0, 1.1, 0);
    const beamDir = new THREE.Vector3();
    const downAxis = new THREE.Vector3(0, -1, 0);
    const quat = new THREE.Quaternion();

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      const cur = stateRef.current;
      const speaking = speakingRef.current;
      const selId = selectedIdRef.current;

      // Subtle overhead noir lamp swing & wiretap tape reels
      lampPivot.rotation.z = Math.sin(t * 0.85) * 0.045;
      lampPivot.rotation.x = Math.cos(t * 0.65) * 0.03;
      for (let r = 0; r < wiretapReels.length; r++) {
        wiretapReels[r].rotation.z += dt * (r % 2 === 0 ? 1.2 : -1.05);
      }

      // Aim spotlight at active questioner (or accused suspect during vote)
      let focusRec: AgentVisualRecord | undefined;
      if (cur?.phase === 'ACCUSATION_VOTE' && cur.accusation) {
        focusRec = records.find((r) => r.playerId === cur.accusation?.targetId);
      } else if (cur) {
        focusRec = records.find((r) => r.seatIndex === cur.questionerSeat);
      }

      if (focusRec) {
        targetVec.set(focusRec.x, 1.15, focusRec.z);
      } else {
        targetVec.set(0, 1.1, 0);
      }
      spotTarget.position.lerp(targetVec, Math.min(1, dt * 5));

      // Orient volumetric cone toward spotTarget
      beamDir.subVectors(spotTarget.position, beamCone.position).normalize();
      quat.setFromUnitVectors(downAxis, beamDir);
      beamCone.quaternion.slerp(quat, Math.min(1, dt * 6));

      // Update agent highlights & speaking rings
      for (const rec of records) {
        const isQ = cur?.questionerSeat === rec.seatIndex && cur.phase === 'QUESTIONING';
        const isAccused = cur?.accusation?.targetId === rec.playerId;
        const isSpyRevealed = cur?.revealedSpyId === rec.playerId;
        const isSelected = selId === rec.playerId;
        const isSpeaking = Boolean(speaking[rec.playerId]);

        if (isSpyRevealed || isAccused) {
          rec.ringMat.color.set('#EF4444');
          rec.ringMat.emissive.set('#DC2626');
          rec.ringMat.emissiveIntensity = 1.4 + Math.sin(t * 6) * 0.4;
        } else if (isQ) {
          rec.ringMat.color.set('#FACC15');
          rec.ringMat.emissive.set('#F59E0B');
          rec.ringMat.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.3;
        } else if (isSelected) {
          rec.ringMat.color.set('#38BDF8');
          rec.ringMat.emissive.set('#0284C7');
          rec.ringMat.emissiveIntensity = 1.1;
        } else {
          rec.ringMat.emissive.set('#000000');
          rec.ringMat.emissiveIntensity = 0;
        }

        const targetOp = isSpeaking ? 0.72 + Math.sin(t * 8) * 0.2 : 0;
        rec.voiceRingMat.opacity += (targetOp - rec.voiceRingMat.opacity) * Math.min(1, dt * 10);
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposeSceneResources(scene);
      renderer.dispose();
      agentRecordsRef.current = [];
    };
  }, [playersKey, myPlayerId]);

  if (!state) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl">
        Đang khởi tạo bàn Ai Là Gián Điệp...
      </div>
    );
  }

  const is2DView = webglFailed || viewMode === '2d';
  const remainingMs = state.roundDeadline - nowMs;
  const myFinalVote = state.finalVotes[myPlayerId] ?? null;
  const incomingFinalVoteCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const targetId of Object.values(state.finalVotes)) {
      map[targetId] = (map[targetId] ?? 0) + 1;
    }
    return map;
  }, [state.finalVotes]);
  const accusationTarget = state.accusation
    ? state.players.find((p) => p.playerId === state.accusation?.targetId) ?? null
    : null;
  const accuserPlayer = state.accusation
    ? state.players.find((p) => p.playerId === state.accusation?.accuserId) ?? null
    : null;
  const myAccusationVote = state.accusation?.votes[myPlayerId] ?? null;

  const canAskSelected =
    isMyQuestionTurn &&
    selectedPlayer !== null &&
    selectedPlayer.playerId !== myPlayerId &&
    (state.players.length <= 2 || selectedPlayer.seatIndex !== state.lastAskedSeat);

  const canAccuseSelected =
    state.phase === 'QUESTIONING' &&
    myPlayer !== null &&
    !myPlayer.hasUsedAccusation &&
    selectedPlayer !== null &&
    selectedPlayer.playerId !== myPlayerId;

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl select-none">
      {/* 3D Scene kept mounted to prevent WebGL churn */}
      {!webglFailed && (
        <div
          ref={containerRef}
          className={is2DView ? 'hidden' : 'absolute inset-0 h-full w-full'}
        />
      )}

      {/* Playable 2D Noir Agency Board */}
      {is2DView && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_#122738_0%,_#090E1A_75%)] p-4 pt-20 pb-28 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full max-w-xl">
            {state.players.map((p) => {
              const isQ = state.questionerSeat === p.seatIndex && state.phase === 'QUESTIONING';
              const isAcc = state.accusation?.targetId === p.playerId;
              const isSpyRev = state.revealedSpyId === p.playerId;
              const isSel = selectedTargetId === p.playerId;
              const isSpeaking = Boolean(speakingIds[p.playerId]);
              const voteCount = incomingFinalVoteCounts[p.playerId] ?? 0;
              return (
                <button
                  key={p.playerId}
                  type="button"
                  disabled={p.playerId === myPlayerId || state.phase === 'GAME_OVER'}
                  onClick={() => {
                    if (state.phase === 'FINAL_VOTE') {
                      handleAction({ type: 'FINAL_VOTE_CAST', targetId: p.playerId });
                    } else {
                      setSelectedTargetId((prev) => (prev === p.playerId ? null : p.playerId));
                      playMoveSfx();
                    }
                  }}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition ${
                    p.playerId === myPlayerId || state.phase === 'GAME_OVER'
                      ? 'cursor-default'
                      : 'cursor-pointer'
                  } ${
                    isSpyRev || isAcc
                      ? 'border-red-500 bg-red-950/60'
                      : isSel
                      ? 'border-sky-400 bg-sky-950/60 ring-1 ring-sky-400/60'
                      : isQ
                      ? 'border-amber-400 bg-amber-950/40'
                      : 'border-white/15 bg-slate-900/80 hover:border-white/35'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: p.color || '#38BDF8' }}
                      />
                      <span className="text-xs font-bold text-white truncate">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {state.phase === 'FINAL_VOTE' && voteCount > 0 && (
                        <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                          {voteCount} phiếu
                        </span>
                      )}
                      {isSpeaking && <Mic className="h-3.5 w-3.5 text-emerald-400" />}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-300">
                    {p.revealedRole
                      ? p.revealedRole
                      : isAcc
                      ? 'Đang bị tố cáo!'
                      : isQ
                      ? 'Đang giữ đèn thẩm vấn'
                      : p.playerId === myPlayerId
                      ? 'Bạn'
                      : 'Nhấn để chọn'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Countdown & Phase */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 backdrop-blur-md shadow-lg">
          <div
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-xs font-extrabold ${
              remainingMs <= 60_000 && state.phase === 'QUESTIONING'
                ? 'bg-red-600/90 text-white'
                : 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatCountdown(remainingMs)}</span>
          </div>
          <div className="text-xs font-bold text-slate-100">
            {state.phase === 'QUESTIONING' && (
              <span>
                Thẩm vấn ·{' '}
                <strong className="text-amber-300">{questionerPlayer?.name ?? '...'}</strong>
              </span>
            )}
            {state.phase === 'ACCUSATION_VOTE' && (
              <span className="text-red-300">Biểu quyết Tố cáo</span>
            )}
            {state.phase === 'FINAL_VOTE' && (
              <span className="text-amber-300">Bỏ phiếu cuối cùng</span>
            )}
            {state.phase === 'GAME_OVER' && (
              <span className="text-emerald-300">Kết thúc ván</span>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!webglFailed && (
            <div className="flex h-9 items-center rounded-xl border border-white/15 bg-slate-950/85 p-0.5 text-[11px] font-bold backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  viewMode === '2d'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowDossier((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/35 bg-slate-950/85 px-2.5 text-xs font-bold text-amber-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
          >
            {showDossier ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>Hồ sơ mật</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLocations((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-sky-400/35 bg-slate-950/85 px-2.5 text-xs font-bold text-sky-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>24 Địa điểm</span>
          </button>
          {!is2DView && (
            <button
              type="button"
              onClick={resetCamera}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-950/85 text-slate-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
              title="Đặt lại góc nhìn 3D"
            >
              <Compass className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Secret Dossier Card (Left Floating) */}
      {showDossier && state.mySecret && (
        <div className="absolute left-3 top-16 z-20 w-60 rounded-2xl border border-amber-400/35 bg-slate-950/90 p-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-amber-300">
              <FileText className="h-3.5 w-3.5" />
              Hồ Sơ Tuyệt Mật
            </span>
            <button
              type="button"
              onClick={() => setShowDossier(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {state.mySecret.isSpy ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 rounded-lg bg-red-600/25 border border-red-500/40 px-2.5 py-1.5 font-extrabold text-red-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                BẠN LÀ GIÁN ĐIỆP
              </div>
              <p className="text-[11px] leading-relaxed text-slate-300">
                Bạn không biết địa điểm. Hãy nghe câu hỏi của mọi người, hòa nhập và mở bảng{' '}
                <strong className="text-sky-300">24 Địa điểm</strong> để đoán chính xác!
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="rounded-lg bg-sky-500/15 border border-sky-400/30 px-2.5 py-1.5">
                <div className="text-[10px] font-semibold uppercase text-sky-300">Địa điểm mật</div>
                <div className="text-sm font-black text-white">{state.mySecret.location}</div>
              </div>
              <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
                <div className="text-[10px] font-semibold uppercase text-slate-400">Vai trò của bạn</div>
                <div className="text-xs font-bold text-amber-200">{state.mySecret.role}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 24-Location Matrix Drawer */}
      {showLocations && (
        <div className="absolute inset-x-3 top-16 z-30 mx-auto max-h-[340px] sm:max-h-[430px] max-w-2xl overflow-y-auto rounded-2xl border border-sky-400/35 bg-slate-950/95 p-3.5 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
          <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
            <div>
              <div className="font-extrabold text-white">Bản đồ 24 Địa điểm Chuẩn Spyfall</div>
              <div className="text-[11px] text-slate-400">
                {isSpy
                  ? 'Gián Điệp: Nhấn trực tiếp nút Đoán trên địa điểm để lộ diện và giành chiến thắng ngay!'
                  : 'Đặc Vụ: Nhấn vào tên địa điểm để gạch chéo ghi chú loại trừ cá nhân.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLocations(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {state.locations.map((loc) => {
              const isMine = state.mySecret?.location === loc || state.revealedLocation === loc;
              const crossed = Boolean(crossedLocations[loc]);
              return (
                <div
                  key={loc}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 transition ${
                    isMine
                      ? 'border-emerald-400 bg-emerald-950/60 text-emerald-100'
                      : crossed
                      ? 'border-white/10 bg-slate-900/40 text-slate-500 line-through'
                      : 'border-white/15 bg-slate-900/80 text-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setCrossedLocations((prev) => ({ ...prev, [loc]: !prev[loc] }))
                    }
                    className="flex-1 text-left font-semibold truncate cursor-pointer"
                    title={loc}
                  >
                    {loc}
                  </button>
                  {isSpy && state.phase !== 'GAME_OVER' && (
                    confirmGuessLoc === loc ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            handleAction({ type: 'SPY_GUESS_LOCATION', location: loc });
                            setConfirmGuessLoc(null);
                            setShowLocations(false);
                          }}
                          className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-black text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          Chốt!
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmGuessLoc(null)}
                          className="rounded-lg bg-slate-700 px-1.5 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-600 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmGuessLoc(loc)}
                        className="shrink-0 rounded-lg bg-red-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-red-500 cursor-pointer"
                      >
                        Đoán
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3.5s Accusation Vote Breakdown Toast */}
      {voteBreakdown && (
        <div
          key={`acc-res-${voteBreakdown.seq}`}
          className="animate-fg-scale-in absolute inset-x-4 top-20 z-30 mx-auto max-w-md rounded-2xl border border-amber-400/50 bg-slate-950/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
            <span className="font-extrabold text-amber-300">
              Kết quả biểu quyết tố cáo{' '}
              {state.players.find((p) => p.playerId === voteBreakdown.targetId)?.name ?? 'Nghi phạm'}:{' '}
              <strong className={voteBreakdown.approved ? 'text-emerald-300' : 'text-red-300'}>
                {voteBreakdown.approved ? 'ĐỒNG THUẬN 100%' : 'KHÔNG ĐẠT'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setVoteBreakdown(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {state.players
              .filter((p) => p.playerId !== voteBreakdown.targetId)
              .map((p) => {
                const v = voteBreakdown.votes[p.playerId];
                return (
                  <span
                    key={p.playerId}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                      v === 'AGREE'
                        ? 'border border-emerald-400/40 bg-emerald-600/25 text-emerald-200'
                        : 'border border-red-400/40 bg-red-600/25 text-red-200'
                    }`}
                  >
                    {p.name}: {v === 'AGREE' ? 'Đồng ý' : 'Phản đối'}
                  </span>
                );
              })}
          </div>
        </div>
      )}

      {/* Error Toast */}
      {errorMsg && (
        <div className="absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-xl border border-red-400/50 bg-red-950/95 px-4 py-2 text-xs font-semibold text-red-100 shadow-xl backdrop-blur-md">
          {errorMsg}
        </div>
      )}

      {/* Bottom Diegetic Action Bar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2">
        {state.phase === 'GAME_OVER' ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-slate-950/94 px-4 py-3 text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">
                  {state.winnerTeam === 'AGENTS'
                    ? 'PHE ĐẶC VỤ CHIẾN THẮNG'
                    : 'GIÁN ĐIỆP CHIẾN THẮNG'}
                </div>
                <div className="text-xs text-slate-300">{state.winReason}</div>
              </div>
            </div>
            <Button size="sm" onClick={() => onRematch()}>
              <RotateCcw className="h-4 w-4" />
              Chơi ván mới
            </Button>
          </div>
        ) : state.phase === 'ACCUSATION_VOTE' && state.accusation ? (
          <div className="pointer-events-auto flex w-full max-w-xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-red-400/45 bg-slate-950/92 px-4 py-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
              <div>
                <div className="font-extrabold text-red-200">
                  {accuserPlayer?.name} tố cáo {accusationTarget?.name} là Gián Điệp!
                </div>
                <div className="text-[11px] text-slate-300">
                  Cần 100% đồng thuận ({Object.keys(state.accusation.votes).length}/
                  {state.players.length - 1} đã bỏ phiếu).
                </div>
              </div>
            </div>
            {myPlayerId === state.accusation.targetId ? (
              <span className="rounded-lg bg-red-500/20 px-3 py-1.5 font-bold text-red-200">
                Bạn đang là nghi phạm bị xét xử
              </span>
            ) : myAccusationVote ? (
              <span className="rounded-lg bg-white/10 px-3 py-1.5 font-bold text-emerald-300">
                Đã bỏ phiếu: {myAccusationVote === 'AGREE' ? 'Đồng ý' : 'Phản đối'}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => handleAction({ type: 'VOTE_ACCUSATION', agree: true })}
                >
                  <Check className="h-4 w-4" />
                  Đồng ý
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => handleAction({ type: 'VOTE_ACCUSATION', agree: false })}
                >
                  <X className="h-4 w-4" />
                  Phản đối
                </Button>
              </div>
            )}
          </div>
        ) : state.phase === 'FINAL_VOTE' ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2 rounded-2xl border border-amber-400/45 bg-slate-950/92 px-4 py-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-extrabold text-amber-300">
                <Vote className="h-4 w-4" />
                Bỏ phiếu cuối cùng — Nhấp vào Đặc vụ 3D hoặc chọn bên dưới để chỉ mặt Gián Điệp
              </span>
              <span className="font-mono text-[11px] text-slate-300">
                {Object.keys(state.finalVotes).length}/{state.players.length} phiếu
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.players
                .filter((p) => p.playerId !== myPlayerId)
                .map((p) => {
                  const vCount = incomingFinalVoteCounts[p.playerId] ?? 0;
                  return (
                    <button
                      key={p.playerId}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleAction({ type: 'FINAL_VOTE_CAST', targetId: p.playerId })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        myFinalVote === p.playerId
                          ? 'border-amber-400 bg-amber-500 text-slate-950'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      <span>{p.name}</span>
                      {vCount > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                            myFinalVote === p.playerId
                              ? 'bg-slate-950/25 text-slate-950'
                              : 'bg-amber-500/25 text-amber-300'
                          }`}
                        >
                          {vCount}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            {selectedPlayer ? (
              <>
                <div className="flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-sky-400" />
                  <span>
                    Đã chọn: <strong className="text-white">{selectedPlayer.name}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isMyQuestionTurn && (
                    <Button
                      size="sm"
                      disabled={busy || !canAskSelected}
                      onClick={() => {
                        handleAction({
                          type: 'ASK_PLAYER',
                          targetSeat: selectedPlayer.seatIndex,
                        });
                        setSelectedTargetId(null);
                      }}
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                      Chuyển lượt hỏi
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy || !canAccuseSelected}
                    onClick={() => {
                      handleAction({
                        type: 'ACCUSE_PLAYER',
                        targetId: selectedPlayer.playerId,
                      });
                      setSelectedTargetId(null);
                    }}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Tố cáo (1 lần)
                  </Button>
                  <button
                    type="button"
                    onClick={() => setSelectedTargetId(null)}
                    className="rounded-lg border border-white/15 px-2 py-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="text-slate-200">
                  {isMyQuestionTurn
                    ? 'Đèn thẩm vấn đang chiếu vào bạn! Hỏi qua Voice/Chat rồi nhấp 1 Đặc vụ 3D để chuyển lượt.'
                    : 'Nhấp trực tiếp vào Đặc vụ 3D quanh bàn để tố cáo, hoặc trao đổi qua Voice/Chat.'}
                </span>
                <div className="flex items-center gap-2">
                  {isSpy && (
                    <Button
                      size="sm"
                      onClick={() => setShowLocations(true)}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Đoán địa điểm
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAction({ type: 'START_FINAL_VOTE' })}
                    className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    Bỏ phiếu cuối
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <VictoryCelebration
        active={
          state.phase === 'GAME_OVER' && state.winningPlayerIds.includes(myPlayerId)
        }
      />
    </div>
  );
}
