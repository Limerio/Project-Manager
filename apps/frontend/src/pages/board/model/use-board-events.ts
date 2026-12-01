import { useQueryClient, type QueryClient } from '@tanstack/react-query'

import { removeTask, updateBoard, upsertTask } from '@/entities/task'
import { projectQueries, useProjectSocket, type ProjectEvent } from '@/shared/api'

interface BoardContext {
  queryClient: QueryClient
  projectId: string
}

type EventType = ProjectEvent['type']
type EventOf<Type extends EventType> = Extract<ProjectEvent, { type: Type }>
type EventHandlers = {
  [Type in EventType]?: (event: EventOf<Type>, context: BoardContext) => void
}

const upsertById = <T extends { id: string }>(items: readonly T[], item: T): T[] =>
  items.some(({ id }) => id === item.id)
    ? items.map((current) => (current.id === item.id ? item : current))
    : [...items, item]

const storeTask = (
  { task }: EventOf<'task.created' | 'task.updated' | 'task.moved'>,
  { queryClient, projectId }: BoardContext,
) => upsertTask(queryClient, projectId, task)

const storeFeature = (
  { feature }: EventOf<'feature.created' | 'feature.updated'>,
  { queryClient, projectId }: BoardContext,
) =>
  updateBoard(queryClient, projectId, (board) => ({
    ...board,
    features: upsertById(board.features, feature),
  }))

const refreshCommitCounts = (_event: ProjectEvent, { queryClient, projectId }: BoardContext) =>
  void queryClient.invalidateQueries(projectQueries.commitCounts(projectId))

const HANDLERS: EventHandlers = {
  'task.created': storeTask,
  'task.updated': storeTask,
  'task.moved': storeTask,
  'task.deleted': ({ task_id }, { queryClient, projectId }) =>
    removeTask(queryClient, projectId, task_id),
  'feature.created': storeFeature,
  'feature.updated': storeFeature,
  'feature.deleted': ({ feature_id }, { queryClient, projectId }) =>
    updateBoard(queryClient, projectId, (board) => ({
      ...board,
      features: board.features.filter(({ id }) => id !== feature_id),
      tasks: board.tasks.map((task) => ({
        ...task,
        feature_ids: task.feature_ids.filter((id) => id !== feature_id),
      })),
    })),
  'column.created': ({ column }, { queryClient, projectId }) =>
    updateBoard(queryClient, projectId, (board) => ({
      ...board,
      columns: upsertById(board.columns, column),
    })),
  'column.deleted': ({ column_id }, { queryClient, projectId }) =>
    updateBoard(queryClient, projectId, (board) => ({
      ...board,
      columns: board.columns.filter(({ id }) => id !== column_id),
    })),
  'commit.linked': refreshCommitCounts,
  'commits.synced': refreshCommitCounts,
}

const handleEvent = <Type extends EventType>(
  type: Type,
  event: EventOf<Type>,
  context: BoardContext,
) => HANDLERS[type]?.(event, context)

export const useBoardEvents = (projectId: string): void => {
  const queryClient = useQueryClient()
  useProjectSocket(projectId, (event) => handleEvent(event.type, event, { queryClient, projectId }))
}
