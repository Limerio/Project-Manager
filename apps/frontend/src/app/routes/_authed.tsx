import { createFileRoute, redirect } from '@tanstack/react-router'

import { accountQueries, ApiError } from '@/shared/api'
import { clearToken, getToken } from '@/shared/auth'

const UNAUTHORIZED = 401

export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ context: { queryClient } }) => {
    if (getToken() === null) throw redirect({ to: '/login' })
    try {
      await queryClient.ensureQueryData(accountQueries.currentUser())
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== UNAUTHORIZED) throw error
      clearToken()
      throw redirect({ to: '/login' })
    }
  },
})
