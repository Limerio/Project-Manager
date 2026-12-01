import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, sprintQueries } from '@/shared/api'
import { emptyToNull } from '@/shared/lib/date-range'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { useAppForm } from '@/shared/ui/form'

import { endsAfterStart, sprintShape } from '../model/sprint-form'

interface Props {
  projectId: string
  report: FeedbackReport
  onClose: () => void
  onCreated: (sprintId: string) => void
}

const createSchema = z
  .object({ ...sprintShape, objectives: z.string() })
  .refine(endsAfterStart.check, endsAfterStart.issue)

export const CreateSprintForm = ({ projectId, report, onClose, onCreated }: Props) => {
  const queryClient = useQueryClient()
  const create = $api.useMutation('post', '/api/projects/{project_id}/sprints', {
    onSuccess: () => queryClient.invalidateQueries(sprintQueries.list(projectId)),
  })
  const form = useAppForm({
    defaultValues: { name: '', goal: '', starts_on: '', ends_on: '', objectives: '' },
    validators: { onSubmit: createSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        const sprint = await create.mutateAsync({
          params: { path: { project_id: projectId } },
          body: {
            name: value.name.trim(),
            goal: value.goal.trim(),
            starts_on: emptyToNull(value.starts_on),
            ends_on: emptyToNull(value.ends_on),
            objectives: value.objectives
              .split('\n')
              .map((line) => line.trim())
              .filter((line) => line !== ''),
          },
        })
        onCreated(sprint.id)
        onClose()
        report.success('Sprint created')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <form.AppForm>
      <form.FormElement className="grid gap-[0.45rem] rounded-md border border-border bg-background p-[0.55rem]">
        <form.AppField name="name">
          {(field) => <field.TextField placeholder="Sprint name…" autoFocus />}
        </form.AppField>
        <form.AppField name="goal">
          {(field) => <field.TextareaField placeholder="Sprint goal…" rows={2} />}
        </form.AppField>
        <div className="grid grid-cols-2 gap-[0.65rem] max-[800px]:grid-cols-1">
          <form.AppField name="starts_on">
            {(field) => <field.TextField label="Starts" type="date" />}
          </form.AppField>
          <form.AppField name="ends_on">
            {(field) => <field.TextField label="Ends" type="date" />}
          </form.AppField>
        </div>
        <form.AppField name="objectives">
          {(field) => <field.TextareaField placeholder="Objectives (one per line)…" rows={3} />}
        </form.AppField>
        <div className="flex gap-[0.45rem]">
          <form.SubmitButton>Create</form.SubmitButton>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form.FormElement>
    </form.AppForm>
  )
}
