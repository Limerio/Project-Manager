import { cn } from 'cn'
import type { ComponentProps } from 'react'

const Field = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    data-slot="field"
    className={cn(
      'grid min-w-0 gap-[0.35rem] text-[0.88rem] font-semibold text-muted-foreground',
      className,
    )}
    {...props}
  />
)

const FieldLabel = ({ className, htmlFor, ...props }: ComponentProps<'label'>) => (
  <label
    data-slot="field-label"
    htmlFor={htmlFor}
    className={cn('w-fit select-none', className)}
    {...props}
  />
)

const FieldError = ({ className, children, ...props }: ComponentProps<'div'>) =>
  children ? (
    <div
      role="alert"
      data-slot="field-error"
      className={cn('text-[0.8rem] font-normal text-destructive', className)}
      {...props}
    >
      {children}
    </div>
  ) : null

export { Field, FieldError, FieldLabel }
