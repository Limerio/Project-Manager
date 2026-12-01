import type { RoadmapItem } from '@/shared/api'
import { Badge } from '@/shared/ui/badge'

import { STATUS_BADGES, STATUS_LABELS } from '../model/milestone'

interface Props {
  item: RoadmapItem
}

export const MilestoneHeading = ({ item }: Props) => (
  <div className="flex items-start justify-between gap-[0.6rem]">
    <h3 className="text-[0.98rem] tracking-[-0.02em]">{item.title}</h3>
    <Badge variant={STATUS_BADGES[item.status]}>{STATUS_LABELS[item.status]}</Badge>
  </div>
)
