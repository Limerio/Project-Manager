import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Project, ProjectBoard, ProjectMember, ProjectRepo } from '../api/types'

type GithubStatus = {
  connected: boolean
  login: string | null
  configured: boolean
}

export function SettingsPage() {
  const { id = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [project, setProject] = useState<Project | null>(null)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [repos, setRepos] = useState<ProjectRepo[]>([])
  const [github, setGithub] = useState<GithubStatus | null>(null)
  const [kind, setKind] = useState<'github' | 'local'>('github')
  const [name, setName] = useState('')
  const [githubRepo, setGithubRepo] = useState('')
  const [localPath, setLocalPath] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function loadRepos() {
    const list = await api<ProjectRepo[]>(`/api/projects/${id}/repos`)
    setRepos(list)
  }

  async function loadGithub() {
    const status = await api<GithubStatus>('/api/auth/github')
    setGithub(status)
  }

  useEffect(() => {
    api<ProjectBoard>(`/api/projects/${id}`).then((b) => setProject(b.project))
    api<ProjectMember[]>(`/api/projects/${id}/members`).then(setMembers)
    loadRepos().catch((err) => setError(err instanceof Error ? err.message : 'Load failed'))
    loadGithub().catch(() => setGithub({ connected: false, login: null, configured: false }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    const gh = searchParams.get('github')
    if (!gh) return
    if (gh === 'connected') {
      setMessage('GitHub connected')
      loadGithub().catch(() => {})
    } else if (gh === 'error') {
      setError(searchParams.get('message') || 'GitHub connection failed')
    }
    searchParams.delete('github')
    searchParams.delete('message')
    setSearchParams(searchParams, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function connectGithub() {
    setError('')
    setMessage('')
    try {
      const res = await api<{ url: string }>('/api/auth/github', {
        method: 'POST',
        body: JSON.stringify({ return_to: window.location.pathname }),
      })
      window.location.href = res.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connect GitHub failed')
    }
  }

  async function disconnectGithub() {
    setError('')
    setMessage('')
    try {
      await api('/api/auth/github', { method: 'DELETE' })
      await loadGithub()
      setMessage('GitHub disconnected')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Disconnect failed')
    }
  }

  async function addRepo(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const body =
        kind === 'github'
          ? {
              name: name.trim() || githubRepo.trim(),
              kind: 'github',
              github_repo: githubRepo.trim(),
            }
          : {
              name: name.trim() || localPath.trim().split('/').filter(Boolean).pop() || 'local',
              kind: 'local',
              local_path: localPath.trim(),
            }
      await api<ProjectRepo>(`/api/projects/${id}/repos`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      setName('')
      setGithubRepo('')
      setLocalPath('')
      await loadRepos()
      setMessage('Repository added')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add repo failed')
    }
  }

  async function removeRepo(repoId: string) {
    setError('')
    setMessage('')
    try {
      await api(`/api/projects/${id}/repos/${repoId}`, { method: 'DELETE' })
      await loadRepos()
      setMessage('Repository removed')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remove failed')
    }
  }

  async function syncCommits() {
    setError('')
    setMessage('')
    try {
      const res = await api<{ synced: number; errors?: string[] }>(
        `/api/projects/${id}/commits/sync`,
        { method: 'POST' },
      )
      const extra =
        res.errors && res.errors.length > 0 ? ` (${res.errors.length} repo error(s))` : ''
      setMessage(`Synced ${res.synced} commits${extra}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed')
    }
  }

  async function addMember(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const m = await api<ProjectMember>(`/api/projects/${id}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: memberEmail }),
      })
      setMembers((prev) => {
        const rest = prev.filter((x) => x.user_id !== m.user_id)
        return [...rest, m]
      })
      setMemberEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add member failed')
    }
  }

  if (!project) return <p className="muted">Loading…</p>

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-lockup">
          <Link to={`/projects/${id}`} className="nav-back">
            Board
          </Link>
          <span className="crumb">/</span>
          <h1>Settings</h1>
        </div>
        <nav className="topbar-actions">
          <Link to={`/projects/${id}`}>Board</Link>
          <Link to={`/projects/${id}/sprints`}>Sprints</Link>
          <Link to={`/projects/${id}/documents`}>Documents</Link>
        </nav>
      </header>
      <main className="page narrow">
        <h1>Project settings</h1>
        {message && <p className="ok">{message}</p>}
        {error && <p className="error">{error}</p>}

        <section className="stack panel">
          <h2>GitHub account</h2>
          <p className="muted">
            Connect your GitHub account once. Commit sync uses that OAuth token — no personal
            access token per repo.
          </p>
          {github?.connected ? (
            <div className="row-between">
              <p>
                Connected as <strong>@{github.login}</strong>
              </p>
              <button type="button" className="ghost" onClick={disconnectGithub}>
                Disconnect
              </button>
            </div>
          ) : (
            <div className="inline-form">
              <button
                type="button"
                onClick={connectGithub}
                disabled={github !== null && !github.configured}
              >
                Connect GitHub
              </button>
              {github && !github.configured && (
                <span className="muted">
                  Server needs <code>GITHUB_CLIENT_ID</code> / <code>GITHUB_CLIENT_SECRET</code>
                </span>
              )}
            </div>
          )}
        </section>

        <section className="stack panel">
          <div className="row-between">
            <h2>Repositories</h2>
            <button type="button" className="ghost" onClick={syncCommits} disabled={repos.length === 0}>
              Sync all
            </button>
          </div>
          <p className="muted">
            Add as many GitHub or local repos as you need. Commits mentioning{' '}
            <code>TASK-123</code> or <code>#123</code> auto-link to tasks on sync.
          </p>

          <ul className="repo-list">
            {repos.length === 0 && <li className="muted">No repositories yet.</li>}
            {repos.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>{r.name}</strong>
                  <span className="badge">{r.kind}</span>
                  <p className="muted mono">
                    {r.kind === 'github' ? r.github_repo : r.local_path}
                  </p>
                </div>
                <button type="button" className="ghost" onClick={() => removeRepo(r.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <form className="stack tight" onSubmit={addRepo}>
            <div className="inline-form">
              <button
                type="button"
                className={`ghost ${kind === 'github' ? 'open' : ''}`}
                onClick={() => setKind('github')}
              >
                GitHub
              </button>
              <button
                type="button"
                className={`ghost ${kind === 'local' ? 'open' : ''}`}
                onClick={() => setKind('local')}
              >
                Local
              </button>
            </div>
            <label>
              Label
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={kind === 'github' ? 'Frontend' : 'Backend'}
              />
            </label>
            {kind === 'github' ? (
              <label>
                GitHub repo (owner/name)
                <input
                  value={githubRepo}
                  onChange={(e) => setGithubRepo(e.target.value)}
                  placeholder="acme/app"
                  required
                />
              </label>
            ) : (
              <label>
                Local git path
                <input
                  value={localPath}
                  onChange={(e) => setLocalPath(e.target.value)}
                  placeholder="/home/you/code/my-repo"
                  required
                />
              </label>
            )}
            <button type="submit">Add repository</button>
          </form>
        </section>

        <form className="stack panel" onSubmit={addMember}>
          <h2>Members</h2>
          <ul className="member-list">
            {members.map((m) => (
              <li key={m.user_id}>
                <strong>{m.name}</strong>
                <span className="muted">{m.email}</span>
                <span className="badge">{m.role}</span>
              </li>
            ))}
          </ul>
          <div className="inline-form">
            <input
              type="email"
              placeholder="colleague@email.com"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              required
            />
            <button type="submit">Add member</button>
          </div>
        </form>
      </main>
    </div>
  )
}
