import { Link, getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'

import { $api, errorMessage } from '@/shared/api'
import { Button } from '@/shared/ui/button'

import { useStartSession } from '../api/use-start-session'
import { AuthCard } from './auth-card'

const route = getRouteApi('/verify-email')

type Status = 'ready' | 'pending' | 'success' | 'error'

export const VerifyEmailPage = () => {
  const { token } = route.useSearch()
  const startSession = useStartSession()
  const verify = $api.useMutation('post', '/api/auth/verify-email')
  const [status, setStatus] = useState<Status>(token ? 'ready' : 'error')
  const [message, setMessage] = useState(
    token
      ? 'Click below to confirm this email address for your account.'
      : 'Verification link is missing a token.',
  )

  return (
    <AuthCard title="Verify email">
      <p role={status === 'error' ? 'alert' : undefined} className="text-sm text-muted-foreground">
        {message}
      </p>
      {status === 'ready' && token && (
        <Button
          className="mt-4"
          disabled={verify.isPending}
          onClick={() => {
            void (async () => {
              setStatus('pending')
              setMessage('Confirming your email…')
              try {
                const session = await verify.mutateAsync({ body: { token } })
                setStatus('success')
                setMessage('Email confirmed. Signing you in…')
                await startSession(session)
              } catch (error: unknown) {
                setStatus('error')
                setMessage(errorMessage(error, 'Verification failed'))
              }
            })()
          }}
        >
          Confirm email
        </Button>
      )}
      {status === 'error' && (
        <p className="mt-4 text-muted-foreground">
          Request a new link from{' '}
          <Link to="/login" className="text-brand hover:underline">
            sign in
          </Link>
          , then use the latest email.
        </p>
      )}
    </AuthCard>
  )
}
