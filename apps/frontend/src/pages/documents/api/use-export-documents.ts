import { useMutation, useQueryClient } from '@tanstack/react-query'

import { documentQueries } from '@/shared/api'

const downloadBlob = (blob: Blob, name: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const useExportDocuments = (projectId: string, onError: (error: unknown) => void) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => queryClient.fetchQuery(documentQueries.archive(projectId)),
    onSuccess: (archive) => downloadBlob(archive, 'documents.zip'),
    onError,
  })
}
