import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { withFieldGroup } from '@/shared/ui/form'
import { Markdown } from '@/shared/ui/markdown'

import { emptyTaskForm } from '../model/task-form'

export const TaskSpecFields = withFieldGroup({
  defaultValues: emptyTaskForm.spec,
  render: ({ group }) => (
    <>
      <group.AppField name="goal">
        {(field) => (
          <field.TextareaField
            label="Goal / problem"
            rows={2}
            placeholder="What exactly should this achieve?"
          />
        )}
      </group.AppField>
      <group.AppField name="criteria" mode="array">
        {(criteria) => (
          <div>
            <div className="flex items-center justify-between gap-3">
              <strong>Acceptance criteria</strong>
              <Button
                variant="outline"
                onClick={() =>
                  criteria.pushValue({ id: crypto.randomUUID(), text: '', done: false })
                }
              >
                Add
              </Button>
            </div>
            <ul className="mt-2 grid gap-[0.4rem]">
              {criteria.state.value.map(({ id }, index) => (
                <li key={id} className="grid grid-cols-[auto_1fr_auto] items-center gap-[0.4rem]">
                  <group.AppField name={`criteria[${index}].done`}>
                    {(field) => (
                      <Checkbox
                        aria-label="Criterion met"
                        checked={field.state.value}
                        onCheckedChange={field.handleChange}
                      />
                    )}
                  </group.AppField>
                  <group.AppField name={`criteria[${index}].text`}>
                    {(field) => <field.TextField placeholder="Criterion…" />}
                  </group.AppField>
                  <Button
                    variant="outline"
                    aria-label="Remove criterion"
                    onClick={() => criteria.removeValue(index)}
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </group.AppField>
      <group.AppField name="details">
        {(field) => (
          <>
            <field.TextareaField
              label="Details (Markdown)"
              rows={8}
              placeholder="Edge cases, API notes, UX details…"
            />
            {field.state.value !== '' && <Markdown>{field.state.value}</Markdown>}
          </>
        )}
      </group.AppField>
    </>
  ),
})
