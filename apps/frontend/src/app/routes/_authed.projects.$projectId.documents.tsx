import { createFileRoute } from '@tanstack/react-router'

import { DocumentsPage } from '@/pages/documents'
import { documentQueries } from '@/shared/api'

export const Route = createFileRoute('/_authed/projects/$projectId/documents')({
  loader: ({ context: { queryClient }, params: { projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(documentQueries.folders(projectId)),
      queryClient.ensureQueryData(documentQueries.inFolder(projectId, null)),
    ]),
  component: DocumentsPage,
})
