import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Compass,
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
} from '@shared/games/oanquan';
import { playMoveSfx, playWinSfx } from '@/lib/sound';
import { Button } from '@/components/ui/button';
import { VictoryCelebration } from '@/components/VictoryCelebration';
import { createFeltTexture, createWoodTexture, disposeSceneResources } from '../threeHelpers';

const PIT_PITCH_X = 1.24;
const ROW_OFFSET_Z = 0.78;
const QUAN_OFFSET_X = 3.55;
const DECK_Y = 0.2;
const WELL_FLOOR_Y = 0.14;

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

interface OAnQuan3DCanvasProps {
  pits: OAnQuanPit[];
  mySeatIndex: number;
  selectedPit: number | null;
  lastPath: number[];
  moveCount: number;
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
  moveCount,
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
  const resetCamRef = useRef<(() => void) | null>(null);
  const popStartTimeRef = useRef<number>(0);
  const animatedPitsRef = useRef<Map<number, { group: THREE.Group; delay: number }>>(new Map());

  const sharedRef = useRef<{
    pebbleGeo: THREE.BufferGeometry;
    pebbleMats: THREE.MeshStandardMaterial[];
    quanGeo: THREE.BufferGeometry;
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
    scene.background = new THREE.Color('#0E1626');

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      100
    );
    const zSign = flipView ? -1 : 1;
    const defaultCam = new THREE.Vector3(0, 7.6, 5.4 * zSign);
    const introStartCam = new THREE.Vector3(0.6 * zSign, 9.6, 6.8 * zSign);
    camera.position.copy(introStartCam);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 4.8;
    controls.maxDistance = 15;
    controls.target.set(0, 0.1, 0);

    let introActive = true;
    const introStart = performance.now();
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

    // Warm folk studio lighting
    const hemi = new THREE.HemisphereLight('#FFFBEB', '#1E293B', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3D6', 1.5);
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

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.4);
    rimLight.position.set(-6, 7, -6);
    scene.add(rimLight);

    // Woven mat tabletop
    const matTex = createFeltTexture('#142033', '#0B1320', 4);
    const tableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 9.9, 0.25, 48),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9, metalness: 0.02 })
    );
    tableMesh.position.y = -0.34;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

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

    // Stadium outer frame using ExtrudeGeometry
    const outerHalfW = 3.25;
    const outerR = 1.98;
    const outerShape = new THREE.Shape();
    outerShape.moveTo(-outerHalfW, -outerR);
    outerShape.lineTo(outerHalfW, -outerR);
    outerShape.absarc(outerHalfW, 0, outerR, -Math.PI / 2, Math.PI / 2, false);
    outerShape.lineTo(-outerHalfW, outerR);
    outerShape.absarc(-outerHalfW, 0, outerR, Math.PI / 2, (Math.PI * 3) / 2, false);

    const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 3,
      curveSegments: 32,
    });
    outerGeo.rotateX(Math.PI / 2);
    const outerBoard = new THREE.Mesh(outerGeo, rosewoodMat);
    outerBoard.position.y = DECK_Y - 0.02;
    outerBoard.castShadow = true;
    outerBoard.receiveShadow = true;
    scene.add(outerBoard);

    // Inner honey-bamboo deck
    const innerHalfW = 3.05;
    const innerR = 1.62;
    const innerShape = new THREE.Shape();
    innerShape.moveTo(-innerHalfW, -innerR);
    innerShape.lineTo(innerHalfW, -innerR);
    innerShape.absarc(innerHalfW, 0, innerR, -Math.PI / 2, Math.PI / 2, false);
    innerShape.lineTo(-innerHalfW, innerR);
    innerShape.absarc(-innerHalfW, 0, innerR, Math.PI / 2, (Math.PI * 3) / 2, false);

    const innerGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.08,
      bevelEnabled: false,
      curveSegments: 32,
    });
    innerGeo.rotateX(Math.PI / 2);
    const innerDeck = new THREE.Mesh(innerGeo, bambooMat);
    innerDeck.position.y = DECK_Y + 0.01;
    innerDeck.receiveShadow = true;
    scene.add(innerDeck);

    // Center divider ridge between Seat 0 and Seat 1 rows
    const centerBar = new THREE.Mesh(
      new RoundedBoxGeometry(6.16, 0.07, 0.1, 2, 0.02),
      rosewoodMat
    );
    centerBar.position.set(0, DECK_Y + 0.02, 0);
    centerBar.castShadow = true;
    scene.add(centerBar);

    // Vertical dividers between the 5 Dan columns and Quan arches
    for (let i = 0; i <= 5; i++) {
      const x = (i - 2.5) * PIT_PITCH_X;
      const divBar = new THREE.Mesh(
        new RoundedBoxGeometry(0.08, 0.07, 3.16, 2, 0.02),
        i === 0 || i === 5 ? brassRimMat : rosewoodMat
      );
      divBar.position.set(x, DECK_Y + 0.02, 0);
      divBar.castShadow = true;
      scene.add(divBar);
    }

    // 10 Recessed Dan wells + clickable hitboxes
    const hitMeshes: THREE.Mesh[] = [];
    const danWellGeo = new THREE.CylinderGeometry(0.47, 0.42, 0.08, 28);
    const danRimGeo = new THREE.TorusGeometry(0.47, 0.022, 8, 28);
    const hitGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.12, 24);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let idx = 0; idx < 12; idx++) {
      if (idx === 5 || idx === 11) continue;
      const [px, pz] = pitCenter3D(idx);

      const well = new THREE.Mesh(danWellGeo, wellMat);
      well.position.set(px, WELL_FLOOR_Y + 0.04, pz);
      well.receiveShadow = true;
      scene.add(well);

      const rim = new THREE.Mesh(danRimGeo, brassRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(px, DECK_Y + 0.015, pz);
      scene.add(rim);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(px, DECK_Y + 0.08, pz);
      hit.userData.pitIndex = idx;
      scene.add(hit);
      hitMeshes.push(hit);
    }

    // 2 Semicircular Quan recessed basins (Pit 5 Right, Pit 11 Left)
    const buildQuanBasin = (side: 1 | -1) => {
      const qShape = new THREE.Shape();
      if (side === 1) {
        qShape.moveTo(0, -1.36);
        qShape.absarc(0, 0, 1.36, -Math.PI / 2, Math.PI / 2, false);
        qShape.closePath();
      } else {
        qShape.moveTo(0, 1.36);
        qShape.absarc(0, 0, 1.36, Math.PI / 2, (Math.PI * 3) / 2, false);
        qShape.closePath();
      }
      const qGeo = new THREE.ExtrudeGeometry(qShape, {
        depth: 0.06,
        bevelEnabled: false,
        curveSegments: 28,
      });
      qGeo.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(qGeo, wellMat);
      mesh.position.set(side * 3.12, DECK_Y + 0.012, 0);
      mesh.receiveShadow = true;
      scene.add(mesh);
    };
    buildQuanBasin(1);
    buildQuanBasin(-1);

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
    selectRing.position.y = DECK_Y + 0.025;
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
    hoverRing.position.y = DECK_Y + 0.022;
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

    // Shared pebble & Quan gemstone resources
    const pebbleGeo = new THREE.IcosahedronGeometry(0.115, 2);
    pebbleGeo.scale(1.08, 0.64, 0.96);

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
        hoverRing.position.set(px, DECK_Y + 0.022, pz);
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
        const aspect = w / h;
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? Math.min(68, 40 / Math.pow(aspect, 0.55)) : 40;
        camera.updateProjectionMatrix();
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

      // Ripple settle animation for pits touched by last sow
      animatedPitsRef.current.forEach((entry, pitIdx) => {
        const elapsed = now - (popStartTimeRef.current + entry.delay);
        if (elapsed < 0) return;
        const t = Math.min(1, elapsed / 260);
        entry.group.position.y = Math.sin(t * Math.PI) * 0.22;
        if (t >= 1) {
          entry.group.position.y = 0;
          animatedPitsRef.current.delete(pitIdx);
        }
      });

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

      // Render Quan Mandarin gemstone
      if (pit.quan > 0) {
        const qMesh = new THREE.Mesh(
          shared.quanGeo,
          idx === 11 ? shared.jadeMat : shared.amberMat
        );
        qMesh.position.set(cx + (idx === 5 ? 0.16 : -0.16), WELL_FLOOR_Y + 0.3, cz);
        qMesh.rotation.set(0.18, idx * 0.7, 0.12);
        qMesh.castShadow = true;
        qMesh.receiveShadow = true;
        pitStoneGroup.add(qMesh);
      }

      // Render smooth river pebbles deterministically in neat layered clusters
      const visibleDan = Math.min(pit.dan, 24);
      for (let i = 0; i < visibleDan; i++) {
        const layer = Math.floor(i / 7);
        const slotInLayer = i % 7;
        const maxR = isQuan ? 0.56 : 0.27;
        const angle = slotInLayer * 2.39996 + idx * 1.13 + layer * 0.9;
        const r =
          slotInLayer === 0 && layer === 0 && !isQuan
            ? 0.03
            : Math.min(maxR, (0.14 + (slotInLayer / 7) * maxR) * (layer > 0 ? 0.78 : 1));

        const ox = isQuan ? (idx === 5 ? -0.06 : 0.06) + Math.cos(angle) * r * 0.72 : Math.cos(angle) * r;
        const oz = isQuan ? Math.sin(angle) * r * 1.35 : Math.sin(angle) * r;
        const py = WELL_FLOOR_Y + 0.14 + layer * 0.11;

        const mat = shared.pebbleMats[(idx * 5 + i) % shared.pebbleMats.length];
        const pebble = new THREE.Mesh(shared.pebbleGeo, mat);
        pebble.position.set(cx + ox, py, cz + oz);
        pebble.rotation.set((i % 3) * 0.25, angle, ((i + idx) % 4) * 0.2);
        pebble.castShadow = true;
        pebble.receiveShadow = true;
        pitStoneGroup.add(pebble);
      }

      if (moveCount > 0 && pathIndexMap.has(idx)) {
        const stepOrder = pathIndexMap.get(idx) ?? 0;
        animatedPitsRef.current.set(idx, {
          group: pitStoneGroup,
          delay: Math.min(stepOrder, 14) * 40,
        });
      }

      // Numeric count badge sprite positioned on pit rim
      const badgeTex = createCountBadgeTexture(
        pit.dan,
        pit.quan,
        isQuan,
        selectedPit === idx
      );
      const spriteMat = new THREE.SpriteMaterial({
        map: badgeTex,
        transparent: true,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      const badgeZ = isQuan ? 0 : idx <= 4 ? cz + 0.62 : cz - 0.62;
      const badgeX = isQuan ? cx + (idx === 5 ? 0.35 : -0.35) : cx;
      sprite.position.set(badgeX, DECK_Y + 0.42, badgeZ);
      sprite.scale.set(0.68, 0.34, 1);
      badgesGroup.add(sprite);

      // Highlight pits along lastMove path
      if (!isQuan && pathIndexMap.has(idx)) {
        const ring = new THREE.Mesh(shared.pathRingGeo, shared.pathRingMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(cx, DECK_Y + 0.018, cz);
        pathGroup.add(ring);
      }
    }

    // Selection ring
    if (selectRingRef.current) {
      if (selectedPit !== null) {
        const [sx, sz] = pitCenter3D(selectedPit);
        selectRingRef.current.position.set(sx, DECK_Y + 0.025, sz);
        selectRingRef.current.visible = true;
      } else {
        selectRingRef.current.visible = false;
      }
    }
  }, [pits, selectedPit, lastPath, moveCount]);

  return <div ref={mountRef} className="h-full w-full touch-none select-none" />;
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
  const prevMoveCountRef = useRef(st.moveCount);

  const handleWebglError = useCallback(() => setViewMode('2d'), []);

  useEffect(() => {
    if (st.moveCount > prevMoveCountRef.current) {
      if (st.winnerSeat !== null) playWinSfx();
      else playMoveSfx();
      setSelectedPit(null);
    }
    prevMoveCountRef.current = st.moveCount;
  }, [st.moveCount, st.winnerSeat]);

  useEffect(() => {
    if (!actionError) return;
    const t = window.setTimeout(() => setActionError(null), 2600);
    return () => window.clearTimeout(t);
  }, [actionError]);

  const isMyTurn =
    st.winnerSeat === null &&
    (mySeatIndex === 0 || mySeatIndex === 1) &&
    st.turnSeat === mySeatIndex;

  // Clear selection if turn switches away or selected pit becomes empty
  useEffect(() => {
    if (!isMyTurn) {
      setSelectedPit(null);
    } else if (selectedPit !== null && (st.pits[selectedPit]?.dan ?? 0) <= 0) {
      setSelectedPit(null);
    }
  }, [isMyTurn, selectedPit, st.pits]);

  const score0 = getOAnQuanNetScore(st, 0);
  const score1 = getOAnQuanNetScore(st, 1);
  const seat0 = room.seats[0];
  const seat1 = room.seats[1];
  const canRematch = room.mode === 'ai' || room.hostId === myPlayerId || mySeatIndex === 0;
  const lastPathSet = useMemo(() => new Set(st.lastMove?.path ?? []), [st.lastMove]);

  const handlePitClick = useCallback(
    (pitIdx: number) => {
      if (!isMyTurn) return;
      const isMine =
        (mySeatIndex === 0 && pitIdx >= 0 && pitIdx <= 4) ||
        (mySeatIndex === 1 && pitIdx >= 6 && pitIdx <= 10);
      if (!isMine || (st.pits[pitIdx]?.dan ?? 0) <= 0) return;
      setSelectedPit((prev) => (prev === pitIdx ? null : pitIdx));
    },
    [isMyTurn, mySeatIndex, st.pits]
  );

  const handleSow = useCallback(
    async (dir: 1 | -1) => {
      if (selectedPit === null || !isMyTurn) return;
      const pit = selectedPit;
      setSelectedPit(null);
      const err = await onAction({ type: 'SOW', pit, dir });
      if (err) setActionError(err);
    },
    [selectedPit, isMyTurn, onAction]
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

  const turnLabel =
    st.winnerSeat !== null
      ? st.winnerSeat === -1
        ? 'Hòa điểm'
        : `${st.winnerSeat === 0 ? seat0?.name ?? 'Bên 1' : seat1?.name ?? 'Bên 2'} thắng`
      : `Lượt ${st.turnSeat === 0 ? seat0?.name ?? 'Bên 1' : seat1?.name ?? 'Bên 2'}`;

  const render2DPit = (idx: number, isBottom: boolean) => {
    const pit = st.pits[idx] ?? { dan: 0, quan: 0 };
    const isSelectable = isMyTurn && isBottom && pit.dan > 0;
    const isSelected = selectedPit === idx;
    const inPath = lastPathSet.has(idx);
    const dotCount = Math.min(pit.dan, 12);

    return (
      <button
        key={idx}
        type="button"
        disabled={!isSelectable}
        onClick={() => handlePitClick(idx)}
        aria-label={`Ô dân ${idx + 1}: ${pit.dan} quân`}
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 p-1.5 transition-all ${
          isSelected
            ? 'border-amber-300 bg-[#5A3218] shadow-[0_0_16px_rgba(251,191,36,0.5)] scale-[1.03]'
            : inPath
            ? 'border-sky-400/70 bg-[#6A3D1F]'
            : 'border-[#4D2912] bg-[#7C4A26]'
        } ${isSelectable ? 'cursor-pointer hover:border-amber-300/80' : 'cursor-default'}`}
      >
        <div className="flex flex-wrap items-center justify-center gap-0.5 max-w-[46px] min-h-[26px]">
          {Array.from({ length: dotCount }).map((_, i) => (
            <span
              key={i}
              className="h-2 w-2 rounded-full bg-gradient-to-br from-stone-100 to-stone-400 shadow-xs"
            />
          ))}
        </div>
        <span className="mt-1 rounded-md bg-black/55 px-1.5 py-0.5 text-[11px] font-bold text-amber-100">
          {pit.dan}
        </span>
      </button>
    );
  };

  const render2DQuan = (idx: number, side: 'left' | 'right') => {
    const pit = st.pits[idx] ?? { dan: 0, quan: 0 };
    const isJade = idx === 11;
    const inPath = lastPathSet.has(idx);
    return (
      <div
        className={`flex flex-col items-center justify-center border-2 px-2 py-3 ${
          side === 'left' ? 'rounded-l-[64px] rounded-r-xl' : 'rounded-r-[64px] rounded-l-xl'
        } ${
          inPath ? 'border-sky-400/70 bg-[#6A3D1F]' : 'border-[#4D2912] bg-[#6E3E1E]'
        }`}
      >
        {pit.quan > 0 && (
          <div
            className={`mb-1.5 h-8 w-8 rounded-full shadow-lg ring-2 ring-white/30 ${
              isJade
                ? 'bg-gradient-to-br from-emerald-300 via-emerald-500 to-emerald-800'
                : 'bg-gradient-to-br from-amber-300 via-amber-500 to-amber-800'
            }`}
          />
        )}
        {pit.dan > 0 && (
          <div className="mb-1 flex flex-wrap justify-center gap-0.5 max-w-[36px]">
            {Array.from({ length: Math.min(pit.dan, 8) }).map((_, i) => (
              <span key={i} className="h-1.5 w-1.5 rounded-full bg-stone-200" />
            ))}
          </div>
        )}
        <span className="rounded-md bg-black/60 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
          {pit.quan > 0 ? (pit.dan > 0 ? `Q+${pit.dan}` : 'QUAN') : pit.dan}
        </span>
      </div>
    );
  };

  return (
    <div className="relative h-[490px] sm:h-[630px] w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#0E1626] shadow-xl">
      {viewMode === '3d' ? (
        <OAnQuan3DCanvas
          pits={st.pits}
          mySeatIndex={mySeatIndex}
          selectedPit={selectedPit}
          lastPath={st.lastMove?.path ?? []}
          moveCount={st.moveCount}
          canInteract={isMyTurn}
          onPitClick={handlePitClick}
          onWebglError={handleWebglError}
          resetTrigger={resetTrigger}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-[#0E1626] px-3 pt-16 pb-20">
          <div className="w-full max-w-[600px] rounded-[40px] border-4 border-[#5E2E14] bg-gradient-to-b from-[#A97543] to-[#8C5A2E] p-3 shadow-2xl">
            <div className="grid grid-cols-[72px_1fr_72px] sm:grid-cols-[92px_1fr_92px] gap-2">
              {render2DQuan(leftQuanIdx, 'left')}
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-5 gap-1.5">
                  {topRowPits.map((idx) => render2DPit(idx, false))}
                </div>
                <div className="h-0.5 w-full rounded-full bg-[#4A2511]/60" />
                <div className="grid grid-cols-5 gap-1.5">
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
                st.turnSeat === 0 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            <span className="max-w-[125px] truncate sm:max-w-[190px]">{turnLabel}</span>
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
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === '3d' ? '2d' : '3d'))}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#0B1220]/90 px-2.5 text-xs font-bold text-amber-300 backdrop-blur-md transition hover:border-amber-300 hover:text-white cursor-pointer"
          >
            {viewMode === '3d' ? (
              <>
                <Grid2X2 className="h-3.5 w-3.5" />
                <span>2D</span>
              </>
            ) : (
              <>
                <Box className="h-3.5 w-3.5" />
                <span>3D</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Direction Selector Controls when a Dan pit is selected */}
      {st.winnerSeat === null && selectedPit !== null && isMyTurn && (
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

      {/* Subtle hint or last move notice when no pit is selected */}
      {st.winnerSeat === null && selectedPit === null && (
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
      {st.winnerSeat !== null && (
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

      <VictoryCelebration active={st.winnerSeat !== null && st.winnerSeat !== -1} />
    </div>
  );
}
