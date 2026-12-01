import { cn } from 'cn'
import type { ComponentProps } from 'react'

import { buttonVariants } from '@/shared/ui/button-variants'

export const ButtonAnchor = ({ className, children, ...props }: ComponentProps<'a'>) => (
  <a className={cn(buttonVariants(), className)} {...props}>
    {children}
  </a>
)
