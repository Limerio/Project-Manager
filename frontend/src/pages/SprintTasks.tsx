import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type {
  ProjectBoard,
  SprintDetail,
  SprintObjective,
  Task,
} from '../api/types'
import { CreateTaskDrawer } from '../components/CreateTaskDrawer'
import { KanbanBoard } from '../components/KanbanBoard'
import { TaskDrawer } from '../components/TaskDrawer'

export function SprintTasksPage() {
  const { id = '', sprintId = '' } = useParams()
  const [sprint, setSprint] = useState<SprintDetail | null>(null)
  const [board, setBoard] = useState<ProjectBoard | null>(null)
  const [selected, setSelected] = useState<Task | null>(null)
  const [creating, setCreating] = useState(false)
  const [commitCounts, setCommitCounts] = useState<Record<string, number>>({})
  const [pullQuery, setPullQuery] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    const [detail, projectBoard, counts] = await Promise.all([
      api<SprintDetail>(`/api/projects/${id}/sprints/${sprintId}`),
      api<ProjectBoard>(`/api/projects/${id}`),
      api<{ task_id: string; count: number }[]>(`/api/projects/${id}/commit-counts`),
    ])
    setSprint(detail)
    setBoard(projectBoard)
    const map: Record<string, number> = {}
    for (const c of counts) map[c.task_id] = c.count
    setCommitCounts(map)
  }, [id, sprintId])

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Load failed'))
  }, [load])

  const sprintTasks = useMemo(() => {
    if (!board) return []
    return board.tasks.filter((t) => t.sprint_id === sprintId)
  }, [board, sprintId])

  const backlogTasks = useMemo(() => {
    if (!board) return []
    return board.tasks
      .filter((t) => !t.sprint_id)
      .sort((a, b) => a.task_number - b.task_number)
  }, [board])

  const pullMatches = useMemo(() => {
    const q = pullQuery.trim().toLowerCase()
    if (!q) return []
    return backlogTasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          `task-${t.task_number}`.includes(q) ||
          String(t.task_number).includes(q),
      )
      .slice(0, 8)
  }, [backlogTasks, pullQuery])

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

  const firstColumnId = useMemo(() => {
    if (!board) return null
    return [...board.columns].sort((a, b) => a.position - b.position)[0]?.id ?? null
  }, [board])

  async function moveTaskToSprint(taskId: string, nextSprintId: string | null) {
    setError('')
    try {
      const updated = await api<Task>(`/api/projects/${id}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ sprint_id: nextSprintId }),
      })
      setBoard((prev) =>
        prev
          ? { ...prev, tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)) }
          : prev,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move failed')
    }
  }

  async function toggleObjective(obj: SprintObjective) {
    if (!sprint) return
    try {
      const updated = await api<SprintObjective>(
        `/api/projects/${id}/sprints/${sprint.id}/objectives/${obj.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ done: !obj.done }),
        },
      )
      setSprint((prev) =>
        prev
          ? {
              ...prev,
              objectives: prev.objectives.map((o) => (o.id === updated.id ? updated : o)),
            }
          : prev,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed')
    }
  }

  if (!sprint || !board) {
    return (
      <div className="shell">
        <p className="muted center-pad">{error || 'Loading sprint…'}</p>
      </div>
    )
  }

  const readOnly = sprint.status === 'completed'
  const doneObjectives = sprint.objectives.filter((o) => o.done).length

  return (
    <div className="shell board-shell sprint-tasks-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <Link to={`/projects/${id}/sprints`} className="nav-back">
            Sprints
          </Link>
          <span className="crumb">/</span>
          <h1>{sprint.name}</h1>
          <span className={`badge status-${sprint.status}`}>{sprint.status}</span>
        </div>
        <nav className="topbar-actions">
          <Link to={`/projects/${id}`}>Board</Link>
          <Link to={`/projects/${id}/sprints`}>Sprints</Link>
          <Link to={`/projects/${id}/documents`}>Docs</Link>
        </nav>
      </header>

      <div className="sprint-tasks-layout">
        <aside className="sprint-tasks-side">
          <section className="stack panel">
            <h2>Sprint</h2>
            <p className="sprint-goal">{sprint.goal || 'No goal set.'}</p>
            <p className="muted">
              {(sprint.starts_on || '…') + ' → ' + (sprint.ends_on || '…')}
            </p>
            <p className="muted">
              {sprintTasks.length} task{sprintTasks.length === 1 ? '' : 's'} in this sprint
            </p>
          </section>

          <section className="stack panel">
            <div className="row-between">
              <h3>Objectives</h3>
              <span className="muted">
                {doneObjectives}/{sprint.objectives.length}
              </span>
            </div>
            <ul className="objective-list">
              {sprint.objectives.length === 0 && (
                <li className="muted empty-row">No objectives.</li>
              )}
              {sprint.objectives.map((obj) => (
                <li key={obj.id} className={obj.done ? 'done' : ''}>
                  <label>
                    <input
                      type="checkbox"
                      checked={obj.done}
                      onChange={() => toggleObjective(obj)}
                    />
                    <span>{obj.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          {!readOnly && (
            <section className="stack panel">
              <h3>New task</h3>
              <p className="muted small">
                Open the side panel to fill in title, features, assignee, and spec.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!firstColumnId) {
                    setError('Create a board column first')
                    return
                  }
                  setSelected(null)
                  setCreating(true)
                }}
              >
                New task
              </button>
            </section>
          )}

          {!readOnly && (
            <section className="stack panel">
              <h3>Pull into sprint</h3>
              <p className="muted small">Search unassigned tasks by title or number.</p>
              {backlogTasks.length === 0 ? (
                <p className="muted">No unassigned tasks available.</p>
              ) : (
                <div className="stack tight">
                  <input
                    type="search"
                    placeholder="Search tasks…"
                    value={pullQuery}
                    onChange={(e) => setPullQuery(e.target.value)}
                  />
                  {pullQuery.trim() && pullMatches.length === 0 && (
                    <p className="muted">No matches.</p>
                  )}
                  {pullMatches.length > 0 && (
                    <ul className="pull-search-results">
                      {pullMatches.map((t) => (
                        <li key={t.id}>
                          <button
                            type="button"
                            className="pull-result"
                            onClick={() =>
                              moveTaskToSprint(t.id, sprint.id).then(() => {
                                setPullQuery('')
                                setMessage(`Pulled TASK-${t.task_number}`)
                              })
                            }
                          >
                            <code>TASK-{t.task_number}</code>
                            <span>{t.title}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}
        </aside>

        <section className="sprint-tasks-board">
          {message && <p className="ok banner">{message}</p>}
          {error && <p className="error banner">{error}</p>}
          {readOnly && (
            <p className="muted banner">This sprint is completed — tasks are read-only here.</p>
          )}
          <KanbanBoard
            columns={board.columns}
            tasks={sprintTasks}
            features={board.features}
            members={board.members || []}
            commitCounts={commitCounts}
            onMove={readOnly ? () => undefined : onMove}
            onOpenTask={setSelected}
            onDeleteTask={
              readOnly
                ? undefined
                : async (task) => {
                    if (!confirm(`Delete TASK-${task.task_number}?`)) return
                    try {
                      await api(`/api/projects/${id}/tasks/${task.id}`, {
                        method: 'DELETE',
                      })
                      if (selected?.id === task.id) setSelected(null)
                      setBoard((prev) =>
                        prev
                          ? {
                              ...prev,
                              tasks: prev.tasks.filter((t) => t.id !== task.id),
                            }
                          : prev,
                      )
                      setMessage(`Deleted TASK-${task.task_number}`)
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Delete failed')
                    }
                  }
            }
          />
        </section>
      </div>

      {creating && firstColumnId && (
        <CreateTaskDrawer
          projectId={id}
          sprintId={sprintId}
          columnId={firstColumnId}
          features={board.features}
          members={board.members || []}
          onClose={() => setCreating(false)}
          onCreated={(task) => {
            setBoard((prev) => {
              if (!prev) return prev
              const exists = prev.tasks.some((t) => t.id === task.id)
              return {
                ...prev,
                tasks: exists
                  ? prev.tasks.map((t) => (t.id === task.id ? task : t))
                  : [...prev.tasks, task],
              }
            })
            setCreating(false)
            setSelected(task)
            setMessage(`Created TASK-${task.task_number}`)
          }}
        />
      )}

      {selected && !creating && (
        <TaskDrawer
          projectId={id}
          task={selected}
          features={board.features}
          members={board.members || []}
          onClose={() => setSelected(null)}
          onUpdated={(task) => {
            setBoard((prev) =>
              prev
                ? { ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)) }
                : prev,
            )
            if (task.sprint_id !== sprintId) {
              setSelected(null)
              setMessage(`TASK-${task.task_number} removed from sprint`)
            } else {
              setSelected(task)
            }
          }}
          onDeleted={(taskId) => {
            setSelected(null)
            setBoard((prev) =>
              prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev,
            )
          }}
        />
      )}
    </div>
  )
}
