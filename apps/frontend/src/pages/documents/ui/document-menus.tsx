import { useSuspenseQuery } from '@tanstack/react-query'

import { documentQueries, type Document } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu'

import { useDocumentMutations } from '../api/use-document-mutations'

interface Props {
  projectId: string
  document: Document
  isFullscreen: boolean
  report: FeedbackReport
  onToggleFullscreen: () => void
  onClose: () => void
  editing?: { isActive: boolean; onToggle: () => void }
  onBeforeRemove?: () => void
}

export const DocumentMenus = ({
  projectId,
  document,
  isFullscreen,
  report,
  onToggleFullscreen,
  onClose,
  editing,
  onBeforeRemove,
}: Props) => {
  const { data: folders } = useSuspenseQuery(documentQueries.folders(projectId))
  const { update, togglePin, remove } = useDocumentMutations()
  const params = { path: { project_id: projectId, doc_id: document.id } }
  const options = { onError: report.failure }

  const move = (folderId: string | null) =>
    update.mutate({ params, body: { folder_id: folderId } }, options)

  const removeDocument = () => {
    onBeforeRemove?.()
    remove.mutate({ params }, { ...options, onSuccess: onClose })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>View</DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onToggleFullscreen}>
            {isFullscreen ? 'Exit full screen' : 'Full screen'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>More</DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent side="left">
              <DropdownMenuRadioGroup value={document.folder_id} onValueChange={move}>
                <DropdownMenuRadioItem value={null}>/</DropdownMenuRadioItem>
                {folders.map(({ id, name }) => (
                  <DropdownMenuRadioItem key={id} value={id}>
                    {name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {editing && (
            <DropdownMenuItem onClick={editing.onToggle}>
              {editing.isActive ? 'Done editing' : 'Edit'}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => togglePin.mutate({ params }, options)}>
            {document.pinned ? 'Unpin' : 'Pin'}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={removeDocument}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
