import type { SprintDetail } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { useAppForm } from '@/shared/ui/form'
import { Panel } from '@/shared/ui/panel'

import { useMilestones } from '../api/use-milestones'
import {
  COLORS,
  emptyMilestone,
  milestoneBody,
  milestoneSchema,
  PLANNING_FIELDS,
} from '../model/milestone'
import { ColorField } from './color-field'
import { MilestoneFields } from './milestone-fields'

interface Props {
  projectId: string
  sprints: readonly SprintDetail[]
  milestoneCount: number
  report: FeedbackReport
  onClose: () => void
}

export const CreateMilestoneForm = ({
  projectId,
  sprints,
  milestoneCount,
  report,
  onClose,
}: Props) => {
  const { create } = useMilestones(projectId, report.failure)
  const form = useAppForm({
    defaultValues: emptyMilestone(COLORS[milestoneCount % COLORS.length]),
    validators: { onSubmit: milestoneSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        await create.mutateAsync({
          params: { path: { project_id: projectId } },
          body: milestoneBody(value),
        })
        onClose()
        report.success('Milestone added')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Panel>
      <form.AppForm>
        <form.FormElement className="grid gap-[0.9rem]">
          <div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-2 max-[640px]:grid-cols-1">
            <form.AppField name="title">
              {(field) => (
                <field.TextField label="Title" placeholder="Launch beta, Auth rewrite…" autoFocus />
              )}
            </form.AppField>
            <MilestoneFields
              form={form}
              fields={PLANNING_FIELDS}
              sprints={sprints}
              sprintLabel="Linked sprint"
              sprintFirst={false}
            />
            <form.AppField name="color">
              {(field) => <ColorField value={field.state.value} onChange={field.handleChange} />}
            </form.AppField>
          </div>
          <form.AppField name="description">
            {(field) => (
              <field.TextareaField
                label="Description"
                rows={3}
                placeholder="What does this milestone unlock?"
              />
            )}
          </form.AppField>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Shown on the planning board below</span>
            <form.SubmitButton>Add to roadmap</form.SubmitButton>
          </div>
        </form.FormElement>
      </form.AppForm>
    </Panel>
  )
}
