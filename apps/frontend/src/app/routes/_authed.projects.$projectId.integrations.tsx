import { createFileRoute } from '@tanstack/react-router'

import { IntegrationsPage } from '@/pages/integrations'
import { accountQueries, projectQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/integrations')({
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(accountQueries.currentUser()),
      queryClient.ensureQueryData(projectQueries.members(projectId)),
      queryClient.ensureQueryData(projectQueries.integrations(projectId)),
    ]),
  component: IntegrationsPage,
})
