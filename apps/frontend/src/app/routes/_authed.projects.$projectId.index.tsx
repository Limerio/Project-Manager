import { createFileRoute } from '@tanstack/react-router'

import { BoardPage } from '@/pages/board'
import { projectQueries, sprintQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/')({
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(projectQueries.board(projectId)),
      queryClient.ensureQueryData(sprintQueries.list(projectId)),
      queryClient.ensureQueryData(projectQueries.commitCounts(projectId)),
    ]),
  component: BoardPage,
})
