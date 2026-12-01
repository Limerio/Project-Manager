import { useQueryClient } from '@tanstack/react-query'

import { $api, documentQueries, type Document } from '@/shared/api'

const DOCUMENTS = ['get', '/api/projects/{project_id}/documents'] as const

export const useDocumentMutations = () => {
  const queryClient = useQueryClient()
  const refresh = { onSuccess: () => queryClient.invalidateQueries({ queryKey: DOCUMENTS }) }

  return {
    create: $api.useMutation('post', '/api/projects/{project_id}/documents/text', refresh),
    upload: $api.useMutation('post', '/api/projects/{project_id}/documents', refresh),
    update: $api.useMutation('patch', '/api/projects/{project_id}/documents/{doc_id}', {
      onSuccess: (document) => {
        queryClient.setQueriesData<Document[]>({ queryKey: DOCUMENTS }, (documents) =>
          documents?.map((current) => (current.id === document.id ? document : current)),
        )
        return refresh.onSuccess()
      },
    }),
    togglePin: $api.useMutation(
      'patch',
      '/api/projects/{project_id}/documents/{doc_id}/pin',
      refresh,
    ),
    remove: $api.useMutation('delete', '/api/projects/{project_id}/documents/{doc_id}', refresh),
  }
}

export const useFolderMutations = (projectId: string) => {
  const queryClient = useQueryClient()
  const refresh = {
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries(documentQueries.folders(projectId)),
        queryClient.invalidateQueries({ queryKey: DOCUMENTS }),
      ]),
  }

  return {
    create: $api.useMutation('post', '/api/projects/{project_id}/folders', refresh),
    update: $api.useMutation('patch', '/api/projects/{project_id}/folders/{folder_id}', refresh),
    remove: $api.useMutation('delete', '/api/projects/{project_id}/folders/{folder_id}', refresh),
  }
}

export const useAttachmentMutations = (projectId: string, documentId: string) => {
  const queryClient = useQueryClient()
  const refresh = {
    onSuccess: () =>
      queryClient.invalidateQueries(documentQueries.attachments(projectId, documentId)),
  }

  return {
    upload: $api.useMutation(
      'post',
      '/api/projects/{project_id}/documents/{doc_id}/attachments',
      refresh,
    ),
    remove: $api.useMutation(
      'delete',
      '/api/projects/{project_id}/documents/{doc_id}/attachments/{attachment_id}',
      refresh,
    ),
  }
}
