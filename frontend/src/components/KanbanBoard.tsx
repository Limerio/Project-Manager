import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMemo, useState } from 'react'
import type { BoardColumn, Feature, ProjectMember, Task } from '../api/types'

interface Props {
  columns: BoardColumn[]
  tasks: Task[]
  features: Feature[]
  members: ProjectMember[]
  commitCounts: Record<string, number>
  onMove: (taskId: string, columnId: string, position: number) => void
  onOpenTask: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  onAddTask?: (columnId: string) => void
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function TaskCard({
  task,
  taskFeatures,
  assignee,
  commitCount,
  onOpen,
  onDelete,
}: {
  task: Task
  taskFeatures: Feature[]
  assignee?: ProjectMember
  commitCount: number
  onOpen: () => void
  onDelete?: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id, data: { type: 'task', task } })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`task-card priority-${task.priority}`}
      {...attributes}
      {...listeners}
      onClick={onOpen}
    >
      <div className="task-meta">
        <span className="task-num">TASK-{task.task_number}</span>
        <div className="task-meta-end">
          <span className={`prio ${task.priority}`}>{task.priority}</span>
          {onDelete && (
            <button
              type="button"
              className="task-delete"
              title="Delete task"
              aria-label="Delete task"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
            >
              ×
            </button>
          )}
        </div>
      </div>
      <h3>{task.title}</h3>
      {task.spec?.goal ? <p className="task-goal">{task.spec.goal}</p> : null}
      {(commitCount > 0 || (task.spec?.criteria?.length ?? 0) > 0) && (
        <div className="task-badges">
          {commitCount > 0 && (
            <span className="badge">
              {commitCount} commit{commitCount === 1 ? '' : 's'}
            </span>
          )}
          {(task.spec?.criteria?.length ?? 0) > 0 && (
            <span className="badge">
              {task.spec.criteria.filter((c) => c.done).length}/{task.spec.criteria.length} criteria
            </span>
          )}
        </div>
      )}
      <div className="task-foot">
        <div
          className="task-foot-start"
          title={taskFeatures.map((f) => f.name).join(', ')}
        >
          {taskFeatures.slice(0, 1).map((feature) => (
            <span
              key={feature.id}
              className="feature-chip"
              style={{ '--feat': feature.color } as React.CSSProperties}
            >
              {feature.name}
            </span>
          ))}
          {taskFeatures.length > 1 && (
            <span className="feature-dots">
              {taskFeatures.slice(1, 4).map((feature) => (
                <span
                  key={feature.id}
                  className="feature-dot"
                  style={{ background: feature.color }}
                />
              ))}
              {taskFeatures.length > 4 && (
                <span className="feature-more">+{taskFeatures.length - 4}</span>
              )}
            </span>
          )}
        </div>
        {assignee && (
          <span className="avatar" title={assignee.name}>
            {initials(assignee.name)}
          </span>
        )}
      </div>
    </article>
  )
}

function Column({
  column,
  tasks,
  features,
  members,
  commitCounts,
  onOpenTask,
  onDeleteTask,
  onAddTask,
}: {
  column: BoardColumn
  tasks: Task[]
  features: Feature[]
  members: ProjectMember[]
  commitCounts: Record<string, number>
  onOpenTask: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  onAddTask?: (columnId: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${column.id}`,
    data: { type: 'column', columnId: column.id },
  })
  const featureMap = useMemo(
    () => Object.fromEntries(features.map((f) => [f.id, f])),
    [features],
  )
  const memberMap = useMemo(
    () => Object.fromEntries(members.map((m) => [m.user_id, m])),
    [members],
  )

  return (
    <section ref={setNodeRef} className={`column ${isOver ? 'over' : ''}`}>
      <header>
        <h2>{column.name}</h2>
        <span className="count-pill">{tasks.length}</span>
      </header>
      <div className="column-body">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              taskFeatures={(task.feature_ids || [])
                .map((fid) => featureMap[fid])
                .filter(Boolean)}
              assignee={task.assignee_id ? memberMap[task.assignee_id] : undefined}
              commitCount={commitCounts[task.id] || 0}
              onOpen={() => onOpenTask(task)}
              onDelete={onDeleteTask ? () => onDeleteTask(task) : undefined}
            />
          ))}
        </SortableContext>
      </div>
      {onAddTask && (
        <div className="add-task">
          <button type="button" className="ghost add-task-btn" onClick={() => onAddTask(column.id)}>
            + New task
          </button>
        </div>
      )}
    </section>
  )
}

const boardCollisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args)
  if (pointerHits.length > 0) return pointerHits
  return closestCorners(args)
}

export function KanbanBoard({
  columns,
  tasks,
  features,
  members,
  commitCounts,
  onMove,
  onOpenTask,
  onDeleteTask,
  onAddTask,
}: Props) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const [activeId, setActiveId] = useState<string | null>(null)

  const byColumn = useMemo(() => {
    const map: Record<string, Task[]> = {}
    for (const c of columns) map[c.id] = []
    for (const t of [...tasks].sort((a, b) => a.position - b.position)) {
      if (!map[t.column_id]) map[t.column_id] = []
      map[t.column_id].push(t)
    }
    return map
  }, [columns, tasks])

  const activeTask = tasks.find((t) => t.id === activeId) || null

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const task = tasks.find((t) => t.id === active.id)
    if (!task) return

    const overData = over.data.current
    let targetColumnId = task.column_id
    let targetIndex = 0

    if (overData?.type === 'column') {
      targetColumnId = String(overData.columnId || String(over.id).replace(/^column:/, ''))
      targetIndex = (byColumn[targetColumnId] || []).length
    } else {
      const overTask = tasks.find((t) => t.id === over.id)
      if (!overTask) {
        // Dropped on a column droppable id without typed data.
        const raw = String(over.id)
        if (raw.startsWith('column:')) {
          targetColumnId = raw.slice('column:'.length)
          targetIndex = (byColumn[targetColumnId] || []).length
        } else {
          return
        }
      } else {
        targetColumnId = overTask.column_id
        const list = byColumn[targetColumnId] || []
        targetIndex = list.findIndex((t) => t.id === overTask.id)
        if (targetIndex < 0) targetIndex = list.length
      }
    }

    const list = (byColumn[targetColumnId] || []).filter((t) => t.id !== task.id)
    const before = list[targetIndex - 1]
    const after = list[targetIndex]
    let position: number
    if (!before && !after) position = 0
    else if (!before && after) position = after.position - 1
    else if (before && !after) position = before.position + 1
    else position = (before!.position + after!.position) / 2

    if (task.column_id === targetColumnId && Math.abs(task.position - position) < 1e-9) return
    onMove(task.id, targetColumnId, position)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={boardCollisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="board">
        {columns
          .slice()
          .sort((a, b) => a.position - b.position)
          .map((col) => (
            <Column
              key={col.id}
              column={col}
              tasks={byColumn[col.id] || []}
              features={features}
              members={members}
              commitCounts={commitCounts}
              onOpenTask={onOpenTask}
              onDeleteTask={onDeleteTask}
              onAddTask={onAddTask}
            />
          ))}
      </div>
      <DragOverlay>
        {activeTask ? (
          <article className="task-card dragging">
            <div className="task-meta">
              <span className="task-num">TASK-{activeTask.task_number}</span>
            </div>
            <h3>{activeTask.title}</h3>
          </article>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
