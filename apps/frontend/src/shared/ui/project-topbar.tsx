import { Link, type LinkProps } from '@tanstack/react-router'
import type { ReactNode } from 'react'

interface Props {
  projectId: string
  title: string
  back?: ReactNode
  trailing?: ReactNode
}

const LINKS = [
  { to: '/projects/$projectId', label: 'Board', exact: true },
  { to: '/projects/$projectId/sprints', label: 'Sprints', exact: false },
  { to: '/projects/$projectId/roadmap', label: 'Roadmap', exact: false },
  { to: '/projects/$projectId/documents', label: 'Docs', exact: false },
  { to: '/projects/$projectId/settings', label: 'Settings', exact: false },
] as const satisfies { to: LinkProps['to']; label: string; exact: boolean }[]

export const ProjectTopbar = ({ projectId, title, back, trailing }: Props) => (
  <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-border bg-[rgba(7,8,9,0.85)] px-[1.2rem] py-[0.8rem] backdrop-blur-[16px]">
    <div className="flex min-w-0 items-baseline gap-[0.55rem]">
      <div className="text-[0.92rem] font-semibold text-muted-foreground hover:text-foreground">
        {back ?? <Link to="/">Projects</Link>}
      </div>
      <span className="text-border">/</span>
      <h1 className="truncate text-base font-[650] tracking-[-0.02em]">{title}</h1>
    </div>
    <nav
      className="flex flex-wrap items-center justify-end gap-[0.8rem] text-[0.9rem] font-semibold"
      aria-label="Project"
    >
      {LINKS.map(({ to, label, exact }) => (
        <Link
          key={to}
          to={to}
          params={{ projectId }}
          activeOptions={{ exact, includeSearch: false }}
          className="relative text-muted-foreground hover:text-foreground data-[status=active]:text-foreground data-[status=active]:after:absolute data-[status=active]:after:inset-x-0 data-[status=active]:after:-bottom-[0.55rem] data-[status=active]:after:h-0.5 data-[status=active]:after:rounded-xs data-[status=active]:after:bg-brand"
        >
          {label}
        </Link>
      ))}
      {trailing}
    </nav>
  </header>
)
