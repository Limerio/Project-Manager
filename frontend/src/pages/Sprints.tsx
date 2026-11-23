import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { ProjectBoard, SprintDetail, SprintObjective } from '../api/types'

export function SprintsPage() {
  const { id = '' } = useParams()
  const [sprints, setSprints] = useState<SprintDetail[]>([])
  const [taskCounts, setTaskCounts] = useState<Record<string, number>>({})
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [startsOn, setStartsOn] = useState('')
  const [endsOn, setEndsOn] = useState('')
  const [objectiveDraft, setObjectiveDraft] = useState('')
  const [newObjective, setNewObjective] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const [list, board] = await Promise.all([
      api<SprintDetail[]>(`/api/projects/${id}/sprints`),
      api<ProjectBoard>(`/api/projects/${id}`),
    ])
    setSprints(list)
    const counts: Record<string, number> = {}
    for (const t of board.tasks) {
      if (!t.sprint_id) continue
      counts[t.sprint_id] = (counts[t.sprint_id] || 0) + 1
    }
    setTaskCounts(counts)
    setSelectedId((prev) => {
      if (prev && list.some((s) => s.id === prev)) return prev
      const active = list.find((s) => s.status === 'active')
      return active?.id ?? list[0]?.id ?? null
    })
  }, [id])

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Load failed'))
  }, [load])

  const selected = useMemo(
    () => sprints.find((s) => s.id === selectedId) ?? null,
    [sprints, selectedId],
  )

  const planned = sprints.filter((s) => s.status === 'planned')
  const active = sprints.filter((s) => s.status === 'active')
  const completed = sprints.filter((s) => s.status === 'completed')

  async function createSprint(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const objectives = objectiveDraft
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
      const sprint = await api<SprintDetail>(`/api/projects/${id}/sprints`, {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          goal: goal.trim(),
          starts_on: startsOn || null,
          ends_on: endsOn || null,
          objectives,
        }),
      })
      setName('')
      setGoal('')
      setStartsOn('')
      setEndsOn('')
      setObjectiveDraft('')
      setCreating(false)
      await load()
      setSelectedId(sprint.id)
      setMessage('Sprint created')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed')
    }
  }

  async function saveSprint(e: FormEvent) {
    e.preventDefault()
    if (!selected || selected.status === 'completed') return
    setError('')
    setMessage('')
    try {
      const updated = await api<SprintDetail>(`/api/projects/${id}/sprints/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: selected.name,
          goal: selected.goal,
          starts_on: selected.starts_on,
          ends_on: selected.ends_on,
        }),
      })
      setSprints((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
      setMessage('Sprint saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed')
    }
  }

  async function startSprint(sprintId: string) {
    setError('')
    setMessage('')
    try {
      const updated = await api<SprintDetail>(`/api/projects/${id}/sprints/${sprintId}/start`, {
        method: 'POST',
      })
      await load()
      setSelectedId(updated.id)
      setMessage(`Started ${updated.name}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Start failed')
    }
  }

  async function endSprint(sprintId: string) {
    if (!confirm('End this sprint?')) return
    setError('')
    setMessage('')
    try {
      const updated = await api<SprintDetail>(`/api/projects/${id}/sprints/${sprintId}/end`, {
        method: 'POST',
      })
      await load()
      setSelectedId(updated.id)
      setMessage(`Ended ${updated.name}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'End failed')
    }
  }

  async function removeSprint(sprintId: string) {
    if (!confirm('Delete this sprint?')) return
    setError('')
    try {
      await api(`/api/projects/${id}/sprints/${sprintId}`, { method: 'DELETE' })
      await load()
      setMessage('Sprint deleted')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  function patchLocal(sprintId: string, patch: Partial<SprintDetail>) {
    setSprints((prev) => prev.map((s) => (s.id === sprintId ? { ...s, ...patch } : s)))
  }

  async function addObjective(e: FormEvent) {
    e.preventDefault()
    if (!selected || !newObjective.trim()) return
    setError('')
    try {
      const obj = await api<SprintObjective>(
        `/api/projects/${id}/sprints/${selected.id}/objectives`,
        {
          method: 'POST',
          body: JSON.stringify({ title: newObjective.trim() }),
        },
      )
      setNewObjective('')
      patchLocal(selected.id, { objectives: [...selected.objectives, obj] })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add objective failed')
    }
  }

  async function toggleObjective(obj: SprintObjective) {
    if (!selected) return
    try {
      const updated = await api<SprintObjective>(
        `/api/projects/${id}/sprints/${selected.id}/objectives/${obj.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ done: !obj.done }),
        },
      )
      patchLocal(selected.id, {
        objectives: selected.objectives.map((o) => (o.id === updated.id ? updated : o)),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed')
    }
  }

  async function removeObjective(objectiveId: string) {
    if (!selected) return
    try {
      await api(`/api/projects/${id}/sprints/${selected.id}/objectives/${objectiveId}`, {
        method: 'DELETE',
      })
      patchLocal(selected.id, {
        objectives: selected.objectives.filter((o) => o.id !== objectiveId),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    }
  }

  function SprintGroup({ title, items }: { title: string; items: SprintDetail[] }) {
    if (items.length === 0) return null
    return (
      <div className="sprint-group">
        <h3>{title}</h3>
        <ul className="sprint-list">
          {items.map((s) => {
            const done = s.objectives.filter((o) => o.done).length
            const count = taskCounts[s.id] || 0
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className={`sprint-item ${selectedId === s.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(s.id)}
                >
                  <span className="sprint-item-name">{s.name}</span>
                  <span className="sprint-item-meta">
                    <span className={`badge status-${s.status}`}>{s.status}</span>
                    <span className="muted">
                      {count} task{count === 1 ? '' : 's'}
                      {s.objectives.length > 0 ? ` · ${done}/${s.objectives.length}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <div className="shell sprints-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <Link to={`/projects/${id}`} className="nav-back">
            Board
          </Link>
          <span className="crumb">/</span>
          <h1>Sprints</h1>
        </div>
        <nav className="topbar-actions">
          <Link to={`/projects/${id}`}>Board</Link>
          <Link to={`/projects/${id}/documents`}>Docs</Link>
          <Link to={`/projects/${id}/settings`}>Settings</Link>
        </nav>
      </header>

      <main className="sprints-layout">
        <aside className="sprint-sidebar">
          <div className="row-between">
            <h2>Sprints</h2>
            <button
              type="button"
              className={`ghost ${creating ? 'open' : ''}`}
              onClick={() => setCreating((v) => !v)}
            >
              +
            </button>
          </div>

          {creating && (
            <form className="stack tight create-panel" onSubmit={createSprint}>
              <input
                placeholder="Sprint name…"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
              <textarea
                placeholder="Sprint goal…"
                rows={2}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
              <div className="date-row">
                <label className="date-field">
                  Starts
                  <input
                    type="date"
                    value={startsOn}
                    onChange={(e) => setStartsOn(e.target.value)}
                  />
                </label>
                <label className="date-field">
                  Ends
                  <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
                </label>
              </div>
              <textarea
                placeholder="Objectives (one per line)…"
                rows={3}
                value={objectiveDraft}
                onChange={(e) => setObjectiveDraft(e.target.value)}
              />
              <div className="inline-form">
                <button type="submit">Create</button>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setCreating(false)
                    setName('')
                    setGoal('')
                    setObjectiveDraft('')
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {sprints.length === 0 && !creating && (
            <p className="muted">No sprints yet. Create one to plan work.</p>
          )}
          <SprintGroup title="Active" items={active} />
          <SprintGroup title="Planned" items={planned} />
          <SprintGroup title="Completed" items={completed} />
        </aside>

        <section className="sprint-detail">
          {message && <p className="ok">{message}</p>}
          {error && <p className="error">{error}</p>}

          {!selected && <p className="muted">Select or create a sprint.</p>}

          {selected && (
            <div className="stack sprint-manage">
              <header className="sprint-detail-head">
                <div className="sprint-detail-title">
                  <span className={`badge status-${selected.status}`}>{selected.status}</span>
                  <h2>{selected.name}</h2>
                  <p className="muted">
                    {(selected.starts_on || '…') + ' → ' + (selected.ends_on || '…')}
                  </p>
                </div>
                <div className="sprint-actions">
                  <Link
                    to={`/projects/${id}/sprints/${selected.id}/tasks`}
                    className="btn-link"
                  >
                    Open tasks
                  </Link>
                  {selected.status === 'planned' && (
                    <button type="button" onClick={() => startSprint(selected.id)}>
                      Start sprint
                    </button>
                  )}
                  {selected.status === 'active' && (
                    <button type="button" onClick={() => endSprint(selected.id)}>
                      End sprint
                    </button>
                  )}
                  {selected.status !== 'active' && (
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => removeSprint(selected.id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </header>

              <form className="stack panel" onSubmit={saveSprint}>
                <label>
                  Name
                  <input
                    value={selected.name}
                    disabled={selected.status === 'completed'}
                    onChange={(e) => patchLocal(selected.id, { name: e.target.value })}
                  />
                </label>
                <label>
                  Goal
                  <textarea
                    rows={3}
                    value={selected.goal}
                    disabled={selected.status === 'completed'}
                    onChange={(e) => patchLocal(selected.id, { goal: e.target.value })}
                  />
                </label>
                <div className="date-row">
                  <label className="date-field">
                    Starts
                    <input
                      type="date"
                      value={selected.starts_on || ''}
                      disabled={selected.status === 'completed'}
                      onChange={(e) =>
                        patchLocal(selected.id, { starts_on: e.target.value || null })
                      }
                    />
                  </label>
                  <label className="date-field">
                    Ends
                    <input
                      type="date"
                      value={selected.ends_on || ''}
                      disabled={selected.status === 'completed'}
                      onChange={(e) =>
                        patchLocal(selected.id, { ends_on: e.target.value || null })
                      }
                    />
                  </label>
                </div>
                {selected.status !== 'completed' && <button type="submit">Save</button>}
              </form>

              <section className="stack panel">
                <div className="row-between">
                  <h3>Objectives</h3>
                  <span className="muted">
                    {selected.objectives.filter((o) => o.done).length}/
                    {selected.objectives.length} done
                  </span>
                </div>
                <ul className="objective-list">
                  {selected.objectives.length === 0 && (
                    <li className="muted empty-row">No objectives yet.</li>
                  )}
                  {selected.objectives.map((obj) => (
                    <li key={obj.id} className={obj.done ? 'done' : ''}>
                      <label>
                        <input
                          type="checkbox"
                          checked={obj.done}
                          onChange={() => toggleObjective(obj)}
                        />
                        <span>{obj.title}</span>
                      </label>
                      {selected.status !== 'completed' && (
                        <button
                          type="button"
                          className="ghost"
                          onClick={() => removeObjective(obj.id)}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {selected.status !== 'completed' && (
                  <form className="inline-form" onSubmit={addObjective}>
                    <input
                      placeholder="Add objective…"
                      value={newObjective}
                      onChange={(e) => setNewObjective(e.target.value)}
                    />
                    <button type="submit">Add</button>
                  </form>
                )}
              </section>

              <section className="stack panel sprint-tasks-cta">
                <h3>Tasks</h3>
                <p className="muted">
                  {taskCounts[selected.id] || 0} task
                  {(taskCounts[selected.id] || 0) === 1 ? '' : 's'} in this sprint. Open the
                  sprint board to create, move, and organize work.
                </p>
                <Link
                  to={`/projects/${id}/sprints/${selected.id}/tasks`}
                  className="btn-link"
                >
                  Open sprint tasks
                </Link>
              </section>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
