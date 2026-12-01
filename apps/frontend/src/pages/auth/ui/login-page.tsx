import { Link } from '@tanstack/react-router'
import { z } from 'zod'

import { $api, errorMessage } from '@/shared/api'
import { useAppForm } from '@/shared/ui/form'

import { useStartSession } from '../api/use-start-session'
import { AuthCard } from './auth-card'

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})

export const LoginPage = () => {
  const startSession = useStartSession()
  const login = $api.useMutation('post', '/api/auth/login', { onSuccess: startSession })
  const form = useAppForm({
    defaultValues: { email: '', password: '' },
    validators: { onSubmit: loginSchema },
    onSubmit: async ({ value }) => {
      await login.mutateAsync({ body: value }).catch(() => undefined)
    },
  })

  return (
    <AuthCard title="Sign in">
      <form.AppForm>
        <form.FormElement className="grid gap-[0.85rem]">
          <p className="my-4 text-muted-foreground">Access your projects and boards.</p>
          {login.isError && (
            <p role="alert" className="text-destructive">
              {errorMessage(login.error, 'Login failed')}
            </p>
          )}
          <form.AppField name="email">
            {(field) => <field.TextField label="Email" type="email" autoComplete="email" />}
          </form.AppField>
          <form.AppField name="password">
            {(field) => (
              <field.TextField label="Password" type="password" autoComplete="current-password" />
            )}
          </form.AppField>
          <form.SubmitButton pendingLabel="Signing in…">Sign in</form.SubmitButton>
          <p className="my-4 text-muted-foreground">
            No account?{' '}
            <Link to="/register" className="text-brand hover:underline">
              Create one
            </Link>
          </p>
        </form.FormElement>
      </form.AppForm>
    </AuthCard>
  )
}
