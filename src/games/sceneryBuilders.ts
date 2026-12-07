import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createWoodTexture } from './threeHelpers';

export interface BuiltScenery {
  group: THREE.Group;
  update?: (timeSec: number) => void;
}

function seededRand(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s = 42;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = repeatX
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Atmospheric vertical gradient sky dome added inside `scene` (so `disposeSceneResources`
 * cleans up its geometry, material, and CanvasTexture automatically on unmount).
 */
export function createSkyDomeMesh(
  topHex: string,
  midHex: string,
  horizonHex: string,
  radius = 74
): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.42, midHex);
  grad.addColorStop(0.62, horizonHex);
  grad.addColorStop(1.0, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat);
  mesh.renderOrder = -10;
  return mesh;
}

/** Traditional Vietnamese Bát Tràng red-terracotta brick courtyard texture */
export function createBatTrangBrickTexture(repeat = 10): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(101);

  ctx.fillStyle = '#5C3A28'; // Warm weathered mortar
  ctx.fillRect(0, 0, 512, 512);

  const cols = 4;
  const rows = 4;
  const tileW = 512 / cols;
  const tileH = 512 / rows;
  const gap = 5;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = Math.floor((rand() - 0.5) * 24);
      const red = Math.min(205, Math.max(132, 166 + shade));
      const green = Math.min(102, Math.max(54, 72 + Math.floor(shade * 0.5)));
      const blue = Math.min(72, Math.max(36, 48 + Math.floor(shade * 0.4)));
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fillRect(c * tileW + gap / 2, r * tileH + gap / 2, tileW - gap, tileH - gap);

      // Inner weathered highlight
      ctx.strokeStyle = 'rgba(255, 224, 185, 0.14)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * tileW + gap + 3, r * tileH + gap + 3, tileW - gap * 2 - 6, tileH - gap * 2 - 6);
    }
  }

  // Subtle moss & terracotta grain speckles
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.88 ? 'rgba(65, 98, 52, 0.22)' : 'rgba(40, 18, 10, 0.08)';
    ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 4);
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Traditional Vietnamese woven sedge mat (Chiếu cói hoa văn đỏ) */
export function createSedgeMatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(202);

  // Golden straw weave base
  ctx.fillStyle = '#DFC487';
  ctx.fillRect(0, 0, 512, 512);

  // Fine woven horizontal straw strands
  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(155, 118, 52, 0.22)' : 'rgba(255, 248, 220, 0.16)';
    ctx.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 8) {
    ctx.fillStyle = 'rgba(128, 92, 36, 0.09)';
    ctx.fillRect(x, 0, 1, 512);
  }

  // Crimson cloth hem border (viền đỏ chiếu cói)
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 490, 512, 22);
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);

  // Traditional crimson geometric diamond/longevity motif band near ends
  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 30, 460, 452);

  ctx.fillStyle = '#B91C1C';
  for (let i = 0; i < 12; i++) {
    const cx = 48 + i * 38;
    for (const cy of [54, 458]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx, cy + 11);
      ctx.lineTo(cx - 12, cy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Subtle green accent diamonds
  ctx.fillStyle = '#15803D';
  for (let i = 0; i < 11; i++) {
    const cx = 67 + i * 38;
    for (const cy of [54, 458]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slight organic fiber noise
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = 'rgba(110, 78, 30, 0.07)';
    ctx.fillRect(rand() * 512, rand() * 512, 8 + rand() * 14, 1.5);
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

/** Vietnamese Indochine patterned encaustic tile (Gạch bông cổ điển) */
export function createEncausticTileTexture(repeat = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EFE5D1';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 256;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const ox = c * cell;
      const oy = r * cell;
      ctx.strokeStyle = '#C7B89E';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 2, oy + 2, cell - 4, cell - 4);

      const cx = ox + cell / 2;
      const cy = oy + cell / 2;

      // Crimson & ochre lotus-star tile medallion
      ctx.fillStyle = (r + c) % 2 === 0 ? '#9F2B23' : '#1E4E46';
      for (let a = 0; a < 4; a++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((a * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(32, -36, 0, -88);
        ctx.quadraticCurveTo(-32, -36, 0, 0);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#D99B38';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#EFE5D1';
      ctx.beginPath();
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      ctx.fill();

      // Corner quarter-rosettes
      ctx.fillStyle = '#D99B38';
      for (const [dx, dy] of [
        [0, 0],
        [cell, 0],
        [0, cell],
        [cell, cell],
      ]) {
        ctx.beginPath();
        ctx.arc(ox + dx, oy + dy, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Herringbone hardwood parquet texture */
export function createParquetTexture(
  baseHex = '#5B341E',
  darkHex = '#381E10',
  repeat = 7
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(303);

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 128;
  for (let y = 0; y < 512; y += plankH / 2) {
    for (let x = 0; x < 512; x += plankW) {
      const alt = ((Math.floor(x / plankW) + Math.floor(y / (plankH / 2))) % 2) === 0;
      ctx.fillStyle = alt ? baseHex : darkHex;
      ctx.globalAlpha = 0.78 + rand() * 0.22;
      ctx.fillRect(x + 2, y + 2, plankW - 4, plankH / 2 - 4);
    }
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Inlaid marble checkerboard texture */
export function createMarbleCheckerTexture(
  lightHex = '#E9E2D4',
  darkHex = '#2B223C',
  accentGoldHex = '#C6993B',
  repeat = 7
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(404);

  const sq = 128;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const isLight = (r + c) % 2 === 0;
      ctx.fillStyle = isLight ? lightHex : darkHex;
      ctx.fillRect(c * sq, r * sq, sq, sq);

      // Subtle marble veins
      ctx.strokeStyle = isLight ? 'rgba(120, 110, 100, 0.14)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c * sq + rand() * 30, r * sq + rand() * 40);
      ctx.bezierCurveTo(
        c * sq + 40 + rand() * 40,
        r * sq + rand() * 100,
        c * sq + 60 + rand() * 50,
        r * sq + 30 + rand() * 80,
        c * sq + sq,
        r * sq + rand() * sq
      );
      ctx.stroke();

      // Subtle gold corner diamond
      ctx.fillStyle = accentGoldHex;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(c * sq, r * sq - 6);
      ctx.lineTo(c * sq + 6, r * sq);
      ctx.lineTo(c * sq, r * sq + 6);
      ctx.lineTo(c * sq - 6, r * sq);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Woven Japanese Tatami mat texture */
export function createTatamiTexture(repeat = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9BF8C';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(130, 122, 74, 0.2)' : 'rgba(245, 240, 210, 0.15)';
    ctx.fillRect(0, y, 512, 1.5);
  }

  // Dark brocade Heri borders
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 496, 512, 16);
  ctx.fillRect(0, 0, 12, 512);
  ctx.fillRect(500, 0, 12, 512);
  ctx.fillRect(250, 0, 12, 512);

  ctx.strokeStyle = '#927B48';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 18, 234, 476);
  ctx.strokeRect(264, 18, 234, 476);

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Stone cobble / castle flagstone floor texture */
export function createCobbleTexture(
  baseHex = '#2A3244',
  mortarHex = '#141925',
  repeat = 7
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(505);

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 6;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 42;
    for (let c = -1; c < 6; c++) {
      const w = 86 + (rand() - 0.5) * 14;
      const x = c * 92 + offset;
      ctx.fillStyle = baseHex;
      ctx.globalAlpha = 0.72 + rand() * 0.28;
      ctx.beginPath();
      ctx.roundRect(x + 3, r * rowH + 3, w - 6, rowH - 6, 8);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Industrial concrete + yellow/black hazard stripe floor texture */
export function createHazardConcreteTexture(repeat = 5): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(606);

  ctx.fillStyle = '#272930';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }

  ctx.strokeStyle = '#181A20';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  // Hazard yellow-black stripe trim along one edge
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#111827';
  for (let x = -32; x < 544; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + 4, 26);
    ctx.lineTo(x - 14, 26);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Ornate circular Oriental / Persian medallion rug texture */
export function createOrientalRugTexture(
  primaryHex = '#7F1D1D',
  accentHex = '#D97706',
  borderHex = '#1E293B'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  const rings = [
    { r: 244, color: borderHex, w: 18 },
    { r: 222, color: accentHex, w: 8 },
    { r: 204, color: '#FEF3C7', w: 3 },
    { r: 152, color: accentHex, w: 6 },
    { r: 96, color: borderHex, w: 10 },
  ];
  for (const ring of rings) {
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial gold motifs
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const x = cx + Math.cos(ang) * 180;
    const y = cy + Math.sin(ang) * 180;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center starburst
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rad = i % 2 === 0 ? 64 : 32;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return finalizeCanvasTexture(canvas, 1, 1);
}

/** Illuminated tactical intelligence world map texture for Codenames */
export function createTacticalMapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#071324';
  ctx.fillRect(0, 0, 512, 256);

  // Graticule grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Stylized continent silhouettes
  ctx.fillStyle = 'rgba(14, 116, 144, 0.45)';
  const blobs = [
    [95, 92, 58, 36],
    [135, 165, 34, 46],
    [255, 86, 48, 28],
    [265, 152, 36, 44],
    [365, 96, 78, 42],
    [420, 182, 36, 22],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx, by, rx, ry, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red & Blue intel arcs & nodes
  const nodes: Array<[number, number, string]> = [
    [96, 86, '#38BDF8'],
    [250, 82, '#EF4444'],
    [372, 112, '#EF4444'],
    [138, 168, '#38BDF8'],
    [418, 180, '#38BDF8'],
    [270, 146, '#F59E0B'],
  ];
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 86);
  ctx.quadraticCurveTo(180, 42, 250, 82);
  ctx.quadraticCurveTo(320, 62, 372, 112);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.beginPath();
  ctx.moveTo(138, 168);
  ctx.quadraticCurveTo(275, 128, 418, 180);
  ctx.stroke();

  for (const [nx, ny, col] of nodes) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(nx, ny, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nx, ny, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

/** Physical support legs / pedestal / sập gụ under a floating board/table */
export function createTableUnderframe(opts: {
  width: number;
  depth: number;
  topY: number;
  floorY: number;
  mat: THREE.Material;
  style?: 'four-leg' | 'pedestal' | 'sap-gu' | 'steel-cic';
}): THREE.Group {
  const { width, depth, topY, floorY, mat, style = 'four-leg' } = opts;
  const grp = new THREE.Group();
  const h = Math.max(0.4, topY - floorY);

  if (style === 'pedestal') {
    const colR = Math.min(width, depth) * 0.14;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 0.85, colR * 1.15, h * 0.82, 20),
      mat
    );
    col.position.y = floorY + h * 0.52;
    grp.add(col);

    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 1.6, colR * 2.2, h * 0.22, 24),
      mat
    );
    foot.position.y = floorY + h * 0.11;
    grp.add(foot);
    return grp;
  }

  if (style === 'steel-cic') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, h * 0.88, depth * 0.62),
      mat
    );
    base.position.y = floorY + h * 0.44;
    grp.add(base);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.82, h * 0.18, depth * 0.74),
      mat
    );
    plinth.position.y = floorY + h * 0.09;
    grp.add(plinth);
    return grp;
  }

  // Apron skirt beneath tabletop
  const apronH = Math.min(0.42, h * 0.28);
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.9, apronH, depth * 0.9),
    mat
  );
  apron.position.y = topY - apronH / 2;
  grp.add(apron);

  const legW = style === 'sap-gu' ? 0.56 : 0.34;
  const legGeo =
    style === 'sap-gu'
      ? new RoundedBoxGeometry(legW, h, legW, 2, 0.08)
      : new THREE.CylinderGeometry(legW * 0.52, legW * 0.38, h, 12);

  const ox = width * 0.43;
  const oz = depth * 0.43;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, mat);
      leg.position.set(sx * ox, floorY + h / 2, sz * oz);
      grp.add(leg);
    }
  }

  return grp;
}

/** Low-profile seating prop placed around the table */
export function createSeatProp(
  style:
    | 'wood-stool'
    | 'silk-cushion'
    | 'leather-chair'
    | 'velvet-stool'
    | 'bistro-chair'
    | 'throne'
    | 'pod-chair'
    | 'swivel-chair'
    | 'pouf'
    | 'crate-stool',
  primaryHex = '#7F1D1D'
): THREE.Group {
  const grp = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4E2612', roughness: 0.55 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.35,
    metalness: 0.7,
  });

  if (style === 'silk-cushion') {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.22, 24), fabricMat);
    pad.position.y = 0.11;
    grp.add(pad);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.045, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.4, metalness: 0.45 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.14;
    grp.add(rim);
    return grp;
  }

  if (style === 'wood-stool') {
    const seat = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.14, 0.78, 2, 0.03), woodMat);
    seat.position.y = 0.62;
    grp.add(seat);
    for (const sx of [-0.42, 0.42]) {
      for (const sz of [-0.26, 0.26]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.62, 0.11), woodMat);
        leg.position.set(sx, 0.31, sz);
        grp.add(leg);
      }
    }
    return grp;
  }

  if (style === 'velvet-stool' || style === 'pouf') {
    const r = style === 'pouf' ? 0.75 : 0.62;
    const h = style === 'pouf' ? 0.58 : 0.92;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.88, r, h * 0.75, 20),
      style === 'pouf' ? fabricMat : woodMat
    );
    base.position.y = h * 0.38;
    grp.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, h * 0.32, 20), fabricMat);
    top.position.y = h * 0.82;
    grp.add(top);
    return grp;
  }

  if (style === 'crate-stool') {
    const box = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.85, 1.0, 2, 0.05), fabricMat);
    box.position.y = 0.425;
    grp.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 1.04), darkMetalMat);
    band.position.y = 0.7;
    grp.add(band);
    return grp;
  }

  if (style === 'swivel-chair' || style === 'pod-chair') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.68, 12), darkMetalMat);
    stem.position.y = 0.34;
    grp.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.08, 16), darkMetalMat);
    base.position.y = 0.04;
    grp.add(base);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.16, 0.92, 2, 0.06), fabricMat);
    seat.position.y = 0.72;
    grp.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.96, 0.55, 0.14, 2, 0.05), fabricMat);
    back.position.set(0, 1.02, -0.4);
    grp.add(back);
    return grp;
  }

  // leather-chair, bistro-chair, throne
  const seatY = style === 'throne' ? 0.78 : 0.95;
  const seatW = style === 'bistro-chair' ? 0.95 : 1.25;
  const backH = style === 'throne' ? 1.55 : style === 'bistro-chair' ? 0.95 : 1.15;

  const seat = new THREE.Mesh(new RoundedBoxGeometry(seatW, 0.16, seatW * 0.9, 2, 0.04), fabricMat);
  seat.position.y = seatY;
  grp.add(seat);

  const back = new THREE.Mesh(
    new RoundedBoxGeometry(seatW * 0.96, backH, 0.16, 2, 0.04),
    style === 'bistro-chair' ? woodMat : fabricMat
  );
  back.position.set(0, seatY + backH * 0.5, -seatW * 0.42);
  grp.add(back);

  const legOffset = seatW * 0.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, seatY, 0.11), woodMat);
      leg.position.set(sx * legOffset, seatY / 2, sz * legOffset * 0.85);
      grp.add(leg);
    }
  }

  if (style === 'throne') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.3,
      metalness: 0.75,
    });
    for (const sx of [-1, 1]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), goldMat);
      finial.position.set(sx * seatW * 0.44, seatY + backH + 0.08, -seatW * 0.42);
      grp.add(finial);
    }
  }

  return grp;
}

/** Vietnamese Green Bamboo Grove (Lũy tre xanh) */
export function createBambooCluster(
  stalkCount = 7,
  height = 7.5,
  seed = 17
): THREE.Group {
  const grp = new THREE.Group();
  const rand = seededRand(seed);
  const culmMat = new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.45 });
  const nodeMat = new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#65A30D',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const leafGeo = new THREE.ConeGeometry(0.45, 1.3, 5);
  for (let i = 0; i < stalkCount; i++) {
    const h = height * (0.72 + rand() * 0.42);
    const r = 0.09 + rand() * 0.05;
    const ox = (rand() - 0.5) * 1.9;
    const oz = (rand() - 0.5) * 1.9;
    const stalk = new THREE.Group();
    stalk.position.set(ox, 0, oz);
    stalk.rotation.z = (rand() - 0.5) * 0.16;
    stalk.rotation.x = (rand() - 0.5) * 0.16;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r, h, 8), culmMat);
    pole.position.y = h / 2;
    stalk.add(pole);

    const nodes = Math.max(3, Math.floor(h / 1.25));
    for (let n = 1; n < nodes; n++) {
      const ny = (n / nodes) * h;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.025, 6, 10), nodeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ny;
      stalk.add(ring);

      if (n >= nodes - 3) {
        const frond = new THREE.Mesh(leafGeo, leafMat);
        frond.scale.set(1.2, 0.9, 0.3);
        const ang = rand() * Math.PI * 2;
        frond.position.set(Math.cos(ang) * 0.45, ny + 0.15, Math.sin(ang) * 0.45);
        frond.rotation.z = Math.cos(ang) * 0.85;
        frond.rotation.x = Math.sin(ang) * 0.85;
        stalk.add(frond);
      }
    }
    grp.add(stalk);
  }
  return grp;
}

/** Vietnamese Hội An silk lantern with glowing warm core and tassel */
export function createHoiAnLantern(colorHex = '#DC2626', scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({ color: '#29150B', roughness: 0.5 });
  const silkMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FACC15',
    emissive: '#B45309',
    emissiveIntensity: 0.3,
    roughness: 0.35,
  });

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), capMat);
  cord.position.y = 0.65;
  grp.add(cord);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), silkMat);
  body.scale.set(0.95, 1.15, 0.95);
  grp.add(body);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12), capMat);
  topCap.position.y = 0.45;
  const botCap = topCap.clone();
  botCap.position.y = -0.45;
  grp.add(topCap, botCap);

  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 8), goldMat);
  tassel.position.y = -0.7;
  tassel.rotation.x = Math.PI;
  grp.add(tassel);

  grp.scale.setScalar(scale);
  return grp;
}

/** Traditional Vietnamese Đình Làng (Communal Temple Porch with curved terracotta eaves) */
export function createDinhLangPavilion(): {
  group: THREE.Group;
  lanterns: THREE.Group[];
} {
  const grp = new THREE.Group();
  const lanterns: THREE.Group[] = [];

  const ironwoodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#4B2212', '#261007', 2, 71),
    roughness: 0.5,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9A2E1B', roughness: 0.68 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.42, metalness: 0.25 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#9CA3AF', roughness: 0.85 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#E8D5B0', roughness: 0.82 });

  // Stone platform steps (bậc thềm đình)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.45, 7.6), stoneMat);
  step1.position.y = 0.225;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.45, 6.6), stoneMat);
  step2.position.y = 0.675;
  grp.add(step1, step2);

  // Back plaster & wooden lattice wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.8, 4.4, 0.5), wallMat);
  backWall.position.set(0, 3.1, -2.6);
  grp.add(backWall);

  // Red/gold horizontal lacquered board (Hoành phi)
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.05, 0.16),
    new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.35 })
  );
  board.position.set(0, 4.55, 2.28);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 0.12), ridgeMat);
  boardFrame.position.set(0, 4.55, 2.24);
  grp.add(boardFrame, board);

  // 6 Ironwood columns (cột gỗ lim) on stone bases
  for (const cx of [-5.8, -2.2, 2.2, 5.8]) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.32, 12), stoneMat);
    plinth.position.set(cx, 1.06, 2.2);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 14), ironwoodMat);
    col.position.set(cx, 3.45, 2.2);
    grp.add(plinth, col);
  }
  const frontBeam = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.42, 0.42), ironwoodMat);
  frontBeam.position.set(0, 5.55, 2.2);
  grp.add(frontBeam);

  // Tiered terracotta tiled roof with upturned curved eaves (mái đao cong)
  const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.5, 7.6), roofMat);
  lowerRoof.position.set(0, 6.1, 0);
  lowerRoof.rotation.x = 0.08;
  const upperRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 5.4, 2.8, 4), roofMat);
  upperRoof.rotation.y = Math.PI / 4;
  upperRoof.scale.set(2.1, 1, 0.92);
  upperRoof.position.set(0, 7.55, -0.2);
  grp.add(lowerRoof, upperRoof);

  // Golden roof ridge & upturned corner eaves (đao cong)
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.32, 0.36), ridgeMat);
  ridge.position.set(0, 8.95, -0.2);
  grp.add(ridge);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const eave = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 6), ridgeMat);
      eave.position.set(sx * 8.3, 6.45, sz * 3.8);
      eave.rotation.z = -sx * 0.65;
      eave.rotation.x = sz * 0.45;
      grp.add(eave);
    }
  }

  // Hanging Hội An Silk Lanterns along front eaves
  const colors = ['#DC2626', '#F59E0B', '#DC2626', '#F59E0B'];
  [-4.2, -1.5, 1.5, 4.2].forEach((lx, idx) => {
    const lan = createHoiAnLantern(colors[idx % colors.length], 0.85);
    lan.position.set(lx, 4.75, 2.75);
    grp.add(lan);
    lanterns.push(lan);
  });

  return { group: grp, lanterns };
}

/** Traditional Vietnamese Brick Village Gate (Cổng làng cổ) */
export function createVillageGate(): THREE.Group {
  const grp = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    map: createBatTrangBrickTexture(3),
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9A2E1B', roughness: 0.65 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: '#E7D4B0', roughness: 0.8 });

  for (const sx of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 1.3), brickMat);
    pillar.position.set(sx, 2.3, 0);
    grp.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.2, 1.35), plasterMat);
  lintel.position.set(0, 4.65, 0);
  grp.add(lintel);

  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3.6, 1.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.55, 1, 0.55);
  roof.position.set(0, 6.1, 0);
  grp.add(roof);

  return grp;
}

/** Ancient Vietnamese Banyan Tree (Cây đa cổ thụ với rễ phụ) */
export function createBanyanTree(): THREE.Group {
  const grp = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: '#5C4033', roughness: 0.9 });
  const leafDark = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78 });
  const leafLight = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.72 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.45, 5.2, 10), barkMat);
  trunk.position.y = 2.6;
  grp.add(trunk);

  // Buttress roots & hanging aerial roots
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 2.4, 7), barkMat);
    root.position.set(Math.cos(ang) * 1.1, 1.0, Math.sin(ang) * 1.1);
    root.rotation.z = Math.cos(ang) * 0.45;
    root.rotation.x = -Math.sin(ang) * 0.45;
    grp.add(root);

    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 4.6, 6), barkMat);
    aerial.position.set(Math.cos(ang + 0.3) * 2.45, 2.3, Math.sin(ang + 0.3) * 2.45);
    grp.add(aerial);
  }

  // Wide lush layered crown
  const crowns: Array<[number, number, number, number, boolean]> = [
    [0, 6.4, 0, 3.2, true],
    [-2.4, 5.5, 1.2, 2.3, false],
    [2.5, 5.7, -0.8, 2.4, false],
    [0.6, 5.6, 2.3, 2.1, true],
    [-1.4, 5.9, -2.1, 2.2, true],
    [0.2, 7.6, -0.3, 2.1, false],
  ];
  for (const [x, y, z, r, dark] of crowns) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), dark ? leafDark : leafLight);
    puff.scale.set(1.15, 0.72, 1.15);
    puff.position.set(x, y, z);
    grp.add(puff);
  }

  return grp;
}

/** Traditional Vietnamese red-brick Village Well (Giếng gạch cổ) */
export function createBrickVillageWell(): THREE.Group {
  const grp = new THREE.Group();
  const brickMat = new THREE.MeshStandardMaterial({
    map: createBatTrangBrickTexture(2),
    roughness: 0.85,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#9CA3AF', roughness: 0.8 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#5A2E14', roughness: 0.65 });

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.65, 1.25, 20), brickMat);
  wall.position.y = 0.625;
  grp.add(wall);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.16, 10, 24), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.28;
  grp.add(rim);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.38, 20),
    new THREE.MeshStandardMaterial({ color: '#0E4C5C', roughness: 0.15, metalness: 0.3 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.95;
  grp.add(water);

  // Wooden crossbar & bucket
  for (const sx of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), woodMat);
    post.position.set(sx, 1.9, 0);
    grp.add(post);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 10), woodMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 3.1;
  grp.add(beam);

  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 12), woodMat);
  bucket.position.set(0, 1.95, 0);
  grp.add(bucket);

  return grp;
}

/** Vietnamese glazed ceramic tea set on bamboo tray (low-profile tabletop prop) */
export function createCeramicTeaTray(glazeHex = '#E2E8F0', trimHex = '#1D4ED8'): THREE.Group {
  const grp = new THREE.Group();
  const trayMat = new THREE.MeshStandardMaterial({ color: '#6E3B1C', roughness: 0.48 });
  const glazeMat = new THREE.MeshStandardMaterial({ color: glazeHex, roughness: 0.2, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.25 });

  const tray = new THREE.Mesh(new RoundedBoxGeometry(1.35, 0.08, 0.92, 2, 0.02), trayMat);
  tray.position.y = 0.04;
  grp.add(tray);

  // Teapot
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), glazeMat);
  pot.scale.set(1, 0.85, 1);
  pot.position.set(-0.22, 0.26, 0);
  grp.add(pot);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 16), trimMat);
  band.rotation.x = Math.PI / 2;
  band.position.set(-0.22, 0.27, 0);
  grp.add(band);

  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), trimMat);
  lid.position.set(-0.22, 0.46, 0);
  grp.add(lid);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8), glazeMat);
  spout.position.set(0.02, 0.31, 0);
  spout.rotation.z = -0.8;
  grp.add(spout);

  // 2 small tea cups
  for (const [cx, cz] of [
    [0.34, -0.18],
    [0.34, 0.2],
  ]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.14, 12), glazeMat);
    cup.position.set(cx, 0.15, cz);
    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 10),
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.2 })
    );
    tea.rotation.x = -Math.PI / 2;
    tea.position.set(cx, 0.21, cz);
    grp.add(cup, tea);
  }

  return grp;
}

/** Vietnamese palm-leaf conical hat (Nón lá) */
export function createConicalHat(scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const palmMat = new THREE.MeshStandardMaterial({
    color: '#E5CFA0',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({ color: '#B58E4B', roughness: 0.6 });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.48, 24, 1, true), palmMat);
  cone.position.y = 0.24;
  grp.add(cone);

  for (const h of [0.06, 0.18, 0.32]) {
    const r = 0.75 * (1 - h / 0.48);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 6, 24), ribMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = h;
    grp.add(rib);
  }

  grp.scale.setScalar(scale);
  return grp;
}

/** Festive Vietnamese Tết Mai (yellow) or Đào (pink) blossom tree in blue porcelain pot */
export function createTetBlossomTree(kind: 'mai' | 'dao', scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.28, metalness: 0.12 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.3 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.85 });
  const petalHex = kind === 'mai' ? '#FACC15' : '#F472B6';
  const petalMat = new THREE.MeshStandardMaterial({
    color: petalHex,
    emissive: kind === 'mai' ? '#CA8A04' : '#DB2777',
    emissiveIntensity: 0.22,
    roughness: 0.55,
  });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 1.15, 16), potMat);
  pot.position.y = 0.575;
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 16), rimMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 1.15;
  grp.add(pot, potRim);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8), barkMat);
  trunk.position.y = 2.55;
  trunk.rotation.z = 0.12;
  grp.add(trunk);

  const clusters: Array<[number, number, number, number]> = [
    [0, 4.7, 0, 1.35],
    [-1.15, 4.1, 0.55, 1.05],
    [1.1, 4.3, -0.45, 1.1],
    [0.3, 3.8, 1.05, 0.95],
    [-0.55, 5.2, -0.8, 1.0],
  ];
  for (const [x, y, z, r] of clusters) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), petalMat);
    puff.scale.set(1.1, 0.78, 1.1);
    puff.position.set(x, y, z);
    grp.add(puff);
  }

  grp.scale.setScalar(scale);
  return grp;
}

/** Floating emerald lotus pads & pink lotus flowers (Hồ sen) */
export function createLotusPatch(seed = 31): THREE.Group {
  const grp = new THREE.Group();
  const rand = seededRand(seed);
  const padMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.65 });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#F472B6',
    emissive: '#9D174D',
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  const stamenMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 });

  for (let i = 0; i < 5; i++) {
    const rad = 0.55 + rand() * 0.45;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(rad, rad, 0.04, 18, 1, false, 0, Math.PI * 1.85),
      padMat
    );
    pad.position.set((rand() - 0.5) * 3.2, 0.02, (rand() - 0.5) * 3.2);
    pad.rotation.y = rand() * Math.PI * 2;
    grp.add(pad);
  }

  // 2 blooming lotus flowers
  for (let f = 0; f < 2; f++) {
    const flower = new THREE.Group();
    flower.position.set((f === 0 ? -0.55 : 0.75) + (rand() - 0.5) * 0.5, 0.08, (rand() - 0.5) * 1.2);
    for (let p = 0; p < 6; p++) {
      const ang = (p / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), petalMat);
      petal.position.set(Math.cos(ang) * 0.18, 0.14, Math.sin(ang) * 0.18);
      petal.rotation.z = -Math.cos(ang) * 0.7;
      petal.rotation.x = Math.sin(ang) * 0.7;
      flower.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stamenMat);
    center.position.y = 0.15;
    flower.add(center);
    grp.add(flower);
  }

  return grp;
}

/** Grand European Library Bookshelf Unit */
export function createBookshelfWall(): THREE.Group {
  const grp = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#3B1D0E', roughness: 0.55 });
  const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 8.2, 0.9), woodMat);
  caseMesh.position.y = 4.1;
  grp.add(caseMesh);

  const bookColors = ['#7F1D1D', '#1E3A8A', '#14532D', '#92400E', '#581C87', '#334155'];
  const bookMats = bookColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })
  );

  for (let shelf = 0; shelf < 5; shelf++) {
    const sy = 1.1 + shelf * 1.45;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.12, 0.95), woodMat);
    plank.position.set(0, sy, 0.05);
    grp.add(plank);

    for (let b = 0; b < 9; b++) {
      const bh = 0.85 + ((shelf * 7 + b * 3) % 4) * 0.09;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, bh, 0.62),
        bookMats[(shelf * 5 + b) % bookMats.length]
      );
      book.position.set(-2.15 + b * 0.54, sy + bh / 2 + 0.06, 0.18);
      grp.add(book);
    }
  }
  return grp;
}

/** Classical stone fireplace hearth with glowing ember log */
export function createStoneHearth(): { group: THREE.Group; flame: THREE.Mesh } {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.95 });

  const surround = new THREE.Mesh(new THREE.BoxGeometry(5.4, 5.2, 1.3), stoneMat);
  surround.position.y = 2.6;
  grp.add(surround);

  const firebox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.5), darkMat);
  firebox.position.set(0, 1.4, 0.46);
  grp.add(firebox);

  const mantel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.36, 1.65), stoneMat);
  mantel.position.set(0, 5.35, 0.1);
  grp.add(mantel);

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 1.65, 8),
    new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.9 })
  );
  flame.position.set(0, 1.15, 0.68);
  grp.add(flame);

  return { group: grp, flame };
}

/** Dual-dial Brass Chess Clock (low-profile tabletop prop) */
export function createChessClock(): THREE.Group {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.95, 0.42, 0.38, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: '#5A2D14', roughness: 0.42 })
  );
  body.position.y = 0.21;
  grp.add(body);

  const dialMat = new THREE.MeshStandardMaterial({ color: '#FEFCE8', roughness: 0.3 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.25, metalness: 0.8 });
  for (const dx of [-0.24, 0.24]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 16), dialMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(dx, 0.22, 0.185);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), rimMat);
    btn.position.set(dx, 0.45, 0);
    grp.add(dial, btn);
  }
  return grp;
}

/** Green-shade Brass Banker's Lamp (low-profile tabletop prop) */
export function createBankersLamp(): THREE.Group {
  const grp = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.25, metalness: 0.85 });
  const greenGlass = new THREE.MeshStandardMaterial({
    color: '#15803D',
    emissive: '#16A34A',
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.09, 16), brass);
  base.position.y = 0.045;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.62, 10), brass);
  stem.position.y = 0.36;
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.56, 12, 1, false, 0, Math.PI), greenGlass);
  shade.rotation.z = Math.PI / 2;
  shade.position.set(0, 0.68, 0.05);
  grp.add(base, stem, shade);
  return grp;
}

/** Translucent Japanese Shoji sliding screen */
export function createShojiScreen(width = 6.2, height = 6.4): THREE.Group {
  const grp = new THREE.Group();
  const cedarMat = new THREE.MeshStandardMaterial({ color: '#784824', roughness: 0.6 });
  const paperMat = new THREE.MeshStandardMaterial({
    color: '#FFFBEB',
    emissive: '#FDE68A',
    emissiveIntensity: 0.28,
    roughness: 0.85,
  });

  const paper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, height - 0.3, 0.1), paperMat);
  paper.position.y = height / 2;
  grp.add(paper);

  // Outer frame + lattice grid
  for (const y of [0.12, height - 0.12, height * 0.33, height * 0.66]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, 0.18), cedarMat);
    bar.position.y = y;
    grp.add(bar);
  }
  for (let i = 0; i <= 4; i++) {
    const x = -width / 2 + (i / 4) * width;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, height, 0.18), cedarMat);
    bar.position.set(x, height / 2, 0);
    grp.add(bar);
  }
  return grp;
}

/** Carved East-Asian Tōrō Stone Lantern */
export function createStoneLantern(scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.88 });
  const glow = new THREE.MeshStandardMaterial({
    color: '#FEF08A',
    emissive: '#F59E0B',
    emissiveIntensity: 1.35,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.35, 6), stone);
  base.position.y = 0.175;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.45, 6), stone);
  post.position.y = 1.05;
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.62, 6), glow);
  chamber.position.y = 2.08;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.65, 6), stone);
  roof.position.y = 2.7;
  grp.add(base, post, chamber, roof);
  grp.scale.setScalar(scale);
  return grp;
}

/** Stylized wooden sailing caravel for Catan maritime trade routes */
export function createSailingCaravel(stripeHex = '#DC2626'): THREE.Group {
  const grp = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#6B341C', roughness: 0.65 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: '#FEFCE8',
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.6 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 2.3), hullMat);
  hull.position.y = 0.28;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.85, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.3, 1.52);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.4, 8), hullMat);
  mast.position.y = 1.45;
  const sail = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, 0.08), sailMat);
  sail.position.set(0, 1.65, 0.1);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.57, 0.28, 0.1), stripeMat);
  band.position.set(0, 1.65, 0.1);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 3), stripeMat);
  flag.rotation.z = -Math.PI / 2;
  flag.position.set(0.22, 2.62, 0);

  grp.add(hull, bow, mast, sail, band, flag);
  return grp;
}

/** Coastal red-and-white striped lighthouse with rotatable light beam */
export function createCoastalLighthouse(): { group: THREE.Group; beamGroup: THREE.Group } {
  const grp = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.45 });

  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), rockMat);
  rock.scale.set(1.3, 0.6, 1.3);
  rock.position.y = 0.6;
  grp.add(rock);

  for (let i = 0; i < 4; i++) {
    const rBot = 1.05 - i * 0.12;
    const rTop = 0.93 - i * 0.12;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 1.45, 16),
      i % 2 === 0 ? whiteMat : redMat
    );
    seg.position.y = 1.8 + i * 1.42;
    grp.add(seg);
  }

  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.85, 14),
    new THREE.MeshBasicMaterial({ color: '#FEF08A' })
  );
  lantern.position.y = 7.25;
  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.85, 14), redMat);
  dome.position.y = 8.08;
  grp.add(lantern, dome);

  const beamGroup = new THREE.Group();
  beamGroup.position.y = 7.25;
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#FEF08A',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 12, 16, 1, true), beamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 6.0;
    beamGroup.add(cone);
  }
  grp.add(beamGroup);

  return { group: grp, beamGroup };
}

/** Fluffy stylized low-poly cloud */
export function createLowPolyCloud(scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 });
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 1.4],
    [-1.2, -0.2, 0.2, 1.0],
    [1.3, -0.15, -0.1, 1.05],
    [0.4, 0.45, 0.3, 0.95],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    m.scale.set(1.2, 0.72, 0.95);
    m.position.set(x, y, z);
    grp.add(m);
  }
  grp.scale.setScalar(scale);
  return grp;
}

/** Renaissance fluted marble column */
export function createFlutedMarbleColumn(height = 9.2): THREE.Group {
  const grp = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: '#E2DDD3', roughness: 0.42 });
  const gold = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.3, metalness: 0.78 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 1.5), marble);
  plinth.position.y = 0.35;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, height - 1.4, 16), marble);
  shaft.position.y = height / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 8, 16), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = height - 0.85;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.65, 1.55), marble);
  cap.position.y = height - 0.32;
  grp.add(plinth, shaft, ring, cap);
  return grp;
}

/** Golden standing candelabra with flickering candle flame */
export function createStandingCandelabra(): { group: THREE.Group; flames: THREE.Mesh[] } {
  const grp = new THREE.Group();
  const flames: THREE.Mesh[] = [];
  const gold = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.28, metalness: 0.82 });
  const wax = new THREE.MeshStandardMaterial({ color: '#FEFCE8', roughness: 0.6 });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#FBBF24' });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.62, 0.32, 12), gold);
  base.position.y = 0.16;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 10), gold);
  pole.position.y = 2.05;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), gold);
  bar.position.y = 3.7;
  grp.add(base, pole, bar);

  for (const cx of [-0.6, 0, 0.6]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), wax);
    candle.position.set(cx, 3.95, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), flameMat);
    flame.position.set(cx, 4.28, 0);
    grp.add(candle, flame);
    flames.push(flame);
  }
  return { group: grp, flames };
}

/** Illuminated Renaissance jewel display pedestal */
export function createJewelPedestal(gemHex: string): { group: THREE.Group; gem: THREE.Mesh } {
  const grp = new THREE.Group();
  const ped = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.5, 1.4),
    new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.5 })
  );
  ped.position.y = 1.25;
  const cushion = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.18, 1.1),
    new THREE.MeshStandardMaterial({ color: '#7F1D1D', roughness: 0.8 })
  );
  cushion.position.y = 2.59;
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({
      color: gemHex,
      emissive: gemHex,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.25,
    })
  );
  gem.position.y = 3.35;
  grp.add(ped, cushion, gem);
  return { group: grp, gem };
}

/** Heavy steel bunker blast vault door */
export function createBunkerVaultDoor(): THREE.Group {
  const grp = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.72 });
  const rim = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.4, metalness: 0.4 });

  const frame = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.38, 10, 24), steel);
  frame.position.y = 3.3;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.45, 24), steel);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 3.3;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 8, 16), rim);
  wheel.position.set(0, 3.3, 0.38);
  grp.add(frame, disc, wheel);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.1), rim);
    spoke.position.set(0, 3.3, 0.38);
    spoke.rotation.z = (i * Math.PI) / 4;
    grp.add(spoke);
  }
  return grp;
}

/** Rotating emergency strobe beacon for Exploding Kittens bunker */
export function createStrobeBeacon(colorHex = '#EF4444'): {
  group: THREE.Group;
  rotor: THREE.Group;
} {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.55, 0.35, 12),
    new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.7, roughness: 0.35 })
  );
  const bulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.36, 0.55, 12),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  bulb.position.y = 0.45;
  grp.add(base, bulb);

  const rotor = new THREE.Group();
  rotor.position.y = 0.45;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 7.5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  cone.rotation.z = Math.PI / 2;
  cone.position.x = 3.75;
  rotor.add(cone);
  grp.add(rotor);

  return { group: grp, rotor };
}
