import * as React from 'react';
import { cn } from './utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'solid'
    | 'tint'
    | 'outline'
    | 'dark'
    | 'emerald'
    | 'gold'
    | 'sky'
    | 'purple'
    | 'danger';
}

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default: 'bg-[#F5F5F5] text-[#171717] border-[#E5E5E5]',
    solid: 'bg-[#DC2626] text-white border-[#DC2626]',
    tint: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    outline: 'bg-white text-[#DC2626] border-[#DC2626]',
    dark: 'bg-[#171717] text-white border-[#171717]',
    // Legacy variant keys mapped strictly to flat Red & White tokens
    emerald: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    gold: 'bg-[#DC2626] text-white border-[#DC2626]',
    sky: 'bg-white text-[#DC2626] border-[#DC2626]',
    purple: 'bg-[#171717] text-white border-[#171717]',
    danger: 'bg-[#991B1B] text-white border-[#991B1B]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5',
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
