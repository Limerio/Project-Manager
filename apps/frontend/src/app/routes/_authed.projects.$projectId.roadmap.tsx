import { createFileRoute } from '@tanstack/react-router'

import { RoadmapPage } from '@/pages/roadmap'
import { projectQueries, sprintQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/roadmap')({
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(projectQueries.board(projectId)),
      queryClient.ensureQueryData(projectQueries.roadmap(projectId)),
      queryClient.ensureQueryData(sprintQueries.list(projectId)),
    ]),
  component: RoadmapPage,
})
