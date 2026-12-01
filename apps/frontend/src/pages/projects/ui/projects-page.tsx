import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { FolderKanban } from 'lucide-react'

import { projectQueries } from '@/shared/api'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'

import { CreateProjectForm } from './create-project-form'

export const ProjectsPage = () => {
  const { data: projects } = useSuspenseQuery(projectQueries.list())

  return (
    <main className="relative mx-auto flex w-[min(1120px,100%)] flex-1 flex-col px-[1.35rem] pt-[1.6rem] pb-[2.4rem]">
      <section className="mb-10 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-[clamp(1.6rem,2.8vw,2.1rem)] tracking-[-0.03em]">Workspace</h1>
          <p className="my-4 text-muted-foreground">Boards, specs, mockups, commits, and docs.</p>
        </div>
        {projects.length > 0 && <CreateProjectForm />}
      </section>

      {projects.length === 0 ? (
        <div className="grid flex-1 place-items-center [@media(min-height:40rem)]:absolute [@media(min-height:40rem)]:inset-x-0 [@media(min-height:40rem)]:top-1/2 [@media(min-height:40rem)]:-translate-y-1/2">
          <Empty className="max-w-md gap-5">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="size-12 bg-secondary">
                <FolderKanban aria-hidden="true" className="size-5" />
              </EmptyMedia>
              <EmptyTitle className="text-xl font-semibold">No projects yet</EmptyTitle>
              <EmptyDescription>
                Create your first project to organize tasks, docs, and mockups in one place.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <CreateProjectForm />
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-[0.9rem]">
          {projects.map(({ id, name, slug }) => (
            <li key={id}>
              <Link
                to="/projects/$projectId"
                params={{ projectId: id }}
                className="grid gap-[0.3rem] rounded-md border border-border bg-card p-4 transition-colors duration-100 hover:border-border-strong hover:bg-secondary"
              >
                <strong>{name}</strong>
                <span className="text-muted-foreground">{slug}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
