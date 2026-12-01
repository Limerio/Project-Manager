import { createFileRoute, redirect } from '@tanstack/react-router'

import { getToken } from '@/shared/auth'

export const Route = createFileRoute('/_guest')({
  beforeLoad: () => {
    if (getToken() !== null) throw redirect({ to: '/' })
  },
})
