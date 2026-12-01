import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { VerifyEmailPage } from '@/pages/auth'

const searchSchema = z.object({
  token: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/verify-email')({
  validateSearch: searchSchema,
  component: VerifyEmailPage,
})
