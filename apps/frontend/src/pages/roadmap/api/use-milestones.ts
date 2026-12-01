import { useQueryClient } from '@tanstack/react-query'

import { $api, projectQueries, type RoadmapItem } from '@/shared/api'

import type { MilestoneMove } from '../model/milestone-drop'

export const useMilestones = (projectId: string, onError: (error: unknown) => void) => {
  const queryClient = useQueryClient()
  const { queryKey } = projectQueries.roadmap(projectId)
  const refresh = () => queryClient.invalidateQueries({ queryKey })
  const create = $api.useMutation('post', '/api/projects/{project_id}/roadmap', {
    onSuccess: refresh,
  })
  const update = $api.useMutation('patch', '/api/projects/{project_id}/roadmap/{item_id}', {
    onSuccess: refresh,
  })
  const remove = $api.useMutation('delete', '/api/projects/{project_id}/roadmap/{item_id}', {
    onSuccess: refresh,
  })

  const move = async (itemId: string, body: MilestoneMove): Promise<void> => {
    await queryClient.cancelQueries({ queryKey })
    const previous = queryClient.getQueryData<RoadmapItem[]>(queryKey)
    queryClient.setQueryData<RoadmapItem[]>(queryKey, (items) =>
      items?.map((item) => (item.id === itemId ? { ...item, ...body } : item)),
    )
    try {
      await update.mutateAsync({
        params: { path: { project_id: projectId, item_id: itemId } },
        body,
      })
    } catch (error) {
      queryClient.setQueryData(queryKey, previous)
      onError(error)
    }
  }

  return { create, update, remove, move }
}
