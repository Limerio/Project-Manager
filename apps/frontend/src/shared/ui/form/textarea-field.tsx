import type { ComponentProps } from 'react'

import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Textarea } from '@/shared/ui/textarea'

import { fieldErrorText } from './field-error-text'
import { useFieldContext } from './form-context'

interface Props extends Omit<ComponentProps<typeof Textarea>, 'value' | 'onChange' | 'onBlur'> {
  label?: string
}

export const TextareaField = ({ label, ...props }: Props) => {
  const field = useFieldContext<string>()
  const error = fieldErrorText(field.state.meta)
  const textarea = (
    <Textarea
      id={field.name}
      aria-label={label === undefined ? props.placeholder : undefined}
      aria-invalid={error !== null}
      {...props}
      value={field.state.value}
      onChange={(event) => field.handleChange(event.target.value)}
      onBlur={field.handleBlur}
    />
  )

  if (label === undefined) return textarea
  return (
    <Field>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      {textarea}
      <FieldError>{error}</FieldError>
    </Field>
  )
}
