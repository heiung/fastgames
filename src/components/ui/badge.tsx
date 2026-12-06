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
    default: 'bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]',
    solid: 'bg-[#DC2626] text-white border-[#DC2626]',
    tint: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    outline: 'bg-white text-[#DC2626] border-[#DC2626]',
    dark: 'bg-[#0F172A] text-white border-[#0F172A]',
    emerald: 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
    gold: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    sky: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    purple: 'bg-[#F5F3FF] text-[#5B21B6] border-[#DDD6FE]',
    danger: 'bg-[#B91C1C] text-white border-[#B91C1C]',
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
