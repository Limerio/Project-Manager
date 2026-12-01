import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, accountQueries, projectQueries, sprintQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { useAppForm } from '@/shared/ui/form'
import { Panel } from '@/shared/ui/panel'

const durationSchema = z.object({
  duration: z.string().regex(/^(?:[0-9]|[1-8][0-9]|90)$/, 'Enter a whole number from 0 to 90'),
})

interface Props {
  projectId: string
  report: FeedbackReport
}

export const SprintAutomation = ({ projectId, report }: Props) => {
  const queryClient = useQueryClient()
  const { data: user } = useSuspenseQuery(accountQueries.currentUser())
  const { data: members } = useSuspenseQuery(projectQueries.members(projectId))
  const { data: settings } = useSuspenseQuery(sprintQueries.automation(projectId))
  const canEdit = members.some(({ user_id, role }) => user_id === user.id && role === 'owner')
  const save = $api.useMutation('put', '/api/projects/{project_id}/sprint-automation')
  const form = useAppForm({
    defaultValues: { duration: String(settings.duration_days) },
    validators: { onSubmit: durationSchema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        const saved = await save.mutateAsync({
          params: { path: { project_id: projectId } },
          body: { duration_days: Number(value.duration) },
        })
        queryClient.setQueryData(sprintQueries.automation(projectId).queryKey, saved)
        formApi.reset({ duration: String(saved.duration_days) })
        await queryClient.invalidateQueries(sprintQueries.list(projectId))
        report.success('Sprint automation saved')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Panel className="gap-3">
      <h2 className="text-base font-semibold">Sprint automation</h2>
      <p className="text-sm text-muted-foreground">
        Keep a planned sprint ready to start. Existing sprints keep their dates.
      </p>
      {canEdit ? (
        <form.AppForm>
          <form.FormElement className="flex flex-wrap items-end gap-2">
            <form.AppField name="duration">
              {(field) => (
                <field.TextField
                  label="Duration in days (0 turns automation off)"
                  type="number"
                  min={0}
                  max={90}
                  step={1}
                  required
                />
              )}
            </form.AppField>
            <form.SubmitButton>Save</form.SubmitButton>
          </form.FormElement>
        </form.AppForm>
      ) : (
        <p className="text-sm">
          {settings.duration_days === 0 ? 'Off' : `${settings.duration_days} days per sprint`}
        </p>
      )}
    </Panel>
  )
}
