import { Link } from '@tanstack/react-router'
import { z } from 'zod'

import { $api, errorMessage } from '@/shared/api'
import { useAppForm } from '@/shared/ui/form'

import { useStartSession } from '../api/use-start-session'
import { AuthCard } from './auth-card'

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.email('Enter a valid email'),
  password: z.string().min(6, 'Use at least 6 characters'),
})

export const RegisterPage = () => {
  const startSession = useStartSession()
  const register = $api.useMutation('post', '/api/auth/register', { onSuccess: startSession })
  const form = useAppForm({
    defaultValues: { name: '', email: '', password: '' },
    validators: { onSubmit: registerSchema },
    onSubmit: async ({ value }) => {
      await register.mutateAsync({ body: value }).catch(() => undefined)
    },
  })

  return (
    <AuthCard title="Create account">
      <form.AppForm>
        <form.FormElement className="grid gap-[0.85rem]">
          {register.isError && (
            <p role="alert" className="text-destructive">
              {errorMessage(register.error, 'Register failed')}
            </p>
          )}
          <form.AppField name="name">
            {(field) => <field.TextField label="Name" autoComplete="name" />}
          </form.AppField>
          <form.AppField name="email">
            {(field) => <field.TextField label="Email" type="email" autoComplete="email" />}
          </form.AppField>
          <form.AppField name="password">
            {(field) => (
              <field.TextField label="Password" type="password" autoComplete="new-password" />
            )}
          </form.AppField>
          <form.SubmitButton pendingLabel="Creating…">Create account</form.SubmitButton>
          <p className="my-4 text-muted-foreground">
            Have an account?{' '}
            <Link to="/login" className="text-brand hover:underline">
              Sign in
            </Link>
          </p>
        </form.FormElement>
      </form.AppForm>
    </AuthCard>
  )
}
