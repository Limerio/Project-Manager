import type { Task } from '@/shared/api'
import { byPosition, isSamePosition, positionAt } from '@/shared/lib/ordering'

export interface TaskMove {
  columnId: string
  position: number
}

export interface DropTarget {
  columnId: string
  index: number
}

const COLUMN_PREFIX = 'column:'

export const columnDropId = (columnId: string): string => `${COLUMN_PREFIX}${columnId}`

const columnIdOf = (overId: string, tasks: readonly Task[]): string | null => {
  if (overId.startsWith(COLUMN_PREFIX)) return overId.slice(COLUMN_PREFIX.length)
  return tasks.find(({ id }) => id === overId)?.column_id ?? null
}

const orderedColumn = (tasks: readonly Task[], columnId: string): Task[] =>
  tasks.filter((task) => task.column_id === columnId).toSorted(byPosition)

export const resolveDropTarget = (
  tasks: readonly Task[],
  activeId: string,
  overId: string,
): DropTarget | null => {
  if (activeId === overId) return null
  const columnId = columnIdOf(overId, tasks)
  if (columnId === null) return null

  const siblings = orderedColumn(tasks, columnId).filter(({ id }) => id !== activeId)
  if (overId.startsWith(COLUMN_PREFIX)) return { columnId, index: siblings.length }

  const index = siblings.findIndex(({ id }) => id === overId)
  return index < 0 ? null : { columnId, index }
}

export const applyMove = (tasks: readonly Task[], taskId: string, move: TaskMove): Task[] =>
  tasks.map((task) =>
    task.id === taskId ? { ...task, column_id: move.columnId, position: move.position } : task,
  )

export const moveFromTarget = (
  original: Task,
  tasks: readonly Task[],
  target: DropTarget,
): TaskMove | null => {
  const others = orderedColumn(tasks, target.columnId).filter(({ id }) => id !== original.id)
  const position = positionAt(others, target.index)
  if (original.column_id === target.columnId && isSamePosition(original.position, position)) {
    return null
  }
  return { columnId: target.columnId, position }
}
