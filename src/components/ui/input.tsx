import * as React from 'react';
import { cn } from './utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full min-h-[44px] rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] px-3.5 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b] transition-colors focus:bg-white focus:border-[#DC2626] focus:outline-none',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';
