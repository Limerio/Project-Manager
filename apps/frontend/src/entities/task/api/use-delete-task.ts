import { useQueryClient } from '@tanstack/react-query'

import { $api } from '@/shared/api'

import { removeTask } from '../model/board-cache'

export const useDeleteTask = (projectId: string) => {
  const queryClient = useQueryClient()
  const { mutateAsync } = $api.useMutation('delete', '/api/projects/{project_id}/tasks/{task_id}')

  return async (taskId: string): Promise<void> => {
    await mutateAsync({ params: { path: { project_id: projectId, task_id: taskId } } })
    removeTask(queryClient, projectId, taskId)
  }
}
