import type { Task } from '@/shared/api'

const MAX_RESULTS = 8

export const searchTasks = (tasks: readonly Task[], search: string): Task[] => {
  const query = search.trim().toLowerCase()
  if (query === '') return []
  return tasks
    .filter(
      ({ title, task_number }) =>
        title.toLowerCase().includes(query) || `task-${task_number}`.includes(query),
    )
    .toSorted((a, b) => a.task_number - b.task_number)
    .slice(0, MAX_RESULTS)
}
