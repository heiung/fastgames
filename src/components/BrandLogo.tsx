import { useId } from 'react';
import {
  MASTER_BOLT_POINTS,
  MASTER_DIE,
  MASTER_DIE_PATH,
  MASTER_PIPS,
  MASTER_TILE,
  type BrandMarkVariant,
} from '@shared/brandMark';

export type BrandLogoVariant = BrandMarkVariant;

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Official "Xúc Xắc Tia Chớp" (Lightning Die) symbol-only brand mark for Fast Games.
 * Flat tactile game tile in Signal Red (#DC2626), White (#FFFFFF), Amber (#FBBF24/#F59E0B),
 * and Crimson Deep (#991B1B) — zero text, zero gradients, zero shadows.
 */
export function BrandLogo({
  variant = 'primary',
  size = 40,
  className = '',
  title = 'Fast Games — Xúc Xắc Tia Chớp',
}: BrandLogoProps) {
  const rawId = useId();
  const maskId = `fg-bolt-${rawId.replace(/:/g, '-')}`;
  const { base, face, glyphOffsetY } = MASTER_TILE;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label={title}
      className={className}
    >
      {variant === 'primary' && (
        <>
          <rect
            x={base.x}
            y={base.y}
            width={base.width}
            height={base.height}
            rx={base.rx}
            fill="#991B1B"
          />
          <rect
            x={face.x}
            y={face.y}
            width={face.width}
            height={face.height}
            rx={face.rx}
            fill="#DC2626"
          />
          <g transform={`translate(0 ${glyphOffsetY})`}>
            <rect
              x={MASTER_DIE.x}
              y={MASTER_DIE.y}
              width={MASTER_DIE.width}
              height={MASTER_DIE.height}
              rx={MASTER_DIE.rx}
              fill="#FFFFFF"
            />
            {MASTER_PIPS.map((p, i) => (
              <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill="#991B1B" />
            ))}
            <polygon
              points={MASTER_BOLT_POINTS}
              fill="#FBBF24"
              stroke="#DC2626"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
        </>
      )}

      {variant === 'inverted' && (
        <>
          <rect
            x={base.x}
            y={base.y}
            width={base.width}
            height={base.height}
            rx={base.rx}
            fill="#CBD5E1"
          />
          <rect
            x={face.x}
            y={face.y}
            width={face.width}
            height={face.height}
            rx={face.rx}
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.5"
          />
          <g transform={`translate(0 ${glyphOffsetY})`}>
            <rect
              x={MASTER_DIE.x}
              y={MASTER_DIE.y}
              width={MASTER_DIE.width}
              height={MASTER_DIE.height}
              rx={MASTER_DIE.rx}
              fill="#DC2626"
            />
            {MASTER_PIPS.map((p, i) => (
              <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill="#FFFFFF" />
            ))}
            <polygon
              points={MASTER_BOLT_POINTS}
              fill="#F59E0B"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </g>
        </>
      )}

      {(variant === 'symbol-red' || variant === 'symbol-white') && (
        <>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
              <rect x="0" y="0" width="64" height="64" fill="#FFFFFF" />
              <polygon
                points={MASTER_BOLT_POINTS}
                fill="#000000"
                stroke="#000000"
                strokeWidth="5"
                strokeLinejoin="round"
              />
            </mask>
          </defs>
          <path
            d={MASTER_DIE_PATH}
            fillRule="evenodd"
            clipRule="evenodd"
            fill={variant === 'symbol-red' ? '#DC2626' : '#FFFFFF'}
            mask={`url(#${maskId})`}
          />
          <polygon
            points={MASTER_BOLT_POINTS}
            fill={variant === 'symbol-red' ? '#DC2626' : '#FFFFFF'}
          />
        </>
      )}
    </svg>
  );
}
