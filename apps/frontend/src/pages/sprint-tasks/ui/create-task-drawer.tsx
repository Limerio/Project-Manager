import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import {
  emptyTaskForm,
  isEmptySpec,
  TaskDetailsFields,
  TaskSpecFields,
  taskTitleSchema,
  upsertTask,
  useUpdateTask,
} from '@/entities/task'
import { $api, type Feature, type ProjectMember, type Task } from '@/shared/api'
import { useFeedback } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { useAppForm } from '@/shared/ui/form'
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/shared/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'

interface Props {
  projectId: string
  sprintId: string
  columnId: string
  features: readonly Feature[]
  members: readonly ProjectMember[]
  onClose: () => void
  onCreated: (task: Task) => void
}

export const CreateTaskDrawer = ({
  projectId,
  sprintId,
  columnId,
  features,
  members,
  onClose,
  onCreated,
}: Props) => {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('details')
  const { feedback, report } = useFeedback()
  const create = $api.useMutation('post', '/api/projects/{project_id}/tasks')
  const updateTask = useUpdateTask(projectId)

  const form = useAppForm({
    defaultValues: emptyTaskForm,
    onSubmit: async ({ value: { title, details, spec } }) => {
      report.clear()
      const { error } = taskTitleSchema.safeParse(title)
      if (error !== undefined) {
        report.failure(new Error(error.issues[0]?.message))
        setTab('details')
        return
      }
      try {
        const task = await create.mutateAsync({
          params: { path: { project_id: projectId } },
          body: { title: title.trim(), column_id: columnId, sprint_id: sprintId, ...details },
        })
        upsertTask(queryClient, projectId, task)
        onCreated(isEmptySpec(spec) ? task : await updateTask(task.id, { spec }))
      } catch (submitError) {
        report.failure(submitError)
      }
    },
  })

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <form.AppForm>
          <form.FormElement className="flex min-h-0 flex-1 flex-col">
            <header className="flex items-start justify-between gap-3 border-b border-border px-[1.05rem] py-[0.95rem]">
              <div>
                <SheetTitle className="font-mono text-[0.7rem] font-medium text-muted-foreground">
                  New task
                </SheetTitle>
                <form.AppField name="title">
                  {(field) => (
                    <field.TextField
                      placeholder="Task title…"
                      className="mt-[0.3rem] text-[1.15rem] font-[650]"
                      autoFocus
                    />
                  )}
                </form.AppField>
              </div>
              <SheetClose>Close</SheetClose>
            </header>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="spec">Spec</TabsTrigger>
              </TabsList>
              <FeedbackMessage feedback={feedback} className="mx-4 mt-2" />
              <div className="min-h-0 flex-1 overflow-auto p-4">
                <TabsContent value="details" className="grid gap-[0.9rem]">
                  <TaskDetailsFields
                    form={form}
                    fields="details"
                    features={features}
                    members={members}
                    descriptionPlaceholder="What needs to be done?"
                  />
                </TabsContent>
                <TabsContent value="spec" className="grid gap-[0.9rem]">
                  <TaskSpecFields form={form} fields="spec" />
                </TabsContent>
              </div>
            </Tabs>
            <footer className="flex justify-end gap-2 border-t border-border bg-card px-[1.05rem] py-[0.95rem]">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <form.SubmitButton pendingLabel="Creating…">Create task</form.SubmitButton>
            </footer>
          </form.FormElement>
        </form.AppForm>
      </SheetContent>
    </Sheet>
  )
}
