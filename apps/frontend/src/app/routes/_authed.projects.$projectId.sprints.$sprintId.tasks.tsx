import { createFileRoute } from '@tanstack/react-router'

import { SprintTasksPage } from '@/pages/sprint-tasks'
import { projectQueries, sprintQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/sprints/$sprintId/tasks')({
  loader: ({ context: { queryClient }, params: { projectId, sprintId } }) =>
    Promise.all([
      queryClient.ensureQueryData(sprintQueries.detail(projectId, sprintId)),
      queryClient.ensureQueryData(projectQueries.board(projectId)),
      queryClient.ensureQueryData(projectQueries.commitCounts(projectId)),
    ]),
  component: SprintTasksPage,
})
