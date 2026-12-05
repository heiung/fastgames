import * as React from 'react';
import { cn } from './utils';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'w-full min-h-[44px] rounded-xl bg-[#FAFAFA] border border-[#D4D4D8] px-3.5 py-2 text-sm text-[#171717] placeholder:text-[#737373] transition-colors focus:bg-white focus:border-[#DC2626] focus:outline-none',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';
