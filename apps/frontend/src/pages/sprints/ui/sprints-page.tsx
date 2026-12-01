import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { projectQueries, sprintQueries } from '@/shared/api'
import { useFeedback } from '@/shared/lib/use-feedback'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { ProjectTopbar } from '@/shared/ui/project-topbar'

import { SprintDetails } from './sprint-details'
import { SprintSidebar } from './sprint-sidebar'

const route = getRouteApi('/_authed/projects/$projectId/sprints/')

export const SprintsPage = () => {
  const { projectId } = route.useParams()
  const { data: sprints } = useSuspenseQuery(sprintQueries.list(projectId))
  const { data: board } = useSuspenseQuery(projectQueries.board(projectId))
  const { feedback, report } = useFeedback()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const taskCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { sprint_id: sprintId } of board.tasks) {
      if (sprintId !== null) counts.set(sprintId, (counts.get(sprintId) ?? 0) + 1)
    }
    return counts
  }, [board.tasks])

  const selected =
    sprints.find(({ id }) => id === selectedId) ??
    sprints.find(({ status }) => status === 'active') ??
    sprints[0]

  return (
    <div className="flex min-h-screen flex-col overflow-hidden">
      <ProjectTopbar projectId={projectId} title="Sprints" />
      <main className="grid min-h-0 w-full flex-1 grid-cols-[minmax(240px,280px)_minmax(0,1fr)] border-t border-border max-[800px]:grid-cols-1 max-[800px]:grid-rows-[auto_1fr]">
        <SprintSidebar
          projectId={projectId}
          sprints={sprints}
          taskCounts={taskCounts}
          selectedId={selected?.id}
          onSelect={setSelectedId}
          report={report}
        />
        <section className="min-w-0 overflow-auto bg-background px-5 pt-[1.1rem] pb-6">
          <FeedbackMessage feedback={feedback} className="my-4" />
          {selected === undefined ? (
            <p className="my-4 text-muted-foreground">Select or create a sprint.</p>
          ) : (
            <SprintDetails
              key={selected.id}
              projectId={projectId}
              sprint={selected}
              taskCount={taskCounts.get(selected.id) ?? 0}
              report={report}
              onSelect={setSelectedId}
            />
          )}
        </section>
      </main>
    </div>
  )
}
