import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Project } from '../api/types'
import { useAuth } from '../auth/AuthContext'

export function ProjectList() {
  const { user, logout } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      const list = await api<Project[]>('/api/projects')
      setProjects(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const p = await api<Project>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name }),
      })
      setName('')
      setProjects((prev) => [p, ...prev])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed')
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand-lockup">
          <h1>Projects</h1>
        </div>
        <form className="inline-form topbar-create" onSubmit={onCreate}>
          <input
            placeholder="New project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <button type="submit">Create</button>
        </form>
        <div className="topbar-actions">
          <span className="user-chip">{user?.name}</span>
          <button type="button" className="ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="page">
        <section className="hero-strip">
          <div>
            <h1>Workspace</h1>
            <p className="muted">Boards, specs, mockups, commits, and docs.</p>
          </div>
        </section>

        {error && <p className="error">{error}</p>}
        {loading ? (
          <p className="muted">Loading…</p>
        ) : projects.length === 0 ? (
          <p className="empty">No projects yet. Create one from the bar above.</p>
        ) : (
          <ul className="project-grid">
            {projects.map((p) => (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="project-tile">
                  <strong>{p.name}</strong>
                  <span className="muted">{p.slug}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
