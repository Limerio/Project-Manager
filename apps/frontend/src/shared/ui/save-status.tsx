import { cn } from 'cn'

import type { SaveState } from '@/shared/lib/use-save-state'

const LABELS: Record<SaveState, string> = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved',
  error: 'Error',
}

const COLORS: Partial<Record<SaveState, string>> = {
  saved: 'text-brand',
  error: 'text-destructive',
}

interface Props {
  state: SaveState
  className?: string
}

export const SaveStatus = ({ state, className }: Props) => (
  <output
    className={cn(
      'min-w-14 text-right text-[0.72rem] font-semibold text-muted-foreground',
      COLORS[state],
      className,
    )}
  >
    {LABELS[state]}
  </output>
)
