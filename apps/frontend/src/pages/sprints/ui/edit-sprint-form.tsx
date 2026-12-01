import { useQueryClient } from '@tanstack/react-query'

import { $api, sprintQueries, type SprintDetail } from '@/shared/api'
import { emptyToNull } from '@/shared/lib/date-range'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { useAppForm } from '@/shared/ui/form'
import { Panel } from '@/shared/ui/panel'

import { sprintSchema } from '../model/sprint-form'

interface Props {
  projectId: string
  sprint: SprintDetail
  isReadOnly: boolean
  report: FeedbackReport
}

export const EditSprintForm = ({ projectId, sprint, isReadOnly, report }: Props) => {
  const queryClient = useQueryClient()
  const update = $api.useMutation('patch', '/api/projects/{project_id}/sprints/{sprint_id}', {
    onSuccess: () => queryClient.invalidateQueries(sprintQueries.list(projectId)),
  })
  const form = useAppForm({
    defaultValues: {
      name: sprint.name,
      goal: sprint.goal,
      starts_on: sprint.starts_on ?? '',
      ends_on: sprint.ends_on ?? '',
    },
    validators: { onSubmit: sprintSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        await update.mutateAsync({
          params: { path: { project_id: projectId, sprint_id: sprint.id } },
          body: {
            name: value.name,
            goal: value.goal,
            starts_on: emptyToNull(value.starts_on),
            ends_on: emptyToNull(value.ends_on),
          },
        })
        report.success('Sprint saved')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Panel>
      <form.AppForm>
        <form.FormElement className="grid gap-[0.9rem]">
          <form.AppField name="name">
            {(field) => <field.TextField label="Name" disabled={isReadOnly} />}
          </form.AppField>
          <form.AppField name="goal">
            {(field) => <field.TextareaField label="Goal" rows={3} disabled={isReadOnly} />}
          </form.AppField>
          <div className="grid grid-cols-2 gap-[0.65rem] max-[800px]:grid-cols-1">
            <form.AppField name="starts_on">
              {(field) => <field.TextField label="Starts" type="date" disabled={isReadOnly} />}
            </form.AppField>
            <form.AppField name="ends_on">
              {(field) => <field.TextField label="Ends" type="date" disabled={isReadOnly} />}
            </form.AppField>
          </div>
          {!isReadOnly && <form.SubmitButton>Save</form.SubmitButton>}
        </form.FormElement>
      </form.AppForm>
    </Panel>
  )
}
