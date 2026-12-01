import { cn } from 'cn'

import { Field, FieldLabel } from '@/shared/ui/field'

import { COLORS } from '../model/milestone'

interface Props {
  value: string
  onChange: (color: string) => void
}

export const ColorField = ({ value, onChange }: Props) => (
  <Field>
    <FieldLabel>Color</FieldLabel>
    <div className="flex min-h-[2.4rem] items-center gap-[0.45rem]">
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={color}
          aria-pressed={color === value}
          className={cn(
            'size-[1.35rem] rounded-full border-2 border-transparent',
            color === value && 'border-foreground ring-2 ring-background',
          )}
          style={{ background: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  </Field>
)
