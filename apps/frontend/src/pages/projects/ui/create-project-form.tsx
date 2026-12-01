import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, projectQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { useAppForm } from '@/shared/ui/form'

const projectSchema = z.object({ name: z.string().trim().min(1, 'Name is required') })

interface Props {
  report: FeedbackReport
}

export const CreateProjectForm = ({ report }: Props) => {
  const queryClient = useQueryClient()
  const create = $api.useMutation('post', '/api/projects', {
    onSuccess: () => queryClient.invalidateQueries(projectQueries.list()),
  })
  const form = useAppForm({
    defaultValues: { name: '' },
    validators: { onSubmit: projectSchema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        await create.mutateAsync({ body: { name: value.name.trim() } })
        formApi.reset()
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <form.AppForm>
      <form.FormElement className="mr-3 ml-auto flex items-center gap-[0.45rem]">
        <form.AppField name="name">
          {(field) => <field.TextField placeholder="New project name" className="w-[200px]" />}
        </form.AppField>
        <form.SubmitButton>Create</form.SubmitButton>
      </form.FormElement>
    </form.AppForm>
  )
}
