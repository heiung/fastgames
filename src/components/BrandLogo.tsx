export type BrandLogoVariant = 'primary' | 'inverted' | 'symbol-red' | 'symbol-white';

interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: number;
  className?: string;
  title?: string;
}

const FAST_CUBE_PATH =
  'M32 11 L48.5 20.5 L32 30 L15.5 20.5 Z M32 17.7 A2.8 2.8 0 1 0 32 23.3 A2.8 2.8 0 1 0 32 17.7 Z M13.8 23.5 L30.3 33 L30.3 52 L13.8 42.5 Z M19.2 30.4 A2.4 2.4 0 1 0 19.2 35.2 A2.4 2.4 0 1 0 19.2 30.4 Z M24.9 40.3 A2.4 2.4 0 1 0 24.9 45.1 A2.4 2.4 0 1 0 24.9 40.3 Z M33.7 33 L50.2 23.5 L50.2 42.5 L33.7 52 Z M38.2 34.0 L46.6 34.55 L38.2 44.8 Z';

/**
 * Pure geometric symbol-only brand mark for Fast Games.
 * Zero text elements, zero gradients, strictly flat #DC2626 and #FFFFFF.
 */
export function BrandLogo({
  variant = 'primary',
  size = 40,
  className = '',
  title = 'Fast Games Symbol Mark',
}: BrandLogoProps) {
  const hasBadge = variant === 'primary' || variant === 'inverted';
  const badgeFill = variant === 'primary' ? '#DC2626' : '#FFFFFF';
  const markFill =
    variant === 'primary' || variant === 'symbol-white' ? '#FFFFFF' : '#DC2626';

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
      {hasBadge && <rect x="4" y="4" width="56" height="56" rx="14" fill={badgeFill} />}
      <path
        fill={markFill}
        fillRule="evenodd"
        clipRule="evenodd"
        d={FAST_CUBE_PATH}
      />
    </svg>
  );
}
