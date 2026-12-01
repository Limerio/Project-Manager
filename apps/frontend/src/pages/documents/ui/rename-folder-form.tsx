import { useAppForm } from '@/shared/ui/form'

interface Props {
  name: string
  onRename: (name: string) => void
  onCancel: () => void
}

export const RenameFolderForm = ({ name, onRename, onCancel }: Props) => {
  const form = useAppForm({
    defaultValues: { name },
    listeners: { onBlur: ({ formApi }) => void formApi.handleSubmit() },
    onSubmit: ({ value }) => onRename(value.name.trim()),
  })

  return (
    <form.AppForm>
      <form.FormElement className="min-w-0 flex-1">
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              aria-label="Rename folder"
              className="px-[0.45rem] py-[0.28rem] text-[0.9rem] font-semibold"
              autoFocus
              onFocus={(event) => event.target.select()}
              onKeyDown={(event) => {
                if (event.key !== 'Escape') return
                event.preventDefault()
                onCancel()
              }}
            />
          )}
        </form.AppField>
      </form.FormElement>
    </form.AppForm>
  )
}
