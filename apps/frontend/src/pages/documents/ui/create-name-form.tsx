import { Plus, X } from 'lucide-react'
import { z } from 'zod'

import { Button } from '@/shared/ui/button'
import { useAppForm } from '@/shared/ui/form'

const nameSchema = z.object({ name: z.string().trim().min(1, 'Name is required') })

interface Props {
  placeholder: string
  onCreate: (name: string) => Promise<void>
  onError: (error: unknown) => void
  onCancel: () => void
}

export const CreateNameForm = ({ placeholder, onCreate, onError, onCancel }: Props) => {
  const form = useAppForm({
    defaultValues: { name: '' },
    validators: { onSubmit: nameSchema },
    onSubmit: ({ value }) => onCreate(value.name.trim()).catch(onError),
  })

  return (
    <form.AppForm>
      <form.FormElement className="mt-[0.35rem] mb-[0.55rem] grid gap-[0.45rem] rounded-md border border-border bg-background p-[0.55rem] transition-[opacity,transform] duration-150 ease-[var(--ease-out)] motion-reduce:transition-opacity motion-reduce:duration-100 starting:-translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0">
        <form.AppField name="name">
          {(field) => <field.TextField placeholder={placeholder} autoFocus />}
        </form.AppField>
        <div className="flex gap-[0.45rem]">
          <form.SubmitButton>
            <Plus />
            Create
          </form.SubmitButton>
          <Button variant="outline" onClick={onCancel}>
            <X />
            Cancel
          </Button>
        </div>
      </form.FormElement>
    </form.AppForm>
  )
}
