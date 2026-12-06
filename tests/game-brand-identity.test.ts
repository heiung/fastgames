import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ALL_GAME_TYPES } from '../shared/types';
import {
  buildStandaloneGameLogoSvg,
  GAME_BRAND_REGISTRY,
} from '../shared/gameBrand';
import { GameLogo, type GameLogoVariant } from '../src/components/GameLogo';

const HEX_RE = /^#[0-9A-F]{6}$/;
const FORBIDDEN_EN_TERMS =
  /\b(Tic-Tac-Toe|Chess|Monopoly|Werewolf|Othello|Reversi|Connect Four|Battleship|Exploding Kittens|Dominoes|Splendor|Catan|Codenames|Spyfall|Avalon|UNO|FIDE|WOF|Staunton|Double-Six|Excalibur|Merlin|Nope|3D)\b/i;

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (
    0.2126 * srgbChannelToLinear(r) +
    0.7152 * srgbChannelToLinear(g) +
    0.0722 * srgbChannelToLinear(b)
  );
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('19-Game Brand Identity System', () => {
  it('defines complete, WCAG AA compliant, pure-Vietnamese brand specs for all 19 games', () => {
    expect(ALL_GAME_TYPES.length).toBe(19);
    const seenFiles = new Set<string>();
    const seenEmblems = new Set<string>();

    for (const gameId of ALL_GAME_TYPES) {
      const spec = GAME_BRAND_REGISTRY[gameId];
      expect(spec, `Missing brand spec for ${gameId}`).toBeDefined();
      expect(spec.id).toBe(gameId);
      expect(spec.svgFile).toBe(`/brand/games/${gameId}.svg`);
      expect(seenFiles.has(spec.svgFile)).toBe(false);
      seenFiles.add(spec.svgFile);

      expect(spec.editionTag.trim().length).toBeGreaterThan(4);
      expect(spec.emblemTitle.trim().length).toBeGreaterThan(4);
      expect(spec.motifLabel.trim().length).toBeGreaterThan(15);
      expect(seenEmblems.has(spec.emblemTitle)).toBe(false);
      seenEmblems.add(spec.emblemTitle);

      // Pure Vietnamese labels without English names or 3D suffix
      expect(spec.editionTag).not.toMatch(FORBIDDEN_EN_TERMS);
      expect(spec.emblemTitle).not.toMatch(FORBIDDEN_EN_TERMS);
      expect(spec.motifLabel).not.toMatch(FORBIDDEN_EN_TERMS);

      // Strict solid hex colors
      const { badgeBg, primary, secondary, surface, border, ink } = spec.palette;
      for (const hex of [badgeBg, primary, secondary, surface, border, ink]) {
        expect(hex, `Invalid hex ${hex} in ${gameId}`).toMatch(HEX_RE);
      }

      // WCAG AA contrast >= 4.5:1 for ink on both tinted surface and pure white
      expect(
        contrastRatio(ink, surface),
        `Low contrast ink/surface on ${gameId}: ${ink} on ${surface}`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(ink, '#FFFFFF'),
        `Low contrast ink/#FFFFFF on ${gameId}: ${ink}`
      ).toBeGreaterThanOrEqual(4.5);

      // Bespoke multi-shape geometry and monochrome stencil path
      expect(spec.shapes.length).toBeGreaterThanOrEqual(2);
      expect(spec.shapes.length).toBeLessThanOrEqual(14);
      expect(spec.monochromePath.trim().length).toBeGreaterThan(20);
    }
  });

  it('ships 19 unique, text-free, gradient-free standalone SVG files matching buildStandaloneGameLogoSvg', () => {
    const gamesBrandDir = path.resolve(process.cwd(), 'public/brand/games');
    const seenMarkup = new Set<string>();

    for (const gameId of ALL_GAME_TYPES) {
      const filePath = path.join(gamesBrandDir, `${gameId}.svg`);
      expect(fs.existsSync(filePath), `Missing SVG asset: ${filePath}`).toBe(true);

      const diskContent = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
      const generated = buildStandaloneGameLogoSvg(gameId).replace(/\r\n/g, '\n');
      expect(diskContent).toBe(generated);

      expect(diskContent).toContain('viewBox="0 0 512 512"');
      expect(diskContent).not.toMatch(/<text\b|<tspan\b/i);
      expect(diskContent).not.toMatch(/linearGradient|radialGradient/i);
      expect(seenMarkup.has(diskContent)).toBe(false);
      seenMarkup.add(diskContent);
    }

    expect(seenMarkup.size).toBe(19);
  });

  it('renders clean React SVG markup for all 19 games across all 3 variants without lucide placeholders or <text>', () => {
    const variants: GameLogoVariant[] = ['badge', 'inverted-mono', 'monochrome'];

    for (const gameId of ALL_GAME_TYPES) {
      for (const variant of variants) {
        const html = renderToStaticMarkup(
          React.createElement(GameLogo, { gameType: gameId, variant, size: 48 })
        );
        expect(html).toMatch(/^<svg /);
        expect(html).toContain('viewBox="0 0 64 64"');
        expect(html).not.toMatch(/<text\b|<tspan\b/i);
        expect(html).not.toMatch(/linearGradient|radialGradient/i);
        expect(html).not.toMatch(/lucide/i);
      }
    }
  });

  it('completely removes temporary renderGameIcon placeholders from Lobby and Admin components', () => {
    const lobbySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/HomeLobby.tsx'),
      'utf8'
    );
    const adminSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AdminDashboard.tsx'),
      'utf8'
    );

    expect(lobbySrc).not.toContain('renderGameIcon');
    expect(lobbySrc).not.toContain('GAME_CARD_ACCENTS');
    expect(adminSrc).not.toContain('renderGameIcon');
    expect(adminSrc).not.toContain('GAME_CARD_ACCENTS');
  });
});
