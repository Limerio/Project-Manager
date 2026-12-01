import type { DocFolder } from '@/shared/api'

export const folderTrail = (
  folders: readonly DocFolder[],
  folderId: string | null,
): readonly DocFolder[] => {
  const folder = folders.find(({ id }) => id === folderId)
  return folder === undefined ? [] : [...folderTrail(folders, folder.parent_id), folder]
}
