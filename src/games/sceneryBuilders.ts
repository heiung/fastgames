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

/** Staggered herringbone-style hardwood parquet texture with fine wood grain */
export function createParquetTexture(
  baseHex = '#6E4226',
  darkHex = '#482916',
  repeat = 7
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(303);

  ctx.fillStyle = darkHex;
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 128;
  const plankH = 32;
  for (let row = 0; row < 512 / plankH; row++) {
    const offset = (row % 2) * (plankW / 2) + ((row % 4) >= 2 ? 24 : 0);
    for (let x = -plankW; x < 512 + plankW; x += plankW) {
      const px = x + offset;
      const py = row * plankH;
      const alt = ((row + Math.floor((x + 512) / plankW)) % 3) === 0;
      ctx.fillStyle = alt ? darkHex : baseHex;
      ctx.globalAlpha = 0.8 + rand() * 0.2;
      ctx.fillRect(px + 1.5, py + 1.5, plankW - 3, plankH - 3);

      // Subtle wood grain streaks inside each plank
      ctx.fillStyle = 'rgba(255,235,205,0.06)';
      for (let g = 0; g < 3; g++) {
        ctx.fillRect(px + 4, py + 5 + g * 8 + rand() * 3, plankW - 8, 1.5);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.26)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 1, py + 1, plankW - 2, plankH - 2);
    }
  }
  ctx.globalAlpha = 1;

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Inlaid honed marble / travertine floor texture (refined subtle veins & unclipped gold inlays) */
export function createMarbleCheckerTexture(
  lightHex = '#E5DDD0',
  darkHex = '#CFC5B4',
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

      // Fine grout hairline
      ctx.strokeStyle = 'rgba(30, 25, 20, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c * sq + 0.75, r * sq + 0.75, sq - 1.5, sq - 1.5);

      // Subtle marble veins
      ctx.strokeStyle = isLight ? 'rgba(120, 110, 100, 0.13)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.8;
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

      // Subtle centered gold diamond cabochon (never clipped at canvas edges)
      ctx.fillStyle = accentGoldHex;
      ctx.globalAlpha = 0.5;
      const cx = c * sq + sq / 2;
      const cy = r * sq + sq / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx + 5, cy);
      ctx.lineTo(cx, cy + 5);
      ctx.lineTo(cx - 5, cy);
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

/** Clean weathered industrial concrete bunker floor texture (no repeating mid-floor stripes) */
export function createHazardConcreteTexture(repeat = 5): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(606);

  ctx.fillStyle = '#33363F';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle poured-concrete slab variation
  const slabs = [
    [0, 0, '#363942'],
    [256, 0, '#30333C'],
    [0, 256, '#31343D'],
    [256, 256, '#353841'],
  ] as const;
  for (const [sx, sy, col] of slabs) {
    ctx.fillStyle = col;
    ctx.fillRect(sx + 3, sy + 3, 250, 250);
  }

  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 3, 2 + rand() * 3);
  }

  // Expansion joints & recessed bolt plates at corners
  ctx.strokeStyle = '#1E2028';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  ctx.fillStyle = '#474B56';
  for (const [bx, by] of [
    [16, 16],
    [240, 16],
    [272, 16],
    [496, 16],
    [16, 240],
    [496, 496],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeCanvasTexture(canvas, repeat, repeat);
}

/** Illuminated modern glass skyscraper curtain-wall facade texture */
export function createSkyscraperWindowTexture(
  cols = 8,
  rows = 22,
  glassHex = '#0E243B',
  litHex = '#FDE68A'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(cols * 97 + rows * 31);

  ctx.fillStyle = glassHex;
  ctx.fillRect(0, 0, 256, 512);

  const cellW = 256 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitBias = r % 5 === 0 ? 0.65 : 0.42;
    for (let c = 0; c < cols; c++) {
      const v = rand();
      const padX = Math.max(2, cellW * 0.14);
      const padY = Math.max(2, cellH * 0.2);
      if (v < floorLitBias) {
        ctx.fillStyle = v < floorLitBias * 0.45 ? litHex : '#BAE6FD';
        ctx.globalAlpha = 0.55 + rand() * 0.42;
      } else {
        ctx.fillStyle = '#1E3A5F';
        ctx.globalAlpha = 0.45;
      }
      ctx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
    }
  }
  ctx.globalAlpha = 1;

  // Vertical & horizontal aluminum curtain-wall mullions
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
  ctx.lineWidth = 2;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(c * cellW, 0);
    ctx.lineTo(c * cellW, 512);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * cellH);
    ctx.lineTo(256, r * cellH);
    ctx.stroke();
  }

  return finalizeCanvasTexture(canvas, 1, 1);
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
    const colH = h * 0.88;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 0.9, colR * 1.18, colH, 20),
      mat
    );
    col.position.y = floorY + h * 0.12 + colH / 2;
    grp.add(col);

    // Upper mounting flange flush up to topY (zero levitation gap)
    const capH = h * 0.12;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 2.1, colR * 1.25, capH, 24),
      mat
    );
    cap.position.y = topY - capH / 2;
    grp.add(cap);

    const footH = h * 0.18;
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(colR * 1.55, colR * 2.25, footH, 24),
      mat
    );
    foot.position.y = floorY + footH / 2;
    grp.add(foot);
    return grp;
  }

  if (style === 'steel-cic') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, h, depth * 0.62),
      mat
    );
    base.position.y = floorY + h / 2;
    grp.add(base);

    const topCollar = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.8, Math.min(0.24, h * 0.15), depth * 0.7),
      mat
    );
    topCollar.position.y = topY - Math.min(0.24, h * 0.15) / 2;
    grp.add(topCollar);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.84, h * 0.18, depth * 0.76),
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

/** Low-profile & full-scale seating props placed around the table */
export function createSeatProp(
  style:
    | 'wood-stool'
    | 'silk-cushion'
    | 'rush-cushion'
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
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4E2612', roughness: 0.52 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.76 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.35,
    metalness: 0.7,
  });

  if (style === 'rush-cushion') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#D6B87A';
    ctx.fillRect(0, 0, 256, 256);
    for (let r = 10; r <= 122; r += 9) {
      ctx.strokeStyle = r % 18 === 0 ? '#A67C3E' : '#EAD3A1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const rushTex = finalizeCanvasTexture(canvas, 1, 1);
    const rushMat = new THREE.MeshStandardMaterial({ map: rushTex, roughness: 0.86 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.16, 24), rushMat);
    pad.position.y = 0.08;
    const braid = new THREE.Mesh(
      new THREE.TorusGeometry(0.79, 0.055, 8, 28),
      new THREE.MeshStandardMaterial({ color: '#B48846', roughness: 0.82 })
    );
    braid.rotation.x = Math.PI / 2;
    braid.position.y = 0.08;
    grp.add(pad, braid);
    return grp;
  }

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
    const r = style === 'pouf' ? 0.82 : 0.72;
    const h = style === 'pouf' ? 0.64 : 1.32;
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.84, r * 0.96, h * 0.72, 20),
      style === 'pouf' ? fabricMat : woodMat
    );
    base.position.y = h * 0.36;
    grp.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.96, h * 0.34, 20), fabricMat);
    top.position.y = h * 0.83;
    grp.add(top);
    if (style === 'velvet-stool') {
      const goldBand = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.96, 0.04, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.3, metalness: 0.75 })
      );
      goldBand.rotation.x = Math.PI / 2;
      goldBand.position.y = h * 0.68;
      grp.add(goldBand);
    }
    return grp;
  }

  if (style === 'crate-stool') {
    const box = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.95, 1.05, 2, 0.05), fabricMat);
    box.position.y = 0.475;
    grp.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.09, 0.12, 1.09), darkMetalMat);
    band.position.y = 0.78;
    grp.add(band);
    return grp;
  }

  if (style === 'swivel-chair' || style === 'pod-chair') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 12), darkMetalMat);
    stem.position.y = 0.36;
    grp.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.08, 16), darkMetalMat);
    base.position.y = 0.04;
    grp.add(base);
    const seat = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.16, 0.94, 2, 0.06), fabricMat);
    seat.position.y = 0.76;
    grp.add(seat);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.62, 0.14, 2, 0.05), fabricMat);
    back.position.set(0, 1.1, -0.4);
    grp.add(back);
    return grp;
  }

  // Full-scale leather-chair, bistro-chair, throne matched to 2.2-2.6 tall tables
  const seatY = style === 'throne' ? 0.92 : style === 'bistro-chair' ? 1.22 : 1.28;
  const seatW = style === 'bistro-chair' ? 1.12 : 1.48;
  const backH = style === 'throne' ? 1.65 : style === 'bistro-chair' ? 1.22 : 1.48;

  const seat = new THREE.Mesh(new RoundedBoxGeometry(seatW, 0.2, seatW * 0.9, 2, 0.05), fabricMat);
  seat.position.y = seatY;
  grp.add(seat);

  const back = new THREE.Mesh(
    new RoundedBoxGeometry(seatW * 0.96, backH, 0.18, 2, 0.05),
    style === 'bistro-chair' ? woodMat : fabricMat
  );
  back.position.set(0, seatY + backH * 0.5, -seatW * 0.42);
  grp.add(back);

  // Armrests on leather-chair & throne
  if (style === 'leather-chair' || style === 'throne') {
    const armMat = style === 'throne' ? woodMat : fabricMat;
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(
        new RoundedBoxGeometry(0.18, 0.16, seatW * 0.82, 2, 0.04),
        armMat
      );
      arm.position.set(sx * (seatW * 0.46), seatY + 0.42, -0.04);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.14), woodMat);
      post.position.set(sx * (seatW * 0.46), seatY + 0.2, seatW * 0.3);
      grp.add(arm, post);
    }
  }

  const legOffset = seatW * 0.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, seatY, 0.13), woodMat);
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
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), goldMat);
      finial.position.set(sx * seatW * 0.44, seatY + backH + 0.08, -seatW * 0.42);
      grp.add(finial);
    }
  }

  return grp;
}

/** Vietnamese Green Bamboo Grove with slender twigs & flat lanceolate leaf fans (Lũy tre xanh) */
export function createBambooCluster(
  stalkCount = 7,
  height = 7.5,
  seed = 17
): THREE.Group {
  const grp = new THREE.Group();
  const rand = seededRand(seed);
  const culmMat = new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.42 });
  const culmAltMat = new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.48 });
  const nodeMat = new THREE.MeshStandardMaterial({ color: '#A3B18A', roughness: 0.58 });
  const twigMat = new THREE.MeshStandardMaterial({ color: '#365314', roughness: 0.6 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: '#4D7C0F', roughness: 0.62, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#65A30D', roughness: 0.58, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.6, side: THREE.DoubleSide }),
  ];

  // Tapered lanceolate bamboo leaf blade (thin flat shape, zero chunky cones!)
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.08, 0.24, 0, 0.74);
  leafShape.quadraticCurveTo(-0.08, 0.24, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 5);
  const twigGeo = new THREE.CylinderGeometry(0.012, 0.022, 0.62, 5);

  for (let i = 0; i < stalkCount; i++) {
    const h = height * (0.72 + rand() * 0.38);
    const r = 0.085 + rand() * 0.04;
    const ox = (rand() - 0.5) * 1.7;
    const oz = (rand() - 0.5) * 1.7;
    const stalk = new THREE.Group();
    stalk.position.set(ox, 0, oz);
    stalk.rotation.z = (rand() - 0.5) * 0.14;
    stalk.rotation.x = (rand() - 0.5) * 0.14;

    // 2 gently curving culm segments
    const seg1H = h * 0.55;
    const seg2H = h * 0.46;
    const pole1 = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.85, r, seg1H, 8),
      i % 2 === 0 ? culmMat : culmAltMat
    );
    pole1.position.y = seg1H / 2;
    stalk.add(pole1);

    const upperGroup = new THREE.Group();
    upperGroup.position.y = seg1H - 0.04;
    upperGroup.rotation.z = (rand() - 0.5) * 0.16;
    upperGroup.rotation.x = (rand() - 0.5) * 0.14;
    const pole2 = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.55, r * 0.85, seg2H, 8),
      i % 2 === 0 ? culmMat : culmAltMat
    );
    pole2.position.y = seg2H / 2;
    upperGroup.add(pole2);
    stalk.add(upperGroup);

    // Lower node rings
    const lowerNodes = Math.max(2, Math.floor(seg1H / 1.05));
    for (let n = 1; n <= lowerNodes; n++) {
      const ny = (n / (lowerNodes + 0.2)) * seg1H;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.94, 0.022, 6, 10), nodeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ny;
      stalk.add(ring);
    }

    // Upper node rings with attached angled twigs & lanceolate leaf fans
    const upperNodes = Math.max(3, Math.floor(seg2H / 0.85));
    for (let n = 1; n <= upperNodes; n++) {
      const ny = (n / (upperNodes + 0.15)) * seg2H;
      const curR = r * (0.85 - 0.3 * (ny / seg2H));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(curR * 1.02, 0.018, 6, 10), nodeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ny;
      upperGroup.add(ring);

      const branchCount = n >= upperNodes - 1 ? 3 : 2;
      for (let b = 0; b < branchCount; b++) {
        const ang = (b / branchCount) * Math.PI * 2 + n * 1.65 + rand() * 0.6;
        const twigPivot = new THREE.Group();
        twigPivot.position.set(Math.cos(ang) * curR * 0.8, ny, Math.sin(ang) * curR * 0.8);
        twigPivot.rotation.y = -ang;
        twigPivot.rotation.z = -0.78 - rand() * 0.28;

        const twig = new THREE.Mesh(twigGeo, twigMat);
        twig.position.y = 0.31;
        twigPivot.add(twig);

        // Fan of 4 delicate flat lanceolate bamboo leaves attached directly to the twig
        for (let l = 0; l < 4; l++) {
          const leaf = new THREE.Mesh(leafGeo, leafMats[(i + n + l) % leafMats.length]);
          leaf.position.set(0, 0.26 + l * 0.11, 0);
          leaf.rotation.z = (l - 1.5) * 0.36;
          leaf.rotation.x = 0.55 + (l % 2) * 0.35;
          leaf.scale.setScalar(0.8 + rand() * 0.45);
          twigPivot.add(leaf);
        }
        upperGroup.add(twigPivot);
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
/** Shared terracotta scalloped tile texture (ngói mũi hài) with horizontal courses */
function createTerracottaRoofTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#9A2E1B';
  ctx.fillRect(0, 0, 256, 256);

  const rowH = 32;
  const colW = 32;
  for (let row = 0; row < 8; row++) {
    const y0 = row * rowH;
    const offsetX = (row % 2) * (colW / 2);

    // Subtle per-course shading gradient (darker under overlapping upper tile lip)
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + rowH);
    grad.addColorStop(0, '#6B1C10');
    grad.addColorStop(0.22, '#A5321E');
    grad.addColorStop(0.82, '#B63A22');
    grad.addColorStop(1, '#7D2214');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, 256, rowH);

    // Scalloped shoe-tip arches (ngói mũi hài) along each horizontal course
    for (let c = -1; c <= 8; c++) {
      const cx = c * colW + offsetX + colW / 2;
      ctx.strokeStyle = 'rgba(42, 10, 5, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - colW / 2, y0);
      ctx.lineTo(cx - colW / 2, y0 + rowH * 0.58);
      ctx.quadraticCurveTo(cx, y0 + rowH * 1.06, cx + colW / 2, y0 + rowH * 0.58);
      ctx.lineTo(cx + colW / 2, y0);
      ctx.stroke();

      // Subtle warm clay highlight on each tile belly
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, y0 + rowH * 0.56, colW * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }

  return finalizeCanvasTexture(canvas, 1, 1);
}

/**
 * True symmetric 4-sloped Vietnamese hipped roof geometry (mái bốn mái có bờ nóc ngang).
 * Subdivided with mirror-symmetric triangulation & world-projected UVs so tile courses
 * remain 100% horizontal with zero trapezoid affine UV skew.
 */
function createVietnameseHippedRoofGeometry(
  baseW: number,
  baseD: number,
  ridgeW: number,
  height: number
): THREE.BufferGeometry {
  const rows = 12;
  const cols = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addFace = (
    evalPoint: (s: number, t: number) => [number, number, number],
    evalU: (x: number, z: number) => number
  ) => {
    const baseVertex = positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows;
      for (let c = 0; c <= cols; c++) {
        const s = c / cols;
        const [x, y, z] = evalPoint(s, t);
        positions.push(x, y, z);
        uvs.push(evalU(x, z), t * 3.6);
      }
    }
    const stride = cols + 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = baseVertex + r * stride + c;
        const p10 = p00 + 1;
        const p01 = p00 + stride;
        const p11 = p01 + 1;
        // Mirror-symmetric diagonal split around center column (c < cols/2 vs c >= cols/2)
        if (c < cols / 2) {
          indices.push(p00, p10, p11, p00, p11, p01);
        } else {
          indices.push(p00, p10, p01, p10, p11, p01);
        }
      }
    }
  };

  const evalY = (t: number) => height * Math.pow(t, 1.15);
  const evalHalfW = (t: number) => THREE.MathUtils.lerp(baseW / 2, ridgeW / 2, t);
  const evalHalfD = (t: number) => (1 - t) * (baseD / 2);

  // Front (+Z) slope
  addFace(
    (s, t) => {
      const hw = evalHalfW(t);
      return [THREE.MathUtils.lerp(-hw, hw, s), evalY(t), evalHalfD(t)];
    },
    (x) => x * 0.42
  );

  // Back (-Z) slope
  addFace(
    (s, t) => {
      const hw = evalHalfW(t);
      return [THREE.MathUtils.lerp(hw, -hw, s), evalY(t), -evalHalfD(t)];
    },
    (x) => -x * 0.42
  );

  // Right (+X) hip slope
  addFace(
    (s, t) => {
      const hd = evalHalfD(t);
      return [evalHalfW(t), evalY(t), THREE.MathUtils.lerp(hd, -hd, s)];
    },
    (_x, z) => -z * 0.42
  );

  // Left (-X) hip slope
  addFace(
    (s, t) => {
      const hd = evalHalfD(t);
      return [-evalHalfW(t), evalY(t), THREE.MathUtils.lerp(-hd, hd, s)];
    },
    (_x, z) => z * 0.42
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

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

  // Back plaster & carved wooden threshold lattice doors (cửa bức bàn)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.8, 4.4, 0.5), wallMat);
  backWall.position.set(0, 3.1, -2.6);
  grp.add(backWall);

  for (const dx of [-3.4, 0, 3.4]) {
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.4, 0.16), ironwoodMat);
    doorFrame.position.set(dx, 2.6, -2.28);
    const doorInner = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 2.95, 0.18),
      new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.55 })
    );
    doorInner.position.set(dx, 2.6, -2.26);
    grp.add(doorFrame, doorInner);
  }

  // Red/gold horizontal lacquered board (Hoành phi) with calligraphic gold canvas texture
  const hpCanvas = document.createElement('canvas');
  hpCanvas.width = 256;
  hpCanvas.height = 96;
  const hpCtx = hpCanvas.getContext('2d')!;
  hpCtx.fillStyle = '#881313';
  hpCtx.fillRect(0, 0, 256, 96);
  hpCtx.strokeStyle = '#F59E0B';
  hpCtx.lineWidth = 6;
  hpCtx.strokeRect(5, 5, 246, 86);
  hpCtx.fillStyle = '#FDE047';
  hpCtx.font = '700 40px serif';
  hpCtx.textAlign = 'center';
  hpCtx.textBaseline = 'middle';
  hpCtx.fillText('ĐÌNH LÀNG', 128, 50);
  const hpTex = finalizeCanvasTexture(hpCanvas, 1, 1);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.35, 1.1, 0.16),
    new THREE.MeshStandardMaterial({ map: hpTex, roughness: 0.35 })
  );
  board.position.set(0, 4.55, 2.48);
  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.52, 1.26, 0.12), ridgeMat);
  boardFrame.position.set(0, 4.55, 2.44);
  grp.add(boardFrame, board);

  // 4 Ironwood columns (cột gỗ lim) on stone bases + under-eave rafters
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
  for (let rx = -6.8; rx <= 6.8; rx += 1.7) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 7.2), ironwoodMat);
    rafter.position.set(rx, 5.75, 0);
    grp.add(rafter);
  }

  // True symmetric 4-sloped Vietnamese hipped terracotta roof (mái bốn mái tàu đao)
  const roofTiledMat = new THREE.MeshStandardMaterial({
    map: createTerracottaRoofTileTexture(),
    roughness: 0.66,
    side: THREE.DoubleSide,
  });

  // Level dark ironwood eave fascia & terracotta drip trim (zero forward tilt / zero Z offset)
  const lowerRoof = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.36, 8.0), ironwoodMat);
  lowerRoof.position.set(0, 5.98, 0);
  const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.22, 8.3), roofMat);
  eaveTrim.position.set(0, 6.18, 0);

  const roofBaseY = 6.22;
  const roofH = 2.55;
  const roofBaseW = 17.0;
  const roofBaseD = 8.3;
  const roofRidgeW = 9.4;

  const upperRoof = new THREE.Mesh(
    createVietnameseHippedRoofGeometry(roofBaseW, roofBaseD, roofRidgeW, roofH),
    roofTiledMat
  );
  upperRoof.position.set(0, roofBaseY, 0);
  grp.add(lowerRoof, eaveTrim, upperRoof);

  // Flush horizontal golden-terracotta ridge (bờ nóc), end finials (kìm nóc) & center lotus pearl
  const ridgeY = roofBaseY + roofH + 0.12;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(roofRidgeW + 0.24, 0.32, 0.34), ridgeMat);
  ridge.position.set(0, ridgeY, 0);
  grp.add(ridge);

  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.54, 0.36), ridgeMat);
    finial.position.set(sx * (roofRidgeW / 2 + 0.02), ridgeY + 0.24, 0);
    grp.add(finial);
  }
  const pearlBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.16, 10), ridgeMat);
  pearlBase.position.set(0, ridgeY + 0.2, 0);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), ridgeMat);
  pearl.position.set(0, ridgeY + 0.42, 0);
  grp.add(pearlBase, pearl);

  // 4 seamless hip ribs (bờ chảy) sweeping up into curved Vietnamese corner blades (đao cong)
  const upVec = new THREE.Vector3(0, 1, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p0 = new THREE.Vector3(sx * (roofRidgeW / 2), roofBaseY + roofH + 0.04, 0);
      const p1 = new THREE.Vector3(sx * (roofBaseW * 0.43), roofBaseY + roofH * 0.22, sz * (roofBaseD * 0.39));
      const p2 = new THREE.Vector3(sx * (roofBaseW * 0.535), roofBaseY + 0.62, sz * (roofBaseD * 0.54));
      const hipCurve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      const hipRib = new THREE.Mesh(new THREE.TubeGeometry(hipCurve, 14, 0.13, 8, false), ridgeMat);
      grp.add(hipRib);

      const tipDir = hipCurve.getTangent(1).normalize();
      const tipCone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 6), ridgeMat);
      tipCone.position.copy(p2).addScaledVector(tipDir, 0.22);
      tipCone.quaternion.setFromUnitVectors(upVec, tipDir);
      grp.add(tipCone);
    }
  }

  // Hanging Hội An Silk Lanterns along front eaves (flanking central Hoành phi cleanly)
  const colors = ['#DC2626', '#F59E0B', '#DC2626', '#F59E0B'];
  [-4.8, -3.1, 3.1, 4.8].forEach((lx, idx) => {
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

  const gateRoofMat = new THREE.MeshStandardMaterial({
    map: createTerracottaRoofTileTexture(),
    roughness: 0.66,
    side: THREE.DoubleSide,
  });
  const gateRidgeMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.45, metalness: 0.25 });

  const gateEave = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.2, 2.8), roofMat);
  gateEave.position.set(0, 5.2, 0);
  const gateRoof = new THREE.Mesh(createVietnameseHippedRoofGeometry(7.6, 2.8, 4.4, 1.45), gateRoofMat);
  gateRoof.position.set(0, 5.25, 0);
  grp.add(gateEave, gateRoof);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.24, 0.28), gateRidgeMat);
  ridge.position.set(0, 6.76, 0);
  grp.add(ridge);

  const gateUp = new THREE.Vector3(0, 1, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p0 = new THREE.Vector3(sx * 2.2, 6.72, 0);
      const p1 = new THREE.Vector3(sx * 3.3, 5.6, sz * 1.12);
      const p2 = new THREE.Vector3(sx * 4.05, 5.62, sz * 1.52);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.085, 6, false), gateRidgeMat));
      const tipDir = curve.getTangent(1).normalize();
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), gateRidgeMat);
      tip.position.copy(p2).addScaledVector(tipDir, 0.14);
      tip.quaternion.setFromUnitVectors(gateUp, tipDir);
      grp.add(tip);
    }
  }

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

/** Medieval grey cobblestone Village Well (for European woodland village in Werewolf) */
export function createStoneWell(): THREE.Group {
  const grp = new THREE.Group();
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: createCobbleTexture('#64748B', '#1E293B', 3),
    roughness: 0.88,
  });
  const rimStoneMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.84 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#4B2E1E', roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.58, 1.25, 20), cobbleMat);
  wall.position.y = 0.625;
  grp.add(wall);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.16, 10, 24), rimStoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.28;
  grp.add(rim);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1.32, 20),
    new THREE.MeshStandardMaterial({ color: '#0F2E3D', roughness: 0.18, metalness: 0.25 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.92;
  grp.add(water);

  for (const sx of [-1.42, 1.42]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.18), timberMat);
    post.position.set(sx, 1.92, 0);
    grp.add(post);
  }
  const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.1, 10), timberMat);
  winch.rotation.z = Math.PI / 2;
  winch.position.y = 2.45;
  grp.add(winch);

  const roofGeo = new THREE.CylinderGeometry(0.1, 2.15, 1.25, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.scale.set(1.25, 1, 0.78);
  roof.position.y = 3.65;
  grp.add(roof);

  return grp;
}

/** Vietnamese glazed Chu Đậu ceramic tea set on rimmed bamboo tray */
export function createCeramicTeaTray(glazeHex = '#F1F5F9', trimHex = '#1D4ED8'): THREE.Group {
  const grp = new THREE.Group();
  const trayMat = new THREE.MeshStandardMaterial({ color: '#6E3B1C', roughness: 0.48 });
  const rimWoodMat = new THREE.MeshStandardMaterial({ color: '#4E2612', roughness: 0.5 });

  // Chu Đậu blue-and-white ceramic floral band texture
  const potCanvas = document.createElement('canvas');
  potCanvas.width = 256;
  potCanvas.height = 128;
  const pCtx = potCanvas.getContext('2d')!;
  pCtx.fillStyle = glazeHex;
  pCtx.fillRect(0, 0, 256, 128);
  pCtx.fillStyle = trimHex;
  pCtx.fillRect(0, 18, 256, 7);
  pCtx.fillRect(0, 96, 256, 7);
  for (let x = 16; x < 256; x += 32) {
    pCtx.beginPath();
    pCtx.arc(x, 60, 8, 0, Math.PI * 2);
    pCtx.fill();
    pCtx.strokeStyle = trimHex;
    pCtx.lineWidth = 2.5;
    pCtx.beginPath();
    pCtx.arc(x, 60, 14, 0, Math.PI * 2);
    pCtx.stroke();
  }
  const potTex = finalizeCanvasTexture(potCanvas, 1, 1);
  const potMat = new THREE.MeshStandardMaterial({ map: potTex, roughness: 0.18, metalness: 0.06 });
  const glazeMat = new THREE.MeshStandardMaterial({ color: glazeHex, roughness: 0.18, metalness: 0.06 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.25 });

  const tray = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.07, 0.98, 2, 0.02), trayMat);
  tray.position.y = 0.035;
  grp.add(tray);

  // Raised wooden tray rim lips
  for (const sz of [-0.46, 0.46]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 0.05), rimWoodMat);
    lip.position.set(0, 0.08, sz);
    grp.add(lip);
  }
  for (const sx of [-0.68, 0.68]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.94), rimWoodMat);
    lip.position.set(sx, 0.08, 0);
    grp.add(lip);
  }

  // Teapot with Chu Đậu floral pattern, curved handle, tapered spout & lid knob
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 14), potMat);
  pot.scale.set(1, 0.86, 1);
  pot.position.set(-0.24, 0.26, 0);
  grp.add(pot);

  const lidDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.04, 14), glazeMat);
  lidDisc.position.set(-0.24, 0.46, 0);
  const lidKnob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), trimMat);
  lidKnob.position.set(-0.24, 0.51, 0);
  grp.add(lidDisc, lidKnob);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.055, 0.24, 8), glazeMat);
  spout.position.set(0.02, 0.32, 0);
  spout.rotation.z = -0.82;
  grp.add(spout);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.026, 8, 16, Math.PI * 1.2),
    glazeMat
  );
  handle.position.set(-0.46, 0.28, 0);
  handle.rotation.z = Math.PI * 0.42;
  grp.add(handle);

  // 4 small Vietnamese handleless tea cups with amber-green tea
  const teaMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.15 });
  for (const [cx, cz] of [
    [0.24, -0.2],
    [0.24, 0.2],
    [0.5, -0.18],
    [0.5, 0.18],
  ]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.072, 0.13, 14), glazeMat);
    cup.position.set(cx, 0.135, cz);
    const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.009, 6, 14), trimMat);
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.set(cx, 0.198, cz);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.082, 12), teaMat);
    tea.rotation.x = -Math.PI / 2;
    tea.position.set(cx, 0.192, cz);
    grp.add(cup, cupRim, tea);
  }

  return grp;
}

/** Vietnamese woven palm-leaf conical hat (Nón lá) with concentric stitching & purple silk chin ribbon */
export function createConicalHat(scale = 1): THREE.Group {
  const grp = new THREE.Group();

  const palmCanvas = document.createElement('canvas');
  palmCanvas.width = 256;
  palmCanvas.height = 256;
  const ctx = palmCanvas.getContext('2d')!;
  ctx.fillStyle = '#E8D2A2';
  ctx.fillRect(0, 0, 256, 256);
  // Radial palm strips
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(180, 140, 72, 0.18)' : 'rgba(255, 248, 224, 0.14)';
    ctx.fillRect(x, 0, 6, 256);
  }
  // Concentric bamboo rib stitching lines
  ctx.strokeStyle = 'rgba(138, 102, 42, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 16; y < 256; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const palmTex = finalizeCanvasTexture(palmCanvas, 2, 1);

  const palmMat = new THREE.MeshStandardMaterial({
    map: palmTex,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({ color: '#A17432', roughness: 0.58 });
  const silkRibbonMat = new THREE.MeshStandardMaterial({
    color: '#9333EA',
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.48, 28, 1, true), palmMat);
  cone.position.y = 0.24;
  grp.add(cone);

  for (const h of [0.015, 0.12, 0.24, 0.36]) {
    const r = 0.76 * (1 - h / 0.48);
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.013, 6, 28), ribMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = h;
    grp.add(rib);
  }

  // Draped Hue purple silk chin-ribbon (quai nón lụa tím)
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.32, 0.22, 0),
    new THREE.Vector3(-0.46, 0.04, 0.24),
    new THREE.Vector3(0, 0.025, 0.52),
    new THREE.Vector3(0.46, 0.04, 0.24),
    new THREE.Vector3(0.32, 0.22, 0),
  ]);
  const ribbon = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 20, 0.022, 6, false), silkRibbonMat);
  grp.add(ribbon);

  grp.scale.setScalar(scale);
  return grp;
}

/** Festive Vietnamese Tết Mai (yellow) or Đào (pink) gnarled multi-branching bonsai blossom tree */
export function createTetBlossomTree(kind: 'mai' | 'dao', scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const rand = seededRand(kind === 'mai' ? 701 : 709);
  const potMat = new THREE.MeshStandardMaterial({ color: '#1E3A8A', roughness: 0.26, metalness: 0.12 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.28 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#3F2718', roughness: 0.95 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.86 });
  const primaryPetalMat = new THREE.MeshStandardMaterial({
    color: kind === 'mai' ? '#FACC15' : '#F472B6',
    emissive: kind === 'mai' ? '#CA8A04' : '#DB2777',
    emissiveIntensity: 0.22,
    roughness: 0.52,
  });
  const lightPetalMat = new THREE.MeshStandardMaterial({
    color: kind === 'mai' ? '#FEF08A' : '#FBCFE8',
    emissive: kind === 'mai' ? '#EAB308' : '#EC4899',
    emissiveIntensity: 0.26,
    roughness: 0.48,
  });
  const budLeafMat = new THREE.MeshStandardMaterial({ color: '#65A30D', roughness: 0.65 });

  // Octagonal blue-and-white porcelain planter + dark soil
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.72, 1.15, 8), potMat);
  pot.position.y = 0.575;
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.075, 8, 8), rimMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 1.14;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.08, 8), soilMat);
  soil.position.y = 1.09;
  grp.add(pot, potRim, soil);

  // Gnarled 2-segment trunk
  const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.85, 8), barkMat);
  lowerTrunk.position.set(0, 1.95, 0);
  lowerTrunk.rotation.z = 0.14;
  grp.add(lowerTrunk);

  const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.65, 8), barkMat);
  upperTrunk.position.set(-0.22, 3.5, 0.06);
  upperTrunk.rotation.z = -0.18;
  grp.add(upperTrunk);

  // 5 forked branches carrying organic clusters of small blossoms & young leaf shoots
  const branchSpecs: Array<{
    start: [number, number, number];
    end: [number, number, number];
    r: number;
  }> = [
    { start: [-0.14, 2.75, 0.02], end: [-1.45, 3.85, 0.55], r: 0.1 },
    { start: [-0.08, 3.05, 0.04], end: [1.38, 4.05, -0.42], r: 0.1 },
    { start: [-0.2, 3.6, 0.06], end: [0.35, 4.75, 1.18], r: 0.09 },
    { start: [-0.25, 3.8, 0.06], end: [-0.72, 4.95, -1.08], r: 0.09 },
    { start: [-0.28, 4.2, 0.08], end: [0.15, 5.45, -0.15], r: 0.08 },
  ];

  const clusterGeo = new THREE.IcosahedronGeometry(1, 1);
  const accentGeo = new THREE.DodecahedronGeometry(0.16, 0);

  for (const br of branchSpecs) {
    const p0 = new THREE.Vector3(...br.start);
    const p1 = new THREE.Vector3(...br.end);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(br.r * 0.55, br.r, len, 7), barkMat);
    limb.position.copy(mid);
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    grp.add(limb);

    // 5 small organic blossom puffs distributed along the upper half of each branch
    for (let k = 0; k < 5; k++) {
      const t = 0.55 + (k / 4) * 0.55;
      const bp = new THREE.Vector3().lerpVectors(p0, p1, Math.min(1.12, t));
      const rad = 0.28 + rand() * 0.28;
      const puff = new THREE.Mesh(clusterGeo, k % 2 === 0 ? primaryPetalMat : lightPetalMat);
      puff.scale.set(rad * 1.15, rad * 0.72, rad * 1.05);
      puff.position.set(
        bp.x + (rand() - 0.5) * 0.65,
        bp.y + (rand() - 0.35) * 0.45,
        bp.z + (rand() - 0.5) * 0.65
      );
      grp.add(puff);

      if (k % 2 === 0) {
        const bud = new THREE.Mesh(accentGeo, k === 0 ? budLeafMat : lightPetalMat);
        bud.position.set(
          puff.position.x + (rand() - 0.5) * 0.45,
          puff.position.y + 0.22,
          puff.position.z + (rand() - 0.5) * 0.45
        );
        grp.add(bud);
      }
    }
  }

  grp.scale.setScalar(scale);
  return grp;
}

/** Serene Japanese Sakura cherry-blossom tree rooted in a mossy stone garden mound */
export function createSakuraTree(scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const rand = seededRand(811);
  const mossMat = new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.92 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.88 });
  const barkMat = new THREE.MeshStandardMaterial({ color: '#3B2318', roughness: 0.88 });
  const pinkMats = [
    new THREE.MeshStandardMaterial({ color: '#F9A8D4', roughness: 0.58 }),
    new THREE.MeshStandardMaterial({ color: '#FBCFE8', roughness: 0.52 }),
    new THREE.MeshStandardMaterial({ color: '#FFF1F2', roughness: 0.5 }),
  ];

  // Mossy garden mound + accent garden stones (zero blue pot!)
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mossMat);
  mound.scale.set(1.25, 0.35, 1.15);
  grp.add(mound);
  for (let i = 0; i < 3; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + i * 0.1, 1), stoneMat);
    const a = i * 2.1 + 0.4;
    rock.scale.set(1.2, 0.65, 1.0);
    rock.position.set(Math.cos(a) * 1.15, 0.22, Math.sin(a) * 1.05);
    grp.add(rock);
  }

  // Sweeping gnarled trunk + 6 wide spreading branches
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 3.1, 9), barkMat);
  trunk.position.set(0, 1.55, 0);
  trunk.rotation.z = 0.16;
  grp.add(trunk);

  const branches: Array<[[number, number, number], [number, number, number], number]> = [
    [[-0.28, 2.55, 0], [-2.1, 3.65, 0.65], 0.14],
    [[-0.22, 2.75, 0.05], [1.95, 3.85, -0.55], 0.14],
    [[-0.3, 2.9, 0.08], [0.55, 4.35, 1.75], 0.12],
    [[-0.32, 2.95, -0.06], [-1.05, 4.45, -1.65], 0.12],
    [[-0.35, 3.05, 0.02], [0.25, 5.1, 0.15], 0.11],
    [[-0.3, 2.8, -0.02], [1.45, 4.55, 0.95], 0.1],
  ];
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);

  for (let bi = 0; bi < branches.length; bi++) {
    const [s, e, r] = branches[bi];
    const p0 = new THREE.Vector3(...s);
    const p1 = new THREE.Vector3(...e);
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r, dir.length(), 7), barkMat);
    limb.position.copy(mid);
    limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    grp.add(limb);

    for (let k = 0; k < 5; k++) {
      const bp = new THREE.Vector3().lerpVectors(p0, p1, 0.58 + (k / 4) * 0.5);
      const rad = 0.42 + rand() * 0.36;
      const puff = new THREE.Mesh(puffGeo, pinkMats[(bi + k) % pinkMats.length]);
      puff.scale.set(rad * 1.35, rad * 0.68, rad * 1.25);
      puff.position.set(
        bp.x + (rand() - 0.5) * 0.85,
        bp.y + (rand() - 0.3) * 0.45,
        bp.z + (rand() - 0.5) * 0.85
      );
      grp.add(puff);
    }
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

/** Grand European Library Recessed Bookshelf Unit with varied volumes & brass globe */
export function createBookshelfWall(): THREE.Group {
  const grp = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4A2412', roughness: 0.5 });
  const backWoodMat = new THREE.MeshStandardMaterial({ color: '#2B1308', roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.3, metalness: 0.78 });

  // Recessed case: back panel, side pilasters, crown molding & plinth
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 8.2, 0.14), backWoodMat);
  backPanel.position.set(0, 4.1, -0.36);
  grp.add(backPanel);

  for (const sx of [-2.72, 2.72]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 8.2, 0.88), woodMat);
    stile.position.set(sx, 4.1, 0);
    grp.add(stile);
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(5.96, 0.36, 1.05), woodMat);
  crown.position.set(0, 8.28, 0.06);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.65, 0.96), woodMat);
  plinth.position.set(0, 0.325, 0.02);
  grp.add(crown, plinth);

  const bookColors = ['#881313', '#1D4ED8', '#166534', '#9A3412', '#6B21A8', '#334155', '#B45309'];
  const bookMats = bookColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.56 })
  );

  for (let shelf = 0; shelf < 5; shelf++) {
    const sy = 1.05 + shelf * 1.42;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.12, 0.82), woodMat);
    plank.position.set(0, sy, 0);
    grp.add(plank);

    let cursorX = -2.42;
    let bIdx = 0;
    while (cursorX < 2.22) {
      // Leave room on shelf 2 right side for a decorative brass celestial globe
      if (shelf === 2 && cursorX > 1.25) {
        const gBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.12, 12), goldMat);
        gBase.position.set(1.75, sy + 0.12, 0.06);
        const gBall = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 14, 12),
          new THREE.MeshStandardMaterial({ color: '#D6B87A', roughness: 0.42 })
        );
        gBall.position.set(1.75, sy + 0.54, 0.06);
        const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 18), goldMat);
        gRing.position.set(1.75, sy + 0.54, 0.06);
        gRing.rotation.z = 0.35;
        grp.add(gBase, gBall, gRing);
        break;
      }

      const bw = 0.22 + ((shelf * 3 + bIdx * 5) % 3) * 0.09;
      const bh = 0.78 + ((shelf * 7 + bIdx * 3) % 5) * 0.095;
      const bd = 0.54 + ((shelf + bIdx) % 2) * 0.08;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        bookMats[(shelf * 5 + bIdx) % bookMats.length]
      );
      const lean = bIdx === 6 && shelf % 2 === 1 ? -0.14 : 0;
      book.position.set(cursorX + bw / 2, sy + bh / 2 + 0.06, 0.04);
      book.rotation.z = lean;
      grp.add(book);

      // Gold spine highlight band
      const band = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.006, 0.06, 0.04), goldMat);
      band.position.set(cursorX + bw / 2, sy + bh * 0.76 + 0.06, bd / 2 + 0.035);
      band.rotation.z = lean;
      grp.add(band);

      cursorX += bw + 0.045 + (lean !== 0 ? 0.12 : 0);
      bIdx += 1;
    }
  }
  return grp;
}

/** Architectural recessed stone fireplace hearth with charred logs, embers & layered flickering flames */
export function createStoneHearth(): { group: THREE.Group; flame: THREE.Mesh } {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.84 });
  const trimStoneMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.72 });
  const sootBrickMat = new THREE.MeshStandardMaterial({ color: '#1E1B18', roughness: 0.95 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.45, metalness: 0.75 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.28, metalness: 0.82 });
  const logMat = new THREE.MeshStandardMaterial({ color: '#3B2314', roughness: 0.92 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#EA580C',
    emissive: '#DC2626',
    emissiveIntensity: 1.4,
    roughness: 0.8,
  });

  // Hearth base slab
  const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 2.2), trimStoneMat);
  hearthSlab.position.set(0, 0.13, 0.35);
  grp.add(hearthSlab);

  // Recessed hollow firebox (back + left/right jamb pilasters + upper lintel)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 5.2, 0.42), sootBrickMat);
  backWall.position.set(0, 2.6, -0.45);
  grp.add(backWall);

  for (const sx of [-2.0, 2.0]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.1, 1.35), stoneMat);
    jamb.position.set(sx, 2.6, 0.05);
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.55), trimStoneMat);
    corbel.position.set(sx * 0.76, 4.7, 0.68);
    grp.add(jamb, corbel);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.85, 1.38), stoneMat);
  lintel.position.set(0, 4.35, 0.06);
  const mantel = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.36, 1.75), trimStoneMat);
  mantel.position.set(0, 5.38, 0.22);
  grp.add(lintel, mantel);

  // Wrought-iron grate + brass andirons inside the recessed firebox
  for (const ax of [-0.95, 0.95]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.9), ironMat);
    rail.position.set(ax, 0.36, 0.15);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), brassMat);
    finial.position.set(ax, 0.72, 0.56);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.46, 8), ironMat);
    post.position.set(ax, 0.48, 0.56);
    grp.add(rail, post, finial);
  }

  // Glowing ember bed + 3 crossed charred oak logs inside cavity
  const emberBed = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), emberMat);
  emberBed.scale.set(1.45, 0.28, 0.8);
  emberBed.position.set(0, 0.36, 0.08);
  grp.add(emberBed);

  const logConfigs: Array<[number, number, number, number, number]> = [
    [0, 0.52, 0.04, 0.08, 1.52],
    [-0.22, 0.66, 0.12, -0.32, 1.25],
    [0.24, 0.64, 0.14, 0.36, 1.22],
  ];
  for (const [lx, ly, lz, rz, len] of logConfigs) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, len, 10), logMat);
    log.position.set(lx, ly, lz);
    log.rotation.z = Math.PI / 2 + rz;
    log.rotation.y = rz * 0.6;
    grp.add(log);
  }

  // Layered translucent flickering flames nested inside the firebox
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.38, 10),
    new THREE.MeshBasicMaterial({ color: '#F97316', transparent: true, opacity: 0.82 })
  );
  flame.position.set(0, 1.18, 0.1);

  const coreFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.92, 8),
    new THREE.MeshBasicMaterial({ color: '#FEF08A', transparent: true, opacity: 0.92 })
  );
  coreFlame.position.set(0, -0.15, 0.05);
  flame.add(coreFlame);

  for (const [fx, fy, fr, fh] of [
    [-0.36, -0.18, 0.3, 0.85],
    [0.34, -0.2, 0.28, 0.8],
  ]) {
    const tongue = new THREE.Mesh(
      new THREE.ConeGeometry(fr, fh, 8),
      new THREE.MeshBasicMaterial({ color: '#EF4444', transparent: true, opacity: 0.72 })
    );
    tongue.position.set(fx, fy, 0.02);
    tongue.rotation.z = fx * 0.3;
    flame.add(tongue);
  }
  grp.add(flame);

  return { group: grp, flame };
}

/** Dual-dial Brass Chess Clock with detailed printed faces, hands & red flags */
export function createChessClock(): THREE.Group {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.98, 0.44, 0.4, 2, 0.05),
    new THREE.MeshStandardMaterial({ color: '#5A2D14', roughness: 0.4 })
  );
  body.position.y = 0.22;
  grp.add(body);

  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 128;
  dialCanvas.height = 128;
  const ctx = dialCanvas.getContext('2d')!;
  ctx.fillStyle = '#FEFCE8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
    ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
    ctx.stroke();
  }
  // Red flag near 12 o'clock & hands
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(58, 14, 12, 16);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(64, 28);
  ctx.moveTo(64, 64);
  ctx.lineTo(90, 56);
  ctx.stroke();
  const dialTex = finalizeCanvasTexture(dialCanvas, 1, 1);

  const dialFaceMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.25 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.25, metalness: 0.85 });
  for (const dx of [-0.24, 0.24]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 8, 18), rimMat);
    bezel.position.set(dx, 0.22, 0.205);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.14, 18), dialFaceMat);
    dial.position.set(dx, 0.22, 0.206);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, dx < 0 ? 0.06 : 0.1, 10),
      rimMat
    );
    btn.position.set(dx, dx < 0 ? 0.46 : 0.48, 0);
    grp.add(bezel, dial, btn);
  }
  return grp;
}

/** Green-shade Brass Banker's Lamp (DoubleSide emerald glass + warm glowing inner bulb) */
export function createBankersLamp(): THREE.Group {
  const grp = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#D4AF37', roughness: 0.24, metalness: 0.86 });
  const greenGlass = new THREE.MeshStandardMaterial({
    color: '#15803D',
    emissive: '#16A34A',
    emissiveIntensity: 0.55,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.09, 18), brass);
  base.position.y = 0.045;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 0.62, 10), brass);
  stem.position.y = 0.36;
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.58, 16, 1, false, 0, Math.PI),
    greenGlass
  );
  shade.rotation.z = Math.PI / 2;
  shade.position.set(0, 0.68, 0.05);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#FEF3C7' })
  );
  bulb.position.set(0, 0.64, 0.05);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), brass);
  chain.position.set(0.12, 0.54, 0.05);
  grp.add(base, stem, shade, bulb, chain);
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

/** Detailed wooden sailing caravel with flush V-bow, stern castle & curved billowing sails */
export function createSailingCaravel(stripeHex = '#DC2626'): THREE.Group {
  const grp = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#6B341C', roughness: 0.62 });
  const deckMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.7 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.55 });

  // Painted billowing sail texture with heraldic stripe
  const sailCanvas = document.createElement('canvas');
  sailCanvas.width = 256;
  sailCanvas.height = 256;
  const sCtx = sailCanvas.getContext('2d')!;
  sCtx.fillStyle = '#FEFCE8';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.fillStyle = stripeHex;
  sCtx.fillRect(0, 108, 256, 40);
  sCtx.strokeStyle = 'rgba(120, 90, 50, 0.25)';
  sCtx.lineWidth = 3;
  for (let y = 32; y < 256; y += 42) {
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(256, y);
    sCtx.stroke();
  }
  const sailMat = new THREE.MeshStandardMaterial({
    map: finalizeCanvasTexture(sailCanvas, 1, 1),
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  // Main hull + deck + raised stern deckhouse
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.52, 2.2), hullMat);
  hull.position.y = 0.26;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 2.08), deckMat);
  deck.position.y = 0.53;
  const stern = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.65), hullMat);
  stern.position.set(0, 0.68, -0.76);
  grp.add(hull, deck, stern);

  // Flush V-bow (rotate geometry BEFORE scaling so height/width align identically with hull)
  const bowGeo = new THREE.ConeGeometry(0.68, 0.95, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.scale.set(0.96 / 0.96, 0.52 / 0.96, 1);
  bow.position.set(0, 0.26, 1.57);
  grp.add(bow);

  // Angled bowsprit
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.05, 8), hullMat);
  bowsprit.position.set(0, 0.68, 1.65);
  bowsprit.rotation.x = 1.15;
  grp.add(bowsprit);

  // Main mast + yardarm + curved billowing canvas sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.068, 2.55, 8), hullMat);
  mast.position.set(0, 1.55, 0.05);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.72, 8), hullMat);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 2.32, 0.14);
  grp.add(mast, yard);

  const sailGeo = new THREE.CylinderGeometry(0.92, 0.92, 1.38, 16, 1, true, -0.62, 1.24);
  const mainSail = new THREE.Mesh(sailGeo, sailMat);
  mainSail.position.set(0, 1.65, -0.64);
  grp.add(mainSail);

  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 3), stripeMat);
  flag.rotation.z = -Math.PI / 2;
  flag.position.set(0.24, 2.76, 0.05);
  grp.add(flag);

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

/** Heavy steel bunker blast vault door (properly seated >= y = 0 with sill & hinge barrels) */
export function createBunkerVaultDoor(): THREE.Group {
  const grp = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.42, metalness: 0.74 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5, metalness: 0.75 });
  const rim = new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.36, metalness: 0.45 });

  // Steel threshold sill so torus frame never plunges below y = 0
  const sill = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 1.25), darkSteel);
  sill.position.y = 0.12;
  grp.add(sill);

  const centerY = 3.6;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.38, 12, 28), steel);
  frame.position.y = centerY;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.45, 28), darkSteel);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = centerY;
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 8, 18), rim);
  wheel.position.set(0, centerY, 0.38);
  grp.add(frame, disc, wheel);

  // Heavy side hinge barrels
  for (const hy of [centerY - 1.4, centerY + 1.4]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 10), steel);
    hinge.position.set(3.25, hy, 0.22);
    grp.add(hinge);
  }

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.1), rim);
    spoke.position.set(0, centerY, 0.38);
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
