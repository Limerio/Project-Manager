import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import ReactMarkdown from 'react-markdown'
import { Link } from 'react-router-dom'
import { api, authHeaders, getToken } from '../api/client'
import type {
  Commit,
  Document,
  Feature,
  ProjectMember,
  SprintDetail,
  Task,
  TaskMockup,
  TaskSpec,
} from '../api/types'
import { useDebouncedEffect } from '../hooks/useDebouncedEffect'
import { FeaturePicks } from './FeaturePicks'

interface Props {
  projectId: string
  task: Task
  features: Feature[]
  members: ProjectMember[]
  onClose: () => void
  onUpdated: (task: Task) => void
  onDeleted: (taskId: string) => void
}

type Tab = 'details' | 'spec' | 'docs' | 'mockups' | 'commits'

export function TaskDrawer({
  projectId,
  task,
  features,
  members,
  onClose,
  onUpdated,
  onDeleted,
}: Props) {
  const [tab, setTab] = useState<Tab>('details')
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [priority, setPriority] = useState(task.priority)
  const [featureIds, setFeatureIds] = useState<string[]>(task.feature_ids || [])
  const [assigneeId, setAssigneeId] = useState<string | null>(task.assignee_id)
  const [sprintId, setSprintId] = useState<string | null>(task.sprint_id)
  const [sprints, setSprints] = useState<SprintDetail[]>([])
  const [spec, setSpec] = useState<TaskSpec>(task.spec || { goal: '', criteria: [], details: '' })
  const [mockups, setMockups] = useState<TaskMockup[]>([])
  const [commits, setCommits] = useState<Commit[]>([])
  const [linkedDocs, setLinkedDocs] = useState<Document[]>([])
  const [allDocs, setAllDocs] = useState<Document[]>([])
  const [docPick, setDocPick] = useState('')
  const [iframeUrl, setIframeUrl] = useState('')
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const skipAutosave = useRef(true)

  const linkableDocs = useMemo(() => {
    const linked = new Set(linkedDocs.map((d) => d.id))
    return allDocs.filter((d) => !linked.has(d.id))
  }, [allDocs, linkedDocs])

  useEffect(() => {
    skipAutosave.current = true
    setTitle(task.title)
    setDescription(task.description)
    setPriority(task.priority)
    setFeatureIds(task.feature_ids || [])
    setAssigneeId(task.assignee_id)
    setSprintId(task.sprint_id)
    setSpec(task.spec || { goal: '', criteria: [], details: '' })
    setTab('details')
    setSaveStatus('idle')
    setError('')
    const t = window.setTimeout(() => {
      skipAutosave.current = false
    }, 50)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id])

  useEffect(() => {
    api<TaskMockup[]>(`/api/projects/${projectId}/tasks/${task.id}/mockups`).then(setMockups)
    api<Commit[]>(`/api/projects/${projectId}/tasks/${task.id}/commits`).then(setCommits)
    api<Document[]>(`/api/projects/${projectId}/tasks/${task.id}/documents`).then(setLinkedDocs)
    api<Document[]>(`/api/projects/${projectId}/documents?all=true`).then(setAllDocs).catch(() => setAllDocs([]))
    api<SprintDetail[]>(`/api/projects/${projectId}/sprints`).then(setSprints).catch(() => setSprints([]))
    setDocPick('')
  }, [projectId, task.id])

  async function linkDoc() {
    if (!docPick) return
    const doc = await api<Document>(`/api/projects/${projectId}/tasks/${task.id}/documents`, {
      method: 'POST',
      body: JSON.stringify({ document_id: docPick }),
    })
    setLinkedDocs((prev) =>
      prev.some((d) => d.id === doc.id) ? prev : [...prev, doc].sort((a, b) => a.name.localeCompare(b.name)),
    )
    setDocPick('')
  }

  async function unlinkDoc(documentId: string) {
    await api(`/api/projects/${projectId}/tasks/${task.id}/documents/${documentId}`, {
      method: 'DELETE',
    })
    setLinkedDocs((prev) => prev.filter((d) => d.id !== documentId))
  }

  async function persist() {
    if (skipAutosave.current) return
    setSaveStatus('saving')
    setError('')
    try {
      const updated = await api<Task>(`/api/projects/${projectId}/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          description,
          priority,
          spec,
          feature_ids: featureIds,
          assignee_id: assigneeId,
          sprint_id: sprintId,
        }),
      })
      skipAutosave.current = true
      onUpdated(updated)
      setSaveStatus('saved')
      window.setTimeout(() => {
        skipAutosave.current = false
        setSaveStatus((s) => (s === 'saved' ? 'idle' : s))
      }, 800)
    } catch (err) {
      setSaveStatus('error')
      setError(err instanceof Error ? err.message : 'Save failed')
    }
  }

  useDebouncedEffect(
    persist,
    [
      title,
      description,
      priority,
      featureIds.join(','),
      assigneeId,
      sprintId,
      JSON.stringify(spec),
    ],
    400,
  )

  function toggleFeature(id: string) {
    setFeatureIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  async function remove() {
    if (!confirm('Delete this task?')) return
    await api(`/api/projects/${projectId}/tasks/${task.id}`, { method: 'DELETE' })
    onDeleted(task.id)
  }

  function addCriterion() {
    setSpec((s) => ({
      ...s,
      criteria: [...s.criteria, { id: crypto.randomUUID(), text: '', done: false }],
    }))
  }

  async function addIframe(e: FormEvent) {
    e.preventDefault()
    const m = await api<TaskMockup>(`/api/projects/${projectId}/tasks/${task.id}/mockups`, {
      method: 'POST',
      body: JSON.stringify({ url: iframeUrl, title: 'Embed' }),
    })
    setMockups((prev) => [...prev, m])
    setIframeUrl('')
  }

  async function uploadMockup(file: File, kind: string) {
    const fd = new FormData()
    fd.append('file', file)
    fd.append('kind', kind)
    fd.append('title', file.name)
    const res = await fetch(`/api/projects/${projectId}/tasks/${task.id}/mockups/upload`, {
      method: 'POST',
      headers: authHeaders(),
      body: fd,
    })
    if (!res.ok) throw new Error('Upload failed')
    const m = (await res.json()) as TaskMockup
    setMockups((prev) => [...prev, m])
  }

  const rawMockup = (id: string) =>
    `/api/projects/${projectId}/mockups/${id}/raw?token=${encodeURIComponent(getToken() || '')}`

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <div>
            <div className="row-between">
              <span className="task-num">TASK-{task.task_number}</span>
              <span className={`save-hint ${saveStatus}`}>
                {saveStatus === 'saving' && 'Saving…'}
                {saveStatus === 'saved' && 'Saved'}
                {saveStatus === 'error' && 'Error'}
              </span>
            </div>
            <input
              className="title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <button type="button" className="ghost" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="tabs">
          {(['details', 'spec', 'docs', 'mockups', 'commits'] as Tab[]).map((t) => (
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

        <div className="drawer-body">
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
              <label>
                Sprint
                <select
                  value={sprintId ?? ''}
                  onChange={(e) => setSprintId(e.target.value || null)}
                >
                  <option value="">No sprint</option>
                  {sprints
                    .filter((s) => s.status !== 'completed' || s.id === task.sprint_id)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.status})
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
                />
              </label>
              <div className="stack tight task-danger-actions">
                {sprintId && (
                  <button
                    type="button"
                    className="ghost"
                    onClick={async () => {
                      if (!confirm('Remove this task from its sprint?')) return
                      setSprintId(null)
                      setSaveStatus('saving')
                      try {
                        const updated = await api<Task>(
                          `/api/projects/${projectId}/tasks/${task.id}`,
                          {
                            method: 'PATCH',
                            body: JSON.stringify({ sprint_id: null }),
                          },
                        )
                        onUpdated(updated)
                        setSaveStatus('saved')
                      } catch (err) {
                        setSaveStatus('error')
                        setError(err instanceof Error ? err.message : 'Remove failed')
                      }
                    }}
                  >
                    Remove from sprint
                  </button>
                )}
                <button type="button" className="danger" onClick={remove}>
                  Delete task
                </button>
              </div>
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
                  placeholder="What exactly should this feature achieve?"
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

          {tab === 'docs' && (
            <div className="stack">
              <div className="inline-form">
                <select value={docPick} onChange={(e) => setDocPick(e.target.value)}>
                  <option value="">Link a document…</option>
                  {linkableDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.pinned ? '[pinned] ' : ''}
                      {d.name} ({d.kind})
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => linkDoc().catch((e) => setError(e.message))} disabled={!docPick}>
                  Link
                </button>
              </div>
              {linkableDocs.length === 0 && allDocs.length === 0 && (
                <p className="muted">
                  No documents yet. Create one in{' '}
                  <Link to={`/projects/${projectId}/documents`}>Documents</Link>.
                </p>
              )}
              {linkedDocs.length === 0 ? (
                <p className="muted">No documents linked to this task.</p>
              ) : (
                <ul className="task-doc-list">
                  {linkedDocs.map((d) => (
                    <li key={d.id} className="task-doc-row">
                      <Link to={`/projects/${projectId}/documents`} className="task-doc-link">
                        {d.pinned ? '[pinned] ' : ''}
                        {d.name}
                        <small className="muted"> {d.kind}</small>
                      </Link>
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => unlinkDoc(d.id).catch((e) => setError(e.message))}
                      >
                        Unlink
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'mockups' && (
            <div className="stack">
              <form className="inline-form" onSubmit={addIframe}>
                <input
                  placeholder="Figma / iframe URL"
                  value={iframeUrl}
                  onChange={(e) => setIframeUrl(e.target.value)}
                  required
                />
                <button type="submit">Embed</button>
              </form>
              <div className="inline-form">
                <label className="file-btn">
                  Upload HTML
                  <input
                    type="file"
                    accept=".html,.htm"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadMockup(f, 'html')
                    }}
                  />
                </label>
                <label className="file-btn">
                  Upload file / PDF / image
                  <input
                    type="file"
                    accept="image/*,.pdf,.html"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadMockup(f, 'file')
                    }}
                  />
                </label>
              </div>
              {mockups.map((m) => (
                <div key={m.id} className="mockup-block">
                  <div className="row-between">
                    <strong>{m.title || m.kind}</strong>
                    <button
                      type="button"
                      className="ghost"
                      onClick={async () => {
                        await api(
                          `/api/projects/${projectId}/tasks/${task.id}/mockups/${m.id}`,
                          { method: 'DELETE' },
                        )
                        setMockups((prev) => prev.filter((x) => x.id !== m.id))
                      }}
                    >
                      Remove
                    </button>
                  </div>
                  {m.kind === 'iframe' && m.url && (
                    <iframe title={m.title} src={m.url} className="mockup-frame" />
                  )}
                  {m.kind === 'html' && m.file_path && (
                    <iframe
                      title={m.title}
                      src={rawMockup(m.id)}
                      className="mockup-frame"
                      sandbox="allow-scripts"
                    />
                  )}
                  {m.kind === 'file' && m.file_path && (
                    m.mime?.startsWith('image/') ? (
                      <img src={rawMockup(m.id)} alt={m.title} className="mockup-img" />
                    ) : (
                      <iframe title={m.title} src={rawMockup(m.id)} className="mockup-frame" />
                    )
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'commits' && (
            <div className="stack">
              <p className="muted">
                Commits that mention <code>TASK-{task.task_number}</code> or{' '}
                <code>#{task.task_number}</code> link automatically when repos are synced.
              </p>
              {commits.length === 0 && (
                <p className="muted">No linked commits yet. Sync from Settings after pushing.</p>
              )}
              <ul className="commit-list">
                {commits.map((c) => (
                  <li key={c.id}>
                    <code>{c.sha.slice(0, 7)}</code>
                    <span className="badge">{c.repo_name}</span>
                    <span>{c.message.split('\n')[0]}</span>
                    {c.html_url && (
                      <a href={c.html_url} target="_blank" rel="noreferrer">
                        GitHub
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
