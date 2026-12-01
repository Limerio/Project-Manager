import type { ComponentProps } from 'react'

import { useFormContext } from './form-context'

export const FormElement = (props: ComponentProps<'form'>) => {
  const form = useFormContext()
  return (
    <form
      noValidate
      {...props}
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
    />
  )
}
