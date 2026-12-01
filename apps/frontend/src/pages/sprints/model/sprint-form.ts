import { z } from 'zod'

export const sprintShape = {
  name: z.string().trim().min(1, 'Name is required'),
  goal: z.string(),
  starts_on: z.string(),
  ends_on: z.string(),
}

export const endsAfterStart = {
  check: ({ starts_on, ends_on }: { starts_on: string; ends_on: string }) =>
    starts_on === '' || ends_on === '' || ends_on >= starts_on,
  issue: { path: ['ends_on'], message: 'Must be on or after the start' },
}

export const sprintSchema = z.object(sprintShape).refine(endsAfterStart.check, endsAfterStart.issue)
