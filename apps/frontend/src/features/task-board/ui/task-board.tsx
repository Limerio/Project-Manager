import {
  closestCorners,
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useMemo, useState } from 'react'

import type { ProjectBoard, Task } from '@/shared/api'
import { byPosition } from '@/shared/lib/ordering'

import { resolveDrop, type TaskMove } from '../model/drop-target'
import { BoardColumn } from './board-column'
import { TaskCard } from './task-card'
import { TaskNumber } from './task-number'

const detectCollisions: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args)
  return pointerHits.length > 0 ? pointerHits : closestCorners(args)
}

const ACTIVATION = { activationConstraint: { distance: 6 } }

interface Props {
  board: ProjectBoard
  tasks: readonly Task[]
  commitCounts: ReadonlyMap<string, number>
  onMove?: (taskId: string, move: TaskMove) => void
  onOpenTask: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  onAddTask?: (columnId: string) => void
}

export const TaskBoard = ({
  board,
  tasks,
  commitCounts,
  onMove,
  onOpenTask,
  onDeleteTask,
  onAddTask,
}: Props) => {
  const sensors = useSensors(useSensor(PointerSensor, ACTIVATION))
  const [activeId, setActiveId] = useState<string | null>(null)
  const activeTask = tasks.find(({ id }) => id === activeId)

  const columns = useMemo(() => board.columns.toSorted(byPosition), [board.columns])
  const byColumn = useMemo(
    () => Map.groupBy(tasks.toSorted(byPosition), (task) => task.column_id),
    [tasks],
  )
  const featuresById = useMemo(
    () => new Map(board.features.map((feature) => [feature.id, feature])),
    [board.features],
  )
  const membersById = useMemo(
    () => new Map(board.members.map((member) => [member.user_id, member])),
    [board.members],
  )

  const endDrag = ({ active, over }: DragEndEvent) => {
    setActiveId(null)
    const task = tasks.find(({ id }) => id === active.id)
    if (task === undefined) return
    const move = resolveDrop(task, over, tasks, byColumn)
    if (move !== null) onMove?.(task.id, move)
  }

  const renderTask = (task: Task) => (
    <TaskCard
      key={task.id}
      task={task}
      features={task.feature_ids.flatMap((id) => featuresById.get(id) ?? [])}
      assignee={task.assignee_id === null ? undefined : membersById.get(task.assignee_id)}
      commitCount={commitCounts.get(task.id) ?? 0}
      onOpen={() => onOpenTask(task)}
      onDelete={onDeleteTask && (() => onDeleteTask(task))}
    />
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollisions}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={endDrag}
    >
      <div className="flex w-full flex-1 items-stretch gap-[0.9rem] overflow-x-auto px-6 pt-4 pb-7">
        {columns.map((column) => (
          <BoardColumn
            key={column.id}
            column={column}
            tasks={byColumn.get(column.id) ?? []}
            renderTask={renderTask}
            onAddTask={onAddTask && (() => onAddTask(column.id))}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask && (
          <article className="grid cursor-grabbing gap-[0.35rem] rounded-md border border-border bg-secondary p-[0.7rem] opacity-95 shadow-panel select-none">
            <TaskNumber task={activeTask} />
            <h3 className="text-[0.95rem] font-[650] tracking-[-0.015em]">{activeTask.title}</h3>
          </article>
        )}
      </DragOverlay>
    </DndContext>
  )
}
