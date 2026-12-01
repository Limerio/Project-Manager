import { useState } from 'react'

import { useUpdateTask } from '@/entities/task'
import type { Task } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Input } from '@/shared/ui/input'
import { Panel } from '@/shared/ui/panel'

import { searchTasks } from '../model/search-tasks'

interface Props {
  projectId: string
  sprintId: string
  backlog: readonly Task[]
  report: FeedbackReport
}

export const PullTasks = ({ projectId, sprintId, backlog, report }: Props) => {
  const [search, setSearch] = useState('')
  const updateTask = useUpdateTask(projectId)
  const matches = searchTasks(backlog, search)

  const pull = async (task: Task) => {
    report.clear()
    try {
      await updateTask(task.id, { sprint_id: sprintId })
      setSearch('')
      report.success(`Pulled TASK-${task.task_number}`)
    } catch (error) {
      report.failure(error)
    }
  }

  return (
    <Panel>
      <h3>Pull into sprint</h3>
      <p className="my-[0.8rem] text-[0.8rem] leading-[1.4] text-muted-foreground">
        Search unassigned tasks by title or number.
      </p>
      {backlog.length === 0 ? (
        <p className="text-muted-foreground">No unassigned tasks available.</p>
      ) : (
        <div className="my-3 grid gap-[0.45rem]">
          <Input
            type="search"
            placeholder="Search tasks…"
            aria-label="Search tasks"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search.trim() !== '' && matches.length === 0 && (
            <p className="text-muted-foreground">No matches.</p>
          )}
          <ul className="grid max-h-56 gap-[0.3rem] overflow-auto empty:hidden">
            {matches.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className="grid w-full grid-cols-[auto_1fr] items-center gap-[0.45rem] rounded-md border border-border bg-background px-[0.55rem] py-[0.45rem] text-left font-semibold hover:border-border-strong hover:bg-secondary"
                  onClick={() => void pull(task)}
                >
                  <code>TASK-{task.task_number}</code>
                  <span className="truncate">{task.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  )
}
