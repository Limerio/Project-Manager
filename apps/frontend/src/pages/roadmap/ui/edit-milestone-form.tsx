import type { RoadmapItem, SprintDetail } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { useAppForm } from '@/shared/ui/form'

import { useMilestones } from '../api/use-milestones'
import { milestoneBody, milestoneForm, milestoneSchema, PLANNING_FIELDS } from '../model/milestone'
import { MilestoneFields } from './milestone-fields'

interface Props {
  projectId: string
  item: RoadmapItem
  sprints: readonly SprintDetail[]
  report: FeedbackReport
  onClose: () => void
}

export const EditMilestoneForm = ({ projectId, item, sprints, report, onClose }: Props) => {
  const { update } = useMilestones(projectId, report.failure)
  const form = useAppForm({
    defaultValues: milestoneForm(item),
    validators: { onSubmit: milestoneSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        await update.mutateAsync({
          params: { path: { project_id: projectId, item_id: item.id } },
          body: milestoneBody(value),
        })
        onClose()
        report.success('Saved')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <form.AppForm>
      <form.FormElement
        className="my-3 grid gap-[0.45rem]"
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <form.AppField name="title">
          {(field) => <field.TextField aria-label="Title" />}
        </form.AppField>
        <form.AppField name="description">
          {(field) => <field.TextareaField aria-label="Description" rows={3} />}
        </form.AppField>
        <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
          <MilestoneFields
            form={form}
            fields={PLANNING_FIELDS}
            sprints={sprints}
            sprintLabel="Sprint"
            sprintFirst
          />
        </div>
        <div className="flex gap-[0.45rem]">
          <form.SubmitButton>Save</form.SubmitButton>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form.FormElement>
    </form.AppForm>
  )
}
