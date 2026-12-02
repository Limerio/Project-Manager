import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { IntegrationsPage } from '@/pages/integrations'
import { accountQueries, projectQueries } from '@/shared/api'

const searchSchema = z.object({
  discord: z.enum(['connected', 'error']).optional().catch(undefined),
  message: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/_authed/projects/$projectId/integrations')({
  validateSearch: searchSchema,
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(accountQueries.currentUser()),
      queryClient.ensureQueryData(accountQueries.discord()),
      queryClient.ensureQueryData(projectQueries.members(projectId)),
      queryClient.ensureQueryData(projectQueries.integrations(projectId)),
    ]),
  component: IntegrationsPage,
})
