import { ButtonLink } from '@/shared/ui/button-link'

interface Props {
  projectId: string
}

export const NoActiveSprint = ({ projectId }: Props) => (
  <div className="grid min-h-0 flex-1 place-content-center justify-items-center gap-[0.55rem] px-5 py-8 text-center">
    <h2 className="text-[1.35rem] tracking-[-0.02em]">No sprints started yet</h2>
    <p className="max-w-[28rem] text-muted-foreground">
      Start a sprint to open the board and work tasks for it.
    </p>
    <ButtonLink className="mt-[0.55rem]" to="/projects/$projectId/sprints" params={{ projectId }}>
      Go to Sprints
    </ButtonLink>
  </div>
)
