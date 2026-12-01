import type { SprintDetail } from '@/shared/api'
import { withFieldGroup } from '@/shared/ui/form'

import { emptyPlanning, STATUS_OPTIONS } from '../model/milestone'

interface Props {
  sprints: readonly SprintDetail[]
  sprintLabel: string
  sprintFirst: boolean
}

const props: Props = { sprints: [], sprintLabel: '', sprintFirst: false }

export const MilestoneFields = withFieldGroup({
  defaultValues: emptyPlanning,
  props,
  render: ({ group, sprints, sprintLabel, sprintFirst }) => {
    const sprintField = (
      <group.AppField name="sprint_id">
        {(field) => (
          <field.SelectField
            label={sprintLabel}
            options={[
              { value: null, label: 'None' },
              ...sprints.map(({ id, name }) => ({ value: id, label: name })),
            ]}
          />
        )}
      </group.AppField>
    )

    return (
      <>
        <group.AppField name="status">
          {(field) => <field.SelectField label="Status" options={STATUS_OPTIONS} />}
        </group.AppField>
        {sprintFirst && sprintField}
        <group.AppField name="starts_on">
          {(field) => <field.TextField label="Starts" type="date" />}
        </group.AppField>
        <group.AppField name="ends_on">
          {(field) => <field.TextField label="Ends" type="date" />}
        </group.AppField>
        {!sprintFirst && sprintField}
      </>
    )
  },
})
