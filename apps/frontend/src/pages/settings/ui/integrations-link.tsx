import { Link } from '@tanstack/react-router'
import { cn } from 'cn'

import { buttonVariants } from '@/shared/ui/button-variants'
import { Panel } from '@/shared/ui/panel'

interface Props {
  projectId: string
}

export const IntegrationsLink = ({ projectId }: Props) => (
  <Panel className="gap-3">
    <h2 className="text-base font-semibold">Integrations</h2>
    <p className="text-sm text-muted-foreground">
      Configure email and Discord alerts, plus the stalled-task threshold for this project.
    </p>
    <Link
      to="/projects/$projectId/integrations"
      params={{ projectId }}
      className={cn(buttonVariants({ variant: 'outline' }), 'justify-self-start')}
    >
      Manage integrations
    </Link>
  </Panel>
)
