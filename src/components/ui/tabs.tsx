import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from './utils';

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl bg-[#F5F5F5] p-1 border border-[#E5E5E5]',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#737373] transition-colors cursor-pointer data-[state=active]:bg-[#DC2626] data-[state=active]:text-white hover:text-[#171717]',
        className
      )}
      {...props}
    />
  );
}

export const TabsContent = TabsPrimitive.Content;
