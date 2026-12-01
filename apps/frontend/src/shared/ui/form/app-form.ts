import { createFormHook } from '@tanstack/react-form'

import { fieldContext, formContext } from './form-context'
import { FormElement } from './form-element'
import { SelectField } from './select-field'
import { SubmitButton } from './submit-button'
import { TextField } from './text-field'
import { TextareaField } from './textarea-field'

export const { useAppForm, withFieldGroup } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { SelectField, TextField, TextareaField },
  formComponents: { FormElement, SubmitButton },
})
