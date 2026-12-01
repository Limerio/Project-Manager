import { createFileRoute } from '@tanstack/react-router'

import { SprintsPage } from '@/pages/sprints'
import { projectQueries, sprintQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/sprints/')({
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(sprintQueries.list(projectId)),
      queryClient.ensureQueryData(projectQueries.board(projectId)),
    ]),
  component: SprintsPage,
})
