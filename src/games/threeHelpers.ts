import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type MonopolyTileIconKind =
  | 'RAILROAD'
  | 'CHANCE'
  | 'CHEST'
  | 'ELECTRIC'
  | 'WATER'
  | 'TAX';

export type MonopolyCornerKind = 'GO' | 'JAIL' | 'FREE_PARKING' | 'GO_TO_JAIL';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createWoodTexture(
  baseHex: string,
  grainHex: string,
  repeat = 1,
  seed = 42
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Broad warm tonal variation bands
  for (let i = 0; i < 24; i++) {
    const y = rand() * 512;
    const h = 10 + rand() * 34;
    ctx.fillStyle = grainHex;
    ctx.globalAlpha = 0.04 + rand() * 0.06;
    ctx.fillRect(0, y, 512, h);
  }

  // Organic wavy wood grain fibers
  ctx.strokeStyle = grainHex;
  for (let i = 0; i < 160; i++) {
    const baseY = (i / 160) * 512 + (rand() - 0.5) * 4;
    const amp = 1.5 + rand() * 4.5;
    const freq = (Math.PI * 2 * (1 + Math.floor(rand() * 2))) / 512;
    const phase = rand() * Math.PI * 2;
    ctx.globalAlpha = 0.08 + rand() * 0.14;
    ctx.lineWidth = 0.8 + rand() * 1.8;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const y = baseY + Math.sin(x * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Subtle wood pores
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = grainHex;
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillRect(x, y, 4 + rand() * 14, 1.2);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

export function createFeltTexture(
  baseHex: string,
  accentHex = '#0A3622',
  repeat = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(99);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven baize cross-hatch
  ctx.fillStyle = accentHex;
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.globalAlpha = 0.05 + rand() * 0.08;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = 0.025;
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

function drawMonopolyIcon(ctx: CanvasRenderingContext2D, icon: MonopolyTileIconKind, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);

  if (icon === 'RAILROAD') {
    // Classic steam locomotive front silhouette
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-64, -38, 128, 72, 16);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-46, -64, 92, 30);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, -14, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(0, -14, 10, 0, Math.PI * 2);
    ctx.fill();
    // Cowcatcher bars
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-72, 44);
    ctx.lineTo(72, 44);
    ctx.moveTo(-54, 34);
    ctx.lineTo(-68, 56);
    ctx.moveTo(54, 34);
    ctx.lineTo(68, 56);
    ctx.stroke();
  } else if (icon === 'CHANCE') {
    // Bold amber/crimson question mark emblem
    ctx.fillStyle = '#FEF3C7';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DC2626';
    ctx.font = '900 116px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 8);
  } else if (icon === 'CHEST') {
    // Golden treasure chest
    ctx.fillStyle = '#0284C7';
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(-72, -32, 144, 86, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-72, -6, 144, 18);
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.roundRect(-18, -16, 36, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.arc(0, 2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'ELECTRIC') {
    // Glowing light bulb
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, -18, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-24, 24, 48, 28);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-16, 52, 32, 12);
    // Lightning filament
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(8, -42);
    ctx.lineTo(-10, -16);
    ctx.lineTo(10, -16);
    ctx.lineTo(-8, 10);
    ctx.stroke();
  } else if (icon === 'WATER') {
    // Blue water droplet / tap
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.bezierCurveTo(48, -6, 54, 44, 0, 56);
    ctx.bezierCurveTo(-54, 44, -48, -6, 0, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-16, 10, 9, 20, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'TAX') {
    // Crimson/diamond tax emblem
    ctx.fillStyle = '#FEE2E2';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(54, 0);
    ctx.lineTo(0, 56);
    ctx.lineTo(-54, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#991B1B';
    ctx.font = '900 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 2);
  }

  ctx.restore();
}

export function createTextTileTexture(
  title: string,
  subtitle: string,
  bandColor?: string,
  options?: {
    bgHex?: string;
    textHex?: string;
    icon?: MonopolyTileIconKind;
  }
): THREE.CanvasTexture {
  const bgHex = options?.bgHex ?? '#FAF7F0';
  const textHex = options?.textHex ?? '#111827';
  const icon = options?.icon;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Warm parchment cardstock background
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp double border
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Top color band (maps to local -Z -> inward edge of Monopoly board)
  if (bandColor) {
    ctx.fillStyle = bandColor;
    ctx.fillRect(12, 12, canvas.width - 24, 134);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(12, 12, canvas.width - 24, 24);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(12, 146);
    ctx.lineTo(canvas.width - 12, 146);
    ctx.stroke();
  }

  // Title text
  ctx.fillStyle = textHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '800 42px system-ui, -apple-system, sans-serif';

  const words = title.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > 432 && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const maxLines = icon ? 2 : 4;
  const startY = bandColor ? 216 : icon ? 102 : 178;
  lines.slice(0, maxLines).forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, startY + i * 54);
  });

  if (icon) {
    drawMonopolyIcon(ctx, icon, canvas.width / 2, bandColor ? 386 : 344);
  }

  // Bottom price / tax subtitle
  if (subtitle) {
    ctx.fillStyle = subtitle.startsWith('-') ? '#B91C1C' : '#0F766E';
    ctx.font = '800 54px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(subtitle, canvas.width / 2, 586);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createCornerTileTexture(kind: MonopolyCornerKind): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF7F0';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 500, 500);

  if (kind === 'GO') {
    ctx.save();
    ctx.translate(256, 210);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#DC2626';
    ctx.font = '900 124px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GO', 0, -24);
    ctx.fillStyle = '#111827';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('BẮT ĐẦU · +$200', 0, 56);
    ctx.restore();

    // Red directional arrow pointing left along bottom row (0 -> 1)
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(74, 428);
    ctx.lineTo(174, 376);
    ctx.lineTo(174, 406);
    ctx.lineTo(436, 406);
    ctx.lineTo(436, 450);
    ctx.lineTo(174, 450);
    ctx.lineTo(174, 480);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'JAIL') {
    // Authentic split Jail tile:
    // Corner #10 is at (-5.12, +5.12): inner board center is toward (+X, -Z) = top-right of canvas!
    // Outer L-walkway ("THĂM TÙ") is on left (-X) and bottom (+Z) of canvas.
    ctx.fillStyle = '#F5F0E6';
    ctx.fillRect(12, 12, 488, 488);

    // Orange inner prison yard in top-right 68%
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(154, 12, 346, 346);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 10;
    ctx.strokeRect(154, 12, 346, 346);

    // Subtle prison floor grid
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 4;
    for (let x = 210; x < 490; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, 352);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(328, 184);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NHÀ TÙ', 0, 0);
    ctx.restore();

    // L-shaped "THĂM TÙ" walkway text
    ctx.fillStyle = '#1E293B';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('THĂM TÙ', 324, 434);

    ctx.save();
    ctx.translate(82, 200);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('CHỈ THĂM', 0, 0);
    ctx.restore();
  } else if (kind === 'FREE_PARKING') {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate((Math.PI * 3) / 4);
    // Parking badge circle
    ctx.fillStyle = '#FEF2F2';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, -12, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#DC2626';
    ctx.font = '900 108px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, -6);

    ctx.fillStyle = '#111827';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText('ĐỖ XE MIỄN PHÍ', 0, 130);
    ctx.restore();
  } else if (kind === 'GO_TO_JAIL') {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-(Math.PI * 3) / 4);
    // Siren / Officer emblem
    ctx.fillStyle = '#1D4ED8';
    ctx.beginPath();
    ctx.arc(0, -24, 82, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -20);

    ctx.fillStyle = '#B91C1C';
    ctx.font = '900 48px system-ui, sans-serif';
    ctx.fillText('VÀO TÙ!', 0, 118);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createBadgeTexture(label: string, bgHex: string, fgHex = '#FFFFFF'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(10, 16, 364, 96, 28);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(label.slice(0, 15), 192, 65);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createBeveledDieGeometry(size = 0.65): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(size, size, size, 3, size * 0.16);
  const totalVerts = geo.attributes.position.count;
  const vertsPerFace = totalVerts / 6;
  geo.clearGroups();
  for (let f = 0; f < 6; f++) {
    geo.addGroup(f * vertsPerFace, vertsPerFace, f);
  }
  return geo;
}

export function createDieMaterials(): THREE.MeshStandardMaterial[] {
  // Cube face order in Three.js BoxGeometry / RoundedBoxGeometry: +X, -X, +Y, -Y, +Z, -Z
  // Map pips so +Y = 1, -Y = 6, +X = 3, -X = 4, +Z = 2, -Z = 5
  const faceValues = [3, 4, 1, 6, 2, 5];
  return faceValues.map((val) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    // Seamless warm ivory fill with zero edge stroke so rounded bevels stay seamless
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle soft face concave highlight
    const faceGrad = ctx.createRadialGradient(128, 128, 18, 128, 128, 130);
    faceGrad.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    faceGrad.addColorStop(1, 'rgba(214, 204, 186, 0.16)');
    ctx.fillStyle = faceGrad;
    ctx.fillRect(0, 0, 256, 256);

    const drawPip = (x: number, y: number, color: string, radius = 21) => {
      // Soft recessed halo around drilled pip
      ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.beginPath();
      ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Shaded recessed bowl gradient
      const g = ctx.createRadialGradient(x + radius * 0.28, y + radius * 0.28, radius * 0.12, x, y, radius);
      g.addColorStop(0, color === '#DC2626' ? '#EF4444' : '#334155');
      g.addColorStop(0.55, color);
      g.addColorStop(1, color === '#DC2626' ? '#7F1D1D' : '#020617');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    const red = '#DC2626';
    const ink = '#0F172A';
    if (val === 1) {
      drawPip(128, 128, red, 30);
    } else if (val === 2) {
      drawPip(78, 78, ink);
      drawPip(178, 178, ink);
    } else if (val === 3) {
      drawPip(74, 74, ink);
      drawPip(128, 128, ink);
      drawPip(182, 182, ink);
    } else if (val === 4) {
      drawPip(78, 78, red);
      drawPip(178, 78, red);
      drawPip(78, 178, red);
      drawPip(178, 178, red);
    } else if (val === 5) {
      drawPip(74, 74, ink);
      drawPip(182, 74, ink);
      drawPip(128, 128, ink);
      drawPip(74, 182, ink);
      drawPip(182, 182, ink);
    } else if (val === 6) {
      drawPip(78, 68, ink, 19);
      drawPip(178, 68, ink, 19);
      drawPip(78, 128, ink, 19);
      drawPip(178, 128, ink, 19);
      drawPip(78, 188, ink, 19);
      drawPip(178, 188, ink, 19);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.22,
      metalness: 0.04,
    });
  });
}

export function createBeveledDieMesh(
  size = 0.65,
  materials?: THREE.MeshStandardMaterial[]
): THREE.Mesh {
  const geo = createBeveledDieGeometry(size);
  const mats = materials ?? createDieMaterials();
  const mesh = new THREE.Mesh(geo, mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function rotationForDieTop(value: number): [number, number, number] {
  // Matches faceValues = [3, 4, 1, 6, 2, 5] where +Y is 1
  switch (value) {
    case 1:
      return [0, 0, 0];
    case 6:
      return [Math.PI, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
    default:
      return [0, 0, 0];
  }
}

export function disposeSceneResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const meshLike = obj as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (meshLike.geometry) geometries.add(meshLike.geometry);
    if (meshLike.material) {
      const matList = Array.isArray(meshLike.material)
        ? meshLike.material
        : [meshLike.material];
      for (const m of matList) {
        materials.add(m);
        const std = m as unknown as Record<string, unknown>;
        for (const key of ['map', 'emissiveMap', 'roughnessMap', 'bumpMap', 'normalMap', 'alphaMap']) {
          const tex = std[key];
          if (tex instanceof THREE.Texture) textures.add(tex);
        }
      }
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}
