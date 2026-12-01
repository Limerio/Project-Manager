import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'

import { accountQueries, projectQueries } from '@/shared/api'
import { clearToken } from '@/shared/auth'
import { useFeedback } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { FeedbackMessage } from '@/shared/ui/feedback-message'

import { CreateProjectForm } from './create-project-form'

export const ProjectsPage = () => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: user } = useSuspenseQuery(accountQueries.currentUser())
  const { data: projects } = useSuspenseQuery(projectQueries.list())
  const { feedback, report } = useFeedback()

  const signOut = async () => {
    clearToken()
    await navigate({ to: '/login' })
    queryClient.clear()
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-border bg-[rgba(7,8,9,0.85)] px-[1.2rem] py-[0.8rem] backdrop-blur-[16px]">
        <h1 className="text-base font-[650] tracking-[-0.02em]">Projects</h1>
        <CreateProjectForm report={report} />
        <div className="flex items-center gap-[0.8rem]">
          <span className="rounded-md border border-border bg-secondary px-[0.55rem] py-[0.28rem] text-[0.82rem] text-muted-foreground">
            {user.name}
          </span>
          <Button variant="outline" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto w-[min(1120px,100%)] px-[1.35rem] pt-[1.6rem] pb-[2.4rem]">
        <section className="mb-10">
          <h1 className="mb-1 text-[clamp(1.6rem,2.8vw,2.1rem)] tracking-[-0.03em]">Workspace</h1>
          <p className="my-4 text-muted-foreground">Boards, specs, mockups, commits, and docs.</p>
        </section>

        <FeedbackMessage feedback={feedback} className="my-4" />
        {projects.length === 0 ? (
          <p className="py-8 text-muted-foreground">
            No projects yet. Create one from the bar above.
          </p>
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
    </div>
  )
}
