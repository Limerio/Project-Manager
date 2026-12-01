import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { cn } from 'cn'
import type { ReactNode } from 'react'

import type { RoadmapItem, RoadmapStatus } from '@/shared/api'

import { STATUS_LABELS } from '../model/milestone'

interface Props {
  status: RoadmapStatus
  items: readonly RoadmapItem[]
  renderItem: (item: RoadmapItem) => ReactNode
}

export const MilestoneColumn = ({ status, items, renderItem }: Props) => {
  const { setNodeRef, isOver } = useDroppable({ id: status })

  return (
    <div
      className={cn(
        'flex min-h-72 flex-col rounded-2xl border border-border bg-card transition-[border-color,box-shadow] duration-100',
        isOver &&
          'border-[color-mix(in_oklab,var(--brand)_45%,var(--border))] inset-ring-1 inset-ring-brand/25',
      )}
    >
      <header className="flex items-center justify-between border-b border-border px-4 py-[0.85rem]">
        <h2 className="text-[0.95rem] tracking-[-0.01em]">{STATUS_LABELS[status]}</h2>
        <span className="text-muted-foreground">{items.length}</span>
      </header>
      <div ref={setNodeRef} className="grid min-h-32 flex-1 content-start gap-[0.7rem] p-[0.85rem]">
        <SortableContext items={items.map(({ id }) => id)} strategy={verticalListSortingStrategy}>
          {items.map(renderItem)}
        </SortableContext>
      </div>
    </div>
  )
}
