import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Compass, Crosshair } from 'lucide-react';
import { createWoodTexture, disposeSceneResources } from '../threeHelpers';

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
    scene.background = new THREE.Color('#0E1626');

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    const defaultCam = is25
      ? new THREE.Vector3(0, 9.5, 6.2)
      : new THREE.Vector3(0, 5.4, 4.3);
    const introStartCam = is25
      ? new THREE.Vector3(0.8, 11.4, 7.6)
      : new THREE.Vector3(0.65, 6.8, 5.5);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = is25;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minDistance = is25 ? 4.2 : 3.8;
    controls.maxDistance = is25 ? 24 : 11;
    controls.target.set(0, 0.1, 0);

    let introActive = true;
    const introStartTime = performance.now();
    const cancelIntro = () => {
      introActive = false;
    };
    controls.addEventListener('start', cancelIntro);

    resetCamRef.current = () => {
      introActive = false;
      camera.position.copy(defaultCam);
      controls.target.set(0, 0.1, 0);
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

    // Studio Lighting
    scene.add(new THREE.HemisphereLight('#FFFBEB', '#1E293B', 1.2));
    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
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

    const rimLight = new THREE.DirectionalLight('#BAE6FD', 0.45);
    rimLight.position.set(-7, 8, -7);
    scene.add(rimLight);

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
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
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

    // Last Move Golden Ring
    if (lastMoveIndex !== null && board[lastMoveIndex]) {
      const { x, z } = cellToWorld(lastMoveIndex);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(shared.cellSize * 0.39, shared.cellSize * 0.47, 28),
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

      // Emerald glow plates under each winning cell
      for (const idx of winLine) {
        const { x, z } = cellToWorld(idx);
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(shared.cellSize * 0.92, shared.cellSize * 0.92),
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
