import { useQueryClient } from '@tanstack/react-query'

import { $api, type Task, type UpdateTaskRequest } from '@/shared/api'

import { upsertTask } from '../model/board-cache'

export const useUpdateTask = (projectId: string) => {
  const queryClient = useQueryClient()
  const { mutateAsync } = $api.useMutation('patch', '/api/projects/{project_id}/tasks/{task_id}')

  return async (taskId: string, body: UpdateTaskRequest): Promise<Task> => {
    const task = await mutateAsync({
      params: { path: { project_id: projectId, task_id: taskId } },
      body,
    })
    upsertTask(queryClient, projectId, task)
    return task
  }
}
