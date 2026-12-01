import { cn } from 'cn'

import type { SprintDetail } from '@/shared/api'
import { pluralize } from '@/shared/lib/pluralize'
import { Badge } from '@/shared/ui/badge'

interface Props {
  title: string
  sprints: readonly SprintDetail[]
  taskCounts: ReadonlyMap<string, number>
  selectedId: string | undefined
  onSelect: (sprintId: string) => void
}

const objectiveProgress = ({ objectives }: SprintDetail): string =>
  objectives.length === 0
    ? ''
    : ` · ${objectives.filter(({ done }) => done).length}/${objectives.length}`

export const SprintGroup = ({ title, sprints, taskCounts, selectedId, onSelect }: Props) =>
  sprints.length === 0 ? null : (
    <div className="mt-[0.35rem]">
      <h3 className="mb-[0.35rem] text-[0.72rem] tracking-[0.06em] text-muted-foreground uppercase">
        {title}
      </h3>
      <ul className="grid gap-[0.35rem]">
        {sprints.map((sprint) => (
          <li key={sprint.id}>
            <button
              type="button"
              aria-current={sprint.id === selectedId}
              className={cn(
                'flex w-full flex-col items-stretch gap-[0.35rem] rounded-md border border-border bg-background px-[0.65rem] py-[0.6rem] text-left font-semibold hover:border-border-strong hover:bg-secondary',
                sprint.id === selectedId && 'border-border-strong bg-secondary',
              )}
              onClick={() => onSelect(sprint.id)}
            >
              <span className="truncate text-[0.9rem] font-[650]">{sprint.name}</span>
              <span className="flex items-center justify-between gap-2">
                <Badge variant={sprint.status}>{sprint.status}</Badge>
                <span className="text-muted-foreground">
                  {pluralize(taskCounts.get(sprint.id) ?? 0, 'task')}
                  {objectiveProgress(sprint)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
