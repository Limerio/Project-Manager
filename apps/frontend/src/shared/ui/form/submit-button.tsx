import type { ComponentProps } from 'react'

import { Button } from '@/shared/ui/button'

import { useFormContext } from './form-context'

interface Props extends ComponentProps<typeof Button> {
  pendingLabel?: string
}

export const SubmitButton = ({ children, pendingLabel, ...props }: Props) => {
  const form = useFormContext()
  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <Button type="submit" disabled={isSubmitting} {...props}>
          {isSubmitting ? (pendingLabel ?? children) : children}
        </Button>
      )}
    </form.Subscribe>
  )
}
