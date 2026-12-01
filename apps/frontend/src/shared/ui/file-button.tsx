import { cn } from 'cn'
import type { ComponentProps, ReactNode } from 'react'

interface Props extends Omit<ComponentProps<'label'>, 'onSelect'> {
  children: ReactNode
  accept?: string
  disabled?: boolean
  label: string
  onSelect: (file: File) => void
}

export const FileButton = ({
  children,
  accept,
  className,
  disabled,
  label,
  onSelect,
  ...props
}: Props) => (
  <label
    {...props}
    aria-label={label}
    className={cn(
      'inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-dashed border-border px-[0.65rem] py-[0.4rem] font-semibold text-muted-foreground transition-[color,background-color,border-color,transform] duration-[160ms] ease-[var(--ease-out)] select-none focus-within:border-ring hover:bg-secondary active:scale-[0.97] has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:active:scale-100 motion-reduce:transition-colors motion-reduce:duration-100 motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
      className,
    )}
  >
    {children}
    <input
      type="file"
      className="sr-only"
      accept={accept}
      disabled={disabled}
      onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) onSelect(file)
      }}
    />
  </label>
)
