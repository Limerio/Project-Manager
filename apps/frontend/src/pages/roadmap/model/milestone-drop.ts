import type { Over } from '@dnd-kit/core'

import type { RoadmapItem, RoadmapStatus } from '@/shared/api'
import { isSamePosition, positionAt } from '@/shared/lib/ordering'

import { STATUSES } from './milestone'

export interface MilestoneMove {
  status: RoadmapStatus
  position: number
}

export type MilestonesByStatus = ReadonlyMap<RoadmapStatus, readonly RoadmapItem[]>

export const resolveMilestoneDrop = (
  item: RoadmapItem,
  over: Over | null,
  items: readonly RoadmapItem[],
  byStatus: MilestonesByStatus,
): MilestoneMove | null => {
  if (over === null) return null
  const overStatus = STATUSES.find((status) => status === over.id)
  const overItem = items.find(({ id }) => id === over.id)
  const status = overStatus ?? overItem?.status
  if (status === undefined) return null

  const column = byStatus.get(status) ?? []
  const index = overItem === undefined ? column.length : column.indexOf(overItem)
  const position = positionAt(
    column.filter(({ id }) => id !== item.id),
    index,
  )
  const isUnchanged = item.status === status && isSamePosition(item.position, position)
  return isUnchanged ? null : { status, position }
}
