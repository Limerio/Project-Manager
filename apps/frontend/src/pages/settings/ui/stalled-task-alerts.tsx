import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, accountQueries, projectQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { useAppForm } from '@/shared/ui/form'
import { Panel } from '@/shared/ui/panel'

const thresholdSchema = z.object({
  days: z.string().regex(/^(?:[0-9]|[12][0-9]|30)$/, 'Enter a whole number from 0 to 30'),
})

interface Props {
  projectId: string
  report: FeedbackReport
}

export const StalledTaskAlerts = ({ projectId, report }: Props) => {
  const queryClient = useQueryClient()
  const { data: user } = useSuspenseQuery(accountQueries.currentUser())
  const { data: members } = useSuspenseQuery(projectQueries.members(projectId))
  const { data: settings } = useSuspenseQuery(projectQueries.stalledTaskAlerts(projectId))
  const canEdit = members.some(({ user_id, role }) => user_id === user.id && role === 'owner')
  const save = $api.useMutation('put', '/api/projects/{project_id}/stalled-task-alerts')
  const form = useAppForm({
    defaultValues: { days: String(settings.days_in_column) },
    validators: { onSubmit: thresholdSchema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        const saved = await save.mutateAsync({
          params: { path: { project_id: projectId } },
          body: { days_in_column: Number(value.days) },
        })
        queryClient.setQueryData(projectQueries.stalledTaskAlerts(projectId).queryKey, saved)
        formApi.reset({ days: String(saved.days_in_column) })
        report.success('Stalled task alerts saved')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Panel className="gap-3">
      <h2 className="text-base font-semibold">Stalled task alerts</h2>
      <p className="text-sm text-muted-foreground">
        Email project members when someone else&apos;s assigned task sits in the same column too
        long. Done columns are ignored.
      </p>
      {canEdit ? (
        <form.AppForm>
          <form.FormElement className="flex flex-wrap items-end gap-2">
            <form.AppField name="days">
              {(field) => (
                <field.TextField
                  label="Days in the same column (0 turns alerts off)"
                  type="number"
                  min={0}
                  max={30}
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
          {settings.days_in_column === 0 ? 'Off' : `${settings.days_in_column} days`}
        </p>
      )}
    </Panel>
  )
}
