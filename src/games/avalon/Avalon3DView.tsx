import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Check,
  Compass,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import {
  AVALON_ROLE_META,
  type AvalonQuestReveal,
  type AvalonViewState,
  type AvalonVoteResult,
} from '@shared/games/avalon';
import {
  playCaptureSfx,
  playCheckAlertSfx,
  playExplosionSfx,
  playFlipTickSfx,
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
  createCobbleTexture,
  createOrientalRugTexture,
  createSeatProp,
  createSkyDomeMesh,
  createStandingCandelabra,
} from '../sceneryBuilders';

function buildGoldenCrown(): THREE.Group {
  const crown = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    emissive: '#B45309',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#DC2626',
    emissive: '#EF4444',
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.14, 18), goldMat);
  crown.add(band);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 6), goldMat);
    spike.position.set(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24);
    crown.add(spike);

    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), gemMat);
    gem.position.set(Math.cos(a) * 0.27, 0, Math.sin(a) * 0.27);
    crown.add(gem);
  }
  return crown;
}

function buildQuestGrail(questNumber: number, size: number, requiredFails: number): {
  group: THREE.Group;
  cupMat: THREE.MeshStandardMaterial;
  orbMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const cupMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.3,
    metalness: 0.78,
  });
  const orbMat = new THREE.MeshStandardMaterial({
    color: '#475569',
    emissive: '#1E293B',
    emissiveIntensity: 0.4,
    roughness: 0.15,
    metalness: 0.2,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: '#64748B',
    emissive: '#000000',
    emissiveIntensity: 0,
    roughness: 0.35,
    metalness: 0.65,
  });

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 28), ringMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.03;
  group.add(baseRing);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.09, 16), cupMat);
  foot.position.y = 0.05;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.26, 12), cupMat);
  stem.position.y = 0.22;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.1, 0.28, 18), cupMat);
  bowl.position.y = 0.48;
  bowl.castShadow = true;
  group.add(foot, stem, bowl);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), orbMat);
  orb.position.y = 0.64;
  group.add(orb);

  const label = requiredFails > 1 ? `Q${questNumber} · ${size} (2F)` : `Q${questNumber} · ${size}`;
  const badgeTex = createBadgeTexture(label, '#1E1B4B', '#FDE68A');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
  sprite.position.set(0, 1.02, 0);
  sprite.scale.set(0.86, 0.28, 1);
  group.add(sprite);

  return { group, cupMat, orbMat, ringMat };
}

function buildSilverShield(): THREE.Group {
  const shield = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    emissive: '#38BDF8',
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.85,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    color: '#2563EB',
    roughness: 0.35,
    metalness: 0.3,
  });

  const shape = new THREE.Shape();
  shape.moveTo(0, -0.32);
  shape.lineTo(0.24, -0.1);
  shape.lineTo(0.26, 0.26);
  shape.lineTo(-0.26, 0.26);
  shape.lineTo(-0.24, -0.1);
  shape.closePath();

  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015 }),
    silverMat
  );
  body.castShadow = true;
  shield.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.095), crestMat);
  stripe.position.set(0, 0, 0.025);
  shield.add(stripe);

  shield.position.y = 0.36;
  return shield;
}

function buildKnightAvatar(colorHex: string, name: string): {
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  voiceRingMat: THREE.MeshStandardMaterial;
  shieldGroup: THREE.Group;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.28,
    metalness: 0.8,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.42,
    metalness: 0.72,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    color: colorHex || '#4F46E5',
    roughness: 0.72,
    metalness: 0.08,
  });

  // Base pedestal highlight ring
  const ringMat = new THREE.MeshStandardMaterial({
    color: colorHex || '#6366F1',
    emissive: '#000000',
    emissiveIntensity: 0,
    roughness: 0.3,
    metalness: 0.5,
  });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 12, 32), ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 0.06;
  group.add(ringMesh);

  // Speaking voice ring
  const voiceRingMat = new THREE.MeshStandardMaterial({
    color: '#22C55E',
    emissive: '#22C55E',
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0,
  });
  const voiceRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 10, 32), voiceRingMat);
  voiceRing.rotation.x = Math.PI / 2;
  voiceRing.position.y = 0.08;
  group.add(voiceRing);

  // Armored torso + royal tabard cloak
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.02, 14), steelMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  group.add(torso);

  const tabard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.88, 0.14), cloakMat);
  tabard.position.set(0, 0.52, 0.34);
  group.add(tabard);

  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.96, 0.12), cloakMat);
  cape.position.set(0, 0.54, -0.34);
  cape.rotation.x = 0.12;
  group.add(cape);

  // Shoulder pauldrons
  for (const sx of [-0.38, 0.38]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), steelMat);
    pauldron.position.set(sx, 0.98, 0);
    pauldron.castShadow = true;
    group.add(pauldron);
  }

  // Knight great-helm
  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.4, 16), steelMat);
  helm.position.y = 1.3;
  helm.castShadow = true;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), steelMat);
  dome.position.y = 1.5;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), darkSteelMat);
  visor.position.set(0, 1.34, 0.22);
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 8), cloakMat);
  plume.position.set(0, 1.72, -0.05);
  plume.rotation.x = -0.35;
  group.add(helm, dome, visor, plume);

  // Proposed Knight Silver Shield positioned cleanly outside table rim (r = 4.95 - 0.80 = 4.15 > 3.85)
  const shieldGroup = buildSilverShield();
  shieldGroup.position.set(0, 1.44, 0.8);
  shieldGroup.visible = false;
  group.add(shieldGroup);

  // Floating nameplate sprite
  const badgeTex = createBadgeTexture(name, '#1E1B4B', '#F8FAFC');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTex, transparent: true }));
  sprite.position.set(0, 2.25, 0);
  sprite.scale.set(1.48, 0.48, 1);
  group.add(sprite);

  // Raycast hit cylinder
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 2.0, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 1.0;
  group.add(hitMesh);

  return { group, ringMat, voiceRingMat, shieldGroup, hitMesh };
}

interface KnightVisualRecord {
  playerId: string;
  seatIndex: number;
  x: number;
  z: number;
  group: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  voiceRingMat: THREE.MeshStandardMaterial;
  shieldGroup: THREE.Group;
  hitMesh: THREE.Mesh;
}

interface GrailVisualRecord {
  questIdx: number;
  cupMat: THREE.MeshStandardMaterial;
  orbMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
}

export function Avalon3DView({
  room,
  myPlayerId,
  speakingIds = {},
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as AvalonViewState | null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const stateRef = useRef<AvalonViewState | null>(state);
  const speakingRef = useRef<Record<string, boolean>>(speakingIds);
  const assassinTargetRef = useRef<string | null>(null);
  const onActionRef = useRef(onAction);

  const [webglFailed, setWebglFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [showRoleCard, setShowRoleCard] = useState(true);
  const [showChronicle, setShowChronicle] = useState(false);
  const [assassinTargetId, setAssassinTargetId] = useState<string | null>(null);
  const [voteReveal, setVoteReveal] = useState<AvalonVoteResult | null>(null);
  const [questReveal, setQuestReveal] = useState<{
    data: AvalonQuestReveal;
    cards: Array<'SUCCESS' | 'FAIL'>;
    revealedCount: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  stateRef.current = state;
  speakingRef.current = speakingIds;
  assassinTargetRef.current = assassinTargetId;
  onActionRef.current = onAction;

  const prevWinnerRef = useRef<string | null>(null);
  const prevVoteSeqRef = useRef<number | null>(null);
  const prevQuestSeqRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<AvalonViewState['phase'] | null>(null);
  const prevProposalLenRef = useRef<number | null>(null);
  const prevTeamVoteCountRef = useRef<number | null>(null);
  const prevQuestCardCountRef = useRef<number | null>(null);
  const voteTimersRef = useRef<number[]>([]);
  const questTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      voteTimersRef.current.forEach((id) => window.clearTimeout(id));
      questTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Remote & local SFX, Vote Token Reveal Banner & One-by-One Quest Suspense Reveal
  useEffect(() => {
    if (!state) return;

    // 1. Winner SFX gated per player
    const win = state.winnerTeam ?? null;
    if (win && win !== prevWinnerRef.current) {
      if (state.winningPlayerIds.includes(myPlayerId)) {
        playWinSfx();
      } else {
        playLoseSfx();
      }
    }
    prevWinnerRef.current = win;

    // 2. Simultaneous Vote Token Reveal Banner (4.2s)
    const lv = state.lastVoteResult;
    if (lv && prevVoteSeqRef.current !== null && lv.seq > prevVoteSeqRef.current) {
      voteTimersRef.current.forEach((id) => window.clearTimeout(id));
      voteTimersRef.current = [];
      setVoteReveal(lv);
      const count = state.players.length;
      for (let i = 0; i < count; i++) {
        const tid = window.setTimeout(() => playFlipTickSfx(i), i * 60);
        voteTimersRef.current.push(tid);
      }
      const dismissId = window.setTimeout(() => {
        setVoteReveal((cur) => (cur?.seq === lv.seq ? null : cur));
      }, 4200);
      voteTimersRef.current.push(dismissId);
    }
    prevVoteSeqRef.current = lv ? lv.seq : 0;

    // 3. One-by-One Quest Card Suspense Reveal (520ms per card)
    const qr = state.lastQuestReveal;
    if (qr && prevQuestSeqRef.current !== null && qr.seq > prevQuestSeqRef.current) {
      questTimersRef.current.forEach((id) => window.clearTimeout(id));
      questTimersRef.current = [];
      const successCount = Math.max(0, qr.size - qr.failCount);
      const cards: Array<'SUCCESS' | 'FAIL'> = [
        ...Array<'SUCCESS'>(successCount).fill('SUCCESS'),
        ...Array<'FAIL'>(qr.failCount).fill('FAIL'),
      ];
      setQuestReveal({ data: qr, cards, revealedCount: 0 });

      cards.forEach((cardType, idx) => {
        const tid = window.setTimeout(() => {
          setQuestReveal((cur) =>
            cur && cur.data.seq === qr.seq ? { ...cur, revealedCount: idx + 1 } : cur
          );
          if (cardType === 'FAIL') {
            playExplosionSfx();
          } else {
            playFlipTickSfx(idx);
          }
          if (idx === cards.length - 1) {
            const finalSfxId = window.setTimeout(() => {
              if (qr.status === 'SUCCESS') playCaptureSfx(true);
              else playCheckAlertSfx();
            }, 220);
            questTimersRef.current.push(finalSfxId);
          }
        }, (idx + 1) * 520);
        questTimersRef.current.push(tid);
      });

      const dismissId = window.setTimeout(() => {
        setQuestReveal((cur) => (cur && cur.data.seq === qr.seq ? null : cur));
      }, cards.length * 520 + 2800);
      questTimersRef.current.push(dismissId);
    }
    prevQuestSeqRef.current = qr ? qr.seq : 0;

    // 4. Phase / remote action SFX
    if (prevPhaseRef.current !== null) {
      if (state.phase === 'ASSASSINATE_MERLIN' && prevPhaseRef.current !== 'ASSASSINATE_MERLIN') {
        playCheckAlertSfx();
      } else if (
        state.phase !== prevPhaseRef.current ||
        (prevProposalLenRef.current !== null && state.proposedTeamIds.length !== prevProposalLenRef.current) ||
        (prevTeamVoteCountRef.current !== null && state.teamVoteCount > prevTeamVoteCountRef.current) ||
        (prevQuestCardCountRef.current !== null && state.questCardCount > prevQuestCardCountRef.current)
      ) {
        if (state.phase !== 'GAME_OVER') {
          playMoveSfx();
        }
      }
    }
    prevPhaseRef.current = state.phase;
    prevProposalLenRef.current = state.proposedTeamIds.length;
    prevTeamVoteCountRef.current = state.teamVoteCount;
    prevQuestCardCountRef.current = state.questCardCount;
  }, [state, myPlayerId]);

  useEffect(() => {
    if (state?.phase !== 'ASSASSINATE_MERLIN') {
      setAssassinTargetId(null);
    }
  }, [state?.phase]);

  const myPlayer = useMemo(
    () => state?.players.find((p) => p.playerId === myPlayerId) ?? null,
    [state?.players, myPlayerId]
  );

  const leaderPlayer = useMemo(
    () => state?.players.find((p) => p.seatIndex === state.leaderSeat) ?? null,
    [state?.players, state?.leaderSeat]
  );

  const isLeader =
    !!state && myPlayer !== null && myPlayer.seatIndex === state.leaderSeat;
  const isAssassin = state?.myInfo?.role === 'ASSASSIN';
  const isOnQuest = Boolean(state?.proposedTeamIds.includes(myPlayerId));
  const currentQuest = state?.quests[state.currentQuestIdx] ?? null;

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
    cameraRef.current.position.set(0, 6.6, 12.2);
    controlsRef.current.target.set(0, 1.35, -0.7);
    controlsRef.current.update();
  }, []);

  const sceneKey = useMemo(() => {
    if (!state) return '';
    const pKey = state.players
      .map((p) => `${p.seatIndex}:${p.playerId}:${p.name}:${p.color}`)
      .join('|');
    const qKey = state.quests.map((q) => `${q.size}-${q.requiredFails}`).join(',');
    return `${pKey}__${qKey}`;
  }, [state]);

  // Build Three.js Arthurian Castle Round Table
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
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0C1021');
    scene.fog = new THREE.Fog('#0C1021', 26, 66);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 165);
    camera.position.set(0, 6.6, 12.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.35, -0.7);
    controls.minDistance = 6.5;
    controls.maxDistance = 14.2;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minPolarAngle = 0.24;
    controls.update();
    controlsRef.current = controls;

    // Castle Hall lighting (warm stone bounce + vibrant torchlight)
    const hemi = new THREE.HemisphereLight('#E0E7FF', '#2D2438', 0.85);
    scene.add(hemi);

    const sunSpot = new THREE.SpotLight('#FEF3C7', 3.0, 34, Math.PI / 3.1, 0.5, 1);
    sunSpot.position.set(0, 13, 3);
    sunSpot.castShadow = true;
    sunSpot.shadow.mapSize.set(1024, 1024);
    scene.add(sunSpot);

    const torchLeft = new THREE.PointLight('#FB923C', 3.2, 24);
    torchLeft.position.set(-7.5, 4.5, -5.5);
    scene.add(torchLeft);

    const torchRight = new THREE.PointLight('#FB923C', 3.2, 24);
    torchRight.position.set(7.5, 4.5, -5.5);
    scene.add(torchRight);

    const mysticRim = new THREE.DirectionalLight('#818CF8', 0.65);
    mysticRim.position.set(0, 8, -10);
    scene.add(mysticRim);

    // Warmed Stone Castle Flagstone Floor (r = 34)
    const flagstoneTex = createCobbleTexture('#3B4256', '#1E2436', 9);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(34, 64),
      new THREE.MeshStandardMaterial({ map: flagstoneTex, roughness: 0.86, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Torchlit Great Hall of Camelot Environment (isolated sceneryGroup)
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Starry cathedral vault dome
    sceneryGroup.add(createSkyDomeMesh('#060814', '#101633', '#1B234A', 84));

    // Royal Gold & Sapphire Pendragon Medallion Carpet (r = 6.8 at Y = 0.008)
    const carpetTex = createOrientalRugTexture('#1E3A8A', '#D4AF37', '#7F1D1D');
    const royalCarpet = new THREE.Mesh(
      new THREE.CircleGeometry(6.8, 64),
      new THREE.MeshStandardMaterial({ map: carpetTex, roughness: 0.9 })
    );
    royalCarpet.rotation.x = -Math.PI / 2;
    royalCarpet.position.y = 0.008;
    royalCarpet.receiveShadow = true;
    sceneryGroup.add(royalCarpet);

    // 6 Enriched Stone Pillars at r = 10.2 with separated lower torches (Y = 2.95) & higher banners (Y = 4.9..7.2)
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#414962', roughness: 0.84 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: '#56607E', roughness: 0.8 });
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.42,
      metalness: 0.78,
    });
    const bannerGoldMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.3,
      metalness: 0.8,
    });
    const bannerCobaltMat = new THREE.MeshStandardMaterial({
      color: '#1D4ED8',
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    const bannerCrimsonMat = new THREE.MeshStandardMaterial({
      color: '#991B1B',
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: '#F97316',
      transparent: true,
      opacity: 0.9,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
    const animatedFlames: Array<{ mesh: THREE.Mesh; phase: number; baseY: number }> = [];

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = Math.cos(a) * 10.2;
      const pz = Math.sin(a) * 10.2;

      const pillarGrp = new THREE.Group();
      pillarGrp.position.set(px, 0, pz);
      pillarGrp.lookAt(0, 0, 0);

      // Carved stone plinth base
      const plinthBot = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 1.5), stoneTrimMat);
      plinthBot.position.y = 0.21;
      const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.28, 1.22), pillarMat);
      plinthTop.position.y = 0.56;

      // Fluted stone shaft
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 7.6, 12), pillarMat);
      pillar.position.y = 4.45;

      // Carved stone capital + gold necking ring
      const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 16), bannerGoldMat);
      neckRing.rotation.x = Math.PI / 2;
      neckRing.position.y = 8.05;
      const capital = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.52, 1.48), stoneTrimMat);
      capital.position.y = 8.42;

      // Wrought-iron wall torch mounted lower (Y = 2.95) and rotated aside so flames NEVER burn banners
      const torchMount = new THREE.Group();
      torchMount.rotation.y = i % 2 === 0 ? 0.52 : -0.52;
      const bracketArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.62), ironMat);
      bracketArm.position.set(0, 2.8, 0.58);
      const torchCup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.085, 0.32, 10), ironMat);
      torchCup.position.set(0, 2.95, 0.82);
      const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 8), outerFlameMat);
      flameOuter.position.set(0, 3.3, 0.82);
      const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.32, 7), innerFlameMat);
      flameInner.position.set(0, 3.24, 0.82);
      torchMount.add(bracketArm, torchCup, flameOuter, flameInner);
      animatedFlames.push({ mesh: flameOuter, phase: i * 1.15, baseY: 3.3 });

      // Royal Cobalt / Crimson Heraldic Banner mounted higher (Y = 4.9..7.2) cleanly above torch
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.34, 8), bannerGoldMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, 7.2, 0.62);
      const clothMat = i % 2 === 0 ? bannerCobaltMat : bannerCrimsonMat;
      const bannerCloth = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.8, 0.04), clothMat);
      bannerCloth.position.set(0, 6.3, 0.62);
      const bannerPoint = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.5, 4), clothMat);
      bannerPoint.rotation.y = Math.PI / 4;
      bannerPoint.rotation.x = Math.PI;
      bannerPoint.scale.set(1.4, 1, 0.08);
      bannerPoint.position.set(0, 5.15, 0.62);
      const crestDiamond = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.06), bannerGoldMat);
      crestDiamond.rotation.z = Math.PI / 4;
      crestDiamond.position.set(0, 6.36, 0.64);

      pillarGrp.add(
        plinthBot,
        plinthTop,
        pillar,
        neckRing,
        capital,
        torchMount,
        rod,
        bannerCloth,
        bannerPoint,
        crestDiamond
      );
      sceneryGroup.add(pillarGrp);
    }

    // Procedural Stained-Glass Lancet Window Texture (Sapphire, Gold & Ruby)
    const sgCanvas = document.createElement('canvas');
    sgCanvas.width = 256;
    sgCanvas.height = 512;
    const sgCtx = sgCanvas.getContext('2d')!;
    sgCtx.fillStyle = '#0B1024';
    sgCtx.fillRect(0, 0, 256, 512);

    const sgGrad = sgCtx.createLinearGradient(0, 0, 0, 512);
    sgGrad.addColorStop(0, '#1D4ED8');
    sgGrad.addColorStop(0.35, '#2563EB');
    sgGrad.addColorStop(0.68, '#991B1B');
    sgGrad.addColorStop(1, '#1E3A8A');
    sgCtx.fillStyle = sgGrad;
    sgCtx.beginPath();
    sgCtx.moveTo(24, 500);
    sgCtx.lineTo(24, 175);
    sgCtx.quadraticCurveTo(24, 48, 128, 16);
    sgCtx.quadraticCurveTo(232, 48, 232, 175);
    sgCtx.lineTo(232, 500);
    sgCtx.closePath();
    sgCtx.fill();

    // Jewel-toned geometric stained glass diamonds & rose medallion
    sgCtx.fillStyle = '#F59E0B';
    sgCtx.beginPath();
    sgCtx.arc(128, 138, 46, 0, Math.PI * 2);
    sgCtx.fill();
    sgCtx.fillStyle = '#DC2626';
    sgCtx.beginPath();
    sgCtx.arc(128, 138, 28, 0, Math.PI * 2);
    sgCtx.fill();
    sgCtx.fillStyle = '#FEF08A';
    sgCtx.beginPath();
    sgCtx.arc(128, 138, 12, 0, Math.PI * 2);
    sgCtx.fill();

    for (let row = 0; row < 4; row++) {
      const cy = 235 + row * 68;
      sgCtx.fillStyle = row % 2 === 0 ? '#FACC15' : '#38BDF8';
      sgCtx.beginPath();
      sgCtx.moveTo(128, cy - 22);
      sgCtx.lineTo(156, cy);
      sgCtx.lineTo(128, cy + 22);
      sgCtx.lineTo(100, cy);
      sgCtx.closePath();
      sgCtx.fill();
    }

    // Lead mullion tracery lines
    sgCtx.strokeStyle = '#0F172A';
    sgCtx.lineWidth = 8;
    sgCtx.beginPath();
    sgCtx.moveTo(128, 18);
    sgCtx.lineTo(128, 500);
    for (let y = 195; y <= 465; y += 68) {
      sgCtx.moveTo(24, y);
      sgCtx.lineTo(232, y);
    }
    sgCtx.stroke();

    const stainedGlassTex = new THREE.CanvasTexture(sgCanvas);
    stainedGlassTex.colorSpace = THREE.SRGBColorSpace;
    const stainedGlassMat = new THREE.MeshStandardMaterial({
      map: stainedGlassTex,
      emissiveMap: stainedGlassTex,
      emissive: '#FFFFFF',
      emissiveIntensity: 0.92,
      roughness: 0.22,
    });

    // Outer Great Hall (r = 15.8..17.0, strictly outside maxDistance = 14.2, castShadow = false)
    const hallBayCount = 8;
    const hallR = 16.8;
    const hallWallMat = new THREE.MeshStandardMaterial({ color: '#3B4256', roughness: 0.86 });
    const shieldSilverMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.3,
      metalness: 0.82,
    });

    for (let i = 0; i < hallBayCount; i++) {
      const ang = (i / hallBayCount) * Math.PI * 2;
      const bay = new THREE.Group();
      bay.position.set(Math.cos(ang) * hallR, 0, Math.sin(ang) * hallR);
      bay.lookAt(0, 0, 0);

      // Castle stone backing wall
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14.4, 13.5, 1.1), hallWallMat);
      wall.position.set(0, 6.75, -0.55);
      bay.add(wall);

      // Left & right gothic buttress piers
      for (const sx of [-5.4, 5.4]) {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.0, 13.5, 1.85), pillarMat);
        pier.position.set(sx, 6.75, 0.15);
        bay.add(pier);

        // Mounted heraldic shield + crossed swords on alternating piers
        if (sx > 0) {
          const shield = new THREE.Mesh(
            new THREE.CylinderGeometry(0.86, 0.58, 0.15, 6),
            i % 2 === 0 ? bannerCobaltMat : bannerCrimsonMat
          );
          shield.rotation.x = Math.PI / 2;
          shield.position.set(sx, 4.4, 1.15);
          const shieldRim = new THREE.Mesh(
            new THREE.TorusGeometry(0.78, 0.075, 8, 6),
            bannerGoldMat
          );
          shieldRim.position.set(sx, 4.4, 1.21);
          for (const dir of [-1, 1]) {
            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.35, 0.05), shieldSilverMat);
            blade.position.set(sx, 4.4, 1.11);
            blade.rotation.z = dir * 0.55;
            bay.add(blade);
          }
          bay.add(shield, shieldRim);
        }
      }

      // Gothic pointed arch lintel framing the lancet windows
      const archCrown = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.25, 1.55), stoneTrimMat);
      archCrown.position.set(0, 12.8, 0.08);
      bay.add(archCrown);

      // Twin Stained-Glass Lancet Windows inside the gothic bay
      for (const wx of [-1.95, 1.95]) {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 7.6, 0.34), stoneTrimMat);
        winFrame.position.set(wx, 5.6, 0.12);
        const winPane = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 7.0), stainedGlassMat);
        winPane.position.set(wx, 5.6, 0.32);
        bay.add(winFrame, winPane);
      }

      sceneryGroup.add(bay);
    }

    // 4 Flaming Iron Floor Braziers around the hall perimeter (r = 15.8)
    for (let i = 0; i < 4; i++) {
      const ba = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const brazier = new THREE.Group();
      brazier.position.set(Math.cos(ba) * 15.8, 0, Math.sin(ba) * 15.8);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 1.4, 8), ironMat);
      pedestal.position.y = 0.7;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.48, 0.58, 12), ironMat);
      bowl.position.y = 1.58;
      const coal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.78, 0.78, 0.16, 12),
        new THREE.MeshStandardMaterial({
          color: '#7C2D12',
          emissive: '#EA580C',
          emissiveIntensity: 1.4,
        })
      );
      coal.position.y = 1.84;
      const bFlameOut = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.28, 8), outerFlameMat);
      bFlameOut.position.y = 2.42;
      const bFlameIn = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.82, 7), innerFlameMat);
      bFlameIn.position.y = 2.25;
      animatedFlames.push({ mesh: bFlameOut, phase: i * 1.7 + 0.5, baseY: 2.42 });

      brazier.add(pedestal, bowl, coal, bFlameOut, bFlameIn);
      sceneryGroup.add(brazier);
    }

    // 2 Golden Standing Candelabras flanking the rear royal archway (r = 16.0)
    for (const cx of [-4.8, 4.8]) {
      const cand = createStandingCandelabra();
      cand.group.position.set(cx, 0, -15.25);
      sceneryGroup.add(cand.group);
      cand.flames.forEach((fl, fi) => {
        animatedFlames.push({ mesh: fl, phase: cx + fi * 0.9, baseY: fl.position.y });
      });
    }

    // Arthurian Round Table
    const woodTex = createWoodTexture('#4A2914', '#231106', 2, 73);
    const feltTex = createFeltTexture('#1E2656', '#101638', 3);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#EAB308',
      roughness: 0.28,
      metalness: 0.84,
    });

    const tableBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 2.0, 0.96, 24),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.6 })
    );
    tableBase.position.y = 0.48;
    scene.add(tableBase);

    const tableOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(3.75, 3.85, 0.26, 56),
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.44, metalness: 0.1 })
    );
    tableOuter.position.y = 0.98;
    tableOuter.castShadow = true;
    tableOuter.receiveShadow = true;
    scene.add(tableOuter);

    const tableCloth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.32, 3.32, 0.05, 56),
      new THREE.MeshStandardMaterial({ map: feltTex, roughness: 0.88 })
    );
    tableCloth.position.y = 1.1;
    tableCloth.receiveShadow = true;
    scene.add(tableCloth);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(3.32, 0.045, 10, 56), goldMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 1.13;
    scene.add(goldRing);

    // Ceremonial Excalibur Sword resting flat on a crimson velvet & gold cushion (Y = 1.125..1.18)
    const swordGroup = new THREE.Group();
    const cushionVelvetMat = new THREE.MeshStandardMaterial({
      color: '#7F1D1D',
      roughness: 0.88,
      metalness: 0.04,
    });
    const cushionPad = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.055, 0.62), cushionVelvetMat);
    cushionPad.position.set(0.02, 0.0275, 0);
    cushionPad.receiveShadow = true;
    const cushionTrim = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.014, 0.66), goldMat);
    cushionTrim.position.set(0.02, 0.052, 0);
    swordGroup.add(cushionPad, cushionTrim);

    // Two low gold-velvet sword cradle bolsters under blade so blade/hilt/pommel stay collinear & supported
    for (const cx of [-0.35, 0.88]) {
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.24), goldMat);
      cradle.position.set(cx, 0.068, 0);
      swordGroup.add(cradle);
    }

    const swordCenterY = 0.095;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.028, 0.14),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.18, metalness: 0.92 })
    );
    blade.position.set(0.3, swordCenterY, 0);
    const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.072, 0.54), goldMat);
    crossguard.position.set(-0.75, swordCenterY, 0);
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.48, 10),
      new THREE.MeshStandardMaterial({ color: '#5A1414', roughness: 0.7 })
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(-1.04, swordCenterY, 0);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), goldMat);
    pommel.scale.set(1, 0.58, 1);
    pommel.position.set(-1.32, swordCenterY, 0);
    swordGroup.add(blade, crossguard, grip, pommel);
    swordGroup.position.set(0.1, 1.125, 1.18);
    swordGroup.rotation.y = 0.06;
    scene.add(swordGroup);

    // 5 Glowing 3D Quest Grails arranged along an arc on the Round Table
    const grails: GrailVisualRecord[] = [];
    current.quests.forEach((q, idx) => {
      const built = buildQuestGrail(q.questNumber, q.size, q.requiredFails);
      const tNorm = (idx - 2) / 2; // -1 .. +1
      const gx = tNorm * 2.15;
      const gz = -0.55 + Math.abs(tNorm) * 0.42;
      built.group.position.set(gx, 1.12, gz);
      scene.add(built.group);
      grails.push({
        questIdx: idx,
        cupMat: built.cupMat,
        orbMat: built.orbMat,
        ringMat: built.ringMat,
      });
    });

    // Floating Golden Leader Crown
    const leaderCrown = buildGoldenCrown();
    leaderCrown.position.set(0, 2.5, 0);
    scene.add(leaderCrown);

    // Seated 3D Knights & Dynamically Matched Camelot Thrones (r = 5.88) around the Round Table
    const radius = 4.95;
    const count = Math.max(1, current.players.length);
    const knights: KnightVisualRecord[] = [];
    const hitTargets: THREE.Mesh[] = [];

    current.players.forEach((p, idx) => {
      const angle = (idx / count) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const built = buildKnightAvatar(p.color, p.name);
      built.group.position.set(x, 0, z);
      built.group.lookAt(0, 0, 0);
      built.hitMesh.userData = { playerId: p.playerId };
      scene.add(built.group);

      // Dynamically aligned Camelot throne behind each knight at r = 5.88 (zero crooked gaps or clipping)
      const throne = createSeatProp('throne', '#7F1D1D');
      throne.position.set(Math.cos(angle) * 5.88, 0, Math.sin(angle) * 5.88);
      throne.lookAt(0, 0, 0);
      throne.scale.setScalar(0.8);
      sceneryGroup.add(throne);

      hitTargets.push(built.hitMesh);
      knights.push({
        playerId: p.playerId,
        seatIndex: p.seatIndex,
        x,
        z,
        group: built.group,
        ringMat: built.ringMat,
        voiceRingMat: built.voiceRingMat,
        shieldGroup: built.shieldGroup,
        hitMesh: built.hitMesh,
      });
    });

    // Raycasting with < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getKnightAtEvent = (e: PointerEvent): string | null => {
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

    const isKnightClickable = (pid: string): boolean => {
      const st = stateRef.current;
      if (!st) return false;
      const me = st.players.find((p) => p.playerId === myPlayerId);
      if (st.phase === 'TEAM_PROPOSAL' && me?.seatIndex === st.leaderSeat) {
        return true;
      }
      if (
        st.phase === 'ASSASSINATE_MERLIN' &&
        st.myInfo?.role === 'ASSASSIN' &&
        pid !== myPlayerId
      ) {
        return true;
      }
      return false;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const pid = getKnightAtEvent(e);
      renderer.domElement.style.cursor =
        pid && isKnightClickable(pid) ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist >= 6) return;
      const pid = getKnightAtEvent(e);
      if (!pid || !isKnightClickable(pid)) return;
      const st = stateRef.current;
      if (!st) return;

      if (st.phase === 'TEAM_PROPOSAL') {
        onActionRef.current({ type: 'TOGGLE_MEMBER', targetId: pid }).then((err) => {
          if (err) setErrorMsg(err);
          else setErrorMsg(null);
        });
      } else if (st.phase === 'ASSASSINATE_MERLIN') {
        setAssassinTargetId(pid);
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

    const crownTarget = new THREE.Vector3(0, 2.6, 0);
    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      const cur = stateRef.current;
      const speaking = speakingRef.current;
      const assTarget = assassinTargetRef.current;

      // Subtle torch, brazier & candelabra flame flicker
      torchLeft.intensity = 3.0 + Math.sin(t * 7.2) * 0.32;
      torchRight.intensity = 3.0 + Math.cos(t * 6.4) * 0.32;
      for (let i = 0; i < animatedFlames.length; i++) {
        const fl = animatedFlames[i];
        const flick = 1 + Math.sin(t * 9.5 + fl.phase) * 0.16 + Math.cos(t * 14.2 + fl.phase) * 0.08;
        fl.mesh.scale.set(1 + Math.sin(t * 7.0 + fl.phase) * 0.07, flick, 1);
        fl.mesh.position.y = fl.baseY + (flick - 1) * 0.14;
      }

      if (cur) {
        // Update 5 Quest Grails
        for (const g of grails) {
          const q = cur.quests[g.questIdx];
          if (!q) continue;
          const isCurrent = g.questIdx === cur.currentQuestIdx && cur.phase !== 'GAME_OVER' && cur.phase !== 'ASSASSINATE_MERLIN';
          if (q.status === 'SUCCESS') {
            g.orbMat.color.set('#3B82F6');
            g.orbMat.emissive.set('#2563EB');
            g.orbMat.emissiveIntensity = 1.65;
            g.ringMat.color.set('#60A5FA');
            g.ringMat.emissive.set('#2563EB');
            g.ringMat.emissiveIntensity = 0.9;
            g.cupMat.color.set('#DBEAFE');
          } else if (q.status === 'FAIL') {
            g.orbMat.color.set('#EF4444');
            g.orbMat.emissive.set('#DC2626');
            g.orbMat.emissiveIntensity = 1.65;
            g.ringMat.color.set('#F87171');
            g.ringMat.emissive.set('#DC2626');
            g.ringMat.emissiveIntensity = 0.9;
            g.cupMat.color.set('#FCA5A5');
          } else if (isCurrent) {
            g.orbMat.color.set('#FBBF24');
            g.orbMat.emissive.set('#D97706');
            g.orbMat.emissiveIntensity = 1.2 + Math.sin(t * 4.5) * 0.45;
            g.ringMat.color.set('#FACC15');
            g.ringMat.emissive.set('#D97706');
            g.ringMat.emissiveIntensity = 0.95;
            g.cupMat.color.set('#FDE68A');
          } else {
            g.orbMat.color.set('#475569');
            g.orbMat.emissive.set('#0F172A');
            g.orbMat.emissiveIntensity = 0.2;
            g.ringMat.color.set('#475569');
            g.ringMat.emissive.set('#000000');
            g.ringMat.emissiveIntensity = 0;
            g.cupMat.color.set('#94A3B8');
          }
        }

        // Move floating Golden Crown over Leader
        const leaderRec = knights.find((k) => k.seatIndex === cur.leaderSeat);
        if (leaderRec) {
          crownTarget.set(leaderRec.x, 2.75 + Math.sin(t * 3) * 0.1, leaderRec.z);
          leaderCrown.position.lerp(crownTarget, Math.min(1, dt * 6));
          leaderCrown.rotation.y = t * 1.1;
          leaderCrown.visible = true;
        } else {
          leaderCrown.visible = false;
        }

        const knownEvil = cur.myInfo?.knownEvilIds ?? [];
        const mysticIds = cur.myInfo?.mysticCandidateIds ?? [];

        // Update Knights: Silver Shields, Night-Vision rings, Speaking rings
        for (const k of knights) {
          const isProposed = cur.proposedTeamIds.includes(k.playerId);
          k.shieldGroup.visible = isProposed;
          if (isProposed) {
            k.shieldGroup.position.y = 1.44 + Math.sin(t * 3.5 + k.seatIndex) * 0.05;
          }

          const isAssTarget = assTarget === k.playerId;
          const isRevealedEvil = cur.players.find((p) => p.playerId === k.playerId)?.revealedTeam === 'EVIL';
          const isKnownEvil = knownEvil.includes(k.playerId);
          const isMystic = mysticIds.includes(k.playerId);

          if (isAssTarget) {
            k.ringMat.color.set('#EF4444');
            k.ringMat.emissive.set('#DC2626');
            k.ringMat.emissiveIntensity = 1.9 + Math.sin(t * 8) * 0.5;
          } else if (isProposed) {
            k.ringMat.color.set('#38BDF8');
            k.ringMat.emissive.set('#0284C7');
            k.ringMat.emissiveIntensity = 1.35;
          } else if (isRevealedEvil || isKnownEvil) {
            k.ringMat.color.set('#DC2626');
            k.ringMat.emissive.set('#991B1B');
            k.ringMat.emissiveIntensity = 0.95;
          } else if (isMystic) {
            k.ringMat.color.set('#A855F7');
            k.ringMat.emissive.set('#7C3AED');
            k.ringMat.emissiveIntensity = 0.95;
          } else {
            k.ringMat.emissive.set('#000000');
            k.ringMat.emissiveIntensity = 0;
          }

          const isSpeaking = Boolean(speaking[k.playerId]);
          const targetOp = isSpeaking ? 0.75 + Math.sin(t * 8) * 0.2 : 0;
          k.voiceRingMat.opacity += (targetOp - k.voiceRingMat.opacity) * Math.min(1, dt * 10);
        }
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
    };
  }, [sceneKey, myPlayerId]);

  if (!state) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl">
        Đang khởi tạo bàn Kháng Chiến Bàn Tròn...
      </div>
    );
  }

  const is2DView = webglFailed || viewMode === '2d';
  const myRoleMeta = state.myInfo ? AVALON_ROLE_META[state.myInfo.role] : null;
  const knownEvilNames = (state.myInfo?.knownEvilIds ?? [])
    .map((id) => state.players.find((p) => p.playerId === id)?.name)
    .filter(Boolean) as string[];
  const mysticNames = (state.myInfo?.mysticCandidateIds ?? [])
    .map((id) => state.players.find((p) => p.playerId === id)?.name)
    .filter(Boolean) as string[];

  const assassinTargetPlayer = assassinTargetId
    ? state.players.find((p) => p.playerId === assassinTargetId) ?? null
    : null;

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl select-none">
      {/* 3D Canvas kept mounted to avoid WebGL churn */}
      {!webglFailed && (
        <div
          ref={containerRef}
          className={is2DView ? 'hidden' : 'absolute inset-0 h-full w-full'}
        />
      )}

      {/* Playable 2D Arthurian Round Table Board */}
      {is2DView && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_#1E2656_0%,_#0C1021_75%)] p-4 pt-20 pb-28 overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full max-w-2xl">
            {state.players.map((p) => {
              const isL = p.seatIndex === state.leaderSeat;
              const isProp = state.proposedTeamIds.includes(p.playerId);
              const isKnownEvil = state.myInfo?.knownEvilIds.includes(p.playerId);
              const isMystic = state.myInfo?.mysticCandidateIds.includes(p.playerId);
              const isSpeaking = Boolean(speakingIds[p.playerId]);
              const canClick =
                (state.phase === 'TEAM_PROPOSAL' && isLeader) ||
                (state.phase === 'ASSASSINATE_MERLIN' && isAssassin && p.playerId !== myPlayerId);
              return (
                <button
                  key={p.playerId}
                  type="button"
                  disabled={!canClick || busy}
                  onClick={() => {
                    if (state.phase === 'TEAM_PROPOSAL') {
                      handleAction({ type: 'TOGGLE_MEMBER', targetId: p.playerId });
                    } else if (state.phase === 'ASSASSINATE_MERLIN') {
                      setAssassinTargetId(p.playerId);
                      playMoveSfx();
                    }
                  }}
                  className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition ${
                    assassinTargetId === p.playerId
                      ? 'border-red-500 bg-red-950/60 ring-1 ring-red-400/70'
                      : isProp
                      ? 'border-sky-400 bg-sky-950/55 ring-1 ring-sky-400/50'
                      : isSpeaking
                      ? 'border-emerald-400/70 bg-slate-900/90'
                      : 'border-white/15 bg-slate-900/80'
                  } ${canClick ? 'cursor-pointer hover:border-amber-300' : 'cursor-default'}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                        style={{ backgroundColor: p.color || '#6366F1' }}
                      />
                      <span className="text-xs font-bold text-white truncate">{p.name}</span>
                    </div>
                    {isL && <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />}
                  </div>
                  <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                    {isProp && (
                      <span className="rounded bg-sky-500/25 px-1.5 py-0.5 text-sky-200">
                        Đề cử
                      </span>
                    )}
                    {isKnownEvil && (
                      <span className="rounded bg-red-500/25 px-1.5 py-0.5 text-red-200">
                        Phe Ác
                      </span>
                    )}
                    {isMystic && (
                      <span className="rounded bg-purple-500/25 px-1.5 py-0.5 text-purple-200">
                        Merlin / Morgana
                      </span>
                    )}
                    {p.revealedRole && (
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          p.revealedTeam === 'GOOD'
                            ? 'bg-blue-600/30 text-blue-200'
                            : 'bg-red-600/30 text-red-200'
                        }`}
                      >
                        {AVALON_ROLE_META[p.revealedRole].name}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Top HUD Bar: 5 Quest Grails + Rejection Counter + Tools */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Quest Progress Pills + Rejection Track */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1.5">
            {state.quests.map((q, idx) => {
              const isCur = idx === state.currentQuestIdx && state.phase !== 'GAME_OVER';
              return (
                <div
                  key={q.questNumber}
                  title={`Nhiệm vụ ${q.questNumber}: cần ${q.size} hiệp sĩ${
                    q.requiredFails > 1 ? ' (Cần 2 thẻ Phá để thất bại)' : ''
                  }`}
                  className={`flex h-8 min-w-[34px] flex-col items-center justify-center rounded-lg border px-1.5 text-[10px] font-black leading-none ${
                    q.status === 'SUCCESS'
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : q.status === 'FAIL'
                      ? 'border-red-400 bg-red-600 text-white'
                      : isCur
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200 ring-1 ring-amber-300/60'
                      : 'border-white/15 bg-white/5 text-slate-300'
                  }`}
                >
                  <span>{q.size}</span>
                  {q.requiredFails > 1 && <span className="text-[8px] text-amber-300">2F</span>}
                </div>
              );
            })}
          </div>

          <div className="h-5 w-px bg-white/15" />

          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
            <Flame
              className={`h-3.5 w-3.5 ${
                state.rejectedCount >= 3 ? 'text-red-400' : 'text-amber-400'
              }`}
            />
            <span>Bác bỏ: {state.rejectedCount}/5</span>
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
                    ? 'bg-indigo-500 text-white'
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
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowRoleCard((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-slate-950/85 px-2.5 text-xs font-bold text-indigo-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
          >
            {showRoleCard ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>Vai trò</span>
          </button>
          <button
            type="button"
            onClick={() => setShowChronicle((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/85 px-2.5 text-xs font-bold text-slate-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Biên niên sử</span>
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

      {/* Left Secret Role & Night Vision Card */}
      {showRoleCard && state.myInfo && myRoleMeta && (
        <div className="absolute left-3 top-16 z-20 w-64 rounded-2xl border border-indigo-400/35 bg-slate-950/92 p-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Thẻ Danh Tính
            </span>
            <button
              type="button"
              onClick={() => setShowRoleCard(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div
            className={`mb-2 flex items-center justify-between rounded-xl border px-2.5 py-2 ${
              state.myInfo.team === 'GOOD'
                ? 'border-blue-400/40 bg-blue-950/55 text-blue-100'
                : 'border-red-400/40 bg-red-950/55 text-red-100'
            }`}
          >
            <div>
              <div className="text-[10px] font-bold uppercase opacity-80">
                {state.myInfo.team === 'GOOD' ? 'Phe Thiện · Arthur' : 'Phe Ác · Mordred'}
              </div>
              <div className="text-sm font-black">{myRoleMeta.name}</div>
            </div>
            {state.myInfo.team === 'GOOD' ? (
              <ShieldCheck className="h-5 w-5 text-blue-300" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-red-400" />
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300">{myRoleMeta.desc}</p>

          {knownEvilNames.length > 0 && (
            <div className="mt-2 rounded-lg border border-red-500/30 bg-red-950/40 px-2.5 py-1.5">
              <div className="text-[10px] font-bold uppercase text-red-300">
                {state.myInfo.role === 'MERLIN'
                  ? 'Tầm nhìn Merlin (Phe Ác trừ Mordred):'
                  : 'Đồng đội Phe Ác (trừ Oberon):'}
              </div>
              <div className="mt-0.5 font-bold text-red-100">{knownEvilNames.join(', ')}</div>
            </div>
          )}

          {mysticNames.length > 0 && (
            <div className="mt-2 rounded-lg border border-purple-500/35 bg-purple-950/40 px-2.5 py-1.5">
              <div className="text-[10px] font-bold uppercase text-purple-300">
                Tầm nhìn Percival (Merlin & Morgana):
              </div>
              <div className="mt-0.5 font-bold text-purple-100">{mysticNames.join(' · ')}</div>
            </div>
          )}
        </div>
      )}

      {/* Right Chronicle & Last Vote Drawer */}
      {showChronicle && (
        <div className="absolute right-3 top-16 z-30 w-72 max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/94 p-3 text-xs text-slate-200 backdrop-blur-md shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-extrabold text-white">Biên niên sử & Kết quả phiếu</span>
            <button
              type="button"
              onClick={() => setShowChronicle(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {state.lastVoteResult && (
            <div className="mb-2.5 rounded-xl border border-white/10 bg-white/5 p-2">
              <div className="mb-1 text-[11px] font-extrabold text-amber-300">
                Phiếu gần nhất: {state.lastVoteResult.approved ? 'THÔNG QUA' : 'BÁC BỎ'}
              </div>
              <div className="flex flex-wrap gap-1">
                {state.players.map((p) => {
                  const v = state.lastVoteResult?.votes[p.playerId];
                  if (!v) return null;
                  return (
                    <span
                      key={p.playerId}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        v === 'APPROVE'
                          ? 'bg-emerald-600/30 text-emerald-200'
                          : 'bg-red-600/30 text-red-200'
                      }`}
                    >
                      {p.name}: {v === 'APPROVE' ? 'Thuận' : 'Bác'}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            {[...state.logs].reverse().map((line, i) => (
              <div
                key={i}
                className="rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] leading-snug text-slate-300"
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Simultaneous Vote Token Reveal Banner (4.2s) */}
      {voteReveal && !questReveal && (
        <div
          key={`vote-reveal-${voteReveal.seq}`}
          className="animate-fg-scale-in absolute inset-x-4 top-20 z-30 mx-auto max-w-lg rounded-2xl border border-amber-400/50 bg-slate-950/95 p-4 text-center text-xs text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-extrabold uppercase tracking-wide text-amber-300">
              Kết Quả Biểu Quyết Đội ·{' '}
              <strong className={voteReveal.approved ? 'text-emerald-300' : 'text-red-400'}>
                {voteReveal.approved ? 'THÔNG QUA' : 'BÁC BỎ'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setVoteReveal(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Đóng kết quả biểu quyết"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {state.players.map((p, idx) => {
              const v = voteReveal.votes[p.playerId];
              const isApprove = v === 'APPROVE';
              return (
                <div
                  key={p.playerId}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className={`animate-fg-disc-flip flex flex-col items-center gap-1 rounded-xl border px-2.5 py-2 min-w-[78px] shadow-md ${
                    isApprove
                      ? 'border-slate-200 bg-slate-100 text-slate-950'
                      : 'border-red-500/70 bg-slate-900 text-red-200'
                  }`}
                >
                  <span className="max-w-[82px] truncate text-[11px] font-extrabold">
                    {p.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                      isApprove
                        ? 'bg-emerald-600 text-white'
                        : 'bg-red-700 text-white'
                    }`}
                  >
                    {isApprove ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                    {isApprove ? 'Đồng ý' : 'Phản đối'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* One-by-One Quest Card Suspense Reveal Overlay */}
      {questReveal && (
        <div
          key={`quest-reveal-${questReveal.data.seq}`}
          className="animate-fg-scale-in absolute inset-x-4 top-1/2 z-40 mx-auto max-w-md -translate-y-1/2 rounded-2xl border-2 border-indigo-400/60 bg-slate-950/96 p-5 text-center text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="flex items-center gap-1.5 text-sm font-black uppercase tracking-wide text-amber-300">
              <Swords className="h-4 w-4" />
              Lật Thẻ Nhiệm Vụ #{questReveal.data.questNumber}
            </span>
            <button
              type="button"
              onClick={() => setQuestReveal(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Đóng lật thẻ nhiệm vụ"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
            {questReveal.cards.map((cardType, idx) => {
              const isFlipped = idx < questReveal.revealedCount;
              return (
                <div
                  key={`${idx}-${isFlipped ? 'open' : 'closed'}`}
                  className={`flex h-28 w-20 flex-col items-center justify-center rounded-xl border-2 p-2 shadow-xl transition ${
                    !isFlipped
                      ? 'border-indigo-400/40 bg-indigo-950/80 text-indigo-300'
                      : cardType === 'SUCCESS'
                      ? 'animate-fg-disc-flip border-blue-300 bg-gradient-to-b from-blue-600 to-blue-800 text-white'
                      : 'animate-fg-disc-flip border-red-300 bg-gradient-to-b from-red-600 to-red-900 text-white'
                  }`}
                >
                  {!isFlipped ? (
                    <>
                      <Shield className="h-7 w-7 opacity-60" />
                      <span className="mt-1 text-[10px] font-bold">Thẻ #{idx + 1}</span>
                    </>
                  ) : cardType === 'SUCCESS' ? (
                    <>
                      <ShieldCheck className="h-8 w-8 text-blue-100" />
                      <span className="mt-1.5 text-[10px] font-black uppercase">Thành Công</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-8 w-8 text-red-100" />
                      <span className="mt-1.5 text-[10px] font-black uppercase">Thất Bại</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {questReveal.revealedCount >= questReveal.cards.length ? (
            <div
              className={`animate-fg-pop mt-3 rounded-xl border px-3 py-2 text-xs font-black uppercase tracking-wide ${
                questReveal.data.status === 'SUCCESS'
                  ? 'border-blue-400/60 bg-blue-600/25 text-blue-200'
                  : 'border-red-400/60 bg-red-600/25 text-red-200'
              }`}
            >
              {questReveal.data.status === 'SUCCESS'
                ? `Nhiệm Vụ #${questReveal.data.questNumber} THÀNH CÔNG!`
                : `Nhiệm Vụ #${questReveal.data.questNumber} THẤT BẠI (${questReveal.data.failCount} thẻ Phá Hoại)!`}
            </div>
          ) : (
            <div className="mt-2 text-[11px] font-semibold text-slate-400">
              Đang lật từng thẻ bí mật... ({questReveal.revealedCount}/{questReveal.cards.length})
            </div>
          )}
        </div>
      )}

      {/* Error Toast */}
      {errorMsg && (
        <div className="absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-xl border border-red-400/50 bg-red-950/95 px-4 py-2 text-xs font-semibold text-red-100 shadow-xl backdrop-blur-md">
          {errorMsg}
        </div>
      )}

      {/* Bottom Diegetic Command Bar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2">
        {state.phase === 'GAME_OVER' ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col gap-2.5 rounded-2xl border border-amber-400/45 bg-slate-950/94 px-4 py-3 text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">
                    {state.winnerTeam === 'GOOD'
                      ? 'PHE THIỆN CHIẾN THẮNG'
                      : 'PHE ÁC CHIẾN THẮNG'}
                  </div>
                  <div className="text-xs text-slate-300">{state.winReason}</div>
                </div>
              </div>
              <Button size="sm" onClick={() => onRematch()}>
                <RotateCcw className="h-4 w-4" />
                Chơi ván mới
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
              {state.players.map((p) => (
                <span
                  key={p.playerId}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                    p.revealedTeam === 'GOOD'
                      ? 'bg-blue-600/25 text-blue-200 border border-blue-400/30'
                      : 'bg-red-600/25 text-red-200 border border-red-400/30'
                  }`}
                >
                  {p.name}: {p.revealedRole ? AVALON_ROLE_META[p.revealedRole].name : '?'}
                </span>
              ))}
            </div>
          </div>
        ) : state.phase === 'TEAM_PROPOSAL' && currentQuest ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-slate-950/92 px-4 py-2.5 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {isLeader ? (
                  <>
                    Bạn là Thủ Lĩnh! Nhấp vào Hiệp sĩ 3D để chọn đội Nhiệm Vụ{' '}
                    <strong>{currentQuest.questNumber}</strong> ({state.proposedTeamIds.length}/
                    {currentQuest.size}).
                  </>
                ) : (
                  <>
                    Thủ Lĩnh <strong className="text-amber-300">{leaderPlayer?.name}</strong> đang
                    chọn {currentQuest.size} hiệp sĩ ({state.proposedTeamIds.length}/
                    {currentQuest.size})...
                  </>
                )}
              </span>
            </div>
            {isLeader && (
              <Button
                size="sm"
                disabled={busy || state.proposedTeamIds.length !== currentQuest.size}
                onClick={() => handleAction({ type: 'SUBMIT_TEAM' })}
              >
                <Shield className="h-4 w-4" />
                Chốt đội ({state.proposedTeamIds.length}/{currentQuest.size})
              </Button>
            )}
          </div>
        ) : state.phase === 'TEAM_VOTE' ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-sky-400/40 bg-slate-950/92 px-4 py-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div>
              <div className="font-extrabold text-sky-200">
                Biểu quyết đội hình ({state.teamVoteCount}/{state.players.length} đã bỏ phiếu)
              </div>
              <div className="text-[11px] text-slate-300">
                Hiệp sĩ đề cử:{' '}
                <strong className="text-white">
                  {state.proposedTeamIds
                    .map((id) => state.players.find((p) => p.playerId === id)?.name)
                    .filter(Boolean)
                    .join(', ')}
                </strong>
              </div>
            </div>
            {state.myTeamVote ? (
              <span className="rounded-xl bg-white/10 px-3 py-1.5 font-bold text-amber-300">
                Đã bỏ phiếu: {state.myTeamVote === 'APPROVE' ? 'Tán thành' : 'Bác bỏ'}
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => handleAction({ type: 'VOTE_TEAM', approve: true })}
                  className="bg-emerald-600 border-emerald-600 hover:bg-emerald-700 hover:border-emerald-700"
                >
                  <Check className="h-4 w-4" />
                  Tán thành
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => handleAction({ type: 'VOTE_TEAM', approve: false })}
                >
                  <X className="h-4 w-4" />
                  Bác bỏ
                </Button>
              </div>
            )}
          </div>
        ) : state.phase === 'QUEST_EXECUTION' && currentQuest ? (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-indigo-400/45 bg-slate-950/92 px-4 py-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 shrink-0 text-indigo-300" />
              <div>
                <div className="font-extrabold text-white">
                  Thực thi Nhiệm Vụ {currentQuest.questNumber} ({state.questCardCount}/
                  {state.proposedTeamIds.length} thẻ đã bỏ)
                </div>
                <div className="text-[11px] text-slate-300">
                  {isOnQuest
                    ? state.myInfo?.team === 'GOOD'
                      ? 'Phe Thiện bắt buộc đóng góp thẻ Thành Công.'
                      : 'Phe Ác có thể chọn Thành Công để ẩn mình hoặc Phá Hoại nhiệm vụ!'
                    : 'Đang chờ các hiệp sĩ trong đội hình bỏ phiếu nhiệm vụ bí mật...'}
                </div>
              </div>
            </div>
            {isOnQuest && !state.myQuestCardSubmitted ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => handleAction({ type: 'PLAY_QUEST_CARD', success: true })}
                  className="bg-blue-600 border-blue-600 hover:bg-blue-700 hover:border-blue-700"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Thành Công
                </Button>
                {state.myInfo?.team === 'EVIL' && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => handleAction({ type: 'PLAY_QUEST_CARD', success: false })}
                  >
                    <ShieldAlert className="h-4 w-4" />
                    Phá Hoại
                  </Button>
                )}
              </div>
            ) : isOnQuest ? (
              <span className="rounded-xl bg-white/10 px-3 py-1.5 font-bold text-emerald-300">
                Đã gửi thẻ nhiệm vụ bí mật
              </span>
            ) : null}
          </div>
        ) : (
          <div className="pointer-events-auto flex w-full max-w-2xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-red-500/50 bg-slate-950/94 px-4 py-3 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2">
              <Crosshair className="h-5 w-5 shrink-0 text-red-400" />
              <div>
                <div className="font-extrabold text-red-300">
                  CƠ HỘI CUỐI: ÁM SÁT MERLIN
                </div>
                <div className="text-[11px] text-slate-300">
                  {isAssassin
                    ? 'Nhấp vào 1 Hiệp sĩ 3D quanh bàn rồi bấm Xác nhận Ám sát!'
                    : 'Phe Thiện đã thắng 3 Nhiệm Vụ! Đang chờ Sát Thủ chỉ điểm Merlin...'}
                </div>
              </div>
            </div>
            {isAssassin && (
              <div className="flex flex-wrap items-center gap-1.5">
                {assassinTargetPlayer ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() =>
                      handleAction({ type: 'ASSASSINATE', targetId: assassinTargetPlayer.playerId })
                    }
                  >
                    <Crosshair className="h-4 w-4" />
                    Ám sát {assassinTargetPlayer.name}
                  </Button>
                ) : (
                  state.players
                    .filter((p) => p.playerId !== myPlayerId)
                    .map((p) => (
                      <button
                        key={p.playerId}
                        type="button"
                        onClick={() => setAssassinTargetId(p.playerId)}
                        className="rounded-lg border border-red-400/35 bg-red-950/50 px-2.5 py-1 text-[11px] font-bold text-red-100 hover:bg-red-800/60 cursor-pointer"
                      >
                        {p.name}
                      </button>
                    ))
                )}
              </div>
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
