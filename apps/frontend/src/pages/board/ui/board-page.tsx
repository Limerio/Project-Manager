import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useMemo, useState } from 'react'

import { EditTaskDrawer } from '@/features/edit-task'
import { TaskBoard, useMoveTask } from '@/features/task-board'
import { projectQueries, sprintQueries } from '@/shared/api'
import { useFeedback } from '@/shared/lib/use-feedback'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { ProjectTopbar } from '@/shared/ui/project-topbar'

import { filterTasks, NO_FILTER } from '../model/board-filter'
import { useBoardEvents } from '../model/use-board-events'
import { BoardToolbar } from './board-toolbar'
import { NoActiveSprint } from './no-active-sprint'

const route = getRouteApi('/_authed/projects/$projectId/')

export const BoardPage = () => {
  const { projectId } = route.useParams()
  const { data: board } = useSuspenseQuery(projectQueries.board(projectId))
  const { data: sprints } = useSuspenseQuery(sprintQueries.list(projectId))
  const { data: commitCounts } = useSuspenseQuery(projectQueries.commitCounts(projectId))
  const { feedback, report } = useFeedback()
  const [filter, setFilter] = useState(NO_FILTER)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const moveTask = useMoveTask(projectId, report.failure)

  useBoardEvents(projectId)

  const countsByTask = useMemo(
    () => new Map(commitCounts.map(({ task_id, count }) => [task_id, count])),
    [commitCounts],
  )
  const activeSprint = sprints.find(({ status }) => status === 'active')
  const selected = board.tasks.find(({ id }) => id === selectedId)

  return (
    <div className="flex min-h-screen flex-col overflow-hidden">
      <ProjectTopbar projectId={projectId} title={board.project.name} />
      {activeSprint === undefined ? (
        <NoActiveSprint projectId={projectId} />
      ) : (
        <>
          <BoardToolbar
            projectId={projectId}
            features={board.features}
            members={board.members}
            filter={filter}
            onFilterChange={setFilter}
            report={report}
          />
          <FeedbackMessage feedback={feedback} className="px-[1.15rem] py-2" />
          <TaskBoard
            board={board}
            tasks={filterTasks(board.tasks, activeSprint.id, filter)}
            commitCounts={countsByTask}
            onMove={(taskId, { columnId, position }) =>
              moveTask.mutate({
                params: { path: { project_id: projectId, task_id: taskId } },
                body: { column_id: columnId, position },
              })
            }
            onOpenTask={({ id }) => setSelectedId(id)}
          />
          {selected && (
            <EditTaskDrawer
              key={selected.id}
              projectId={projectId}
              task={selected}
              features={board.features}
              members={board.members}
              onClose={() => setSelectedId(null)}
            />
          )}
        </>
      )}
    </div>
  )
}
