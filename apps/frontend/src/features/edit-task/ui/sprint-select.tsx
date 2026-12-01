import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'

import { sprintQueries } from '@/shared/api'
import { Field, FieldLabel } from '@/shared/ui/field'
import { OptionSelect } from '@/shared/ui/option-select'

interface Props {
  projectId: string
  currentSprintId: string | null
  value: string | null
  onChange: (sprintId: string | null) => void
}

export const SprintSelect = ({ projectId, currentSprintId, value, onChange }: Props) => {
  const id = useId()
  const { data: sprints = [] } = useQuery(sprintQueries.list(projectId))
  const offered = sprints.filter(
    (sprint) => sprint.status !== 'completed' || sprint.id === currentSprintId,
  )

  return (
    <Field>
      <FieldLabel htmlFor={id}>Sprint</FieldLabel>
      <OptionSelect
        id={id}
        value={value}
        onValueChange={onChange}
        options={[
          { value: null, label: 'No sprint' },
          ...offered.map((sprint) => ({
            value: sprint.id,
            label: `${sprint.name} (${sprint.status})`,
          })),
        ]}
      />
    </Field>
  )
}
