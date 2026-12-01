import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

export interface SelectOption {
  value: string | null
  label: string
}

interface Props {
  options: readonly SelectOption[]
  value: string | null
  onValueChange: (value: string | null) => void
  id?: string
  size?: 'default' | 'sm'
  placeholder?: string
  'aria-label'?: string
}

export const OptionSelect = ({
  options,
  value,
  onValueChange,
  id,
  size,
  placeholder,
  'aria-label': ariaLabel,
}: Props) => (
  <Select items={options} value={value} onValueChange={onValueChange}>
    <SelectTrigger id={id} size={size} aria-label={ariaLabel}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value ?? ''} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
)
