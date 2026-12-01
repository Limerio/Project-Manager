import type { ComponentProps } from 'react'

import { Field, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { fieldErrorText } from './field-error-text'
import { useFieldContext } from './form-context'

interface Props extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'onBlur'> {
  label?: string
  fieldClassName?: string
}

export const TextField = ({ label, fieldClassName, ...props }: Props) => {
  const field = useFieldContext<string>()
  const error = fieldErrorText(field.state.meta)
  const input = (
    <Input
      id={field.name}
      aria-label={label === undefined ? props.placeholder : undefined}
      aria-invalid={error !== null}
      {...props}
      value={field.state.value}
      onChange={(event) => field.handleChange(event.target.value)}
      onBlur={field.handleBlur}
    />
  )

  if (label === undefined) return input
  return (
    <Field className={fieldClassName}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      {input}
      <FieldError>{error}</FieldError>
    </Field>
  )
}
