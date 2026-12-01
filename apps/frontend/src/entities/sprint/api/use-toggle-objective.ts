import { useQueryClient } from '@tanstack/react-query'

import { $api, sprintQueries, type SprintObjective } from '@/shared/api'

export const useToggleObjective = (projectId: string, onError: (error: unknown) => void) => {
  const queryClient = useQueryClient()
  const { mutate } = $api.useMutation(
    'patch',
    '/api/projects/{project_id}/sprints/{sprint_id}/objectives/{objective_id}',
    {
      onSuccess: ({ sprint_id: sprintId }) =>
        Promise.all([
          queryClient.invalidateQueries(sprintQueries.list(projectId)),
          queryClient.invalidateQueries(sprintQueries.detail(projectId, sprintId)),
        ]),
      onError,
    },
  )

  return ({ id, sprint_id, done }: SprintObjective): void =>
    mutate({
      params: { path: { project_id: projectId, sprint_id, objective_id: id } },
      body: { done: !done },
    })
}
