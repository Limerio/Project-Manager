import { cn } from 'cn'
import type { ComponentProps } from 'react'

export const Panel = ({ className, ...props }: ComponentProps<'section'>) => (
  <section
    className={cn(
      'grid min-w-0 gap-[0.9rem] rounded-md border border-border bg-card p-4',
      className,
    )}
    {...props}
  />
)
