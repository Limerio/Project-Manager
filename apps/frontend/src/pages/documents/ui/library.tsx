import { useSuspenseQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import { useState } from 'react'

import { documentQueries, type Document } from '@/shared/api'
import type { Feedback, FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { FileButton } from '@/shared/ui/file-button'

import { useDocumentMutations, useFolderMutations } from '../api/use-document-mutations'
import { useExportDocuments } from '../api/use-export-documents'
import { CreateNameForm } from './create-name-form'
import { FolderCrumbs } from './folder-crumbs'
import { FolderRow } from './folder-row'

const ACTION = 'flex-1 justify-center text-center text-[0.8rem] px-[0.45rem] py-[0.4rem]'

interface Props {
  projectId: string
  folderId: string | null
  documents: readonly Document[]
  selectedId: string | null
  feedback: Feedback | null
  report: FeedbackReport
  onOpenFolder: (folderId: string | null) => void
  onSelect: (documentId: string) => void
  onCreated: (documentId: string) => void
}

export const Library = ({
  projectId,
  folderId,
  documents,
  selectedId,
  feedback,
  report,
  onOpenFolder,
  onSelect,
  onCreated,
}: Props) => {
  const { data: folders } = useSuspenseQuery(documentQueries.folders(projectId))
  const documentMutations = useDocumentMutations()
  const folderMutations = useFolderMutations(projectId)
  const exportDocuments = useExportDocuments(projectId, report.failure)
  const [createMode, setCreateMode] = useState<'folder' | 'doc' | null>(null)
  const params = { path: { project_id: projectId } }
  const childFolders = folders.filter(({ parent_id }) => parent_id === folderId)

  const toggleMode = (mode: 'folder' | 'doc') =>
    setCreateMode((current) => (current === mode ? null : mode))

  const createFolder = async (name: string) => {
    report.clear()
    await folderMutations.create.mutateAsync({ params, body: { name, parent_id: folderId } })
    setCreateMode(null)
  }

  const createDocument = async (name: string) => {
    report.clear()
    const document = await documentMutations.create.mutateAsync({
      params,
      body: { name, content: `# ${name}\n\n`, folder_id: folderId },
    })
    setCreateMode(null)
    onCreated(document.id)
  }

  const uploadDocument = (file: File) => {
    report.clear()
    documentMutations.upload.mutate(
      { params, body: { file, name: file.name, folder_id: folderId } },
      { onError: report.failure },
    )
  }

  return (
    <aside className="flex min-h-0 flex-col">
      <h2 className="text-[0.95rem]">Library</h2>
      <FolderCrumbs folders={folders} folderId={folderId} onOpen={onOpenFolder} />

      <div className="mt-[0.55rem] mb-[0.35rem] flex items-center gap-[0.35rem]">
        <Button
          variant="outline"
          size="sm"
          className={ACTION}
          aria-expanded={createMode === 'folder'}
          onClick={() => toggleMode('folder')}
        >
          Folder
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={ACTION}
          aria-expanded={createMode === 'doc'}
          onClick={() => toggleMode('doc')}
        >
          Doc
        </Button>
        <Button
          variant="outline"
          size="sm"
          className={ACTION}
          disabled={exportDocuments.isPending}
          onClick={() => exportDocuments.mutate()}
        >
          {exportDocuments.isPending ? 'Exporting…' : 'Download'}
        </Button>
        <FileButton
          accept=".pdf,.md,.markdown,.txt,image/*"
          className={ACTION}
          disabled={documentMutations.upload.isPending}
          onSelect={uploadDocument}
        >
          Upload
        </FileButton>
      </div>

      {createMode !== null && (
        <CreateNameForm
          key={createMode}
          placeholder={createMode === 'folder' ? 'Folder name…' : 'Doc title…'}
          onCreate={createMode === 'folder' ? createFolder : createDocument}
          onError={report.failure}
          onCancel={() => setCreateMode(null)}
        />
      )}
      <FeedbackMessage feedback={feedback} className="my-4" />

      <ul className="mt-[0.85rem] grid min-h-0 flex-1 content-start gap-[0.35rem] overflow-auto">
        {childFolders.map((folder) => (
          <li key={folder.id}>
            <FolderRow
              folder={folder}
              mutations={folderMutations}
              report={report}
              onOpen={() => onOpenFolder(folder.id)}
            />
          </li>
        ))}
        {documents.map(({ id, name, kind, pinned }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={id === selectedId}
              className={cn(
                'grid w-full gap-[0.2rem] rounded-md border border-border bg-card px-3 py-[0.65rem] text-left font-semibold hover:bg-secondary',
                id === selectedId &&
                  'border-[color-mix(in_oklab,var(--brand)_40%,var(--border))] bg-brand-soft hover:bg-brand-soft',
              )}
              onClick={() => onSelect(id)}
            >
              <span className="leading-[1.35] font-[650] wrap-anywhere">
                {pinned ? '[pinned] ' : ''}
                {name}
              </span>
              <small className="text-muted-foreground">{kind}</small>
            </button>
          </li>
        ))}
        {childFolders.length === 0 && documents.length === 0 && (
          <li className="px-1 py-2 text-[0.85rem] text-muted-foreground">Empty folder</li>
        )}
      </ul>
    </aside>
  )
}
