import { ChevronDownIcon } from 'lucide-react'

import type { Feature } from '@/shared/api'
import { Checkbox } from '@/shared/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

import { FeatureChip } from './feature-chip'

const VISIBLE_COUNT = 3

interface Props {
  features: readonly Feature[]
  selectedIds: readonly string[]
  onToggle: (featureId: string) => void
}

export const FeaturePicks = ({ features, selectedIds, onToggle }: Props) => {
  const overflow = features.slice(VISIBLE_COUNT)
  const offered = [
    ...features.slice(0, VISIBLE_COUNT),
    ...overflow.filter(({ id }) => selectedIds.includes(id)),
  ]

  return (
    <fieldset>
      <legend className="mb-[0.35rem] text-[0.85rem] text-muted-foreground">Features</legend>
      {features.length === 0 && <p className="text-muted-foreground">No features yet.</p>}
      <div className="flex flex-wrap items-center gap-[0.4rem]">
        {offered.map((feature) => (
          <label
            key={feature.id}
            htmlFor={`feature-${feature.id}`}
            className="inline-flex cursor-pointer items-center gap-[0.35rem]"
          >
            <Checkbox
              id={`feature-${feature.id}`}
              checked={selectedIds.includes(feature.id)}
              onCheckedChange={() => onToggle(feature.id)}
            />
            <FeatureChip feature={feature} />
          </label>
        ))}
        {overflow.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="inline-flex min-w-28 items-center justify-between px-2 py-[0.28rem] text-[0.78rem] font-semibold text-muted-foreground"
              aria-label="More features"
            >
              More…
              <ChevronDownIcon className="size-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {overflow.map((feature) => (
                <DropdownMenuCheckboxItem
                  key={feature.id}
                  checked={selectedIds.includes(feature.id)}
                  onCheckedChange={() => onToggle(feature.id)}
                >
                  {feature.name}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </fieldset>
  )
}
