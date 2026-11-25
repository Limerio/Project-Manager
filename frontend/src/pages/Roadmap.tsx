import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { ProjectBoard, RoadmapItem, SprintDetail } from '../api/types'
import { ProjectTopbar } from '../components/ProjectTopbar'
import { SprintGantt } from '../components/SprintGantt'

const COLORS = ['#3ddc97', '#5b8def', '#f0a202', '#e4572e', '#9b5de5', '#00bbf9']
const STATUSES = ['planned', 'in_progress', 'done'] as const
type RoadmapStatus = (typeof STATUSES)[number]

const emptyForm = {
  title: '',
  description: '',
  status: 'planned' as RoadmapStatus,
  starts_on: '',
  ends_on: '',
  color: COLORS[0],
  sprint_id: '',
}

function statusLabel(status: string) {
  if (status === 'in_progress') return 'In progress'
  if (status === 'done') return 'Done'
  return 'Planned'
}

function statusBadgeClass(status: string) {
  if (status === 'in_progress') return 'active'
  if (status === 'done') return 'completed'
  return 'planned'
}

function RoadmapCard({
  item,
  sprintName,
  editing,
  sprints,
  onEdit,
  onCancelEdit,
  onSave,
  onRemove,
  onPatch,
}: {
  item: RoadmapItem
  sprintName?: string
  editing: boolean
  sprints: SprintDetail[]
  onEdit: () => void
  onCancelEdit: () => void
  onSave: () => void
  onRemove: () => void
  onPatch: (patch: Partial<RoadmapItem>) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { type: 'roadmap-item', item },
    disabled: editing,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    borderColor: `${item.color}55`,
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`roadmap-card ${isDragging ? 'is-dragging' : ''} ${editing ? 'is-editing' : ''}`}
      {...attributes}
      {...(editing ? {} : listeners)}
    >
      <div className="roadmap-card-accent" style={{ background: item.color }} />
      {editing ? (
        <div className="stack tight" onPointerDown={(e) => e.stopPropagation()}>
          <input
            value={item.title}
            onChange={(e) => onPatch({ title: e.target.value })}
          />
          <textarea
            rows={3}
            value={item.description}
            onChange={(e) => onPatch({ description: e.target.value })}
          />
          <div className="roadmap-form-grid compact">
            <label>
              Status
              <select
                value={item.status}
                onChange={(e) =>
                  onPatch({ status: e.target.value as RoadmapItem['status'] })
                }
              >
                <option value="planned">Planned</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </label>
            <label>
              Sprint
              <select
                value={item.sprint_id || ''}
                onChange={(e) => onPatch({ sprint_id: e.target.value || null })}
              >
                <option value="">None</option>
                {sprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Starts
              <input
                type="date"
                value={item.starts_on || ''}
                onChange={(e) => onPatch({ starts_on: e.target.value || null })}
              />
            </label>
            <label>
              Ends
              <input
                type="date"
                value={item.ends_on || ''}
                onChange={(e) => onPatch({ ends_on: e.target.value || null })}
              />
            </label>
          </div>
          <div className="roadmap-card-actions">
            <button type="button" onClick={onSave}>
              Save
            </button>
            <button type="button" className="ghost" onClick={onCancelEdit}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="roadmap-card-top">
            <h3>{item.title}</h3>
            <span className={`badge status-${statusBadgeClass(item.status)}`}>
              {statusLabel(item.status)}
            </span>
          </div>
          {item.description && <p className="roadmap-card-desc">{item.description}</p>}
          <div className="roadmap-card-meta">
            {(item.starts_on || item.ends_on) && (
              <span>{(item.starts_on || '…') + ' → ' + (item.ends_on || '…')}</span>
            )}
            {sprintName && <span>Sprint · {sprintName}</span>}
          </div>
          <div
            className="roadmap-card-actions"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button type="button" className="ghost" onClick={onEdit}>
              Edit
            </button>
            <button type="button" className="danger" onClick={onRemove}>
              Delete
            </button>
          </div>
        </>
      )}
    </article>
  )
}

function RoadmapColumn({
  status,
  items,
  sprints,
  editingId,
  onEdit,
  onCancelEdit,
  onSave,
  onRemove,
  onPatch,
}: {
  status: RoadmapStatus
  items: RoadmapItem[]
  sprints: SprintDetail[]
  editingId: string | null
  onEdit: (id: string) => void
  onCancelEdit: () => void
  onSave: (item: RoadmapItem) => void
  onRemove: (id: string) => void
  onPatch: (id: string, patch: Partial<RoadmapItem>) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: { type: 'roadmap-column', status },
  })

  return (
    <div className={`roadmap-column ${isOver ? 'is-over' : ''}`}>
      <header className="roadmap-column-head">
        <h2>{statusLabel(status)}</h2>
        <span className="muted">{items.length}</span>
      </header>
      <div ref={setNodeRef} className="roadmap-cards">
        <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          {items.map((item) => (
            <RoadmapCard
              key={item.id}
              item={item}
              sprintName={sprints.find((s) => s.id === item.sprint_id)?.name}
              editing={editingId === item.id}
              sprints={sprints}
              onEdit={() => onEdit(item.id)}
              onCancelEdit={onCancelEdit}
              onSave={() => onSave(item)}
              onRemove={() => onRemove(item.id)}
              onPatch={(patch) => onPatch(item.id, patch)}
            />
          ))}
        </SortableContext>
      </div>
    </div>
  )
}

export function RoadmapPage() {
  const { id = '' } = useParams()
  const [projectName, setProjectName] = useState('Roadmap')
  const [items, setItems] = useState<RoadmapItem[]>([])
  const [sprints, setSprints] = useState<SprintDetail[]>([])
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showGantt, setShowGantt] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const load = useCallback(async () => {
    const [board, roadmap, sprintList] = await Promise.all([
      api<ProjectBoard>(`/api/projects/${id}`),
      api<RoadmapItem[]>(`/api/projects/${id}/roadmap`),
      api<SprintDetail[]>(`/api/projects/${id}/sprints`),
    ])
    setProjectName(board.project.name)
    setItems(roadmap)
    setSprints(sprintList)
  }, [id])

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Load failed'))
  }, [load])

  const datedSprints = useMemo(
    () => sprints.filter((s) => s.starts_on || s.ends_on || s.started_at || s.ended_at),
    [sprints],
  )

  const byStatus = useMemo(() => {
    const map: Record<RoadmapStatus, RoadmapItem[]> = {
      planned: [],
      in_progress: [],
      done: [],
    }
    for (const item of [...items].sort((a, b) => a.position - b.position)) {
      const status = (STATUSES.includes(item.status as RoadmapStatus)
        ? item.status
        : 'planned') as RoadmapStatus
      map[status].push(item)
    }
    return map
  }, [items])

  const activeItem = items.find((i) => i.id === activeId) || null

  async function createItem(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const item = await api<RoadmapItem>(`/api/projects/${id}/roadmap`, {
        method: 'POST',
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          status: form.status,
          starts_on: form.starts_on || null,
          ends_on: form.ends_on || null,
          color: form.color,
          sprint_id: form.sprint_id || null,
        }),
      })
      setItems((prev) => [...prev, item])
      setForm({ ...emptyForm, color: COLORS[(items.length + 1) % COLORS.length] })
      setCreating(false)
      setMessage('Milestone added')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed')
    }
  }

  async function saveItem(item: RoadmapItem) {
    setError('')
    try {
      const updated = await api<RoadmapItem>(`/api/projects/${id}/roadmap/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: item.title,
          description: item.description,
          status: item.status,
          starts_on: item.starts_on,
          ends_on: item.ends_on,
          color: item.color,
          sprint_id: item.sprint_id,
          position: item.position,
        }),
      })
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
      setEditingId(null)
      setMessage('Saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    }
  }

  async function removeItem(itemId: string) {
    if (!confirm('Delete this roadmap item?')) return
    setError('')
    try {
      await api(`/api/projects/${id}/roadmap/${itemId}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((x) => x.id !== itemId))
      setMessage('Deleted')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  function patchLocal(itemId: string, patch: Partial<RoadmapItem>) {
    setItems((prev) => prev.map((x) => (x.id === itemId ? { ...x, ...patch } : x)))
  }

  async function moveItem(itemId: string, status: RoadmapStatus, position: number) {
    const current = items.find((i) => i.id === itemId)
    if (!current) return
    if (current.status === status && Math.abs(current.position - position) < 1e-9) return

    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, status, position } : i)),
    )
    setError('')
    try {
      const updated = await api<RoadmapItem>(`/api/projects/${id}/roadmap/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, position }),
      })
      setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move failed')
      await load()
    }
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id))
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null)
    const { active, over } = e
    if (!over) return
    const item = items.find((i) => i.id === active.id)
    if (!item) return

    const overData = over.data.current
    let targetStatus = (STATUSES.includes(item.status as RoadmapStatus)
      ? item.status
      : 'planned') as RoadmapStatus
    let targetIndex = 0

    if (overData?.type === 'roadmap-column') {
      targetStatus = String(over.id) as RoadmapStatus
      targetIndex = byStatus[targetStatus].length
    } else {
      const overItem = items.find((i) => i.id === over.id)
      if (!overItem) return
      targetStatus = (STATUSES.includes(overItem.status as RoadmapStatus)
        ? overItem.status
        : 'planned') as RoadmapStatus
      const list = byStatus[targetStatus]
      targetIndex = list.findIndex((i) => i.id === overItem.id)
      if (targetIndex < 0) targetIndex = list.length
    }

    const list = byStatus[targetStatus].filter((i) => i.id !== item.id)
    const before = list[targetIndex - 1]
    const after = list[targetIndex]
    let position: number
    if (!before && !after) position = 0
    else if (!before && after) position = after.position - 1
    else if (before && !after) position = before.position + 1
    else position = (before!.position + after!.position) / 2

    void moveItem(item.id, targetStatus, position)
  }

  function generateGantt() {
    setShowGantt(true)
    setMessage(
      datedSprints.length > 0
        ? `Gantt built from ${datedSprints.length} sprint${datedSprints.length === 1 ? '' : 's'}`
        : 'No dated sprints found',
    )
  }

  return (
    <div className="shell roadmap-shell">
      <ProjectTopbar projectId={id} title="Roadmap" />

      <main className="page roadmap-page">
        <section className="roadmap-hero">
          <div>
            <p className="roadmap-kicker">{projectName}</p>
            <h1>Product roadmap</h1>
            <p className="muted">
              Plan milestones, themes, and delivery windows. Drag cards between columns, or
              generate a Gantt chart from sprint dates.
            </p>
          </div>
          <div className="roadmap-hero-actions">
            <button type="button" onClick={generateGantt}>
              Generate Gantt
            </button>
            <button
              type="button"
              className={`ghost ${creating ? 'open' : ''}`}
              onClick={() => setCreating((v) => !v)}
            >
              {creating ? 'Cancel' : '+ Milestone'}
            </button>
          </div>
        </section>

        {message && <p className="ok">{message}</p>}
        {error && <p className="error">{error}</p>}

        {creating && (
          <form className="roadmap-create panel stack" onSubmit={createItem}>
            <div className="roadmap-form-grid">
              <label>
                Title
                <input
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Launch beta, Auth rewrite…"
                  required
                  autoFocus
                />
              </label>
              <label>
                Status
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      status: e.target.value as RoadmapStatus,
                    }))
                  }
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In progress</option>
                  <option value="done">Done</option>
                </select>
              </label>
              <label>
                Starts
                <input
                  type="date"
                  value={form.starts_on}
                  onChange={(e) => setForm((f) => ({ ...f, starts_on: e.target.value }))}
                />
              </label>
              <label>
                Ends
                <input
                  type="date"
                  value={form.ends_on}
                  onChange={(e) => setForm((f) => ({ ...f, ends_on: e.target.value }))}
                />
              </label>
              <label>
                Linked sprint
                <select
                  value={form.sprint_id}
                  onChange={(e) => setForm((f) => ({ ...f, sprint_id: e.target.value }))}
                >
                  <option value="">None</option>
                  {sprints.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Color
                <div className="color-picks">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-swatch ${form.color === c ? 'active' : ''}`}
                      style={{ background: c }}
                      onClick={() => setForm((f) => ({ ...f, color: c }))}
                      aria-label={c}
                    />
                  ))}
                </div>
              </label>
            </div>
            <label>
              Description
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="What does this milestone unlock?"
              />
            </label>
            <div className="row-between">
              <span className="muted">Shown on the planning board below</span>
              <button type="submit">Add to roadmap</button>
            </div>
          </form>
        )}

        {showGantt && (
          <section className="roadmap-gantt-panel panel">
            <div className="row-between">
              <div>
                <h2>Sprint Gantt</h2>
                <p className="muted">Built from sprint start and end dates</p>
              </div>
              <button type="button" className="ghost" onClick={() => setShowGantt(false)}>
                Hide
              </button>
            </div>
            <SprintGantt sprints={sprints} />
          </section>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        >
          <section className="roadmap-board">
            {STATUSES.map((status) => (
              <RoadmapColumn
                key={status}
                status={status}
                items={byStatus[status]}
                sprints={sprints}
                editingId={editingId}
                onEdit={setEditingId}
                onCancelEdit={() => setEditingId(null)}
                onSave={saveItem}
                onRemove={removeItem}
                onPatch={patchLocal}
              />
            ))}
          </section>
          <DragOverlay>
            {activeItem ? (
              <article
                className="roadmap-card roadmap-card-overlay"
                style={{ borderColor: `${activeItem.color}55` }}
              >
                <div
                  className="roadmap-card-accent"
                  style={{ background: activeItem.color }}
                />
                <div className="roadmap-card-top">
                  <h3>{activeItem.title}</h3>
                  <span className={`badge status-${statusBadgeClass(activeItem.status)}`}>
                    {statusLabel(activeItem.status)}
                  </span>
                </div>
              </article>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>
    </div>
  )
}
