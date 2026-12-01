import type { Task } from '@/shared/api'

export interface BoardFilter {
  feature: string
  assignee: string
}

export const NO_FILTER: BoardFilter = { feature: 'all', assignee: 'all' }

const matches = (filter: string, ids: readonly string[]): boolean => {
  if (filter === 'all') return true
  return filter === 'none' ? ids.length === 0 : ids.includes(filter)
}

export const filterTasks = (
  tasks: readonly Task[],
  sprintId: string,
  { feature, assignee }: BoardFilter,
): Task[] =>
  tasks.filter(
    (task) =>
      task.sprint_id === sprintId &&
      matches(feature, task.feature_ids) &&
      matches(assignee, task.assignee_id === null ? [] : [task.assignee_id]),
  )
