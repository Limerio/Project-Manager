import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from 'cn'
import * as React from 'react'

const Input = ({ className, type, ...props }: React.ComponentProps<'input'>) => (
  <InputPrimitive
    type={type}
    data-slot="input"
    className={cn(
      'w-full min-w-0 rounded-md border border-input bg-background px-[0.7rem] py-[0.55rem] text-inherit transition-colors duration-100 outline-none placeholder:text-muted-foreground/80 focus-visible:border-ring disabled:cursor-not-allowed disabled:opacity-70 aria-invalid:border-destructive',
      className,
    )}
    {...props}
  />
)

export { Input }
