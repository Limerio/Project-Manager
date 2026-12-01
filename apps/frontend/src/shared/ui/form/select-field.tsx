import { Field, FieldLabel } from '@/shared/ui/field'
import { OptionSelect, type SelectOption } from '@/shared/ui/option-select'

import { useFieldContext } from './form-context'

interface Props {
  label: string
  options: readonly SelectOption[]
}

export const SelectField = ({ label, options }: Props) => {
  const field = useFieldContext<string | null>()
  return (
    <Field>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <OptionSelect
        id={field.name}
        options={options}
        value={field.state.value}
        onValueChange={field.handleChange}
      />
    </Field>
  )
}
