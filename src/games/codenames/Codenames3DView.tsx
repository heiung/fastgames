import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  ArrowLeftRight,
  CheckCircle2,
  Compass,
  Eye,
  History,
  RotateCcw,
  Send,
  Shield,
  Skull,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { StandardGameViewProps } from '@shared/types';
import type { CodenamesCardColor, CodenamesViewState } from '@shared/games/codenames';
import {
  playExplosionSfx,
  playFlipTickSfx,
  playLoseSfx,
  playMoveSfx,
  playWinSfx,
} from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import {
  createFeltTexture,
  createWoodTexture,
  disposeSceneResources,
} from '../threeHelpers';
import {
  createMarbleCheckerTexture,
  createSeatProp,
  createSkyDomeMesh,
  createTableUnderframe,
  createTacticalMapTexture,
} from '../sceneryBuilders';

const COLOR_HEX: Record<CodenamesCardColor, { bg: string; border: string; label: string; badge: string }> = {
  RED: { bg: '#B91C1C', border: '#EF4444', label: 'ĐIỆP VIÊN ĐỎ', badge: '#FCA5A5' },
  BLUE: { bg: '#1D4ED8', border: '#3B82F6', label: 'ĐIỆP VIÊN XANH', badge: '#93C5FD' },
  CIVILIAN: { bg: '#A88B63', border: '#D6BE96', label: 'DÂN THƯỜNG', badge: '#FEF3C7' },
  ASSASSIN: { bg: '#111827', border: '#EF4444', label: 'SÁT THỦ', badge: '#F87171' },
};

function drawWrappedWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  cx: number,
  cy: number,
  maxWidth: number,
  fontSize: number
) {
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const parts = word.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const part of parts) {
    const test = line ? `${line} ${part}` : part;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = part;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const lineHeight = fontSize * 1.15;
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, idx) => {
    ctx.fillText(l, cx, startY + idx * lineHeight, maxWidth);
  });
}

function createFrontCardTexture(
  word: string,
  index: number,
  secretColor: CodenamesCardColor | null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory dossier cardstock
  ctx.fillStyle = '#F7F1E3';
  ctx.fillRect(0, 0, 512, 320);

  // Subtle paper vignette
  const grad = ctx.createRadialGradient(256, 160, 40, 256, 160, 280);
  grad.addColorStop(0, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(180,158,125,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  // Outer border — Spymaster gets subtle encrypted keycard rim
  if (secretColor) {
    const info = COLOR_HEX[secretColor];
    ctx.strokeStyle = info.border;
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 490, 298);

    // Subtle tinted inner wash for immediate keycard readability
    ctx.fillStyle =
      secretColor === 'RED'
        ? 'rgba(220, 38, 38, 0.13)'
        : secretColor === 'BLUE'
        ? 'rgba(37, 99, 235, 0.14)'
        : secretColor === 'ASSASSIN'
        ? 'rgba(15, 23, 42, 0.28)'
        : 'rgba(180, 145, 95, 0.12)';
    ctx.fillRect(22, 22, 468, 276);

    // Encrypted cipher badge top-right
    ctx.fillStyle = info.bg;
    ctx.beginPath();
    ctx.roundRect(356, 28, 126, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      secretColor === 'RED'
        ? 'ĐỘI ĐỎ'
        : secretColor === 'BLUE'
        ? 'ĐỘI XANH'
        : secretColor === 'ASSASSIN'
        ? 'SÁT THỦ'
        : 'DÂN',
      419,
      47
    );
  } else {
    ctx.strokeStyle = '#C7B89E';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 300);
  }

  // Inner dossier hairline frame
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 460, 268);

  // Top-left dossier code stamp
  ctx.fillStyle = '#64748B';
  ctx.font = '700 20px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`FILE-${String(index + 1).padStart(2, '0')}`, 38, 36);

  // Divider bar
  ctx.fillStyle = 'rgba(30, 41, 59, 0.16)';
  ctx.fillRect(40, 76, 432, 3);

  // Crisp inner white nameplate strip
  ctx.fillStyle = '#FFFDF8';
  ctx.beginPath();
  ctx.roundRect(38, 100, 436, 168, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Vietnamese word
  ctx.fillStyle = '#0F172A';
  const fontSize = word.length > 13 ? 42 : word.length > 9 ? 48 : 54;
  drawWrappedWord(ctx, word, 256, 184, 404, fontSize);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRevealedCardTexture(
  word: string,
  color: CodenamesCardColor
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const info = COLOR_HEX[color];

  // Since card flips 180 deg around X, flip canvas vertically so text reads upright!
  ctx.save();
  ctx.translate(0, 320);
  ctx.scale(1, -1);

  ctx.fillStyle = info.bg;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle diagonal tactical stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 14;
  for (let x = -320; x < 700; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 320, 320);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = info.border;
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 296);

  // Center emblem
  ctx.save();
  ctx.translate(256, 118);
  if (color === 'ASSASSIN') {
    // Stylized geometric skull silhouette
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(0, -10, 44, Math.PI, 0, false);
    ctx.lineTo(36, 20);
    ctx.lineTo(22, 26);
    ctx.lineTo(22, 42);
    ctx.lineTo(-22, 42);
    ctx.lineTo(-22, 26);
    ctx.lineTo(-36, 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-15, -4, 10, 0, Math.PI * 2);
    ctx.arc(15, -4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-6, 20);
    ctx.lineTo(6, 20);
    ctx.closePath();
    ctx.fill();
  } else if (color === 'CIVILIAN') {
    // Civilian badge circle + chevron
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(0, -10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 24, 22, Math.PI, 0, false);
    ctx.fill();
  } else {
    // Shield emblem for Red/Blue operative
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.lineTo(42, -26);
    ctx.lineTo(34, 18);
    ctx.lineTo(0, 44);
    ctx.lineTo(-34, 18);
    ctx.lineTo(-42, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Inner star
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 18 : 8;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Role banner
  ctx.fillStyle = info.badge;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(info.label, 256, 198);

  // Word ribbon at bottom so players still see the revealed word
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(42, 224, 428, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  const fontSize = word.length > 13 ? 30 : 34;
  drawWrappedWord(ctx, word, 256, 256, 396, fontSize);

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

interface CardMeshRecord {
  index: number;
  mesh: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseX: number;
  baseZ: number;
  flipProgress: number;
  targetFlip: number;
  frontKey: string;
  backKey: string;
}

export function Codenames3DView({
  room,
  myPlayerId,
  speakingIds = {},
  onAction,
  onRematch,
}: StandardGameViewProps) {
  const state = room.gameState as CodenamesViewState | null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cardRecordsRef = useRef<CardMeshRecord[]>([]);
  const hoveredIndexRef = useRef<number | null>(null);
  const stateRef = useRef<CodenamesViewState | null>(state);
  const onActionRef = useRef(onAction);

  const [webglFailed, setWebglFailed] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<number>(2);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [clueCallout, setClueCallout] = useState<{
    id: number;
    team: 'RED' | 'BLUE';
    word: string;
    count: number;
  } | null>(null);
  const [assassinAlert, setAssassinAlert] = useState<number | null>(null);
  const [turnToast, setTurnToast] = useState<{ id: number; text: string } | null>(null);
  const [flippedKeys, setFlippedKeys] = useState<Record<number, number>>({});

  stateRef.current = state;
  onActionRef.current = onAction;

  const prevWinnerRef = useRef<string | null>(null);
  const prevRevealedRef = useRef<Set<number> | null>(null);
  const prevClueSigRef = useRef<string | null>(null);
  const prevTeamRef = useRef<'RED' | 'BLUE' | null>(null);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  // Diff state.cards, state.currentClue & winner for local + remote SFX & visual feedback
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

    // 2. New Clue cipher callout
    const clueSig = state.currentClue
      ? `${state.currentClue.team}:${state.currentClue.word}:${state.currentClue.count}:${state.clueHistory.length}`
      : '';
    if (prevClueSigRef.current !== null && clueSig && clueSig !== prevClueSigRef.current && state.currentClue) {
      const id = Date.now() + Math.random();
      setClueCallout({
        id,
        team: state.currentClue.team,
        word: state.currentClue.word,
        count: state.currentClue.count,
      });
      playMoveSfx();
      const tid = window.setTimeout(() => {
        setClueCallout((cur) => (cur?.id === id ? null : cur));
      }, 1800);
      timersRef.current.push(tid);
    }
    prevClueSigRef.current = clueSig;

    // 3. Newly revealed cards
    const curRevealed = new Set<number>();
    for (const c of state.cards) {
      if (c.revealed) curRevealed.add(c.index);
    }

    if (prevRevealedRef.current !== null) {
      const newlyRevealed = state.cards.filter(
        (c) => c.revealed && !prevRevealedRef.current!.has(c.index)
      );
      if (newlyRevealed.length > 0) {
        const now = Date.now();
        setFlippedKeys((prev) => {
          const next = { ...prev };
          for (const c of newlyRevealed) next[c.index] = now;
          return next;
        });

        const hitAssassin = newlyRevealed.find((c) => c.color === 'ASSASSIN');
        if (hitAssassin) {
          playExplosionSfx();
          setAssassinAlert(now);
          const tid = window.setTimeout(() => {
            setAssassinAlert((cur) => (cur === now ? null : cur));
          }, 2600);
          timersRef.current.push(tid);
        } else {
          playFlipTickSfx(newlyRevealed[0].index);
          const prevTeam = prevTeamRef.current;
          const card = newlyRevealed[0];
          const switchedTurn =
            card.color === 'CIVILIAN' ||
            (prevTeam !== null && card.color !== null && card.color !== prevTeam);
          if (switchedTurn && state.phase !== 'GAME_OVER') {
            const label =
              card.color === 'CIVILIAN'
                ? 'Đổi lượt! Lật trúng Dân thường.'
                : 'Đổi lượt! Lật trúng Điệp viên đối thủ.';
            setTurnToast({ id: now, text: label });
            const tid = window.setTimeout(() => {
              setTurnToast((cur) => (cur?.id === now ? null : cur));
            }, 1900);
            timersRef.current.push(tid);
          }
        }
      }
    }

    prevRevealedRef.current = curRevealed;
    prevTeamRef.current = state.currentTeam;
  }, [state, myPlayerId]);

  const myPlayer = useMemo(
    () => state?.players.find((p) => p.playerId === myPlayerId) ?? null,
    [state?.players, myPlayerId]
  );

  const canSwapPreGame =
    !!state &&
    state.phase === 'SPYMASTER_CLUE' &&
    state.clueHistory.length === 0 &&
    !state.currentClue &&
    !!myPlayer;

  const isMySpymasterTurn =
    !!state &&
    state.phase === 'SPYMASTER_CLUE' &&
    myPlayer?.team === state.currentTeam &&
    myPlayer?.role === 'SPYMASTER';

  const teamHasOperative = useMemo(() => {
    if (!state) return true;
    return state.players.some(
      (p) => p.team === state.currentTeam && p.role === 'OPERATIVE'
    );
  }, [state]);

  const isMyOperativeTurn =
    !!state &&
    state.phase === 'OPERATIVE_GUESS' &&
    myPlayer?.team === state.currentTeam &&
    (myPlayer?.role === 'OPERATIVE' || !teamHasOperative);

  const handleAction = useCallback(
    async (payload: Record<string, unknown>) => {
      if (busy) return;
      setBusy(true);
      setErrorMsg(null);
      try {
        const err = await onActionRef.current(payload);
        if (err) {
          setErrorMsg(err);
        } else if (payload.type !== 'GUESS_CARD' && payload.type !== 'GIVE_CLUE') {
          playMoveSfx();
        }
      } finally {
        setBusy(false);
      }
    },
    [busy]
  );

  const handleSubmitClue = useCallback(async () => {
    const cleaned = clueWord.trim();
    if (!cleaned) {
      setErrorMsg('Nhập 1 từ gợi ý cho đội của bạn.');
      return;
    }
    await handleAction({ type: 'GIVE_CLUE', word: cleaned, count: clueCount });
    setClueWord('');
  }, [clueWord, clueCount, handleAction]);

  const resetCamera = useCallback(() => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(0, 8.2, 11.0);
    controlsRef.current.target.set(0, 0.15, -0.35);
    controlsRef.current.update();
  }, []);

  // Sync card textures & flip targets when state updates
  const syncCardsToScene = useCallback((view: CodenamesViewState) => {
    const records = cardRecordsRef.current;
    if (records.length !== 25) return;

    for (const card of view.cards) {
      const rec = records[card.index];
      if (!rec) continue;

      const secretColor = !card.revealed ? card.color : null;
      const frontKey = `${card.word}|${secretColor ?? 'NONE'}`;
      if (rec.frontKey !== frontKey) {
        const oldMap = rec.materials[2].map;
        rec.materials[2].map = createFrontCardTexture(card.word, card.index, secretColor);
        rec.materials[2].needsUpdate = true;
        oldMap?.dispose();
        rec.frontKey = frontKey;
      }

      if (card.revealed && card.color) {
        const backKey = `${card.word}|${card.color}`;
        if (rec.backKey !== backKey) {
          const oldBack = rec.materials[3].map;
          rec.materials[3].map = createRevealedCardTexture(card.word, card.color);
          rec.materials[3].needsUpdate = true;
          oldBack?.dispose();
          rec.backKey = backKey;
        }
        rec.targetFlip = 1;
        // Tint card rim subtly to revealed team color
        const rimColor = COLOR_HEX[card.color].border;
        for (const idx of [0, 1, 4, 5]) {
          rec.materials[idx].color.set(rimColor);
        }
      } else {
        rec.targetFlip = 0;
        const rimHex = secretColor ? COLOR_HEX[secretColor].border : '#CBD5E1';
        for (const idx of [0, 1, 4, 5]) {
          rec.materials[idx].color.set(rimHex);
        }
      }
    }
  }, []);

  // Build Three.js Intelligence Briefing Table
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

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
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#08101D');
    scene.fog = new THREE.Fog('#08101D', 26, 66);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 165);
    camera.position.set(0, 8.2, 11.0);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.15, -0.35);
    controls.minDistance = 6.5;
    controls.maxDistance = 14.2;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.22;
    controls.update();
    controlsRef.current = controls;

    // Lighting — intelligence briefing desk aesthetic
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#1E293B', 0.78);
    scene.add(hemi);

    const overheadSpot = new THREE.SpotLight('#FFF7ED', 2.4, 35, Math.PI / 3.4, 0.48, 1.1);
    overheadSpot.position.set(0, 14, 2.5);
    overheadSpot.castShadow = true;
    overheadSpot.shadow.mapSize.set(1024, 1024);
    overheadSpot.shadow.bias = -0.0005;
    scene.add(overheadSpot);

    const coolRim = new THREE.DirectionalLight('#60A5FA', 0.55);
    coolRim.position.set(-10, 8, -8);
    scene.add(coolRim);

    const warmRim = new THREE.DirectionalLight('#F97316', 0.35);
    warmRim.position.set(10, 6, 8);
    scene.add(warmRim);

    // Table structure: widened walnut base (15.4 x 10.8) + flush side ledges (Y = +0.03) + raised walnut & brushed-steel perimeter rails (Y in [-0.025, +0.11])
    const woodTex = createWoodTexture('#56301B', '#2F170A', 2, 17);
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.45,
      metalness: 0.08,
    });
    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: '#64748B',
      roughness: 0.28,
      metalness: 0.85,
    });
    const feltTex = createFeltTexture('#142842', '#0D1C30', 3);
    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#D4A54A',
      roughness: 0.3,
      metalness: 0.78,
    });

    const tableBase = new THREE.Mesh(
      new RoundedBoxGeometry(15.4, 0.65, 10.8, 3, 0.16),
      woodMat
    );
    tableBase.position.y = -0.35;
    tableBase.receiveShadow = true;
    scene.add(tableBase);

    // Center tactical baize felt surface (X in [-6.30, +6.30], Z in [-4.30, +4.30], top = +0.03)
    const feltSurface = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.06, 8.6), feltMat);
    feltSurface.position.y = 0.0;
    feltSurface.receiveShadow = true;
    scene.add(feltSurface);

    // 4 Flush walnut side ledges (top = +0.03) supporting corner pins, magnifier & stamp 100% flat
    const leftLedge = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 10.24), woodMat);
    leftLedge.position.set(-6.86, 0.0, 0);
    leftLedge.receiveShadow = true;
    const rightLedge = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 10.24), woodMat);
    rightLedge.position.set(6.86, 0.0, 0);
    rightLedge.receiveShadow = true;
    const northLedge = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.06, 0.82), woodMat);
    northLedge.position.set(0, 0.0, -4.71);
    northLedge.receiveShadow = true;
    const southLedge = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.06, 0.82), woodMat);
    southLedge.position.set(0, 0.0, 4.71);
    southLedge.receiveShadow = true;
    scene.add(leftLedge, rightLedge, northLedge, southLedge);

    // 4 Raised walnut & brushed-steel perimeter rails (Y in [-0.025, +0.11])
    const railSpecs: Array<[number, number, number, number]> = [
      [15.4, 0.28, 0, -5.26],
      [15.4, 0.28, 0, 5.26],
      [0.28, 10.24, -7.56, 0],
      [0.28, 10.24, 7.56, 0],
    ];
    for (const [rw, rd, rx, rz] of railSpecs) {
      const woodRail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.12, rd), woodMat);
      woodRail.position.set(rx, 0.035, rz);
      woodRail.receiveShadow = true;
      const steelCap = new THREE.Mesh(
        new THREE.BoxGeometry(rw === 15.4 ? rw - 0.12 : 0.12, 0.015, rd === 0.28 ? 0.12 : rd - 0.12),
        brushedSteelMat
      );
      steelCap.position.set(rx, 0.1025, rz);
      scene.add(woodRail, steelCap);
    }

    // Brass corner pins resting flush on the Y = +0.03 walnut ledges
    for (const [cx, cz] of [
      [-6.86, -4.71],
      [6.86, -4.71],
      [-6.86, 4.71],
      [6.86, 4.71],
    ]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), brassMat);
      pin.position.set(cx, 0.06, cz);
      scene.add(pin);
    }

    // Subtle tactical grid lines etched on table
    const gridMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.14,
    });
    const gridPoints: THREE.Vector3[] = [];
    for (let x = -6.15; x <= 6.16; x += 2.46) {
      gridPoints.push(new THREE.Vector3(x, 0.034, -4.1), new THREE.Vector3(x, 0.034, 4.1));
    }
    for (let z = -4.1; z <= 4.11; z += 1.64) {
      gridPoints.push(new THREE.Vector3(-6.15, 0.034, z), new THREE.Vector3(6.15, 0.034, z));
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPoints);
    scene.add(new THREE.LineSegments(gridGeo, gridMat));

    // Classified Intelligence Briefing Room Environment (isolated sceneryGroup)
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);

    // Deep agency command dome
    sceneryGroup.add(createSkyDomeMesh('#040812', '#0A1529', '#10203B', 84));

    const floorY = -2.55;
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.36,
      metalness: 0.78,
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      roughness: 0.48,
      metalness: 0.65,
    });
    const cabinetMat = new THREE.MeshStandardMaterial({
      color: '#2A3A52',
      roughness: 0.5,
      metalness: 0.55,
    });
    const wallSlateMat = new THREE.MeshStandardMaterial({
      color: '#14223B',
      roughness: 0.85,
      metalness: 0.14,
    });

    // Dark walnut/steel briefing table underframe (topY = -0.675, floorY = -2.55)
    sceneryGroup.add(
      createTableUnderframe({
        width: 14.4,
        depth: 9.8,
        topY: -0.675,
        floorY,
        mat: darkSteelMat,
        style: 'four-leg',
      })
    );

    // Sleek agency slate-terrazzo grid floor (r = 34 at Y = -2.55)
    const tacticalFloorTex = createMarbleCheckerTexture('#243145', '#1B2536', '#38BDF8', 7);
    const tacticalFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 34, 0.22, 64),
      new THREE.MeshStandardMaterial({ map: tacticalFloorTex, roughness: 0.76, metalness: 0.14 })
    );
    tacticalFloor.position.y = floorY - 0.11;
    tacticalFloor.receiveShadow = true;
    sceneryGroup.add(tacticalFloor);

    // Crisp Red & Blue team floor strips flanking the briefing table
    const redFloorStripMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#DC2626',
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const blueFloorStripMat = new THREE.MeshStandardMaterial({
      color: '#3B82F6',
      emissive: '#2563EB',
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const redStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 11.2), redFloorStripMat);
    redStrip.position.set(-8.65, floorY + 0.015, 0);
    const blueStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 11.2), blueFloorStripMat);
    blueStrip.position.set(8.65, floorY + 0.015, 0);
    sceneryGroup.add(redStrip, blueStrip);

    // Subtle floor perimeter border lines connecting Red & Blue sides
    const frontStrip = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 0.025, 0.12),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.6 })
    );
    frontStrip.position.set(0, floorY + 0.012, 5.65);
    const backStrip = frontStrip.clone();
    backStrip.position.z = -5.65;
    sceneryGroup.add(frontStrip, backStrip);

    // Executive briefing chairs around the table
    const chairConfigs: Array<{ x: number; z: number; lookX: number; lookZ: number; accent: string }> = [
      { x: -4.2, z: -7.0, lookX: -4.2, lookZ: 0, accent: '#1E293B' },
      { x: 0, z: -7.1, lookX: 0, lookZ: 0, accent: '#1E293B' },
      { x: 4.2, z: -7.0, lookX: 4.2, lookZ: 0, accent: '#1E293B' },
      { x: -4.2, z: 7.0, lookX: -4.2, lookZ: 0, accent: '#1E293B' },
      { x: 0, z: 7.1, lookX: 0, lookZ: 0, accent: '#1E293B' },
      { x: 4.2, z: 7.0, lookX: 4.2, lookZ: 0, accent: '#1E293B' },
      { x: -9.5, z: -1.8, lookX: 0, lookZ: -1.8, accent: '#7F1D1D' },
      { x: -9.5, z: 1.8, lookX: 0, lookZ: 1.8, accent: '#7F1D1D' },
      { x: 9.5, z: -1.8, lookX: 0, lookZ: -1.8, accent: '#1E3A8A' },
      { x: 9.5, z: 1.8, lookX: 0, lookZ: 1.8, accent: '#1E3A8A' },
    ];
    for (const cfg of chairConfigs) {
      const chair = createSeatProp('swivel-chair', cfg.accent);
      chair.position.set(cfg.x, floorY, cfg.z);
      chair.lookAt(cfg.lookX, floorY, cfg.lookZ);
      chair.scale.setScalar(1.08);
      sceneryGroup.add(chair);
    }

    // Tabletop flush side-ledge props centered at X = ±6.86 (100% supported on Y = +0.03 walnut ledges)
    // Left ledge: flat brass magnifying glass
    const magGroup = new THREE.Group();
    magGroup.position.set(-6.86, 0.03, 0.65);
    magGroup.rotation.y = 0.22;
    const magRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 28), brassMat);
    magRim.rotation.x = Math.PI / 2;
    magRim.position.y = 0.035;
    const magLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.02, 24),
      new THREE.MeshStandardMaterial({
        color: '#BAE6FD',
        roughness: 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: 0.42,
      })
    );
    magLens.position.y = 0.035;
    const magHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.58, 10), woodMat);
    magHandle.rotation.x = Math.PI / 2;
    magHandle.position.set(0, 0.042, 0.58);
    const magCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), brassMat);
    magCollar.rotation.x = Math.PI / 2;
    magCollar.position.set(0, 0.045, 0.33);
    magGroup.add(magRim, magLens, magHandle, magCollar);
    sceneryGroup.add(magGroup);

    // Right ledge: red "MẬT" classified stamp block & ink pad
    const stampGroup = new THREE.Group();
    stampGroup.position.set(6.86, 0.03, -0.55);
    stampGroup.rotation.y = -0.14;

    const stampCanvas = document.createElement('canvas');
    stampCanvas.width = 160;
    stampCanvas.height = 96;
    const stCtx = stampCanvas.getContext('2d')!;
    stCtx.fillStyle = '#991B1B';
    stCtx.fillRect(0, 0, 160, 96);
    stCtx.strokeStyle = '#FECACA';
    stCtx.lineWidth = 6;
    stCtx.strokeRect(8, 8, 144, 80);
    stCtx.fillStyle = '#FFFFFF';
    stCtx.font = '900 42px system-ui, sans-serif';
    stCtx.textAlign = 'center';
    stCtx.textBaseline = 'middle';
    stCtx.fillText('MẬT', 80, 50);
    const stampLabelTex = new THREE.CanvasTexture(stampCanvas);
    stampLabelTex.colorSpace = THREE.SRGBColorSpace;

    const inkPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.07, 0.86),
      new THREE.MeshStandardMaterial({ color: '#7F1D1D', roughness: 0.65 })
    );
    inkPad.position.set(0, 0.035, 0.62);
    const inkTop = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.76),
      new THREE.MeshStandardMaterial({ map: stampLabelTex, roughness: 0.45 })
    );
    inkTop.rotation.x = -Math.PI / 2;
    inkTop.rotation.z = Math.PI / 2;
    inkTop.position.set(0, 0.072, 0.62);

    const stampBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.11, 0.72),
      new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.5 })
    );
    stampBase.position.set(0, 0.055, -0.22);
    const stampNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 12), woodMat);
    stampNeck.position.set(0, 0.2, -0.22);
    const stampKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), woodMat);
    stampKnob.position.set(0, 0.34, -0.22);
    stampGroup.add(inkPad, inkTop, stampBase, stampNeck, stampKnob);
    sceneryGroup.add(stampGroup);

    // Outer War Room (r = 15.8..18.2, strictly outside maxDistance = 14.2, castShadow = false)
    const wallR = 18.2;
    const wallH = 12.6;
    const roomWall = new THREE.Mesh(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: '#0E192E', roughness: 0.88, side: THREE.BackSide })
    );
    roomWall.position.y = floorY + wallH / 2;
    sceneryGroup.add(roomWall);

    // Structural agency command piers around r = 17.6
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
      const px = Math.cos(ang) * 17.6;
      const pz = Math.sin(ang) * 17.6;
      if (pz < -14.5 && Math.abs(px) < 7.2) continue;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, wallH, 0.95), wallSlateMat);
      pier.position.set(px, floorY + wallH / 2, pz);
      pier.lookAt(0, floorY + wallH / 2, 0);
      sceneryGroup.add(pier);
    }

    // Illuminated Global Tactical World Map Screen (13.6 x 6.4 at (0, 2.6, -15.8))
    const mapGroup = new THREE.Group();
    mapGroup.position.set(0, 2.6, -15.8);
    const mapTex = createTacticalMapTexture();
    const mapScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(13.6, 6.4),
      new THREE.MeshStandardMaterial({
        map: mapTex,
        emissiveMap: mapTex,
        emissive: '#FFFFFF',
        emissiveIntensity: 1.0,
        roughness: 0.25,
      })
    );
    mapScreen.position.z = 0.24;
    const mapFrame = new THREE.Mesh(new THREE.BoxGeometry(14.3, 7.1, 0.42), gunmetalMat);
    const cyanTelemetryBarMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const topTelemetryBar = new THREE.Mesh(
      new THREE.BoxGeometry(13.8, 0.14, 0.16),
      cyanTelemetryBarMat
    );
    topTelemetryBar.position.set(0, 3.35, 0.22);
    const botTelemetryBar = topTelemetryBar.clone();
    botTelemetryBar.position.y = -3.35;
    mapGroup.add(mapFrame, mapScreen, topTelemetryBar, botTelemetryBar);

    // Steel stanchions anchoring the screen cleanly down to floorY (-2.55)
    for (const sx of [-5.0, 5.0]) {
      const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.4, 0.55), darkSteelMat);
      stanchion.position.set(sx, -3.95, -0.1);
      mapGroup.add(stanchion);
    }
    sceneryGroup.add(mapGroup);

    // Steel classified filing cabinets along perimeter (r = 16.0..17.0)
    const cabinetSpots: Array<[number, number]> = [
      [-13.4, -9.8],
      [-14.2, -8.2],
      [13.4, -9.8],
      [14.2, -8.2],
      [-16.4, -2.4],
      [-16.4, 2.4],
      [16.4, -2.4],
      [16.4, 2.4],
      [-12.6, 10.6],
      [12.6, 10.6],
    ];
    for (const [cx, cz] of cabinetSpots) {
      const cab = new THREE.Group();
      cab.position.set(cx, floorY, cz);
      cab.lookAt(0, floorY, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 4.2, 1.65), cabinetMat);
      body.position.y = 2.1;
      cab.add(body);
      for (let d = 0; d < 4; d++) {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.88, 0.08), darkSteelMat);
        drawer.position.set(0, 0.62 + d * 0.98, 0.84);
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.1), brassMat);
        pull.position.set(0, 0.72 + d * 0.98, 0.9);
        cab.add(drawer, pull);
      }
      sceneryGroup.add(cab);
    }

    // 2 Reel-to-Reel Cipher Tape Machines at (±9.8, -2.55, -14.5) with slowly spinning tape reels
    const cipherReels: THREE.Group[] = [];
    const tapeLocations: Array<[number, number]> = [
      [-9.8, -14.5],
      [9.8, -14.5],
    ];
    const reelRimMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.25,
      metalness: 0.85,
    });
    const tapeCoreMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.55 });

    for (const [tx, tz] of tapeLocations) {
      const rack = new THREE.Group();
      rack.position.set(tx, floorY, tz);
      rack.lookAt(0, floorY, 0);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.8, 6.2, 1.8), gunmetalMat);
      cabinet.position.y = 3.1;
      const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.8, 0.12), darkSteelMat);
      frontPlate.position.set(0, 4.2, 0.92);
      rack.add(cabinet, frontPlate);

      // Status LEDs (Red / Blue / Amber)
      const ledColors = ['#EF4444', '#38BDF8', '#22C55E', '#F59E0B'];
      ledColors.forEach((col, li) => {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.12, 0.08),
          new THREE.MeshBasicMaterial({ color: col })
        );
        led.position.set(-0.78 + li * 0.52, 2.35, 0.94);
        rack.add(led);
      });

      // Dual spinning cipher tape reels
      for (const rx of [-0.62, 0.62]) {
        const reel = new THREE.Group();
        reel.position.set(rx, 4.45, 1.04);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 20), reelRimMat);
        disc.rotation.x = Math.PI / 2;
        const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16), tapeCoreMat);
        tape.rotation.x = Math.PI / 2;
        const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 0.11), gunmetalMat);
        const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.11), gunmetalMat);
        reel.add(disc, tape, spoke1, spoke2);
        rack.add(reel);
        cipherReels.push(reel);
      }

      sceneryGroup.add(rack);
    }

    // Overhead industrial briefing pendant lamps (elevated cleanly clear of camera sightline)
    const lampGantry = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 0.22), darkSteelMat);
    lampGantry.position.set(0, 11.4, -3.6);
    sceneryGroup.add(lampGantry);
    for (const lx of [-4.4, 0, 4.4]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), darkSteelMat);
      stem.position.set(lx, 10.75, -3.6);
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 0.55, 20, 1, true),
        new THREE.MeshStandardMaterial({
          color: '#1E293B',
          roughness: 0.35,
          metalness: 0.78,
          side: THREE.DoubleSide,
        })
      );
      shade.position.set(lx, 10.05, -3.6);
      const glowBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#FEF3C7' })
      );
      glowBulb.position.set(lx, 9.9, -3.6);
      sceneryGroup.add(stem, shade, glowBulb);
    }

    // Create 5x5 clickable beveled 3D dossier cards
    const cardGeo = new RoundedBoxGeometry(2.18, 0.12, 1.38, 2, 0.035);
    const totalVerts = cardGeo.attributes.position.count;
    const vertsPerFace = totalVerts / 6;
    cardGeo.clearGroups();
    for (let f = 0; f < 6; f++) {
      cardGeo.addGroup(f * vertsPerFace, vertsPerFace, f);
    }

    const records: CardMeshRecord[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < 25; i++) {
      const row = Math.floor(i / 5);
      const col = i % 5;
      const x = (col - 2) * 2.46;
      const z = (row - 2) * 1.64;

      const edgeMat = new THREE.MeshStandardMaterial({
        color: '#CBD5E1',
        roughness: 0.45,
        metalness: 0.12,
      });
      const frontMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.35,
        metalness: 0.04,
      });
      const backMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.35,
        metalness: 0.08,
      });
      const materials = [edgeMat, edgeMat.clone(), frontMat, backMat, edgeMat.clone(), edgeMat.clone()];

      const mesh = new THREE.Mesh(cardGeo, materials);
      mesh.position.set(x, 0.1, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { cardIndex: i };
      scene.add(mesh);

      clickableMeshes.push(mesh);
      records.push({
        index: i,
        mesh,
        materials,
        baseX: x,
        baseZ: z,
        flipProgress: 0,
        targetFlip: 0,
        frontKey: '',
        backKey: '',
      });
    }

    cardRecordsRef.current = records;
    if (stateRef.current) {
      syncCardsToScene(stateRef.current);
      // Immediately snap initial revealed cards without unnecessary spin
      for (const rec of records) {
        rec.flipProgress = rec.targetFlip;
        rec.mesh.rotation.x = rec.flipProgress * Math.PI;
      }
    }

    // Raycasting with < 6px drag-vs-click guard
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const getCardAtEvent = (e: PointerEvent): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length === 0) return null;
      const idx = hits[0].object.userData.cardIndex;
      return typeof idx === 'number' ? idx : null;
    };

    const canClickCard = (idx: number): boolean => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'OPERATIVE_GUESS') return false;
      const me = cur.players.find((p) => p.playerId === myPlayerId);
      if (!me || me.team !== cur.currentTeam) return false;
      const hasOp = cur.players.some((p) => p.team === cur.currentTeam && p.role === 'OPERATIVE');
      if (hasOp && me.role !== 'OPERATIVE') return false;
      const c = cur.cards[idx];
      return !!c && !c.revealed;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const idx = getCardAtEvent(e);
      if (idx !== null && canClickCard(idx)) {
        hoveredIndexRef.current = idx;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredIndexRef.current = null;
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist >= 6) return;
      const idx = getCardAtEvent(e);
      if (idx !== null && canClickCard(idx)) {
        onActionRef.current({ type: 'GUESS_CARD', index: idx }).then((err) => {
          if (err) setErrorMsg(err);
          else setErrorMsg(null);
        });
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

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const hov = hoveredIndexRef.current;
      for (const rec of records) {
        const diff = rec.targetFlip - rec.flipProgress;
        if (Math.abs(diff) > 0.002) {
          rec.flipProgress += diff * Math.min(1, dt * 7.5);
        } else {
          rec.flipProgress = rec.targetFlip;
        }
        rec.mesh.rotation.x = rec.flipProgress * Math.PI;

        const flipArc = Math.sin(rec.flipProgress * Math.PI) * 0.72;
        const hoverLift = hov === rec.index && rec.targetFlip === 0 ? 0.18 : 0;
        const targetY = 0.1 + flipArc + hoverLift;
        rec.mesh.position.y += (targetY - rec.mesh.position.y) * Math.min(1, dt * 14);

        // Subtle emissive highlight on hover
        const frontMat = rec.materials[2];
        if (hov === rec.index && rec.targetFlip === 0) {
          frontMat.emissive.set('#38BDF8');
          frontMat.emissiveIntensity = 0.18;
        } else {
          frontMat.emissive.set('#000000');
          frontMat.emissiveIntensity = 0;
        }
      }

      // Subtle War Room animations: cipher tape reels + telemetry pulse
      const sec = now * 0.001;
      for (let r = 0; r < cipherReels.length; r++) {
        cipherReels[r].rotation.z += dt * (r % 2 === 0 ? 1.15 : -0.95);
      }
      cyanTelemetryBarMat.emissiveIntensity = 1.0 + Math.sin(sec * 2.1) * 0.28;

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
      cardRecordsRef.current = [];
    };
  }, [myPlayerId, syncCardsToScene]);

  useEffect(() => {
    if (state) {
      syncCardsToScene(state);
    }
  }, [state, syncCardsToScene]);

  if (!state) {
    return (
      <div className="relative flex h-[490px] sm:h-[630px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] text-slate-300 shadow-xl">
        Đang tải bàn Mật Danh 3D...
      </div>
    );
  }

  const is2DView = webglFailed || viewMode === '2d';
  const activeTeamName = state.currentTeam === 'RED' ? 'Đội Đỏ' : 'Đội Xanh';
  const redPlayers = state.players.filter((p) => p.team === 'RED');
  const bluePlayers = state.players.filter((p) => p.team === 'BLUE');

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#1e293b] bg-[#0E1626] shadow-xl select-none">
      {/* 3D Canvas kept mounted to avoid WebGL churn */}
      {!webglFailed && (
        <div
          ref={containerRef}
          className={is2DView ? 'hidden' : 'absolute inset-0 h-full w-full'}
        />
      )}

      {/* Top-down 2D 5x5 Vietnamese Word Dossier */}
      {is2DView && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_#162A42_0%,_#091322_75%)] p-3 pt-20 pb-24 overflow-y-auto">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 w-full max-w-3xl">
            {state.cards.map((card) => {
              const showBg = card.revealed && card.color;
              const secretBorder = !card.revealed && card.color ? COLOR_HEX[card.color].border : '#475569';
              const borderHex = showBg && card.color ? COLOR_HEX[card.color].border : secretBorder;
              const bgHex = showBg && card.color ? COLOR_HEX[card.color].bg : '#F7F1E3';
              const clickable = isMyOperativeTurn && !card.revealed;
              const flipKey = flippedKeys[card.index];
              const isSpymasterHint = !card.revealed && card.color !== null;

              return (
                <button
                  key={`${card.index}-${flipKey ?? 0}`}
                  type="button"
                  disabled={!clickable || busy}
                  onClick={() => handleAction({ type: 'GUESS_CARD', index: card.index })}
                  style={{ borderColor: borderHex, backgroundColor: bgHex }}
                  className={`relative flex min-h-[62px] sm:min-h-[78px] flex-col items-center justify-center rounded-xl border-2 px-1.5 py-2 text-center shadow-md transition ${
                    flipKey ? 'animate-fg-disc-flip' : ''
                  } ${showBg ? 'text-white' : 'text-slate-900'} ${
                    clickable
                      ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-sky-400/25 hover:ring-2 hover:ring-sky-400/70'
                      : 'cursor-default'
                  }`}
                >
                  {/* Top dossier header: file code + secret/revealed emblem */}
                  <div className="mb-0.5 flex w-full items-center justify-between px-0.5">
                    <span
                      className={`font-mono text-[8px] font-bold ${
                        showBg ? 'text-white/70' : 'text-slate-400'
                      }`}
                    >
                      #{String(card.index + 1).padStart(2, '0')}
                    </span>
                    {showBg && card.color === 'ASSASSIN' && (
                      <Skull className="h-3.5 w-3.5 text-red-400" />
                    )}
                    {showBg && (card.color === 'RED' || card.color === 'BLUE') && (
                      <Shield className="h-3.5 w-3.5 text-white" />
                    )}
                    {isSpymasterHint && card.color && (
                      <span
                        className="rounded px-1 py-0.2 text-[8px] font-black text-white"
                        style={{ backgroundColor: COLOR_HEX[card.color].bg }}
                      >
                        {card.color === 'RED'
                          ? 'ĐỎ'
                          : card.color === 'BLUE'
                          ? 'XANH'
                          : card.color === 'ASSASSIN'
                          ? 'ST'
                          : 'DÂN'}
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-2 text-[10px] sm:text-xs font-black uppercase leading-tight tracking-tight">
                    {card.word}
                  </span>
                  {showBg && card.color && (
                    <span className="mt-0.5 text-[8px] font-extrabold uppercase tracking-wider opacity-85">
                      {COLOR_HEX[card.color].label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Assassin Crimson Flash & Alert Banner */}
      {assassinAlert !== null && (
        <div
          key={`assassin-${assassinAlert}`}
          className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(220,38,38,0.22)_0%,_rgba(127,29,29,0.78)_100%)]"
        >
          <div className="animate-fg-pop rounded-2xl border-2 border-red-400 bg-slate-950/95 px-6 py-4 text-center shadow-2xl">
            <div className="text-xl sm:text-2xl font-black tracking-wide text-red-400">
              ☠️ LẬT TRÚNG SÁT THỦ!
            </div>
            <div className="mt-1 text-xs font-semibold text-red-200">
              Nhiệm vụ thất bại ngay lập tức!
            </div>
          </div>
        </div>
      )}

      {/* New Clue Cipher Callout */}
      {clueCallout && assassinAlert === null && (
        <div
          key={`clue-${clueCallout.id}`}
          className="pointer-events-none absolute inset-x-4 top-20 z-30 flex justify-center"
        >
          <div
            className={`animate-fg-pop flex items-center gap-2.5 rounded-2xl border-2 px-5 py-2.5 text-white shadow-2xl backdrop-blur-md ${
              clueCallout.team === 'RED'
                ? 'border-red-300 bg-red-600/95'
                : 'border-blue-300 bg-blue-600/95'
            }`}
          >
            <span className="text-[11px] font-extrabold uppercase tracking-wider opacity-90">
              Mật mã {clueCallout.team === 'RED' ? 'Đội Đỏ' : 'Đội Xanh'}:
            </span>
            <span className="text-base sm:text-lg font-black tracking-wide text-amber-200">
              {clueCallout.word}
            </span>
            <span className="rounded-lg bg-black/30 px-2 py-0.5 font-mono text-sm font-black">
              {clueCallout.count}
            </span>
          </div>
        </div>
      )}

      {/* Turn Switch Toast (Civilian / Enemy Reveal) */}
      {turnToast && assassinAlert === null && (
        <div
          key={`turn-${turnToast.id}`}
          className="pointer-events-none absolute inset-x-4 top-20 z-30 flex justify-center"
        >
          <div className="animate-fg-pop rounded-xl border border-amber-300/60 bg-slate-950/92 px-4 py-2 text-xs font-extrabold text-amber-200 shadow-2xl backdrop-blur-md">
            {turnToast.text}
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        {/* Team Score Counters */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 backdrop-blur-md shadow-lg">
          <div
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
              state.currentTeam === 'RED' && state.phase !== 'GAME_OVER'
                ? 'bg-red-600 text-white ring-2 ring-red-300/60'
                : 'bg-red-950/80 text-red-200 border border-red-500/30'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Đỏ: {state.remaining.RED}</span>
          </div>
          <div
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
              state.currentTeam === 'BLUE' && state.phase !== 'GAME_OVER'
                ? 'bg-blue-600 text-white ring-2 ring-blue-300/60'
                : 'bg-blue-950/80 text-blue-200 border border-blue-500/30'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Xanh: {state.remaining.BLUE}</span>
          </div>
          {myPlayer && (
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-slate-200">
              <Eye className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {myPlayer.team === 'RED' ? 'Đỏ' : 'Xanh'} ·{' '}
                {myPlayer.role === 'SPYMASTER' ? 'Đội trưởng' : 'Điệp viên'}
              </span>
            </div>
          )}
        </div>

        {/* Center Active Clue Banner */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 px-3.5 py-2 text-xs text-slate-100 backdrop-blur-md shadow-lg">
          {state.phase === 'GAME_OVER' ? (
            <span className="flex items-center gap-1.5 font-bold text-amber-300">
              <Trophy className="h-4 w-4" />
              {state.winnerTeam === 'RED' ? 'Đội Đỏ chiến thắng' : 'Đội Xanh chiến thắng'}
            </span>
          ) : state.currentClue ? (
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                  state.currentClue.team === 'RED'
                    ? 'bg-red-600 text-white'
                    : 'bg-blue-600 text-white'
                }`}
              >
                Gợi ý
              </span>
              <span className="text-sm font-black tracking-wide text-amber-300">
                {state.currentClue.word}
              </span>
              <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-extrabold text-white">
                {state.currentClue.count}
              </span>
              <span className="text-[11px] text-slate-300">
                ({state.guessesMadeThisTurn}/{state.maxGuessesThisTurn === 25 ? '∞' : state.maxGuessesThisTurn})
              </span>
            </div>
          ) : (
            <span className="font-semibold text-slate-200">
              Chờ Đội trưởng <strong className={state.currentTeam === 'RED' ? 'text-red-400' : 'text-blue-400'}>{activeTeamName}</strong> ra mật mã...
            </span>
          )}
        </div>

        {/* Right Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {!webglFailed && (
            <div className="flex h-9 items-center rounded-xl border border-white/15 bg-slate-950/80 p-0.5 text-[11px] font-bold backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-lg px-2 py-1 transition cursor-pointer ${
                  viewMode === '3d'
                    ? 'bg-sky-500 text-slate-950'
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
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                2D
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setShowRoster((v) => !v);
              setShowHistory(false);
            }}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
            title="Danh sách đội"
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Đội hình</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowHistory((v) => !v);
              setShowRoster(false);
            }}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/80 px-2.5 text-xs font-semibold text-slate-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
            title="Lịch sử gợi ý"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Lịch sử</span>
          </button>
          {!is2DView && (
            <button
              type="button"
              onClick={resetCamera}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-950/80 text-slate-200 backdrop-blur-md hover:bg-slate-800/90 cursor-pointer"
              title="Đặt lại góc nhìn 3D"
            >
              <Compass className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Team Roster Drawer */}
      {showRoster && (
        <div className="absolute right-3 top-16 z-30 w-72 rounded-xl border border-white/15 bg-slate-950/92 p-3 text-xs text-slate-200 backdrop-blur-md shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-bold text-white">Đội hình Điệp viên</span>
            <button
              type="button"
              onClick={() => setShowRoster(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="font-bold text-red-400">ĐỘI ĐỎ ({redPlayers.length})</div>
              {redPlayers.map((p) => (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                    speakingIds[p.playerId]
                      ? 'bg-emerald-500/20 ring-1 ring-emerald-400'
                      : 'bg-white/5'
                  }`}
                >
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="ml-1 shrink-0 text-[10px] font-bold text-amber-300">
                    {p.role === 'SPYMASTER' ? 'ĐT' : 'ĐV'}
                  </span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="font-bold text-blue-400">ĐỘI XANH ({bluePlayers.length})</div>
              {bluePlayers.map((p) => (
                <div
                  key={p.playerId}
                  className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                    speakingIds[p.playerId]
                      ? 'bg-emerald-500/20 ring-1 ring-emerald-400'
                      : 'bg-white/5'
                  }`}
                >
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="ml-1 shrink-0 text-[10px] font-bold text-amber-300">
                    {p.role === 'SPYMASTER' ? 'ĐT' : 'ĐV'}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {canSwapPreGame && (
            <div className="mt-3 flex gap-2 border-t border-white/10 pt-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction({ type: 'SWITCH_ROLE' })}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/40 px-2 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Đổi vai ĐT/ĐV
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction({ type: 'SWITCH_TEAM' })}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/10 border border-white/15 px-2 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" />
                Đổi đội
              </button>
            </div>
          )}
        </div>
      )}

      {/* Clue History Drawer */}
      {showHistory && (
        <div className="absolute right-3 top-16 z-30 w-64 max-h-64 overflow-y-auto rounded-xl border border-white/15 bg-slate-950/92 p-3 text-xs text-slate-200 backdrop-blur-md shadow-2xl">
          <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-bold text-white">Nhật ký gợi ý</span>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {state.clueHistory.length === 0 ? (
            <p className="text-slate-400">Chưa có gợi ý nào trong ván này.</p>
          ) : (
            <div className="space-y-1.5">
              {state.clueHistory.map((item, idx) => (
                <div
                  key={`${item.word}-${idx}`}
                  className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5"
                >
                  <span
                    className={`font-bold ${
                      item.team === 'RED' ? 'text-red-400' : 'text-blue-400'
                    }`}
                  >
                    {item.word}
                  </span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                    {item.count}
                  </span>
                </div>
              ))}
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

      {/* Bottom Diegetic Action Bar */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex flex-col items-center gap-2">
        {state.phase === 'GAME_OVER' ? (
          <div className="pointer-events-auto flex w-full max-w-xl flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-slate-950/92 px-4 py-3 text-slate-100 backdrop-blur-md shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                {state.winReason?.includes('Sát Thủ') ? (
                  <Skull className="h-5 w-5 text-red-400" />
                ) : (
                  <Trophy className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="text-sm font-extrabold text-white">
                  {state.winnerTeam === 'RED' ? 'ĐỘI ĐỎ CHIẾN THẮNG' : 'ĐỘI XANH CHIẾN THẮNG'}
                </div>
                <div className="text-xs text-slate-300">{state.winReason}</div>
              </div>
            </div>
            <Button size="sm" onClick={() => onRematch()}>
              <RotateCcw className="h-4 w-4" />
              Chơi ván mới
            </Button>
          </div>
        ) : isMySpymasterTurn ? (
          <div className="pointer-events-auto flex w-full max-w-xl flex-wrap items-center gap-2 rounded-2xl border border-amber-400/35 bg-slate-950/90 p-2.5 backdrop-blur-md shadow-2xl">
            <input
              type="text"
              value={clueWord}
              onChange={(e) => setClueWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmitClue();
              }}
              placeholder="Nhập 1 từ gợi ý bí mật..."
              maxLength={32}
              className="min-w-[150px] flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs sm:text-sm font-semibold text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-400">Số thẻ:</span>
              <select
                aria-label="Số lượng thẻ gợi ý"
                value={clueCount}
                onChange={(e) => setClueCount(Number(e.target.value))}
                className="bg-transparent text-xs sm:text-sm font-bold text-amber-300 focus:outline-none cursor-pointer"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={n} className="bg-slate-900 text-white">
                    {n === 0 ? '0 (Không giới hạn)' : String(n)}
                  </option>
                ))}
              </select>
            </div>
            <Button size="sm" disabled={busy || !clueWord.trim()} onClick={handleSubmitClue}>
              <Send className="h-3.5 w-3.5" />
              Gửi gợi ý
            </Button>
            {canSwapPreGame && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction({ type: 'SWITCH_ROLE' })}
                className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-300 hover:bg-white/15 cursor-pointer"
              >
                Nhường ĐT
              </button>
            )}
          </div>
        ) : isMyOperativeTurn ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-sky-400/35 bg-slate-950/90 px-4 py-2.5 text-xs text-slate-100 backdrop-blur-md shadow-2xl">
            <span className="font-semibold text-sky-200">
              Nhấp trực tiếp vào thẻ 3D trên bàn để giải mã mật danh!
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy || state.guessesMadeThisTurn < 1}
              onClick={() => handleAction({ type: 'END_GUESSING' })}
            >
              <CheckCircle2 className="h-4 w-4" />
              Kết thúc lượt ({state.guessesMadeThisTurn} đã đoán)
            </Button>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2 text-xs text-slate-300 backdrop-blur-md">
            <span>
              {myPlayer?.role === 'SPYMASTER'
                ? 'Bạn là Đội trưởng (viền màu trên bàn là bản đồ mật mã bí mật).'
                : `Đang chờ ${activeTeamName} thực hiện lượt...`}
            </span>
            {canSwapPreGame && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAction({ type: 'SWITCH_ROLE' })}
                className="rounded-lg border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
              >
                Đổi vai ĐT/ĐV
              </button>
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
