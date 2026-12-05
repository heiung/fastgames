import { GAME_CATALOG, type GameType } from '@shared/types';
import {
  GAME_BRAND_REGISTRY,
  type GameBrandPalette,
  type GameBrandSpec,
  type SvgShapeSpec,
} from '@shared/gameBrand';

export { GAME_BRAND_REGISTRY, type GameBrandPalette, type GameBrandSpec };

export type GameLogoVariant = 'badge' | 'inverted-mono' | 'monochrome';

export interface GameLogoProps {
  gameType: GameType;
  variant?: GameLogoVariant;
  size?: number;
  className?: string;
  title?: string;
  decorative?: boolean;
}

function renderShape(shape: SvgShapeSpec, idx: number) {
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
          fill={shape.fill}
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
          fill={shape.fill}
          transform={shape.transform}
        />
      );
    case 'polygon':
      return (
        <polygon
          key={idx}
          points={shape.points}
          fill={shape.fill}
          transform={shape.transform}
        />
      );
    case 'path':
      return (
        <path
          key={idx}
          d={shape.d}
          fill={shape.fill}
          fillRule={shape.fillRule}
          clipRule={shape.fillRule}
          transform={shape.transform}
        />
      );
  }
}

/**
 * Official bespoke geometric emblem component for each of the 19 Fast Games titles.
 * Strictly flat solid colors, zero text nodes, zero gradients, zero temporary stock icons.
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
          <rect x="4" y="4" width="56" height="56" rx="14" fill={spec.palette.badgeBg} />
          {spec.shapes.map((shape, idx) => renderShape(shape, idx))}
        </>
      )}

      {variant === 'inverted-mono' && (
        <>
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="14"
            fill="#FFFFFF"
            stroke="#E4E4E7"
            strokeWidth="1.5"
          />
          <path
            d={spec.monochromePath}
            fill={spec.palette.primary}
            fillRule="evenodd"
            clipRule="evenodd"
          />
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
