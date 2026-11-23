import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Feature, ProjectBoard, SprintDetail, Task, WsEvent } from '../api/types'
import { useProjectSocket } from '../api/ws'
import { useAuth } from '../auth/AuthContext'
import { KanbanBoard } from '../components/KanbanBoard'
import { TaskDrawer } from '../components/TaskDrawer'

const FEATURE_COLORS = ['#0D9488', '#2563EB', '#DB2777', '#CA8A04', '#7C3AED', '#EA580C']

export function BoardPage() {
  const { id = '' } = useParams()
  const { logout, user } = useAuth()
  const [board, setBoard] = useState<ProjectBoard | null>(null)
  const [selected, setSelected] = useState<Task | null>(null)
  const [commitCounts, setCommitCounts] = useState<Record<string, number>>({})
  const [featureFilter, setFeatureFilter] = useState<string | 'all' | 'none'>('all')
  const [assigneeFilter, setAssigneeFilter] = useState<string | 'all' | 'none'>('all')
  const [sprints, setSprints] = useState<SprintDetail[]>([])
  const [newFeature, setNewFeature] = useState('')
  const [addingFeature, setAddingFeature] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [data, counts, sprintList] = await Promise.all([
      api<ProjectBoard>(`/api/projects/${id}`),
      api<{ task_id: string; count: number }[]>(`/api/projects/${id}/commit-counts`),
      api<SprintDetail[]>(`/api/projects/${id}/sprints`),
    ])
    setBoard(data)
    setSprints(sprintList)
    const map: Record<string, number> = {}
    for (const c of counts) map[c.task_id] = c.count
    setCommitCounts(map)
  }, [id])

  useEffect(() => {
    load().catch((e) => setError(e.message))
  }, [load])

  const onWs = useCallback(
    (event: WsEvent) => {
      if (
        event.type === 'task.created' ||
        event.type === 'task.updated' ||
        event.type === 'task.moved'
      ) {
        const task = event.task as Task
        setBoard((prev) => {
          if (!prev) return prev
          const exists = prev.tasks.some((t) => t.id === task.id)
          const tasks = exists
            ? prev.tasks.map((t) => (t.id === task.id ? task : t))
            : [...prev.tasks, task]
          return { ...prev, tasks }
        })
        setSelected((cur) => (cur && cur.id === task.id ? task : cur))
      } else if (event.type === 'task.deleted') {
        const taskId = String(event.task_id)
        setBoard((prev) =>
          prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev,
        )
        setSelected((cur) => (cur?.id === taskId ? null : cur))
      } else if (event.type === 'feature.created') {
        const feature = event.feature as Feature
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                features: prev.features.some((f) => f.id === feature.id)
                  ? prev.features
                  : [...prev.features, feature],
              }
            : prev,
        )
      } else if (event.type === 'feature.updated') {
        const feature = event.feature as Feature
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                features: prev.features.map((f) => (f.id === feature.id ? feature : f)),
              }
            : prev,
        )
      } else if (event.type === 'feature.deleted') {
        const featureId = String(event.feature_id)
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                features: prev.features.filter((f) => f.id !== featureId),
                tasks: prev.tasks.map((t) => ({
                  ...t,
                  feature_ids: (t.feature_ids || []).filter((fid) => fid !== featureId),
                })),
              }
            : prev,
        )
      } else if (event.type === 'column.created') {
        const column = event.column as ProjectBoard['columns'][number]
        setBoard((prev) =>
          prev ? { ...prev, columns: [...prev.columns, column] } : prev,
        )
      } else if (event.type === 'column.deleted') {
        const columnId = String(event.column_id)
        setBoard((prev) =>
          prev
            ? { ...prev, columns: prev.columns.filter((c) => c.id !== columnId) }
            : prev,
        )
      } else if (event.type === 'commit.linked' || event.type === 'commits.synced') {
        api<{ task_id: string; count: number }[]>(`/api/projects/${id}/commit-counts`).then(
          (counts) => {
            const map: Record<string, number> = {}
            for (const c of counts) map[c.task_id] = c.count
            setCommitCounts(map)
          },
        )
      }
    },
    [id],
  )

  useProjectSocket(id, onWs)

  const activeSprint = useMemo(
    () => sprints.find((s) => s.status === 'active') ?? null,
    [sprints],
  )

  const visibleTasks = useMemo(() => {
    if (!board || !activeSprint) return []
    return board.tasks.filter((t) => {
      if (t.sprint_id !== activeSprint.id) return false
      const ids = t.feature_ids || []
      const featureOk =
        featureFilter === 'all' ||
        (featureFilter === 'none' ? ids.length === 0 : ids.includes(featureFilter))
      const assigneeOk =
        assigneeFilter === 'all' ||
        (assigneeFilter === 'none' ? !t.assignee_id : t.assignee_id === assigneeFilter)
      return featureOk && assigneeOk
    })
  }, [board, featureFilter, assigneeFilter, activeSprint])

  async function onMove(taskId: string, columnId: string, position: number) {
    setBoard((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, column_id: columnId, position } : t,
        ),
      }
    })
    try {
      const task = await api<Task>(`/api/projects/${id}/tasks/${taskId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({ column_id: columnId, position }),
      })
      setBoard((prev) =>
        prev
          ? { ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)) }
          : prev,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move failed')
      await load()
    }
  }

  async function createFeature(e: FormEvent) {
    e.preventDefault()
    if (!newFeature.trim() || !board) return
    const color = FEATURE_COLORS[board.features.length % FEATURE_COLORS.length]
    const feature = await api<Feature>(`/api/projects/${id}/features`, {
      method: 'POST',
      body: JSON.stringify({ name: newFeature.trim(), color }),
    })
    setNewFeature('')
    setAddingFeature(false)
    setBoard((prev) => {
      if (!prev) return prev
      if (prev.features.some((f) => f.id === feature.id)) return prev
      return { ...prev, features: [...prev.features, feature] }
    })
    setFeatureFilter(feature.id)
  }

  if (!board) {
    return (
      <div className="shell">
        <p className="muted center-pad">{error || 'Loading board…'}</p>
      </div>
    )
  }

  return (
    <div className="shell board-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <Link to="/" className="nav-back">
            Projects
          </Link>
          <span className="crumb">/</span>
          <h1>{board.project.name}</h1>
        </div>
        <nav className="topbar-actions">
          <Link to={`/projects/${id}/sprints`}>Sprints</Link>
          <Link to={`/projects/${id}/documents`}>Docs</Link>
          <Link to={`/projects/${id}/settings`}>Settings</Link>
          <span className="user-chip">{user?.name}</span>
          <button type="button" className="ghost" onClick={logout}>
            Sign out
          </button>
        </nav>
      </header>

      {activeSprint ? (
        <>
      <div className="board-toolbar">
        <div className="filter-groups">
          <div className="filter-row">
            <span className="filter-label">Feature</span>
            <div className="segment" role="group" aria-label="Feature filter">
              <button
                type="button"
                className={`seg-btn ${featureFilter === 'all' ? 'active' : ''}`}
                onClick={() => setFeatureFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`seg-btn ${featureFilter === 'none' ? 'active' : ''}`}
                onClick={() => setFeatureFilter('none')}
              >
                None
              </button>
              {board.features.slice(0, 3).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`seg-btn feat ${featureFilter === f.id ? 'active' : ''}`}
                  style={{ '--feat': f.color } as React.CSSProperties}
                  onClick={() => setFeatureFilter(f.id)}
                >
                  <span className="seg-dot" style={{ background: f.color }} />
                  {f.name}
                </button>
              ))}
              {board.features.length > 3 && (
                <label className="seg-select">
                  <select
                    value={
                      board.features.slice(3).some((f) => f.id === featureFilter)
                        ? featureFilter
                        : ''
                    }
                    onChange={(e) =>
                      setFeatureFilter(e.target.value || 'all')
                    }
                    aria-label="More features"
                  >
                    <option value="">More…</option>
                    {board.features.slice(3).map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                className={`seg-btn ${addingFeature ? 'active' : ''}`}
                onClick={() => setAddingFeature((v) => !v)}
              >
                +
              </button>
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label">Assignee</span>
            <div className="segment" role="group" aria-label="Assignee filter">
              <button
                type="button"
                className={`seg-btn ${assigneeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setAssigneeFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`seg-btn ${assigneeFilter === 'none' ? 'active' : ''}`}
                onClick={() => setAssigneeFilter('none')}
              >
                Unassigned
              </button>
              {(board.members || []).map((m) => (
                <button
                  key={m.user_id}
                  type="button"
                  className={`seg-btn person ${assigneeFilter === m.user_id ? 'active' : ''}`}
                  onClick={() => setAssigneeFilter(m.user_id)}
                >
                  <span className="seg-avatar">
                    {m.name
                      .split(/\s+/)
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  {m.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        {addingFeature && (
          <form className="stack tight create-panel board-create-feature" onSubmit={createFeature}>
            <input
              placeholder="Feature name…"
              value={newFeature}
              onChange={(e) => setNewFeature(e.target.value)}
              autoFocus
            />
            <div className="inline-form">
              <button type="submit">Create</button>
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  setAddingFeature(false)
                  setNewFeature('')
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {error && <p className="error banner">{error}</p>}
      <KanbanBoard
        columns={board.columns}
        tasks={visibleTasks}
        features={board.features}
        members={board.members || []}
        commitCounts={commitCounts}
        onMove={onMove}
        onOpenTask={setSelected}
      />
      {selected && (
        <TaskDrawer
          projectId={id}
          task={selected}
          features={board.features}
          members={board.members || []}
          onClose={() => setSelected(null)}
          onUpdated={(task) => {
            setSelected(task)
            setBoard((prev) =>
              prev
                ? { ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)) }
                : prev,
            )
          }}
          onDeleted={(taskId) => {
            setSelected(null)
            setBoard((prev) =>
              prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev,
            )
          }}
        />
      )}
        </>
      ) : (
        <div className="board-empty-sprint">
          <h2>No sprints started yet</h2>
          <p className="muted">Start a sprint to open the board and work tasks for it.</p>
          <Link to={`/projects/${id}/sprints`} className="button-link">
            Go to Sprints
          </Link>
        </div>
      )}
    </div>
  )
}
