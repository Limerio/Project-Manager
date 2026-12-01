import { createFileRoute } from '@tanstack/react-router'

import { ProjectsPage } from '@/pages/projects'
import { projectQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/')({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(projectQueries.list()),
  component: ProjectsPage,
})
