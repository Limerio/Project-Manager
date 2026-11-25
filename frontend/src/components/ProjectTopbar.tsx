import { Link, useLocation } from 'react-router-dom'

type Props = {
  projectId: string
  title: string
  backTo?: string
  backLabel?: string
  trailing?: React.ReactNode
}

export function ProjectTopbar({
  projectId,
  title,
  backTo = '/',
  backLabel = 'Projects',
  trailing,
}: Props) {
  const location = useLocation()
  const base = `/projects/${projectId}`

  const links = [
    { to: base, label: 'Board', match: (path: string) => path === base },
    {
      to: `${base}/sprints`,
      label: 'Sprints',
      match: (path: string) => path.startsWith(`${base}/sprints`),
    },
    {
      to: `${base}/roadmap`,
      label: 'Roadmap',
      match: (path: string) => path.startsWith(`${base}/roadmap`),
    },
    {
      to: `${base}/documents`,
      label: 'Docs',
      match: (path: string) => path.startsWith(`${base}/documents`),
    },
    {
      to: `${base}/settings`,
      label: 'Settings',
      match: (path: string) => path.startsWith(`${base}/settings`),
    },
  ]

  return (
    <header className="topbar">
      <div className="brand-lockup">
        <Link to={backTo} className="nav-back">
          {backLabel}
        </Link>
        <span className="crumb">/</span>
        <h1>{title}</h1>
      </div>
      <nav className="topbar-actions" aria-label="Project">
        {links.map((link) => {
          const active = link.match(location.pathname)
          return (
            <Link
              key={link.to}
              to={link.to}
              className={active ? 'nav-link active' : 'nav-link'}
              aria-current={active ? 'page' : undefined}
            >
              {link.label}
            </Link>
          )
        })}
        {trailing}
      </nav>
    </header>
  )
}
