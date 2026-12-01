import createFetchClient, { type Middleware } from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import { z } from 'zod'

import { getToken } from '@/shared/auth'

import { ApiError } from './api-error'
import type { ErrorResponse, paths } from './generated/schema'

const errorSchema: z.ZodType<ErrorResponse> = z.object({ error: z.string() })

const authenticate: Middleware = {
  onRequest: ({ request }) => {
    const token = getToken()
    if (token !== null) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
}

const rejectErrors: Middleware = {
  onResponse: async ({ response }) => {
    if (response.ok) return
    const { data } = errorSchema.safeParse(await response.json().catch(() => null))
    throw new ApiError(response.status, data?.error ?? response.statusText)
  },
}

const serializeBody = (body: unknown): string | FormData => {
  const entries = Object.entries(body ?? {})
  if (!entries.some(([, value]) => value instanceof Blob)) return JSON.stringify(body)
  const form = new FormData()
  for (const [name, value] of entries) {
    if (value instanceof Blob) form.append(name, value)
    else if (value !== null && value !== undefined) form.append(name, String(value))
  }
  return form
}

const fetchClient = createFetchClient<paths>({ bodySerializer: serializeBody })
fetchClient.use(authenticate, rejectErrors)

export const $api = createQueryClient(fetchClient)
