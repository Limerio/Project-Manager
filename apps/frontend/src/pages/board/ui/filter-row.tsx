import type { ReactNode } from 'react'

import { ToggleGroup } from '@/shared/ui/toggle-group'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  trailing?: ReactNode
}

export const FilterRow = ({ label, value, onChange, children, trailing }: Props) => (
  <div className="flex min-w-0 items-center gap-3">
    <span className="shrink-0 basis-18 text-[0.7rem] font-bold tracking-[0.08em] text-muted-foreground uppercase">
      {label}
    </span>
    <div className="inline-flex min-w-0 flex-wrap items-center rounded-md border border-border bg-[#0a0c0e] p-0.5">
      <ToggleGroup
        aria-label={`${label} filter`}
        value={[value]}
        onValueChange={([next]) => {
          if (next !== undefined) onChange(next)
        }}
      >
        {children}
      </ToggleGroup>
      {trailing}
    </div>
  </div>
)
