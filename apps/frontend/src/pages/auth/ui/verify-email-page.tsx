import { Link, getRouteApi } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import { $api, errorMessage } from '@/shared/api'

import { useStartSession } from '../api/use-start-session'
import { AuthCard } from './auth-card'

const route = getRouteApi('/verify-email')

type Status = 'pending' | 'success' | 'error'

export const VerifyEmailPage = () => {
  const { token } = route.useSearch()
  const startSession = useStartSession()
  const verify = $api.useMutation('post', '/api/auth/verify-email')
  const started = useRef(false)
  const [status, setStatus] = useState<Status>(token ? 'pending' : 'error')
  const [message, setMessage] = useState(
    token ? 'Confirming your email…' : 'Verification link is missing a token.',
  )

  useEffect(() => {
    let cancelled = false

    if (token && !started.current) {
      started.current = true
      void (async () => {
        try {
          const session = await verify.mutateAsync({ body: { token } })
          if (cancelled) return
          setStatus('success')
          setMessage('Email confirmed. Signing you in…')
          await startSession(session)
        } catch (error: unknown) {
          if (cancelled) return
          setStatus('error')
          setMessage(errorMessage(error, 'Verification failed'))
        }
      })()
    }

    return () => {
      cancelled = true
    }
  }, [startSession, token, verify])

  return (
    <AuthCard title="Verify email">
      <p role={status === 'error' ? 'alert' : undefined} className="text-sm text-muted-foreground">
        {message}
      </p>
      {status === 'error' && (
        <p className="mt-4 text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">
            Back to sign in
          </Link>
        </p>
      )}
    </AuthCard>
  )
}
