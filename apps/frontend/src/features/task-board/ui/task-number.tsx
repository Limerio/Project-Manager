import type { Task } from '@/shared/api'

interface Props {
  task: Task
}

export const TaskNumber = ({ task }: Props) => (
  <span className="font-mono text-[0.7rem] font-medium text-muted-foreground">
    TASK-{task.task_number}
  </span>
)
