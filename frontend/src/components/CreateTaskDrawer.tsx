import { useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import { api } from '../api/client'
import type { Feature, ProjectMember, Task, TaskSpec } from '../api/types'
import { FeaturePicks } from './FeaturePicks'

interface Props {
  projectId: string
  sprintId: string
  columnId: string
  features: Feature[]
  members: ProjectMember[]
  onClose: () => void
  onCreated: (task: Task) => void
}

type Tab = 'details' | 'spec'

export function CreateTaskDrawer({
  projectId,
  sprintId,
  columnId,
  features,
  members,
  onClose,
  onCreated,
}: Props) {
  const [tab, setTab] = useState<Tab>('details')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [priority, setPriority] = useState('medium')
  const [featureIds, setFeatureIds] = useState<string[]>([])
  const [assigneeId, setAssigneeId] = useState<string | null>(null)
  const [spec, setSpec] = useState<TaskSpec>({ goal: '', criteria: [], details: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function toggleFeature(id: string) {
    setFeatureIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function addCriterion() {
    setSpec((s) => ({
      ...s,
      criteria: [...s.criteria, { id: crypto.randomUUID(), text: '', done: false }],
    }))
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Title is required')
      setTab('details')
      return
    }
    setSaving(true)
    setError('')
    try {
      let task = await api<Task>(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          column_id: columnId,
          sprint_id: sprintId,
          description,
          priority,
          feature_ids: featureIds,
          assignee_id: assigneeId,
        }),
      })
      if (spec.goal || spec.details || spec.criteria.length > 0) {
        task = await api<Task>(`/api/projects/${projectId}/tasks/${task.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ spec }),
        })
      }
      onCreated(task)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed')
      setSaving(false)
    }
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <div>
            <span className="task-num">New task</span>
            <input
              className="title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title…"
              autoFocus
            />
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="tabs">
          {(['details', 'spec'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {error && <p className="error banner-inline">{error}</p>}

        <form className="drawer-body create-task-form" onSubmit={create}>
          {tab === 'details' && (
            <div className="stack">
              <label>
                Assignee
                <select
                  value={assigneeId ?? ''}
                  onChange={(e) => setAssigneeId(e.target.value || null)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <FeaturePicks
                features={features}
                selectedIds={featureIds}
                onToggle={toggleFeature}
              />
              <label>
                Priority
                <select value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="urgent">urgent</option>
                </select>
              </label>
              <label>
                Description
                <textarea
                  rows={5}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What needs to be done?"
                />
              </label>
            </div>
          )}

          {tab === 'spec' && (
            <div className="stack">
              <label>
                Goal / problem
                <textarea
                  rows={2}
                  value={spec.goal}
                  onChange={(e) => setSpec({ ...spec, goal: e.target.value })}
                  placeholder="What exactly should this achieve?"
                />
              </label>
              <div>
                <div className="row-between">
                  <strong>Acceptance criteria</strong>
                  <button type="button" className="ghost" onClick={addCriterion}>
                    Add
                  </button>
                </div>
                <ul className="criteria">
                  {spec.criteria.map((c, i) => (
                    <li key={c.id}>
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={(e) => {
                          const criteria = [...spec.criteria]
                          criteria[i] = { ...c, done: e.target.checked }
                          setSpec({ ...spec, criteria })
                        }}
                      />
                      <input
                        value={c.text}
                        placeholder="Criterion…"
                        onChange={(e) => {
                          const criteria = [...spec.criteria]
                          criteria[i] = { ...c, text: e.target.value }
                          setSpec({ ...spec, criteria })
                        }}
                      />
                      <button
                        type="button"
                        className="ghost"
                        onClick={() =>
                          setSpec({
                            ...spec,
                            criteria: spec.criteria.filter((x) => x.id !== c.id),
                          })
                        }
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <label>
                Details (Markdown)
                <textarea
                  rows={8}
                  value={spec.details}
                  onChange={(e) => setSpec({ ...spec, details: e.target.value })}
                  placeholder="Edge cases, API notes, UX details…"
                />
              </label>
              {spec.details && (
                <div className="md-preview">
                  <ReactMarkdown>{spec.details}</ReactMarkdown>
                </div>
              )}
            </div>
          )}

          <div className="drawer-foot create-task-actions">
            <button type="button" className="ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" disabled={saving}>
              {saving ? 'Creating…' : 'Create task'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  )
}
