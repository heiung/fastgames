import { GAME_CATALOG, type GameType } from '@shared/types';
import {
  ALL_GAME_HUES,
  GAME_BRAND_REGISTRY,
  GAME_HUES,
  resolveShapeFill,
  type GameBrandPalette,
  type GameBrandSpec,
  type GameHue,
  type SvgShapeSpec,
} from '@shared/gameBrand';

export {
  ALL_GAME_HUES,
  GAME_BRAND_REGISTRY,
  GAME_HUES,
  type GameBrandPalette,
  type GameBrandSpec,
  type GameHue,
};

export type GameLogoVariant = 'badge' | 'inverted-mono' | 'monochrome';

export interface GameLogoProps {
  gameType: GameType;
  variant?: GameLogoVariant;
  size?: number;
  className?: string;
  title?: string;
  decorative?: boolean;
}

function renderShape(shape: SvgShapeSpec, palette: GameBrandPalette, idx: number) {
  const fill = resolveShapeFill(shape.tone, palette);
  switch (shape.kind) {
    case 'rect':
      return (
        <rect
          key={idx}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          fill={fill}
          transform={shape.transform}
        />
      );
    case 'circle':
      return (
        <circle
          key={idx}
          cx={shape.cx}
          cy={shape.cy}
          r={shape.r}
          fill={fill}
          transform={shape.transform}
        />
      );
    case 'polygon':
      return (
        <polygon
          key={idx}
          points={shape.points}
          fill={fill}
          transform={shape.transform}
        />
      );
    case 'path':
      return (
        <path
          key={idx}
          d={shape.d}
          fill={fill}
          fillRule={shape.fillRule}
          clipRule={shape.fillRule}
          transform={shape.transform}
        />
      );
  }
}

/**
 * Official flat tactile Game Tile emblem component for each of the 19 Fast Games titles.
 * Shared 64x64 tile frame (rx=15, 4-unit deep lip), 8 curated game hues, zero text, zero gradients.
 */
export function GameLogo({
  gameType,
  variant = 'badge',
  size = 44,
  className = '',
  title,
  decorative = false,
}: GameLogoProps) {
  const spec = GAME_BRAND_REGISTRY[gameType];
  const label = title ?? `Biểu tượng ${GAME_CATALOG[gameType].name}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      className={className}
    >
      {variant === 'badge' && (
        <>
          <rect x="4" y="7" width="56" height="54" rx="15" fill={spec.palette.deep} />
          <rect x="4" y="3" width="56" height="54" rx="15" fill={spec.palette.badgeBg} />
          <g transform="translate(0 -2)">
            {spec.shapes.map((shape, idx) => renderShape(shape, spec.palette, idx))}
          </g>
        </>
      )}

      {variant === 'inverted-mono' && (
        <>
          <rect x="4" y="7" width="56" height="54" rx="15" fill="#CBD5E1" />
          <rect
            x="4"
            y="3"
            width="56"
            height="54"
            rx="15"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          <g transform="translate(0 -2)">
            <path
              d={spec.monochromePath}
              fill={spec.palette.primary}
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </g>
        </>
      )}

      {variant === 'monochrome' && (
        <path
          d={spec.monochromePath}
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
        />
      )}
    </svg>
  );
}
