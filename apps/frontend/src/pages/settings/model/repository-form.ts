import { z } from 'zod'

import type { RepoKind } from '@/shared/api'

export interface RepositoryForm {
  kind: RepoKind
  name: string
  location: string
}

export const emptyRepository: RepositoryForm = { kind: 'github', name: '', location: '' }

export const repositorySchema = z.object({
  kind: z.enum(['github', 'local']),
  name: z.string(),
  location: z.string().trim().min(1, 'This field is required'),
})

const directoryName = (path: string): string =>
  path.split('/').findLast((part) => part !== '') ?? 'local'

export const repositoryBody = ({ kind, name, location }: RepositoryForm) => {
  const label = name.trim()
  const target = location.trim()
  return kind === 'github'
    ? { kind, name: label === '' ? target : label, github_repo: target }
    : { kind, name: label === '' ? directoryName(target) : label, local_path: target }
}
