import { cn } from 'cn'

import type { DocFolder } from '@/shared/api'

import { folderTrail } from '../model/folder-trail'

interface Props {
  folders: readonly DocFolder[]
  folderId: string | null
  onOpen: (folderId: string | null) => void
}

export const FolderCrumbs = ({ folders, folderId, onOpen }: Props) => {
  const crumbs = [
    { id: null, name: '/' },
    ...folderTrail(folders, folderId).map(({ id, name }) => ({ id, name })),
  ]

  return (
    <nav
      aria-label="Folders"
      className="mt-3 mb-[0.35rem] flex flex-wrap items-center gap-[0.15rem]"
    >
      {crumbs.map(({ id, name }) => (
        <span key={id ?? 'root'} className="inline-flex items-center gap-[0.15rem]">
          {id !== null && <span className="text-border">/</span>}
          <button
            type="button"
            className={cn(
              'rounded-md px-[0.35rem] py-[0.2rem] text-[0.8rem] font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground',
              id === folderId && 'bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand',
            )}
            onClick={() => onOpen(id)}
          >
            {name}
          </button>
        </span>
      ))}
    </nav>
  )
}
