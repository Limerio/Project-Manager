import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'

import { accountQueries, type User } from '@/shared/api'
import { setToken } from '@/shared/auth'

export const useStartSession = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return async ({ token, user }: { token: string; user: User }): Promise<void> => {
    setToken(token)
    queryClient.setQueryData<User>(accountQueries.currentUser().queryKey, user)
    await navigate({ to: '/' })
  }
}
