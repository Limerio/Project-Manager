import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router'
import { useEffect } from 'react'

import { errorMessage } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { PageMessage } from '@/shared/ui/page-message'

export const ErrorScreen = ({ error }: ErrorComponentProps) => {
  const router = useRouter()
  const { reset } = useQueryErrorResetBoundary()

  useEffect(() => reset(), [reset])

  return (
    <PageMessage>
      <p role="alert" className="mb-4 text-destructive">
        {errorMessage(error)}
      </p>
      <Button variant="outline" onClick={() => void router.invalidate()}>
        Try again
      </Button>
    </PageMessage>
  )
}
