import { z } from 'zod'

import type { RoadmapItem, RoadmapStatus } from '@/shared/api'
import { emptyToNull } from '@/shared/lib/date-range'

export const COLORS = ['#3ddc97', '#5b8def', '#f0a202', '#e4572e', '#9b5de5', '#00bbf9']

export const STATUSES: readonly RoadmapStatus[] = ['planned', 'in_progress', 'done']

export const STATUS_LABELS: Record<RoadmapStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
}

export const STATUS_BADGES = {
  planned: 'planned',
  in_progress: 'active',
  done: 'completed',
} as const satisfies Record<RoadmapStatus, string>

export const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }))

export interface MilestoneForm {
  title: string
  description: string
  status: RoadmapStatus
  starts_on: string
  ends_on: string
  color: string
  sprint_id: string | null
}

export const emptyMilestone = (color: string | undefined): MilestoneForm => ({
  title: '',
  description: '',
  status: 'planned',
  starts_on: '',
  ends_on: '',
  color: color ?? '#3ddc97',
  sprint_id: null,
})

export const milestoneForm = (item: RoadmapItem): MilestoneForm => ({
  title: item.title,
  description: item.description,
  status: item.status,
  starts_on: item.starts_on ?? '',
  ends_on: item.ends_on ?? '',
  color: item.color,
  sprint_id: item.sprint_id,
})

export const milestoneBody = (form: MilestoneForm) => ({
  ...form,
  title: form.title.trim(),
  description: form.description.trim(),
  starts_on: emptyToNull(form.starts_on),
  ends_on: emptyToNull(form.ends_on),
})

export const milestoneSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string(),
  status: z.enum(['planned', 'in_progress', 'done']),
  starts_on: z.string(),
  ends_on: z.string(),
  color: z.string(),
  sprint_id: z.string().nullable(),
})

export const PLANNING_FIELDS = {
  status: 'status',
  starts_on: 'starts_on',
  ends_on: 'ends_on',
  sprint_id: 'sprint_id',
} as const satisfies Partial<Record<keyof MilestoneForm, keyof MilestoneForm>>

export const emptyPlanning: Pick<MilestoneForm, keyof typeof PLANNING_FIELDS> = {
  status: 'planned',
  starts_on: '',
  ends_on: '',
  sprint_id: null,
}
