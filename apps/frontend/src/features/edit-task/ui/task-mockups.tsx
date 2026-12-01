import { useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { $api, taskQueries } from '@/shared/api'
import { Button } from '@/shared/ui/button'
import { FileButton } from '@/shared/ui/file-button'
import { useAppForm } from '@/shared/ui/form'

import { MockupPreview } from './mockup-preview'

interface Props {
  projectId: string
  taskId: string
  onError: (error: unknown) => void
}

const embedSchema = z.object({ url: z.string().trim().min(1, 'A URL is required') })

export const TaskMockups = ({ projectId, taskId, onError }: Props) => {
  const queryClient = useQueryClient()
  const mockupsQuery = taskQueries.mockups(projectId, taskId)
  const { data: mockups = [] } = useQuery(mockupsQuery)
  const refresh = { onSuccess: () => queryClient.invalidateQueries(mockupsQuery), onError }
  const embed = $api.useMutation(
    'post',
    '/api/projects/{project_id}/tasks/{task_id}/mockups',
    refresh,
  )
  const upload = $api.useMutation(
    'post',
    '/api/projects/{project_id}/tasks/{task_id}/mockups/upload',
    refresh,
  )
  const remove = $api.useMutation(
    'delete',
    '/api/projects/{project_id}/tasks/{task_id}/mockups/{mockup_id}',
    refresh,
  )
  const path = { project_id: projectId, task_id: taskId }

  const form = useAppForm({
    defaultValues: { url: '' },
    validators: { onSubmit: embedSchema },
    onSubmit: ({ value, formApi }) => {
      embed.mutate({ params: { path }, body: { url: value.url.trim(), title: 'Embed' } })
      formApi.reset()
    },
  })

  const uploadFile = (file: File, kind: 'html' | 'file') =>
    upload.mutate({ params: { path }, body: { file, kind, title: file.name } })

  return (
    <div className="grid gap-[0.9rem]">
      <form.AppForm>
        <form.FormElement className="flex items-center gap-[0.45rem]">
          <form.AppField name="url">
            {(field) => <field.TextField placeholder="Figma / iframe URL" required />}
          </form.AppField>
          <form.SubmitButton>Embed</form.SubmitButton>
        </form.FormElement>
      </form.AppForm>
      <div className="flex flex-wrap items-center gap-[0.45rem]">
        <FileButton
          accept=".html,.htm"
          label="Upload HTML"
          disabled={upload.isPending}
          onSelect={(file) => uploadFile(file, 'html')}
        >
          Upload HTML
        </FileButton>
        <FileButton
          accept="image/*,.pdf,.html"
          label="Upload file / PDF / image"
          disabled={upload.isPending}
          onSelect={(file) => uploadFile(file, 'file')}
        >
          Upload file / PDF / image
        </FileButton>
      </div>
      {mockups.map((mockup) => (
        <div key={mockup.id} className="grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <strong>{mockup.title === '' ? mockup.kind : mockup.title}</strong>
            <Button
              variant="outline"
              onClick={() => remove.mutate({ params: { path: { ...path, mockup_id: mockup.id } } })}
            >
              Remove
            </Button>
          </div>
          <MockupPreview projectId={projectId} mockup={mockup} />
        </div>
      ))}
    </div>
  )
}
