import * as React from 'react';
import { cn } from './utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'fg-btn-sheen bg-[#DC2626] text-white border-2 border-[#DC2626] hover:bg-[#B91C1C] hover:border-[#B91C1C] hover:-translate-y-[1px] hover:shadow-[0_6px_18px_-4px_rgba(220,38,38,0.45)] active:translate-y-0',
      accent:
        'bg-white text-[#DC2626] border-2 border-[#DC2626] font-bold hover:bg-[#FEF2F2] hover:-translate-y-[1px] hover:shadow-sm active:translate-y-0',
      secondary:
        'bg-[#F5F5F5] text-[#171717] border border-[#E5E5E5] hover:bg-[#EAEAEA]',
      outline:
        'bg-white text-[#171717] border border-[#D4D4D8] hover:border-[#171717] hover:bg-[#FAFAFA] hover:shadow-xs',
      ghost:
        'bg-transparent text-[#737373] hover:text-[#DC2626] hover:bg-[#FEF2F2]',
      destructive:
        'fg-btn-sheen bg-[#991B1B] text-white border-2 border-[#991B1B] hover:bg-[#7F1D1D] hover:border-[#7F1D1D] hover:-translate-y-[1px] active:translate-y-0',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[44px] px-3.5 py-2 text-xs rounded-xl',
      md: 'min-h-[44px] px-4 py-2 text-sm rounded-xl',
      lg: 'min-h-[48px] px-6 py-2.5 text-base rounded-xl',
      icon: 'h-11 w-11 p-0 rounded-xl',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 ease-out active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none select-none whitespace-nowrap',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
