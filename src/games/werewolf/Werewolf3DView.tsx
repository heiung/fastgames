import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  Clock,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Moon,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type { PublicRoomState } from '@shared/types';
import { ROLE_META, type WerewolfRole, type WerewolfViewState } from '@shared/games/werewolf';
import {
  playCheckAlertSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { createBadgeTexture, createWoodTexture, disposeSceneResources } from '../threeHelpers';
import { createCobbleTexture, createStoneWell } from '../sceneryBuilders';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';

interface Props {
  room: PublicRoomState;
  myPlayerId: string;
  speakingIds: Record<string, boolean>;
  onAction: (action: Record<string, unknown>) => Promise<string | null>;
  onRematch: () => Promise<string | null>;
}

const PHASE_LABELS: Record<string, string> = {
  ROLE_REVEAL: 'Xem thẻ vai trò',
  NIGHT_BODYGUARD: 'Đêm · Bảo Vệ',
  NIGHT_WOLVES: 'Đêm · Ma Sói',
  NIGHT_SEER: 'Đêm · Tiên Tri',
  NIGHT_WITCH: 'Đêm · Phù Thủy',
  DAWN_ANNOUNCEMENT: 'Bình minh',
  HUNTER_SHOT: 'Thợ Săn bắn cuối',
  DAY_DISCUSSION: 'Ban ngày · Thảo luận',
  DAY_VOTE: 'Ban ngày · Bỏ phiếu',
  GAME_OVER: 'Kết thúc',
};

function createMedievalCottage(
  windowMat: THREE.MeshStandardMaterial,
  woodMat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: '#E7E0D2', roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#4A2511', roughness: 0.82 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.34, 2.0), stoneMat);
  base.position.y = 0.17;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.38, 1.84), plasterMat);
  walls.position.y = 1.02;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  for (const [bx, bz] of [
    [-1.16, -0.91],
    [1.16, -0.91],
    [-1.16, 0.91],
    [1.16, 0.91],
  ]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), woodMat);
    post.position.set(bx, 1.02, bz);
    group.add(post);
  }
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.1, 1.92), woodMat);
  midBeam.position.y = 1.66;
  group.add(midBeam);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.42, 0);
  roofShape.lineTo(0, 1.15);
  roofShape.lineTo(1.42, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 2.24, bevelEnabled: false });
  roofGeo.translate(0, 0, -1.12);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 1.68;
  roof.castShadow = true;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.95, 0.36), stoneMat);
  chimney.position.set(0.68, 2.42, -0.35);
  chimney.castShadow = true;
  group.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.96, 0.08), woodMat);
  door.position.set(0, 0.82, 0.93);
  group.add(door);

  for (const wx of [-0.66, 0.66]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.06), woodMat);
    frame.position.set(wx, 1.06, 0.93);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.075), windowMat);
    glass.position.set(wx, 1.06, 0.935);
    group.add(frame, glass);
  }

  return group;
}

function createLayeredPineTree(scale = 1): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5C2E14', roughness: 0.9 });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#064E3B', roughness: 0.82 });
  const leafMid = new THREE.MeshStandardMaterial({ color: '#065F46', roughness: 0.8 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.15, 8), trunkMat);
  trunk.position.y = 0.58;
  trunk.castShadow = true;
  tree.add(trunk);

  const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.55, 9), leafDark);
  tier1.position.y = 1.65;
  tier1.castShadow = true;
  const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 1.35, 9), leafMid);
  tier2.position.y = 2.48;
  tier2.castShadow = true;
  const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.05, 9), leafDark);
  tier3.position.y = 3.22;
  tier3.castShadow = true;

  tree.add(tier1, tier2, tier3);
  tree.scale.setScalar(scale);
  return tree;
}

function populateRoleProps(
  headGroup: THREE.Group,
  bodyGroup: THREE.Group,
  role: WerewolfRole
): void {
  if (role === 'WEREWOLF') {
    const furMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 });
    const glowRed = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#DC2626',
      emissiveIntensity: 1.6,
    });
    const earGeo = new THREE.ConeGeometry(0.08, 0.24, 6);
    const lEar = new THREE.Mesh(earGeo, furMat);
    lEar.position.set(-0.15, 1.56, 0.02);
    lEar.rotation.z = 0.25;
    const rEar = new THREE.Mesh(earGeo, furMat);
    rEar.position.set(0.15, 1.56, 0.02);
    rEar.rotation.z = -0.25;

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.22), furMat);
    snout.position.set(0, 1.29, 0.24);
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.3 })
    );
    nose.position.set(0, 1.32, 0.35);

    const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
    const lEye = new THREE.Mesh(eyeGeo, glowRed);
    lEye.position.set(-0.085, 1.38, 0.21);
    const rEye = new THREE.Mesh(eyeGeo, glowRed);
    rEye.position.set(0.085, 1.38, 0.21);

    headGroup.add(lEar, rEar, snout, nose, lEye, rEye);
  } else if (role === 'SEER') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#312E81', roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.28, metalness: 0.65 });
    const orbMat = new THREE.MeshStandardMaterial({
      color: '#A855F7',
      emissive: '#7C3AED',
      emissiveIntensity: 1.4,
      roughness: 0.12,
      transparent: true,
      opacity: 0.9,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.04, 20), hatMat);
    brim.position.y = 1.51;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 16), hatMat);
    cone.position.y = 1.79;
    cone.rotation.x = -0.1;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 20), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.54;

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), orbMat);
    orb.position.set(0, 0.98, 0.44);
    orb.name = 'floatingProp';
    headGroup.add(brim, cone, band);
    bodyGroup.add(orb);
  } else if (role === 'BODYGUARD') {
    const steelMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.28, metalness: 0.78 });
    const crestMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.4 });
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.265, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      steelMat
    );
    helm.position.y = 1.35;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 18), steelMat);
    brim.position.y = 1.42;

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.06), steelMat);
    shield.position.set(0.42, 0.62, 0.24);
    shield.rotation.y = -0.35;
    shield.castShadow = true;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.075), crestMat);
    crossV.position.copy(shield.position);
    crossV.rotation.copy(shield.rotation);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.075), crestMat);
    crossH.position.set(0.42, 0.68, 0.24);
    crossH.rotation.copy(shield.rotation);

    headGroup.add(helm, brim);
    bodyGroup.add(shield, crossV, crossH);
  } else if (role === 'WITCH') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.035, 22), hatMat);
    brim.position.y = 1.5;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.58, 14), hatMat);
    cone.position.set(0, 1.78, -0.04);
    cone.rotation.x = -0.22;

    const healVial = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#16A34A',
        emissiveIntensity: 1.25,
        roughness: 0.15,
      })
    );
    healVial.position.set(-0.34, 0.85, 0.34);

    const poisonVial = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#EF4444',
        emissive: '#B91C1C',
        emissiveIntensity: 1.25,
        roughness: 0.15,
      })
    );
    poisonVial.position.set(0.34, 0.85, 0.34);
    headGroup.add(brim, cone);
    bodyGroup.add(healVial, poisonVial);
  } else if (role === 'HUNTER') {
    const hatMat = new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.72 });
    const featherMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.7 });

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.04, 18), hatMat);
    brim.position.y = 1.5;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 16), hatMat);
    crown.position.y = 1.61;
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.26, 6), featherMat);
    feather.position.set(0.2, 1.7, -0.05);
    feather.rotation.z = -0.45;

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.58), woodMat);
    stock.position.set(0.36, 0.76, 0.3);
    stock.rotation.x = 0.25;
    const bowArc = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.05), woodMat);
    bowArc.position.set(0.36, 0.71, 0.5);
    headGroup.add(brim, crown, feather);
    bodyGroup.add(stock, bowArc);
  } else {
    const capMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.85 });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat
    );
    cap.position.y = 1.38;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, 0.16, 8),
      new THREE.MeshStandardMaterial({
        color: '#FDE047',
        emissive: '#F59E0B',
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    lantern.position.set(0.38, 0.42, 0.36);
    headGroup.add(cap);
    bodyGroup.add(lantern);
  }
}

function createTombstoneAndGhost(): { graveGroup: THREE.Group; ghost: THREE.Group } {
  const graveGroup = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88 });
  const darkStone = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.38), darkStone);
  plinth.position.set(0, 0.07, 0.32);
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.16), stoneMat);
  slab.position.set(0, 0.46, 0.32);
  slab.castShadow = true;

  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 18), stoneMat);
  arch.rotation.x = Math.PI / 2;
  arch.position.set(0, 0.79, 0.32);
  arch.castShadow = true;

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.04), darkStone);
  crossV.position.set(0, 0.58, 0.41);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), darkStone);
  crossH.position.set(0, 0.65, 0.41);

  graveGroup.add(plinth, slab, arch, crossV, crossH);

  const ghost = new THREE.Group();
  const ghostMat = new THREE.MeshStandardMaterial({
    color: '#E0F2FE',
    emissive: '#38BDF8',
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.48,
    roughness: 0.2,
  });
  const ghostBody = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 16), ghostMat);
  ghostBody.position.y = 0.24;
  const ghostHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), ghostMat);
  ghostHead.position.y = 0.56;
  ghost.add(ghostBody, ghostHead);
  ghost.position.set(0, 0.96, 0.25);

  graveGroup.add(ghost);
  graveGroup.visible = false;
  return { graveGroup, ghost };
}

export function Werewolf3DView({
  room,
  myPlayerId,
  speakingIds,
  onAction,
  onRematch,
}: Props) {
  const st = room.gameState as WerewolfViewState;
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [roleVisible, setRoleVisible] = useState(true);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [witchHeal, setWitchHeal] = useState(false);
  const [witchPoisonId, setWitchPoisonId] = useState<string | null>(null);
  const [centerBanner, setCenterBanner] = useState<{
    id: number;
    kind: 'DAWN' | 'EXECUTION';
    title: string;
    body: string;
    badges: Array<{ label: string; tone: 'red' | 'amber' | 'emerald' | 'slate' }>;
  } | null>(null);

  const stateRef = useRef(st);
  stateRef.current = st;
  const speakingRef = useRef(speakingIds);
  speakingRef.current = speakingIds;
  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const witchHealRef = useRef(witchHeal);
  witchHealRef.current = witchHeal;
  const witchPoisonRef = useRef(witchPoisonId);
  witchPoisonRef.current = witchPoisonId;
  const resetCamRef = useRef<(() => void) | null>(null);
  const prevPhaseRef = useRef<WerewolfViewState['phase'] | null>(null);
  const prevExecSeqRef = useRef<number | null>(null);
  const prevDayVoteCountRef = useRef<number | null>(null);
  const prevWolfVoteCountRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const isNight = st.phase.startsWith('NIGHT_');

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const showTimedBanner = (banner: {
    kind: 'DAWN' | 'EXECUTION';
    title: string;
    body: string;
    badges: Array<{ label: string; tone: 'red' | 'amber' | 'emerald' | 'slate' }>;
  }) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    const id = Date.now() + Math.random();
    setCenterBanner({ id, ...banner });
    bannerTimerRef.current = window.setTimeout(() => {
      setCenterBanner((cur) => (cur?.id === id ? null : cur));
      bannerTimerRef.current = null;
    }, 3800);
  };

  // Phase audio cues, Dawn/Execution Center Banner & Win/Lose gating
  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const exec = st.lastExecution;
    const dayVoteCount = Object.keys(st.dayVotes ?? {}).length;
    const wolfVoteCount = Object.keys(st.myInfo?.wolfVotes ?? {}).length;

    if (prevPhase !== null && prevPhase !== st.phase) {
      setWitchHeal(false);
      setWitchPoisonId(null);

      if (st.phase === 'GAME_OVER' && st.winnerTeam) {
        const myTeam = st.myInfo?.myRole ? ROLE_META[st.myInfo.myRole].team : null;
        if (myTeam && myTeam === st.winnerTeam) {
          playWinSfx();
        } else {
          playLoseSfx();
        }
      } else if (st.phase === 'DAWN_ANNOUNCEMENT') {
        playCheckAlertSfx();
        const deadList = (st.dawnDeaths ?? [])
          .map((id) => st.players.find((p) => p.playerId === id))
          .filter(Boolean);
        showTimedBanner({
          kind: 'DAWN',
          title: `🌅 Bình minh Ngày ${st.dayNumber}`,
          body: st.announcement,
          badges:
            deadList.length > 0
              ? deadList.map((p) => ({
                  label: `💀 ${p!.name}${p!.role ? ` (${ROLE_META[p!.role].name})` : ''}`,
                  tone: 'red' as const,
                }))
              : [{ label: '✨ Đêm bình yên — Không ai thiệt mạng', tone: 'emerald' as const }],
        });
      } else if (st.phase === 'HUNTER_SHOT') {
        playCheckAlertSfx();
      } else {
        playMoveSfx();
      }
    } else if (
      (prevDayVoteCountRef.current !== null && dayVoteCount > prevDayVoteCountRef.current) ||
      (prevWolfVoteCountRef.current !== null && wolfVoteCount > prevWolfVoteCountRef.current)
    ) {
      playMoveSfx();
    }

    // Execution result banner when lastExecution.seq increments
    if (exec && prevExecSeqRef.current !== null && exec.seq > prevExecSeqRef.current) {
      playCheckAlertSfx();
      const victim = exec.executedId
        ? st.players.find((p) => p.playerId === exec.executedId) ?? null
        : null;
      const tally: Record<string, number> = {};
      let skips = 0;
      for (const tid of Object.values(exec.votes ?? {})) {
        if (tid === 'SKIP') skips += 1;
        else if (tid) tally[tid] = (tally[tid] ?? 0) + 1;
      }
      const voteBadges: Array<{ label: string; tone: 'red' | 'amber' | 'emerald' | 'slate' }> =
        Object.entries(tally)
          .sort((a, b) => b[1] - a[1])
          .map(([pid, cnt]) => {
            const pl = st.players.find((p) => p.playerId === pid);
            return {
              label: `${pl?.name ?? '?'}: ${cnt} phiếu`,
              tone: pid === exec.executedId ? ('red' as const) : ('amber' as const),
            };
          });
      if (skips > 0) {
        voteBadges.push({ label: `Phiếu trắng: ${skips}`, tone: 'slate' });
      }
      showTimedBanner({
        kind: 'EXECUTION',
        title: `⚖️ Kết quả Treo cổ Ngày ${exec.dayNumber}`,
        body: victim
          ? `${victim.name}${victim.role ? ` (${ROLE_META[victim.role].name})` : ''} đã bị cả làng bỏ phiếu treo cổ!`
          : 'Phiếu bầu hòa hoặc phiếu trắng chiếm ưu thế — Không ai bị treo cổ hôm nay.',
        badges: voteBadges,
      });
    }

    prevPhaseRef.current = st.phase;
    prevExecSeqRef.current = exec ? exec.seq : 0;
    prevDayVoteCountRef.current = dayVoteCount;
    prevWolfVoteCountRef.current = wolfVoteCount;
  }, [
    st.phase,
    st.dayNumber,
    st.winnerTeam,
    st.announcement,
    st.lastExecution?.seq,
    st.dayVotes,
    st.myInfo?.wolfVotes,
    st.myInfo?.myRole,
  ]);

  useEffect(() => {
    const update = () => {
      if (!st.phaseDeadline) setSecondsLeft(0);
      else setSecondsLeft(Math.max(0, Math.ceil((st.phaseDeadline - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [st.phaseDeadline]);

  // Three.js 3D Village Campfire Scene with Direct Villager & Campfire Raycasting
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
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyNight = new THREE.Color('#070B18');
    const skyDay = new THREE.Color('#3B82F6');
    scene.background = skyNight.clone();
    scene.fog = new THREE.Fog('#070B18', 22, 66);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200
    );
    const defaultCamPos = new THREE.Vector3(0, 6.4, 12.2);
    const introStartPos = new THREE.Vector3(-1.2, 8.2, 14.0);
    camera.position.copy(introStartPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 5.5;
    controls.maxDistance = 20;
    controls.target.set(0, 1.35, 0);

    let introActive = true;
    const introStartTime = performance.now();
    const cancelIntro = () => {
      introActive = false;
    };
    controls.addEventListener('start', cancelIntro);

    resetCamRef.current = () => {
      introActive = false;
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 1.35, 0);
      controls.update();
    };

    const hemi = new THREE.HemisphereLight('#CBD5E1', '#0F172A', 0.65);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight('#FEF3C7', 0.45);
    sunLight.position.set(10, 16, 8);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 14;
    sunLight.shadow.camera.bottom = -14;
    sunLight.shadow.bias = -0.0006;
    scene.add(sunLight);

    const moonLight = new THREE.DirectionalLight('#93C5FD', 0.55);
    moonLight.position.set(-10, 14, -9);
    scene.add(moonLight);

    // Soft cool-blue +Z night rim light so foreground +Z villagers keep crisp backlit silhouettes at night
    const nightFrontRim = new THREE.DirectionalLight('#60A5FA', 0.45);
    nightFrontRim.position.set(0, 7, 15);
    scene.add(nightFrontRim);

    // Night Starfield Dome (radius 76, cleanly behind the r = 38 alpine mountains)
    const starCount = 220;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(0.22 + ((i * 31) % 100) / 138);
      const r = 76;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) + 6;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#F8FAFC',
      size: 0.42,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // True 3D Extruded Crescent Moon & Sun positioned at Z = -58 (20m BEHIND r = 38 mountains, fog: false)
    const moonGroup = new THREE.Group();
    const moonR = 3.4;
    const cutR = 2.95;
    const cutDist = 1.45;
    const xInt = (moonR * moonR - cutR * cutR + cutDist * cutDist) / (2 * cutDist);
    const yInt = Math.sqrt(Math.max(0.001, moonR * moonR - xInt * xInt));
    const aOuter = Math.atan2(yInt, xInt);
    const aInner = Math.atan2(yInt, xInt - cutDist);

    const crescentShape = new THREE.Shape();
    crescentShape.absarc(0, 0, moonR, aOuter, Math.PI * 2 - aOuter, false);
    crescentShape.absarc(cutDist, 0, cutR, -aInner, aInner, true);
    crescentShape.closePath();

    const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 3,
      curveSegments: 36,
    });
    crescentGeo.center();
    const moonMat = new THREE.MeshBasicMaterial({
      color: '#FEF3C7',
      fog: false,
      transparent: true,
      opacity: 1,
    });
    const crescentMesh = new THREE.Mesh(crescentGeo, moonMat);
    crescentMesh.rotation.z = 0.42;
    moonGroup.add(crescentMesh);
    moonGroup.position.set(16.0, 23.0, -58);
    scene.add(moonGroup);

    const sunOrbMat = new THREE.MeshBasicMaterial({
      color: '#FDE047',
      fog: false,
      transparent: true,
      opacity: 0,
    });
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(3.8, 24, 24), sunOrbMat);
    sunOrb.position.set(11.0, 12.0, -58);
    sunOrb.visible = false;
    scene.add(sunOrb);
    let dayBlend = 0;

    // Meadow + Cobblestone Plaza (widened ground cylinder to r = 46)
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(46, 46, 0.4, 64),
      new THREE.MeshStandardMaterial({ color: '#14532D', roughness: 0.92 })
    );
    ground.position.y = -0.2;
    ground.receiveShadow = true;
    scene.add(ground);

    const clearingPad = new THREE.Mesh(
      new THREE.CylinderGeometry(6.1, 6.3, 0.06, 36),
      new THREE.MeshStandardMaterial({ color: '#3F3A32', roughness: 0.95 })
    );
    clearingPad.position.y = 0.02;
    clearingPad.receiveShadow = true;
    scene.add(clearingPad);

    const innerCobble = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.2, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.88 })
    );
    innerCobble.position.y = 0.03;
    innerCobble.receiveShadow = true;
    scene.add(innerCobble);

    // Central Clickable Campfire
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88 });
    const stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(Math.cos(a) * 1.15, 0.14, Math.sin(a) * 1.15);
      stone.scale.set(1.1 + (i % 3) * 0.14, 0.72, 1.0);
      stone.rotation.set(i * 0.4, a, i * 0.2);
      stone.castShadow = true;
      stone.receiveShadow = true;
      scene.add(stone);
    }

    const coalBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.96, 0.12, 16),
      new THREE.MeshStandardMaterial({
        color: '#7C2D12',
        emissive: '#EA580C',
        emissiveIntensity: 0.9,
        roughness: 0.9,
      })
    );
    coalBed.position.y = 0.09;
    scene.add(coalBed);

    const barkTex = createWoodTexture('#451A03', '#1C0A01', 1, 77);
    const logMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.88 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.3;
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.35, 10), logMat);
      log.position.set(Math.cos(a) * 0.12, 0.22 + (i % 2) * 0.06, Math.sin(a) * 0.12);
      log.rotation.z = Math.PI / 2 - 0.28;
      log.rotation.y = a;
      log.castShadow = true;
      scene.add(log);
    }

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.52, 1.25, 10),
      new THREE.MeshBasicMaterial({ color: '#EA580C', transparent: true, opacity: 0.85 })
    );
    outerFlame.position.y = 0.78;
    const midFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.98, 9),
      new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.9 })
    );
    midFlame.position.y = 0.68;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.64, 8),
      new THREE.MeshBasicMaterial({ color: '#FEF08A' })
    );
    innerFlame.position.y = 0.54;
    scene.add(outerFlame, midFlame, innerFlame);

    const campfireHitbox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 1.6, 14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    campfireHitbox.position.y = 0.8;
    campfireHitbox.userData = { campfire: true };
    scene.add(campfireHitbox);

    // 24 Rising Glowing Ember Particles
    const emberCount = 24;
    const emberData = Array.from({ length: emberCount }, (_, i) => ({
      angle: (i / emberCount) * Math.PI * 2,
      radius: 0.12 + (i % 5) * 0.09,
      y: 0.35 + (i / emberCount) * 2.2,
      speed: 0.55 + (i % 4) * 0.18,
    }));
    const emberMeshes: THREE.Mesh[] = [];
    const emberGeo = new THREE.SphereGeometry(0.032, 6, 6);
    const emberMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
    for (let i = 0; i < emberCount; i++) {
      const m = new THREE.Mesh(emberGeo, emberMat);
      scene.add(m);
      emberMeshes.push(m);
    }

    const fireLight = new THREE.PointLight('#F97316', 5.8, 20, 1.5);
    fireLight.position.set(0, 1.5, 0);
    fireLight.castShadow = true;
    fireLight.shadow.mapSize.set(512, 512);
    scene.add(fireLight);

    // Outer Medieval Village
    const cottageWindowMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: 1.3,
      roughness: 0.25,
    });
    const cottageAngles = [0.25, 1.28, 2.35, 3.4, 4.45, 5.45];
    for (const ang of cottageAngles) {
      const cottage = createMedievalCottage(cottageWindowMat, logMat);
      cottage.position.set(Math.cos(ang) * 11.4, 0, Math.sin(ang) * 11.4);
      cottage.lookAt(0, 0, 0);
      scene.add(cottage);
    }

    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.15;
      if (cottageAngles.some((ca) => Math.abs(Math.atan2(Math.sin(ang - ca), Math.cos(ang - ca))) < 0.24)) {
        continue;
      }
      const dist = 10.6 + (i % 3) * 1.4;
      const px = Math.cos(ang) * dist;
      const pz = Math.sin(ang) * dist;
      // Keep pines strictly outside split-rail fence (r = 8.85) and clear of village well (-7.8, -2.8)
      if (Math.hypot(px - -7.8, pz - -2.8) < 2.9) continue;
      const pine = createLayeredPineTree(0.9 + (i % 3) * 0.18);
      pine.position.set(px, 0, pz);
      scene.add(pine);
    }

    // Misty Woodland Village & Mountain Valley Environment (isolated sceneryGroup)
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    const isInCameraCorridor = (x: number, z: number): boolean =>
      Math.abs(x) <= 3.1 && z >= 5.6 && z <= 15.6;

    // 1. Cobblestone paths radiating from campfire clearing (top = +0.056 above clearingPad +0.05)
    const pathCobbleTex = createCobbleTexture('#525B6B', '#272D38', 2);
    const pathMat = new THREE.MeshStandardMaterial({ map: pathCobbleTex, roughness: 0.92 });
    for (const ang of cottageAngles) {
      const pathStrip = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 4.3), pathMat);
      const midR = 8.25;
      pathStrip.position.set(Math.cos(ang) * midR, 0.036, Math.sin(ang) * midR);
      pathStrip.rotation.y = -ang + Math.PI / 2;
      pathStrip.receiveShadow = true;
      sceneryGroup.add(pathStrip);
    }

    // 2. Rustic Split-Rail Wooden Fences (r = 8.4..9.4, strictly clear of +Z camera corridor & paths)
    const fenceWoodMat = new THREE.MeshStandardMaterial({ color: '#4E2A14', roughness: 0.88 });
    const fenceCount = 28;
    const fenceR = 8.85;
    for (let i = 0; i < fenceCount; i++) {
      const a0 = (i / fenceCount) * Math.PI * 2;
      const a1 = ((i + 1) / fenceCount) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      const mx = Math.cos(aMid) * fenceR;
      const mz = Math.sin(aMid) * fenceR;

      // Keep +Z camera corridor and cottage entrances open
      if (isInCameraCorridor(mx, mz)) continue;
      if (
        cottageAngles.some(
          (ca) => Math.abs(Math.atan2(Math.sin(aMid - ca), Math.cos(aMid - ca))) < 0.19
        )
      ) {
        continue;
      }
      // Keep clear of the village well at (-7.8, -2.8)
      if (Math.hypot(mx - -7.8, mz - -2.8) < 2.2) continue;

      const x0 = Math.cos(a0) * fenceR;
      const z0 = Math.sin(a0) * fenceR;
      const x1 = Math.cos(a1) * fenceR;
      const z1 = Math.sin(a1) * fenceR;
      const segLen = Math.hypot(x1 - x0, z1 - z0);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.96, 6), fenceWoodMat);
      post.position.set(x0, 0.48, z0);
      sceneryGroup.add(post);

      for (const ry of [0.36, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.08, 0.07), fenceWoodMat);
        rail.position.set(mx, ry, mz);
        rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
        sceneryGroup.add(rail);
      }
    }

    // 3. Medieval Grey Cobblestone Village Well at (-7.8, 0, -2.8), scaled 0.78
    const villageWell = createStoneWell();
    villageWell.position.set(-7.8, 0, -2.8);
    villageWell.scale.setScalar(0.78);
    villageWell.rotation.y = 0.42;
    sceneryGroup.add(villageWell);

    const mossMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.92 });
    for (let m = 0; m < 6; m++) {
      const ma = (m / 6) * Math.PI * 2 + 0.3;
      const mossStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mossMat);
      mossStone.scale.set(1.2, 0.55, 1.0);
      mossStone.position.set(-7.8 + Math.cos(ma) * 1.38, 0.1, -2.8 + Math.sin(ma) * 1.38);
      sceneryGroup.add(mossStone);
    }

    // 4. 4 Wrought-Iron Lantern Posts (r = 7.6, glowing warm amber, clear of +Z corridor)
    const ironPostMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.45,
      metalness: 0.78,
    });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: '#FEF3C7',
      emissive: '#F59E0B',
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    const lanternAngles = [-2.35, -0.82, 0.68, 2.46];
    for (const la of lanternAngles) {
      const lx = Math.cos(la) * 7.6;
      const lz = Math.sin(la) * 7.6;
      if (isInCameraCorridor(lx, lz)) continue;

      const postGrp = new THREE.Group();
      postGrp.position.set(lx, 0, lz);
      postGrp.lookAt(0, 0, 0);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.35, 8), ironPostMat);
      base.position.y = 0.175;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 2.45, 8), ironPostMat);
      pole.position.y = 1.4;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.58), ironPostMat);
      arm.position.set(0, 2.58, 0.26);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 6), ironPostMat);
      cap.position.set(0, 2.42, 0.48);
      const globe = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.32, 6), lanternGlassMat);
      globe.position.set(0, 2.18, 0.48);
      postGrp.add(base, pole, arm, cap, globe);
      sceneryGroup.add(postGrp);
    }

    // 5. Wooden Barrels & Golden Hay Bales beside Cottages
    const barrelWoodMat = new THREE.MeshStandardMaterial({ color: '#6B3418', roughness: 0.78 });
    const hayMat = new THREE.MeshStandardMaterial({ color: '#CA8A04', roughness: 0.94 });
    cottageAngles.forEach((ang, idx) => {
      const sideAng = ang + (idx % 2 === 0 ? 0.16 : -0.16);
      const bx = Math.cos(sideAng) * 10.85;
      const bz = Math.sin(sideAng) * 10.85;
      if (isInCameraCorridor(bx, bz)) return;

      const propGrp = new THREE.Group();
      propGrp.position.set(bx, 0, bz);
      propGrp.rotation.y = -ang;

      // Banded wooden barrel
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.78, 12), barrelWoodMat);
      barrel.position.set(0, 0.39, 0);
      const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.09, 12), ironPostMat);
      hoop.position.set(0, 0.52, 0);
      propGrp.add(barrel, hoop);

      // Golden hay bale beside barrel
      const hay = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.52, 0.62), hayMat);
      hay.position.set(0.75, 0.26, 0.12);
      hay.rotation.y = 0.28;
      propGrp.add(hay);
      sceneryGroup.add(propGrp);
    });

    // 6. 24 Gently Drifting Golden Fireflies (bright at night, fading out by day)
    const fireflyMat = new THREE.MeshBasicMaterial({
      color: '#FDE047',
      transparent: true,
      opacity: 0.9,
    });
    const fireflyGeo = new THREE.SphereGeometry(0.055, 6, 6);
    const fireflies: Array<{
      mesh: THREE.Mesh;
      baseAngle: number;
      baseRadius: number;
      baseY: number;
      speed: number;
      phase: number;
    }> = [];
    for (let i = 0; i < 24; i++) {
      const baseAngle = (i / 24) * Math.PI * 2 + (i % 3) * 0.21;
      const baseRadius = 6.2 + (i % 6) * 1.75;
      const baseY = 0.75 + (i % 5) * 0.55;
      const mesh = new THREE.Mesh(fireflyGeo, fireflyMat);
      mesh.position.set(Math.cos(baseAngle) * baseRadius, baseY, Math.sin(baseAngle) * baseRadius);
      sceneryGroup.add(mesh);
      fireflies.push({
        mesh,
        baseAngle,
        baseRadius,
        baseY,
        speed: 0.45 + (i % 4) * 0.16,
        phase: i * 1.13,
      });
    }

    // 7. 360° Distant Mountain Ridge & Dark Pine Forest Silhouette Ring (r = 25..39, castShadow = false)
    const distantTrunkMat = new THREE.MeshStandardMaterial({ color: '#3B1E0D', roughness: 0.95 });
    const distantPineDark = new THREE.MeshStandardMaterial({ color: '#052E16', roughness: 0.92 });
    const distantPineMid = new THREE.MeshStandardMaterial({ color: '#064E3B', roughness: 0.9 });
    const dTrunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 1.6, 6);
    const dCone1Geo = new THREE.ConeGeometry(1.75, 2.8, 7);
    const dCone2Geo = new THREE.ConeGeometry(1.3, 2.3, 7);
    const dCone3Geo = new THREE.ConeGeometry(0.85, 1.8, 7);

    for (let i = 0; i < 40; i++) {
      const ang = (i / 40) * Math.PI * 2 + (i % 2) * 0.06;
      const dist = 25.0 + (i % 4) * 1.65;
      const tree = new THREE.Group();
      const tr = new THREE.Mesh(dTrunkGeo, distantTrunkMat);
      tr.position.y = 0.8;
      const c1 = new THREE.Mesh(dCone1Geo, i % 2 === 0 ? distantPineDark : distantPineMid);
      c1.position.y = 2.6;
      const c2 = new THREE.Mesh(dCone2Geo, distantPineDark);
      c2.position.y = 4.2;
      const c3 = new THREE.Mesh(dCone3Geo, distantPineMid);
      c3.position.y = 5.6;
      tree.add(tr, c1, c2, c3);
      tree.position.set(Math.cos(ang) * dist, -0.05, Math.sin(ang) * dist);
      tree.scale.setScalar(1.0 + (i % 4) * 0.24);
      sceneryGroup.add(tree);
    }

    const mountainRockMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.95,
      flatShading: true,
    });
    const mountainSnowMat = new THREE.MeshStandardMaterial({
      color: '#94A3B8',
      roughness: 0.85,
      flatShading: true,
    });
    const peakCount = 26;
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2;
      const dist = 33.0 + (i % 3) * 2.6;
      const peakH = 9.5 + ((i * 7) % 10) * 0.95;
      const peakR = 5.8 + (i % 4) * 1.45;

      const peak = new THREE.Mesh(new THREE.ConeGeometry(peakR, peakH, 6), mountainRockMat);
      peak.position.set(Math.cos(ang) * dist, peakH * 0.48 - 0.3, Math.sin(ang) * dist);
      peak.rotation.y = i * 0.7;
      sceneryGroup.add(peak);

      if (peakH > 13.0) {
        const capH = peakH * 0.28;
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(peakR * 0.29, capH, 6),
          mountainSnowMat
        );
        cap.position.set(
          Math.cos(ang) * dist,
          peakH * 0.96 - capH * 0.5 - 0.3,
          Math.sin(ang) * dist
        );
        cap.rotation.y = i * 0.7;
        sceneryGroup.add(cap);
      }
    }

    // Spectral FX group for rising-death mist rings
    const fxGroup = new THREE.Group();
    scene.add(fxGroup);
    const mistRings: Array<{ mesh: THREE.Mesh; startTime: number; duration: number }> = [];

    // Seated Villager Avatars + Interactive Click Hitboxes + Target Rings + Vote Nameplates
    const avatarMap = new Map<
      string,
      {
        group: THREE.Group;
        livingGroup: THREE.Group;
        headPivot: THREE.Group;
        defaultCap: THREE.Mesh;
        headRolePropsGroup: THREE.Group;
        bodyRolePropsGroup: THREE.Group;
        graveGroup: THREE.Group;
        ghost: THREE.Group;
        speakRingMat: THREE.MeshBasicMaterial;
        targetRingMat: THREE.MeshBasicMaterial;
        nameplate: THREE.Sprite;
        badgeLabel: string;
        renderedRole: WerewolfRole | null;
        wasAlive: boolean;
        deathStart: number | null;
      }
    >();

    const clickableTargets: THREE.Object3D[] = [campfireHitbox];
    const players = stateRef.current.players;
    const radius = 4.65;
    const skinMat = new THREE.MeshStandardMaterial({ color: '#FDBA74', roughness: 0.6 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.2 });
    const bootMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 });
    const beltMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.65 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.7 });

    players.forEach((p, idx) => {
      const ang = (idx / Math.max(1, players.length)) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(ang) * radius;
      const pz = Math.sin(ang) * radius;

      const group = new THREE.Group();
      group.position.set(px, 0, pz);
      group.lookAt(0, 0, 0);

      const logSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 1.18, 12), logMat);
      logSeat.rotation.z = Math.PI / 2;
      logSeat.position.y = 0.26;
      logSeat.castShadow = true;
      logSeat.receiveShadow = true;
      group.add(logSeat);

      for (const cx of [-0.38, 0.38]) {
        const chock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.36), logMat);
        chock.position.set(cx, 0.07, 0);
        group.add(chock);
      }

      const livingGroup = new THREE.Group();
      const tunicMat = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.55 });
      const hoodMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(p.color).multiplyScalar(0.7),
        roughness: 0.65,
      });

      for (const lx of [-0.13, 0.13]) {
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.34, 10), hoodMat);
        thigh.rotation.x = Math.PI / 2;
        thigh.position.set(lx, 0.44, 0.18);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.38, 10), bootMat);
        shin.position.set(lx, 0.24, 0.34);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.2), bootMat);
        boot.position.set(lx, 0.05, 0.39);
        livingGroup.add(thigh, shin, boot);
      }

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.68, 14), tunicMat);
      torso.position.y = 0.78;
      torso.castShadow = true;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.09, 14), beltMat);
      belt.position.y = 0.62;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.06), buckleMat);
      buckle.position.set(0, 0.62, 0.25);

      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.44, 10), tunicMat);
        arm.position.set(side * 0.28, 0.86, 0.12);
        arm.rotation.x = 0.72;
        arm.rotation.z = side * 0.18;
        arm.castShadow = true;
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
        hand.position.set(side * 0.24, 0.72, 0.28);
        livingGroup.add(arm, hand);
      }

      const headPivot = new THREE.Group();
      headPivot.position.y = 1.32;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 16), skinMat);
      head.position.y = 0;
      head.castShadow = true;
      const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
      lEye.position.set(-0.08, 0.04, 0.2);
      const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
      rEye.position.set(0.08, 0.04, 0.2);

      const defaultCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.248, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
        hoodMat
      );
      defaultCap.position.y = 0.03;

      const headRolePropsGroup = new THREE.Group();
      headRolePropsGroup.position.y = -1.32;
      headPivot.add(head, lEye, rEye, defaultCap, headRolePropsGroup);

      const bodyRolePropsGroup = new THREE.Group();
      livingGroup.add(torso, belt, buckle, headPivot, bodyRolePropsGroup);

      const { graveGroup, ghost } = createTombstoneAndGhost();

      // Voice speaking ring
      const speakRingMat = new THREE.MeshBasicMaterial({
        color: '#22C55E',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const speakRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.67, 28), speakRingMat);
      speakRing.rotation.x = -Math.PI / 2;
      speakRing.position.y = 0.06;

      // Interactive 3D target / selection ring
      const targetRingMat = new THREE.MeshBasicMaterial({
        color: '#FACC15',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
      });
      const targetRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, 28), targetRingMat);
      targetRing.rotation.x = -Math.PI / 2;
      targetRing.position.y = 0.055;

      // Generous invisible avatar click hitbox
      const hitbox = new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.66, 2.25, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitbox.position.y = 1.12;
      hitbox.userData = { playerId: p.playerId };
      clickableTargets.push(hitbox);

      const badgeTex = createBadgeTexture(p.name, '#0F172A', '#F8FAFC');
      const nameplate = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true })
      );
      nameplate.scale.set(1.58, 0.52, 1);
      nameplate.position.y = 2.18;
      nameplate.userData = { playerId: p.playerId };
      clickableTargets.push(nameplate);

      group.add(livingGroup, graveGroup, speakRing, targetRing, hitbox, nameplate);
      scene.add(group);
      avatarMap.set(p.playerId, {
        group,
        livingGroup,
        headPivot,
        defaultCap,
        headRolePropsGroup,
        bodyRolePropsGroup,
        graveGroup,
        ghost,
        speakRingMat,
        targetRingMat,
        nameplate,
        badgeLabel: p.name,
        renderedRole: null,
        wasAlive: p.alive,
        deathStart: null,
      });
    });

    // Direct 3D Raycaster on Seated Villagers & Central Campfire (< 6px drag guard)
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
      const myId = myPlayerIdRef.current;
      const me = cur.players.find((pl) => pl.playerId === myId);
      const role = cur.myInfo?.myRole;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(clickableTargets, false);
      if (hits.length === 0) return;

      const hitData = hits[0].object.userData as { playerId?: string; campfire?: boolean };

      if (hitData.campfire) {
        if (cur.phase === 'DAY_DISCUSSION' && me?.alive) {
          void onActionRef.current({ type: 'SKIP_DISCUSSION' });
        } else if (cur.phase === 'DAY_VOTE' && me?.alive) {
          void onActionRef.current({ type: 'DAY_VOTE', targetId: 'SKIP' });
        } else if (cur.phase === 'NIGHT_WITCH' && me?.alive && role === 'WITCH') {
          void onActionRef.current({
            type: 'WITCH_DECIDE',
            heal: witchHealRef.current,
            poisonTargetId: witchPoisonRef.current,
          });
        }
        return;
      }

      const targetId = hitData.playerId;
      if (!targetId) return;
      const targetPlayer = cur.players.find((pl) => pl.playerId === targetId);
      if (!targetPlayer?.alive) return;

      if (cur.phase === 'NIGHT_BODYGUARD' && me?.alive && role === 'BODYGUARD') {
        void onActionRef.current({ type: 'BODYGUARD_PROTECT', targetId });
      } else if (cur.phase === 'NIGHT_WOLVES' && me?.alive && role === 'WEREWOLF') {
        void onActionRef.current({ type: 'WOLF_VOTE', targetId });
      } else if (cur.phase === 'NIGHT_SEER' && me?.alive && role === 'SEER' && targetId !== myId) {
        void onActionRef.current({ type: 'SEER_INSPECT', targetId });
      } else if (cur.phase === 'NIGHT_WITCH' && me?.alive && role === 'WITCH') {
        if (targetId === cur.myInfo?.nightBittenPlayerId && cur.myInfo?.witchHealAvailable) {
          setWitchHeal((v) => !v);
        } else if (targetId !== myId && cur.myInfo?.witchPoisonAvailable) {
          setWitchPoisonId((prev) => (prev === targetId ? null : targetId));
        }
      } else if (cur.phase === 'HUNTER_SHOT' && cur.pendingHunterId === myId) {
        void onActionRef.current({ type: 'HUNTER_SHOOT', targetId });
      } else if (cur.phase === 'DAY_VOTE' && me?.alive) {
        void onActionRef.current({ type: 'DAY_VOTE', targetId });
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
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
      const myId = myPlayerIdRef.current;
      const me = cur.players.find((pl) => pl.playerId === myId);
      const role = cur.myInfo?.myRole;
      const nightMode = cur.phase.startsWith('NIGHT_') || cur.phase === 'ROLE_REVEAL';

      if (introActive) {
        const t = Math.min(1, (now - introStartTime) / 700);
        const ease = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(introStartPos, defaultCamPos, ease);
        if (t >= 1) introActive = false;
      }

      const targetBg = nightMode ? skyNight : skyDay;
      (scene.background as THREE.Color).lerp(targetBg, 0.045);
      if (scene.fog instanceof THREE.Fog) scene.fog.color.lerp(targetBg, 0.045);
      sunLight.intensity += ((nightMode ? 0.28 : 1.55) - sunLight.intensity) * 0.06;
      moonLight.intensity += ((nightMode ? 0.6 : 0.1) - moonLight.intensity) * 0.06;
      nightFrontRim.intensity += ((nightMode ? 0.45 : 0) - nightFrontRim.intensity) * 0.06;
      hemi.intensity += ((nightMode ? 0.55 : 1.2) - hemi.intensity) * 0.06;

      starMat.opacity += ((nightMode ? 0.9 : 0) - starMat.opacity) * 0.05;
      dayBlend += ((nightMode ? 0 : 1) - dayBlend) * 0.045;
      const nightVisibility = Math.max(0, 1 - dayBlend * 1.15);
      moonGroup.position.set(16.0 + dayBlend * 6.0, 23.0 - dayBlend * 10.0, -58);
      moonMat.opacity = Math.min(1, nightVisibility * 1.15);
      moonGroup.visible = nightVisibility > 0.03;
      sunOrb.position.set(
        11.0 + dayBlend * 6.5,
        11.0 + Math.sin(dayBlend * Math.PI * 0.5) * 12.0,
        -58
      );
      sunOrbMat.opacity = Math.min(1, dayBlend * 1.15);
      sunOrb.visible = dayBlend > 0.02;
      cottageWindowMat.emissiveIntensity += ((nightMode ? 1.35 : 0.05) - cottageWindowMat.emissiveIntensity) * 0.06;
      lanternGlassMat.emissiveIntensity += ((nightMode ? 1.75 : 0.15) - lanternGlassMat.emissiveIntensity) * 0.06;

      // Drifting golden fireflies (bright at night, fade out by day)
      const sec = now * 0.001;
      fireflyMat.opacity = nightVisibility * (0.65 + Math.sin(sec * 3.8) * 0.25);
      for (let i = 0; i < fireflies.length; i++) {
        const ff = fireflies[i];
        ff.mesh.visible = nightVisibility > 0.03;
        if (!ff.mesh.visible) continue;
        const a = ff.baseAngle + Math.sin(sec * ff.speed * 0.45 + ff.phase) * 0.14;
        const r = ff.baseRadius + Math.cos(sec * ff.speed * 0.6 + ff.phase) * 0.42;
        ff.mesh.position.set(
          Math.cos(a) * r,
          ff.baseY + Math.sin(sec * ff.speed * 1.4 + ff.phase) * 0.38,
          Math.sin(a) * r
        );
      }

      const f1 = 1 + Math.sin(now * 0.014) * 0.18 + Math.cos(now * 0.023) * 0.1;
      const f2 = 1 + Math.sin(now * 0.019 + 1.2) * 0.22;
      const f3 = 1 + Math.cos(now * 0.026 + 2.4) * 0.18;
      outerFlame.scale.set(1 + Math.sin(now * 0.01) * 0.07, f1, 1 + Math.cos(now * 0.011) * 0.07);
      midFlame.scale.set(1, f2, 1);
      innerFlame.scale.set(1, f3, 1);
      fireLight.intensity = (nightMode ? 6.2 : 2.1) * f1;

      for (let i = 0; i < emberCount; i++) {
        const e = emberData[i];
        e.y += e.speed * dt;
        e.angle += dt * 1.4;
        if (e.y > 2.8) e.y = 0.35;
        const spread = e.radius + (e.y - 0.35) * 0.16;
        const m = emberMeshes[i];
        m.position.set(Math.cos(e.angle) * spread, e.y, Math.sin(e.angle) * spread);
        m.scale.setScalar(Math.max(0.15, 1 - (e.y - 0.35) / 2.45));
      }

      // Tally live votes for dynamic 3D nameplate labels
      const voteCounts = new Map<string, number>();
      if (cur.phase === 'DAY_VOTE') {
        Object.values(cur.dayVotes).forEach((tid) => {
          voteCounts.set(tid, (voteCounts.get(tid) ?? 0) + 1);
        });
      } else if (cur.phase === 'NIGHT_WOLVES' && cur.myInfo?.wolfVotes) {
        Object.values(cur.myInfo.wolfVotes).forEach((tid) => {
          voteCounts.set(tid, (voteCounts.get(tid) ?? 0) + 1);
        });
      }

      const canTarget =
        (cur.phase === 'NIGHT_BODYGUARD' && me?.alive && role === 'BODYGUARD') ||
        (cur.phase === 'NIGHT_WOLVES' && me?.alive && role === 'WEREWOLF') ||
        (cur.phase === 'NIGHT_SEER' && me?.alive && role === 'SEER') ||
        (cur.phase === 'NIGHT_WITCH' && me?.alive && role === 'WITCH') ||
        (cur.phase === 'HUNTER_SHOT' && cur.pendingHunterId === myId) ||
        (cur.phase === 'DAY_VOTE' && me?.alive);

      for (const p of cur.players) {
        const entry = avatarMap.get(p.playerId);
        if (!entry) continue;

        if (entry.renderedRole !== p.role) {
          for (const propGrp of [entry.headRolePropsGroup, entry.bodyRolePropsGroup]) {
            while (propGrp.children.length > 0) {
              const c = propGrp.children.pop()!;
              disposeSceneResources(c);
              propGrp.remove(c);
            }
          }
          if (p.role) {
            entry.defaultCap.visible = false;
            populateRoleProps(entry.headRolePropsGroup, entry.bodyRolePropsGroup, p.role);
          } else {
            entry.defaultCap.visible = true;
          }
          entry.renderedRole = p.role;
        }

        const floatProp = entry.bodyRolePropsGroup.getObjectByName('floatingProp');
        if (floatProp) floatProp.position.y = 0.98 + Math.sin(now * 0.005) * 0.06;

        const isSpeaking = Boolean(speakingRef.current[p.playerId] && p.alive);
        entry.speakRingMat.opacity = isSpeaking ? 0.7 + 0.3 * Math.sin(now * 0.01) : 0;

        if (!p.alive) {
          if (entry.wasAlive) {
            entry.wasAlive = false;
            entry.deathStart = now;
            const mistMesh = new THREE.Mesh(
              new THREE.RingGeometry(0.28, 0.52, 28),
              new THREE.MeshBasicMaterial({
                color: '#818CF8',
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.85,
              })
            );
            mistMesh.rotation.x = -Math.PI / 2;
            mistMesh.position.set(entry.group.position.x, 0.08, entry.group.position.z);
            fxGroup.add(mistMesh);
            mistRings.push({ mesh: mistMesh, startTime: now, duration: 750 });
          }
          entry.livingGroup.visible = false;
          entry.graveGroup.visible = true;

          if (entry.deathStart !== null) {
            const dtDeath = Math.min(1, (now - entry.deathStart) / 620);
            const c1 = 1.7;
            const c3 = c1 + 1;
            const riseEase =
              dtDeath >= 1 ? 1 : 1 + c3 * Math.pow(dtDeath - 1, 3) + c1 * Math.pow(dtDeath - 1, 2);
            entry.graveGroup.position.y = -0.65 * (1 - riseEase);
            if (dtDeath >= 1) {
              entry.graveGroup.position.y = 0;
              entry.deathStart = null;
            }
          }
          entry.ghost.position.y = 0.98 + Math.sin(now * 0.0035 + p.seatIndex) * 0.14;
          entry.ghost.rotation.y = Math.sin(now * 0.002 + p.seatIndex) * 0.35;
        } else {
          entry.wasAlive = true;
          entry.deathStart = null;
          entry.graveGroup.position.y = 0;
          entry.livingGroup.visible = true;
          entry.graveGroup.visible = false;

          // Expressive idle breathing, head-look & speaking gesture
          const breath = 1 + Math.sin(now * 0.0032 + p.seatIndex * 1.4) * 0.022;
          entry.livingGroup.scale.y = isSpeaking
            ? breath + Math.sin(now * 0.016) * 0.025
            : breath;
          entry.headPivot.rotation.y = isSpeaking
            ? Math.sin(now * 0.011 + p.seatIndex) * 0.28
            : Math.sin(now * 0.0013 + p.seatIndex * 2.1) * 0.22;
          entry.headPivot.rotation.x = isSpeaking
            ? Math.sin(now * 0.018) * 0.12
            : Math.sin(now * 0.002 + p.seatIndex) * 0.05;
        }

        // Dynamic nameplate vote count badge
        const vCount = voteCounts.get(p.playerId) ?? 0;
        const desiredLabel = vCount > 0 ? `${p.name.slice(0, 9)} (${vCount})` : p.name;
        if (entry.badgeLabel !== desiredLabel) {
          const spriteMat = entry.nameplate.material as THREE.SpriteMaterial;
          spriteMat.map?.dispose();
          spriteMat.map = createBadgeTexture(
            desiredLabel,
            vCount > 0 ? '#991B1B' : '#0F172A',
            '#F8FAFC'
          );
          spriteMat.needsUpdate = true;
          entry.badgeLabel = desiredLabel;
        }

        // Interactive 3D Target Ring Feedback
        if (canTarget && p.alive) {
          const isSelfBlocked =
            (cur.phase === 'NIGHT_SEER' || (cur.phase === 'NIGHT_WITCH' && p.playerId !== cur.myInfo?.nightBittenPlayerId)) &&
            p.playerId === myId;
          if (isSelfBlocked) {
            entry.targetRingMat.opacity = 0;
          } else {
            const isSelected =
              (cur.phase === 'DAY_VOTE' && cur.dayVotes[myId] === p.playerId) ||
              (cur.phase === 'NIGHT_WOLVES' && cur.myInfo?.wolfVotes[myId] === p.playerId) ||
              (cur.phase === 'NIGHT_WITCH' && witchPoisonRef.current === p.playerId) ||
              (cur.phase === 'NIGHT_WITCH' && witchHealRef.current && cur.myInfo?.nightBittenPlayerId === p.playerId);

            if (cur.phase === 'NIGHT_WITCH' && cur.myInfo?.nightBittenPlayerId === p.playerId) {
              entry.targetRingMat.color.set('#22C55E');
            } else if (cur.phase === 'NIGHT_WOLVES' || cur.phase === 'HUNTER_SHOT' || witchPoisonRef.current === p.playerId) {
              entry.targetRingMat.color.set('#EF4444');
            } else if (cur.phase === 'NIGHT_SEER' || cur.phase === 'NIGHT_BODYGUARD') {
              entry.targetRingMat.color.set('#38BDF8');
            } else {
              entry.targetRingMat.color.set('#FACC15');
            }
            entry.targetRingMat.opacity = isSelected ? 0.98 : 0.32 + 0.18 * Math.sin(now * 0.006);
          }
        } else if (p.playerId === myId && p.alive) {
          entry.targetRingMat.color.set('#FACC15');
          entry.targetRingMat.opacity = 0.55;
        } else {
          entry.targetRingMat.opacity = 0;
        }
      }

      // Expanding spectral mist rings on death
      for (let i = mistRings.length - 1; i >= 0; i--) {
        const mr = mistRings[i];
        const t = Math.min(1, (now - mr.startTime) / mr.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const sc = 0.4 + ease * 2.3;
        mr.mesh.scale.set(sc, sc, 1);
        mr.mesh.position.y = 0.08 + ease * 0.7;
        (mr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
        if (t >= 1) {
          fxGroup.remove(mr.mesh);
          mr.mesh.geometry.dispose();
          (mr.mesh.material as THREE.Material).dispose();
          mistRings.splice(i, 1);
        }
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
      disposeSceneResources(scene);
      renderer.dispose();
    };
  }, []);

  const me = st.players.find((p) => p.playerId === myPlayerId);
  const myRole = st.myInfo?.myRole;
  const roleMeta = myRole ? ROLE_META[myRole] : null;
  const alivePlayers = st.players.filter((p) => p.alive);
  const is2DView = webglError || viewMode === '2d';
  const didIWin = Boolean(
    st.phase === 'GAME_OVER' &&
      st.winnerTeam &&
      roleMeta &&
      roleMeta.team === st.winnerTeam
  );

  const canActBodyguard = st.phase === 'NIGHT_BODYGUARD' && me?.alive && myRole === 'BODYGUARD';
  const canActWolf = st.phase === 'NIGHT_WOLVES' && me?.alive && myRole === 'WEREWOLF';
  const canActSeer = st.phase === 'NIGHT_SEER' && me?.alive && myRole === 'SEER';
  const canActWitch = st.phase === 'NIGHT_WITCH' && me?.alive && myRole === 'WITCH';
  const canActHunter = st.phase === 'HUNTER_SHOT' && st.pendingHunterId === myPlayerId;
  const canVoteDay = st.phase === 'DAY_VOTE' && me?.alive;

  const liveVoteCounts = new Map<string, number>();
  if (st.phase === 'DAY_VOTE') {
    Object.values(st.dayVotes ?? {}).forEach((tid) => {
      liveVoteCounts.set(tid, (liveVoteCounts.get(tid) ?? 0) + 1);
    });
  } else if (st.phase === 'NIGHT_WOLVES' && st.myInfo?.wolfVotes) {
    Object.values(st.myInfo.wolfVotes).forEach((tid) => {
      liveVoteCounts.set(tid, (liveVoteCounts.get(tid) ?? 0) + 1);
    });
  }

  const handleVillagerSelect2D = (targetId: string) => {
    const targetPlayer = st.players.find((p) => p.playerId === targetId);
    if (!targetPlayer?.alive) return;
    if (canActBodyguard) {
      void onAction({ type: 'BODYGUARD_PROTECT', targetId });
    } else if (canActWolf) {
      void onAction({ type: 'WOLF_VOTE', targetId });
    } else if (canActSeer && targetId !== myPlayerId) {
      void onAction({ type: 'SEER_INSPECT', targetId });
    } else if (canActWitch) {
      if (targetId === st.myInfo?.nightBittenPlayerId && st.myInfo?.witchHealAvailable) {
        setWitchHeal((v) => !v);
        playMoveSfx();
      } else if (targetId !== myPlayerId && st.myInfo?.witchPoisonAvailable) {
        setWitchPoisonId((prev) => (prev === targetId ? null : targetId));
        playMoveSfx();
      }
    } else if (canActHunter) {
      void onAction({ type: 'HUNTER_SHOOT', targetId });
    } else if (canVoteDay) {
      void onAction({ type: 'DAY_VOTE', targetId });
    }
  };

  return (
    <div className="relative h-[480px] sm:h-[620px] w-full overflow-hidden rounded-2xl border border-[#1E293B] bg-[#070B18] shadow-xl">
      {/* 3D Canvas kept mounted to avoid WebGL churn */}
      {!webglError && (
        <div
          ref={mountRef}
          className={is2DView ? 'hidden' : 'h-full w-full'}
          aria-label="Làng Ma Sói 3D"
        />
      )}

      {/* Interactive 2D Village Grid View */}
      {is2DView && (
        <div
          className={`flex h-full w-full flex-col items-center justify-center overflow-y-auto px-3 pt-28 pb-24 transition-colors duration-700 ${
            isNight
              ? 'bg-[radial-gradient(circle_at_top,_#1E1B4B_0%,_#070B18_70%)]'
              : 'bg-[radial-gradient(circle_at_top,_#1E3A5F_0%,_#0B1526_72%)]'
          }`}
        >
          <div className="grid w-full max-w-2xl grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
            {st.players.map((p) => {
              const vCount = liveVoteCounts.get(p.playerId) ?? 0;
              const isSpeaking = Boolean(speakingIds[p.playerId] && p.alive);
              const isBitten = canActWitch && st.myInfo?.nightBittenPlayerId === p.playerId;
              const isSelected =
                (canVoteDay && st.dayVotes[myPlayerId] === p.playerId) ||
                (canActWolf && st.myInfo?.wolfVotes[myPlayerId] === p.playerId) ||
                (canActWitch && witchPoisonId === p.playerId) ||
                (isBitten && witchHeal);
              const canClick =
                p.alive &&
                (canActBodyguard ||
                  canActWolf ||
                  (canActSeer && p.playerId !== myPlayerId) ||
                  (canActWitch &&
                    ((isBitten && st.myInfo?.witchHealAvailable) ||
                      (p.playerId !== myPlayerId && st.myInfo?.witchPoisonAvailable))) ||
                  canActHunter ||
                  canVoteDay);

              return (
                <button
                  key={p.playerId}
                  type="button"
                  disabled={!canClick}
                  onClick={() => handleVillagerSelect2D(p.playerId)}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-2.5 text-left backdrop-blur-sm transition ${
                    !p.alive
                      ? 'border-red-900/50 bg-slate-950/55 opacity-60 cursor-default'
                      : isSelected
                      ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400/70 cursor-pointer'
                      : isBitten
                      ? 'border-emerald-400 bg-emerald-950/50 cursor-pointer'
                      : isSpeaking
                      ? 'border-emerald-400/70 bg-slate-900/90'
                      : canClick
                      ? 'border-white/20 bg-slate-900/85 hover:border-amber-300/70 hover:bg-slate-800/90 cursor-pointer'
                      : 'border-white/10 bg-slate-900/70 cursor-default'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {p.alive ? (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                          style={{ backgroundColor: p.color }}
                        />
                      ) : (
                        <Skull className="h-3.5 w-3.5 shrink-0 text-red-400" />
                      )}
                      <span
                        className={`truncate text-xs font-extrabold ${
                          p.alive ? 'text-white' : 'text-slate-400 line-through'
                        }`}
                      >
                        {p.name}
                        {p.playerId === myPlayerId ? ' (Bạn)' : ''}
                      </span>
                    </div>
                    {vCount > 0 && (
                      <span className="shrink-0 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                        {vCount}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                    {p.role && (
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          p.role === 'WEREWOLF'
                            ? 'bg-red-600/30 text-red-200 border border-red-500/40'
                            : 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                        }`}
                      >
                        {ROLE_META[p.role].name}
                      </span>
                    )}
                    {isBitten && (
                      <span className="rounded bg-emerald-600/35 px-1.5 py-0.5 text-emerald-200">
                        Bị Sói cắn
                      </span>
                    )}
                    {!p.alive && (
                      <span className="text-red-300/80">Đã tử nạn</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Center-Screen Dawn & Execution Announcement Banner (full untruncated text, 3.8s auto-hide) */}
      {centerBanner && (
        <div
          key={centerBanner.id}
          className="animate-fg-scale-in absolute inset-x-4 top-1/2 z-30 mx-auto max-w-md -translate-y-1/2 rounded-2xl border border-amber-400/50 bg-slate-950/94 p-4 text-center text-slate-100 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="text-xs sm:text-sm font-black uppercase tracking-wide text-amber-300">
              {centerBanner.title}
            </span>
            <button
              type="button"
              onClick={() => setCenterBanner(null)}
              aria-label="Đóng thông báo"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-100">
            {centerBanner.body}
          </p>
          {centerBanner.badges.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {centerBanner.badges.map((b, i) => (
                <span
                  key={i}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                    b.tone === 'red'
                      ? 'border-red-400/45 bg-red-600/25 text-red-200'
                      : b.tone === 'emerald'
                      ? 'border-emerald-400/45 bg-emerald-600/25 text-emerald-200'
                      : b.tone === 'amber'
                      ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                      : 'border-white/15 bg-white/10 text-slate-200'
                  }`}
                >
                  {b.label}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TOP-LEFT IN-SCREEN HUD: Phase + Countdown + Compact Secret Role Badge */}
      <div className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3 z-10 flex flex-col items-start gap-2 max-w-[calc(100%-132px)] sm:max-w-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            key={`${st.dayNumber}-${st.phase}`}
            className={`inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md animate-fg-scale-in ${
              isNight ? 'bg-black/80' : 'bg-[#DC2626]/90'
            }`}
          >
            {isNight ? <Moon className="h-3.5 w-3.5 text-amber-300" /> : <Sun className="h-3.5 w-3.5 text-amber-200" />}
            <span>Ngày {st.dayNumber} · {PHASE_LABELS[st.phase] ?? st.phase}</span>
          </span>
          {st.phase !== 'GAME_OVER' && (
            <span className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/75 px-2 py-1 font-mono-code text-[11px] font-bold text-amber-300 backdrop-blur-md">
              <Clock className="h-3 w-3" />
              {secondsLeft}s
            </span>
          )}
        </div>

        {/* Private Role Pill — Dark Glass Village Card */}
        {roleMeta && myRole && (
          <div className="rounded-xl border border-amber-400/35 bg-slate-950/88 px-3 py-2 text-slate-100 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Vai trò của bạn
              </span>
              <button
                type="button"
                onClick={() => setRoleVisible((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                {roleVisible ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {roleVisible ? 'Ẩn' : 'Xem'}
              </button>
            </div>
            {roleVisible ? (
              <div className="mt-0.5 flex items-center gap-1.5">
                <span
                  className={`text-xs font-extrabold ${
                    roleMeta.team === 'WEREWOLVES' ? 'text-red-400' : 'text-sky-200'
                  }`}
                >
                  {roleMeta.name}
                </span>
                {!me?.alive && (
                  <span className="text-[10px] font-bold text-red-400">· Đã mất</span>
                )}
              </div>
            ) : (
              <p className="mt-0.5 text-[11px] text-slate-400 italic">Đã ẩn</p>
            )}
          </div>
        )}

        {st.myInfo?.seerResult && (
          <div className="rounded-xl border border-indigo-400/50 bg-indigo-950/90 px-2.5 py-1.5 text-[11px] text-white backdrop-blur-md">
            Soi <strong>{st.myInfo.seerResult.targetName}</strong>:{' '}
            <strong className={st.myInfo.seerResult.isWolf ? 'text-red-400' : 'text-emerald-300'}>
              {st.myInfo.seerResult.isWolf ? 'MA SÓI' : 'Phe Dân Làng'}
            </strong>
          </div>
        )}
      </div>

      {/* TOP-RIGHT IN-SCREEN HUD: 3D/2D Toggle + Roster/Log Drawer Toggle + Camera Reset */}
      <div className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 z-10 flex items-center gap-1.5">
        {!webglError && (
          <div className="flex h-[34px] items-center rounded-xl border border-white/15 bg-black/75 p-0.5 text-[11px] font-bold backdrop-blur-md">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-[#DC2626] text-white'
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
                  ? 'bg-[#DC2626] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              2D
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setRosterOpen((v) => !v)}
          className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md cursor-pointer ${
            rosterOpen
              ? 'border-[#DC2626] bg-[#DC2626] text-white'
              : 'border-white/15 bg-black/70 text-white hover:bg-black/85'
          }`}
          aria-label="Mở danh sách cư dân và nhật ký"
        >
          <Users className="h-3.5 w-3.5" />
          <span>{alivePlayers.length}/{st.players.length}</span>
        </button>
        {!is2DView && (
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

      {/* IN-SCREEN COLLAPSIBLE ROSTER & LOGS DRAWER — Dark Glass Village Card */}
      {rosterOpen && (
        <div className="absolute right-2.5 top-14 sm:right-3 sm:top-14 z-20 w-[calc(100%-20px)] max-w-[310px] rounded-2xl border border-white/15 bg-slate-950/92 p-3 text-slate-100 shadow-2xl backdrop-blur-md animate-fg-scale-in">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <span className="text-xs font-extrabold text-amber-200">
              Cư dân ({alivePlayers.length}/{st.players.length} sống)
            </span>
            <button
              type="button"
              onClick={() => setRosterOpen(false)}
              aria-label="Đóng danh sách cư dân"
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {st.players.map((p) => (
              <div
                key={p.playerId}
                className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[11px] ${
                  p.alive
                    ? 'border-white/10 bg-white/5 text-slate-100'
                    : 'border-red-500/30 bg-red-950/40 text-slate-400 line-through'
                }`}
              >
                <span className="truncate font-semibold">{p.name}</span>
                {p.role && (
                  <span className={`text-[10px] font-bold ${p.role === 'WEREWOLF' ? 'text-red-400' : 'text-sky-300'}`}>
                    {ROLE_META[p.role].name}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2.5 pt-2 border-t border-white/10">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Nhật ký</span>
            <div className="mt-1 max-h-[120px] overflow-y-auto flex flex-col gap-1 text-[11px] text-slate-300">
              {st.logs.map((entry, idx) => (
                <div key={idx} className="rounded bg-white/5 px-2 py-1">
                  {entry}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER FLOATING IN-SCREEN DIEGETIC ACTION BAR */}
      <div className="pointer-events-none absolute bottom-3 left-2.5 right-2.5 z-10 flex justify-center">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-black/80 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md max-w-full">
          {st.phase === 'GAME_OVER' ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                <Trophy className="h-4 w-4" />
                {st.winnerTeam === 'VILLAGERS' ? 'Phe Dân Làng Chiến Thắng!' : 'Phe Ma Sói Chiến Thắng!'}
              </span>
              <Button variant="primary" size="sm" onClick={onRematch}>
                <RotateCcw className="h-3.5 w-3.5" />
                Chơi ván mới
              </Button>
            </>
          ) : canActBodyguard ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
              <Shield className="h-4 w-4" />
              Bấm trực tiếp vào nhân vật 3D quanh lửa trại để Bảo Vệ đêm nay
            </span>
          ) : canActWolf ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-red-300">
              <Skull className="h-4 w-4" />
              Bấm trực tiếp vào nhân vật 3D để Ma Sói chọn nạn nhân
            </span>
          ) : canActSeer ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-violet-300">
              <Sparkles className="h-4 w-4" />
              Bấm trực tiếp vào 1 cư dân 3D quanh lửa trại để soi vai trò
            </span>
          ) : canActWitch ? (
            <>
              <span className="text-[11px] text-neutral-200">
                {st.myInfo?.nightBittenPlayerId
                  ? `Bị cắn: ${st.players.find((p) => p.playerId === st.myInfo?.nightBittenPlayerId)?.name} (bấm nhân vật để ${witchHeal ? 'hủy' : 'dùng'} Bình Cứu) · Bấm người khác để Độc`
                  : 'Bấm nhân vật 3D để chọn Độc hoặc bấm Xác nhận'}
              </span>
              {witchHeal && (
                <span className="rounded bg-emerald-600/80 px-1.5 py-0.5 text-[10px] font-bold">
                  + Bình Cứu
                </span>
              )}
              {witchPoisonId && (
                <span className="rounded bg-red-600/80 px-1.5 py-0.5 text-[10px] font-bold">
                  Độc: {st.players.find((p) => p.playerId === witchPoisonId)?.name}
                </span>
              )}
              <Button
                size="sm"
                variant="primary"
                onClick={() =>
                  onAction({
                    type: 'WITCH_DECIDE',
                    heal: witchHeal,
                    poisonTargetId: witchPoisonId,
                  })
                }
              >
                Xác nhận Phù Thủy
              </Button>
            </>
          ) : canActHunter ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-red-400">
              <Crosshair className="h-4 w-4" />
              Bấm trực tiếp vào 1 cư dân 3D để Thợ Săn bắn phát súng cuối!
            </span>
          ) : canVoteDay ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <Vote className="h-4 w-4" />
                Bấm vào cư dân 3D để treo cổ · Bấm Lửa Trại để bỏ trắng
              </span>
              <Button
                size="sm"
                variant={st.dayVotes[myPlayerId] === 'SKIP' ? 'primary' : 'outline'}
                className={
                  st.dayVotes[myPlayerId] === 'SKIP'
                    ? ''
                    : 'border-white/20 bg-slate-900/90 text-slate-100 hover:bg-slate-800'
                }
                onClick={() => onAction({ type: 'DAY_VOTE', targetId: 'SKIP' })}
              >
                Bỏ phiếu trắng
              </Button>
            </>
          ) : st.phase === 'DAY_DISCUSSION' && me?.alive ? (
            <>
              <span className="text-neutral-200 truncate max-w-[240px] sm:max-w-md">
                {st.announcement}
              </span>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onAction({ type: 'SKIP_DISCUSSION' })}
              >
                Bỏ phiếu ngay
              </Button>
            </>
          ) : (
            <span className="text-neutral-200 truncate max-w-[300px] sm:max-w-[560px]">
              {st.announcement}
            </span>
          )}
        </div>
      </div>

      <VictoryCelebration active={didIWin} />
    </div>
  );
}
