import { useQueryClient } from '@tanstack/react-query'

import { $api, projectQueries, type RepoKind } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { useAppForm } from '@/shared/ui/form'

import { emptyRepository, repositoryBody, repositorySchema } from '../model/repository-form'

const KINDS: Record<
  RepoKind,
  { title: string; label: string; placeholder: string; namePlaceholder: string }
> = {
  github: {
    title: 'GitHub',
    label: 'GitHub repo (owner/name)',
    placeholder: 'acme/app',
    namePlaceholder: 'Frontend',
  },
  local: {
    title: 'Local',
    label: 'Local git path',
    placeholder: '/home/you/code/my-repo',
    namePlaceholder: 'Backend',
  },
}

const KIND_NAMES = ['github', 'local'] as const satisfies RepoKind[]

interface Props {
  projectId: string
  report: FeedbackReport
}

export const AddRepositoryForm = ({ projectId, report }: Props) => {
  const queryClient = useQueryClient()
  const add = $api.useMutation('post', '/api/projects/{project_id}/repos', {
    onSuccess: () => queryClient.invalidateQueries(projectQueries.repos(projectId)),
  })
  const form = useAppForm({
    defaultValues: emptyRepository,
    validators: { onSubmit: repositorySchema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        await add.mutateAsync({
          params: { path: { project_id: projectId } },
          body: repositoryBody(value),
        })
        formApi.reset({ ...emptyRepository, kind: value.kind })
        report.success('Repository added')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <form.AppForm>
      <form.FormElement className="grid gap-3 border-t border-border pt-3">
        <form.AppField name="kind" listeners={{ onChange: () => form.resetField('location') }}>
          {(field) => (
            <div className="flex gap-[0.45rem]">
              {KIND_NAMES.map((kind) => (
                <Button
                  key={kind}
                  variant="outline"
                  aria-pressed={field.state.value === kind}
                  onClick={() => field.handleChange(kind)}
                >
                  {KINDS[kind].title}
                </Button>
              ))}
            </div>
          )}
        </form.AppField>
        <form.Subscribe selector={({ values }) => KINDS[values.kind]}>
          {({ label, placeholder, namePlaceholder }) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <form.AppField name="name">
                {(field) => <field.TextField label="Label" placeholder={namePlaceholder} />}
              </form.AppField>
              <form.AppField name="location">
                {(field) => <field.TextField label={label} placeholder={placeholder} />}
              </form.AppField>
            </div>
          )}
        </form.Subscribe>
        <div>
          <form.SubmitButton>Add repository</form.SubmitButton>
        </div>
      </form.FormElement>
    </form.AppForm>
  )
}
