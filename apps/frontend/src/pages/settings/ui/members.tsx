import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, projectQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Badge } from '@/shared/ui/badge'
import { useAppForm } from '@/shared/ui/form'
import { Panel } from '@/shared/ui/panel'

const memberSchema = z.object({ email: z.email('Enter a valid email') })

interface Props {
  projectId: string
  report: FeedbackReport
}

export const Members = ({ projectId, report }: Props) => {
  const queryClient = useQueryClient()
  const { data: members } = useSuspenseQuery(projectQueries.members(projectId))
  const add = $api.useMutation('post', '/api/projects/{project_id}/members', {
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries(projectQueries.members(projectId)),
        queryClient.invalidateQueries(projectQueries.board(projectId)),
      ]),
  })
  const form = useAppForm({
    defaultValues: { email: '' },
    validators: { onSubmit: memberSchema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        await add.mutateAsync({ params: { path: { project_id: projectId } }, body: value })
        formApi.reset()
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Panel className="gap-3">
      <h2 className="text-base font-semibold">Members</h2>
      <ul className="grid gap-2">
        {members.map((member) => (
          <li
            key={member.user_id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background px-[0.6rem] py-2"
          >
            <div className="min-w-0 wrap-anywhere">
              <strong>{member.name}</strong>
              <p className="text-sm text-muted-foreground">{member.email}</p>
            </div>
            <Badge>{member.role}</Badge>
          </li>
        ))}
      </ul>
      <form.AppForm>
        <form.FormElement className="flex flex-wrap items-center gap-[0.45rem]">
          <form.AppField name="email">
            {(field) => (
              <field.TextField
                type="email"
                aria-label="Member email"
                placeholder="colleague@email.com"
              />
            )}
          </form.AppField>
          <form.SubmitButton>Add member</form.SubmitButton>
        </form.FormElement>
      </form.AppForm>
    </Panel>
  )
}
