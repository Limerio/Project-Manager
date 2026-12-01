import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Info } from 'lucide-react'
import { useRef, useState } from 'react'
import { z } from 'zod'

import { $api, projectQueries } from '@/shared/api'
import { useFeedback } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { useAppForm } from '@/shared/ui/form'

const projectSchema = z.object({ name: z.string().trim().min(1, 'Name is required') })

interface ProjectDialogProps {
  pointerMotion: boolean
  onCreated: (id: string) => void
}

const ProjectDialog = ({ pointerMotion, onCreated }: ProjectDialogProps) => {
  const nameInput = useRef<HTMLInputElement>(null)
  const { feedback, report } = useFeedback()
  const create = $api.useMutation('post', '/api/projects')

  const form = useAppForm({
    defaultValues: { name: '' },
    validators: { onSubmit: projectSchema },
    onSubmit: async ({ value }) => {
      report.clear()
      try {
        const project = await create.mutateAsync({ body: { name: value.name.trim() } })
        onCreated(project.id)
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <Dialog.Popup
      initialFocus={nameInput}
      data-pointer-motion={pointerMotion || undefined}
      className="fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-6 overflow-y-auto rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-panel data-pointer-motion:transition-[opacity,scale] data-pointer-motion:duration-200 data-pointer-motion:ease-[var(--ease-out)] data-pointer-motion:data-ending-style:scale-[0.97] data-pointer-motion:data-ending-style:opacity-0 data-pointer-motion:data-ending-style:duration-150 data-pointer-motion:data-starting-style:scale-[0.97] data-pointer-motion:data-starting-style:opacity-0 motion-reduce:data-pointer-motion:transition-opacity motion-reduce:data-pointer-motion:duration-100 motion-reduce:data-pointer-motion:data-ending-style:scale-100 motion-reduce:data-pointer-motion:data-starting-style:scale-100 sm:p-7"
    >
      <div className="flex items-center gap-1">
        <Dialog.Title className="text-xl font-semibold">Create project</Dialog.Title>
        <Popover.Root>
          <Popover.Trigger
            aria-label="About project names"
            className="inline-grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Info aria-hidden="true" className="size-4" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner side="top" sideOffset={6} className="z-[60]">
              <Popover.Popup
                aria-label="About project names"
                className="max-w-60 rounded-md border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-panel"
              >
                <Popover.Description>
                  You can rename it later in project settings.
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <form.AppForm>
        <form.FormElement className="grid gap-6">
          <form.AppField name="name">
            {(field) => (
              <field.TextField
                ref={nameInput}
                label="Project name"
                placeholder="e.g. Website redesign"
              />
            )}
          </form.AppField>
          <FeedbackMessage feedback={feedback} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Dialog.Close render={<Button type="button" variant="outline" />}>Cancel</Dialog.Close>
            <form.SubmitButton pendingLabel="Creating…">Create project</form.SubmitButton>
          </div>
        </form.FormElement>
      </form.AppForm>
    </Dialog.Popup>
  )
}

export const CreateProjectForm = () => {
  const [{ open, pointerMotion }, setDialog] = useState({ open: false, pointerMotion: false })
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen, { event, reason }) => {
        setDialog({
          open: nextOpen,
          pointerMotion:
            (reason === 'trigger-press' || reason === 'close-press') &&
            event instanceof MouseEvent &&
            event.detail > 0,
        })
      }}
      disablePointerDismissal
    >
      <Dialog.Trigger render={<Button />}>New project</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop
          data-pointer-motion={pointerMotion || undefined}
          className="fixed inset-0 z-50 bg-black/65 data-pointer-motion:transition-opacity data-pointer-motion:duration-150 data-pointer-motion:ease-[var(--ease-out)] data-pointer-motion:data-ending-style:opacity-0 data-pointer-motion:data-starting-style:opacity-0 motion-reduce:data-pointer-motion:duration-100"
        />
        <ProjectDialog
          pointerMotion={pointerMotion}
          onCreated={(projectId) => {
            setDialog({ open: false, pointerMotion: false })
            void queryClient.invalidateQueries(projectQueries.list())
            void navigate({ to: '/projects/$projectId', params: { projectId } })
          }}
        />
      </Dialog.Portal>
    </Dialog.Root>
  )
}
