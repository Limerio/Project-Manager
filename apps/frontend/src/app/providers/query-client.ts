import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/shared/api'

const MAX_RETRIES = 2

const shouldRetry = (failures: number, error: unknown): boolean =>
  failures < MAX_RETRIES && !(error instanceof ApiError && error.status < 500)

export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 2000, retry: shouldRetry },
    },
  })
