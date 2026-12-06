import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  MASTER_BOLT_POINTS,
  MASTER_DIE,
  MASTER_DIE_PATH,
  MASTER_PIPS,
} from '../shared/brandMark';
import { ALL_GAME_TYPES, GAME_CATALOG } from '../shared/types';
import {
  ALL_GAME_HUES,
  GAME_BRAND_REGISTRY,
  GAME_HUES,
  type GameHue,
} from '../shared/gameBrand';

const ALLOWED_SVG_HEXES = new Set<string>([
  '#DC2626',
  '#991B1B',
  '#FFFFFF',
  '#FBBF24',
  '#F59E0B',
  '#CBD5E1',
  '#E2E8F0',
  '#0F172A',
  '#1E293B',
  '#000000',
  ...ALL_GAME_HUES.flatMap((hue) => Object.values(GAME_HUES[hue].palette).map((h) => h.toUpperCase())),
]);

function collectSvgFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSvgFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.svg')) {
      results.push(fullPath);
    }
  }
  return results;
}

function parsePolygonPoints(pointsStr: string): Array<[number, number]> {
  return pointsStr
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [x, y] = pair.split(',').map(Number);
      return [x, y] as [number, number];
    });
}

function pointToSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

describe('Fast Games Brand Identity v4.0 Specification', () => {
  it('keeps MASTER_DIE, MASTER_BOLT_POINTS, and MASTER_PIPS within safe bounds with >= 2 unit clearance', () => {
    // Die inside [12, 52]
    expect(MASTER_DIE.x).toBeGreaterThanOrEqual(12);
    expect(MASTER_DIE.y).toBeGreaterThanOrEqual(12);
    expect(MASTER_DIE.x + MASTER_DIE.width).toBeLessThanOrEqual(52);
    expect(MASTER_DIE.y + MASTER_DIE.height).toBeLessThanOrEqual(52);

    // MASTER_DIE_PATH uses only valid SVG path command letters
    const pathLetters = MASTER_DIE_PATH.match(/[A-Za-z]/g) ?? [];
    expect(pathLetters.length).toBeGreaterThan(0);
    for (const ch of pathLetters) {
      expect('MHVLAZ').toContain(ch);
    }

    // 7 bolt points all inside [12, 52]
    const boltPts = parsePolygonPoints(MASTER_BOLT_POINTS);
    expect(boltPts).toHaveLength(7);
    for (const [x, y] of boltPts) {
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(12);
      expect(x).toBeLessThanOrEqual(52);
      expect(y).toBeGreaterThanOrEqual(12);
      expect(y).toBeLessThanOrEqual(52);
    }

    // Each pip inside die and at least 2 units clear of every bolt edge
    expect(MASTER_PIPS).toHaveLength(2);
    for (const pip of MASTER_PIPS) {
      expect(pip.cx - pip.r).toBeGreaterThanOrEqual(MASTER_DIE.x);
      expect(pip.cx + pip.r).toBeLessThanOrEqual(MASTER_DIE.x + MASTER_DIE.width);
      expect(pip.cy - pip.r).toBeGreaterThanOrEqual(MASTER_DIE.y);
      expect(pip.cy + pip.r).toBeLessThanOrEqual(MASTER_DIE.y + MASTER_DIE.height);

      for (let i = 0; i < boltPts.length; i++) {
        const [ax, ay] = boltPts[i];
        const [bx, by] = boltPts[(i + 1) % boltPts.length];
        const clearance = pointToSegmentDistance(pip.cx, pip.cy, ax, ay, bx, by) - pip.r;
        expect(clearance).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('covers all 19 games with exact keys, 8 balanced hues, matching accentColor, valid tones, safe area [12, 52], and unique shapes', () => {
    const registryKeys = Object.keys(GAME_BRAND_REGISTRY);
    expect(ALL_GAME_TYPES).toHaveLength(19);
    expect(registryKeys).toHaveLength(19);
    expect([...registryKeys].sort()).toEqual([...ALL_GAME_TYPES].sort());

    const hueCounts: Record<GameHue, number> = {
      crimson: 0,
      amber: 0,
      emerald: 0,
      teal: 0,
      blue: 0,
      violet: 0,
      rose: 0,
      midnight: 0,
    };
    const seenShapes = new Set<string>();

    for (const gameId of ALL_GAME_TYPES) {
      const spec = GAME_BRAND_REGISTRY[gameId];

      expect(spec.id).toBe(gameId);
      expect(ALL_GAME_HUES).toContain(spec.hue);
      hueCounts[spec.hue] += 1;

      expect(spec.palette).toEqual(GAME_HUES[spec.hue].palette);
      expect(GAME_CATALOG[gameId].accentColor.toUpperCase()).toBe(spec.palette.badgeBg.toUpperCase());

      expect(spec.editionTag.trim().length).toBeGreaterThan(0);
      expect(spec.emblemTitle.trim().length).toBeGreaterThan(0);
      expect(spec.motifLabel.trim().length).toBeGreaterThan(0);
      expect(spec.monochromePath.trim().length).toBeGreaterThan(0);
      expect(spec.monochromePath).not.toContain('NaN');
      expect(spec.monochromePath).not.toContain('undefined');
      expect(spec.shapes.length).toBeGreaterThan(0);
      expect(spec.shapes.length).toBeLessThanOrEqual(14);

      const serialized = JSON.stringify(spec.shapes);
      expect(seenShapes.has(serialized)).toBe(false);
      seenShapes.add(serialized);

      let glyphCount = 0;
      for (const shape of spec.shapes) {
        expect(['glyph', 'soft', 'detail']).toContain(shape.tone);
        if (shape.tone === 'glyph') glyphCount += 1;

        if (!shape.transform) {
          if (shape.kind === 'rect') {
            expect(shape.x).toBeGreaterThanOrEqual(12);
            expect(shape.y).toBeGreaterThanOrEqual(12);
            expect(shape.x + shape.width).toBeLessThanOrEqual(52);
            expect(shape.y + shape.height).toBeLessThanOrEqual(52);
          } else if (shape.kind === 'circle') {
            expect(shape.cx - shape.r).toBeGreaterThanOrEqual(12);
            expect(shape.cx + shape.r).toBeLessThanOrEqual(52);
            expect(shape.cy - shape.r).toBeGreaterThanOrEqual(12);
            expect(shape.cy + shape.r).toBeLessThanOrEqual(52);
          }
        }
      }
      expect(glyphCount).toBeGreaterThanOrEqual(1);
    }

    // All 8 hues used, max 3 games per hue
    for (const hue of ALL_GAME_HUES) {
      expect(hueCounts[hue]).toBeGreaterThanOrEqual(1);
      expect(hueCounts[hue]).toBeLessThanOrEqual(3);
    }
  });

  it('generates clean flat SVG files in public/favicon.svg and public/brand/**/*.svg', () => {
    const rootDir = process.cwd();
    const svgFiles = [
      path.join(rootDir, 'public', 'favicon.svg'),
      ...collectSvgFiles(path.join(rootDir, 'public', 'brand')),
    ];

    // 1 favicon + 5 brand SVGs + 19 game SVGs = 25 SVG files
    expect(svgFiles.length).toBe(25);

    for (const file of svgFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content.toLowerCase()).not.toContain('gradient');
      expect(content.toLowerCase()).not.toContain('<text');
      expect(content.toLowerCase()).not.toContain('filter');
      expect(content.toLowerCase()).not.toContain('opacity');

      const hexMatches = content.match(/#[0-9A-Fa-f]{6}/g) ?? [];
      expect(hexMatches.length).toBeGreaterThan(0);
      for (const hex of hexMatches) {
        expect(
          ALLOWED_SVG_HEXES.has(hex.toUpperCase()),
          `Unexpected hex ${hex} in ${file}`
        ).toBe(true);
      }
    }
  });
});
