import { cn } from 'cn'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  accept?: string
  disabled?: boolean
  className?: string
  onSelect: (file: File) => void
}

export const FileButton = ({ children, accept, disabled, className, onSelect }: Props) => (
  <label
    className={cn(
      'inline-flex cursor-pointer items-center rounded-md border border-dashed border-border px-[0.65rem] py-[0.4rem] font-semibold text-muted-foreground transition-colors focus-within:border-ring hover:bg-secondary has-disabled:cursor-not-allowed has-disabled:opacity-50',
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
