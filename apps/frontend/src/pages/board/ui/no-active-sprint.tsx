import { CalendarDays } from 'lucide-react'

import { ButtonLink } from '@/shared/ui/button-link'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty'

interface Props {
  projectId: string
}

export const NoActiveSprint = ({ projectId }: Props) => (
  <Empty>
    <EmptyHeader>
      <EmptyMedia variant="icon" className="size-12 bg-secondary">
        <CalendarDays aria-hidden="true" className="size-5" />
      </EmptyMedia>
      <EmptyTitle className="text-xl font-semibold">No sprints started yet</EmptyTitle>
      <EmptyDescription>Start a sprint to open the board and work on its tasks.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <ButtonLink to="/projects/$projectId/sprints" params={{ projectId }}>
        Go to Sprints
      </ButtonLink>
    </EmptyContent>
  </Empty>
)
