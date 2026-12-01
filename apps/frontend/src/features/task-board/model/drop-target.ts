import type { Over } from '@dnd-kit/core'

import type { Task } from '@/shared/api'
import { isSamePosition, positionAt } from '@/shared/lib/ordering'

export interface TaskMove {
  columnId: string
  position: number
}

const COLUMN_PREFIX = 'column:'

export const columnDropId = (columnId: string): string => `${COLUMN_PREFIX}${columnId}`

const targetOf = (
  overId: string,
  tasks: readonly Task[],
  byColumn: ReadonlyMap<string, readonly Task[]>,
): { columnId: string; index: number } | null => {
  if (overId.startsWith(COLUMN_PREFIX)) {
    const columnId = overId.slice(COLUMN_PREFIX.length)
    return { columnId, index: byColumn.get(columnId)?.length ?? 0 }
  }
  const overTask = tasks.find(({ id }) => id === overId)
  if (overTask === undefined) return null
  const column = byColumn.get(overTask.column_id) ?? []
  return { columnId: overTask.column_id, index: column.indexOf(overTask) }
}

export const resolveDrop = (
  task: Task,
  over: Over | null,
  tasks: readonly Task[],
  byColumn: ReadonlyMap<string, readonly Task[]>,
): TaskMove | null => {
  if (over === null) return null
  const target = targetOf(String(over.id), tasks, byColumn)
  if (target === null) return null
  const others = (byColumn.get(target.columnId) ?? []).filter(({ id }) => id !== task.id)
  const position = positionAt(others, target.index)
  const isUnchanged = task.column_id === target.columnId && isSamePosition(task.position, position)
  return isUnchanged ? null : { columnId: target.columnId, position }
}
