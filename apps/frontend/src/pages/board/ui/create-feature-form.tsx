import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, projectQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { useAppForm } from '@/shared/ui/form'

const COLORS = ['#0D9488', '#2563EB', '#DB2777', '#CA8A04', '#7C3AED', '#EA580C']

const featureSchema = z.object({ name: z.string().trim().min(1, 'Name is required') })

interface Props {
  projectId: string
  featureCount: number
  report: FeedbackReport
  onClose: () => void
  onCreated: (featureId: string) => void
}

export const CreateFeatureForm = ({
  projectId,
  featureCount,
  report,
  onClose,
  onCreated,
}: Props) => {
  const queryClient = useQueryClient()
  const create = $api.useMutation('post', '/api/projects/{project_id}/features', {
    onSuccess: () => queryClient.invalidateQueries(projectQueries.board(projectId)),
  })
  const form = useAppForm({
    defaultValues: { name: '' },
    validators: { onSubmit: featureSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        const feature = await create.mutateAsync({
          params: { path: { project_id: projectId } },
          body: { name: value.name.trim(), color: COLORS[featureCount % COLORS.length] },
        })
        onCreated(feature.id)
        onClose()
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <form.AppForm>
      <form.FormElement className="grid w-[min(22rem,100%)] basis-full gap-[0.45rem] rounded-md border border-border bg-background p-[0.55rem]">
        <form.AppField name="name">
          {(field) => <field.TextField placeholder="Feature name…" autoFocus />}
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
