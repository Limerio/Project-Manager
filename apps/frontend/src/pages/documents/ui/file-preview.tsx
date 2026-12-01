import { useQuery } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'

import { documentQueries, filePath, withToken } from '@/shared/api'

import { useAttachmentMutations } from '../api/use-document-mutations'
import { isImage } from '../model/document-text'
import { AttachButtons } from './attach-buttons'
import { AttachmentList } from './attachment-list'
import { DocumentMenus } from './document-menus'
import { DocumentName } from './document-name'
import { DocumentToolbar } from './document-toolbar'
import type { DocumentViewerProps } from './document-viewer'

export const FilePreview = (props: DocumentViewerProps) => {
  const { projectId, document, report } = props
  const { data: attachments = [] } = useQuery(documentQueries.attachments(projectId, document.id))
  const { upload } = useAttachmentMutations(projectId, document.id)
  const url = withToken(
    filePath('/api/projects/{project_id}/documents/{doc_id}/raw', {
      project_id: projectId,
      doc_id: document.id,
    }),
  )

  const attach = (file: File) =>
    upload.mutate(
      {
        params: { path: { project_id: projectId, doc_id: document.id } },
        body: { file, name: file.name },
      },
      { onError: report.failure },
    )

  return (
    <>
      <DocumentToolbar title={<DocumentName name={document.name} />}>
        <AttachButtons isPending={upload.isPending} onSelect={attach} />
        <DocumentMenus {...props} />
      </DocumentToolbar>
      <AttachmentList projectId={projectId} attachments={attachments} />
      {document.kind === 'pdf' && (
        // oxlint-disable-next-line react/iframe-missing-sandbox -- browsers refuse to run their PDF viewer in a sandbox
        <iframe
          title={document.name}
          src={url}
          className="min-h-0 w-full flex-1 rounded-md border border-border bg-[#111]"
        />
      )}
      {isImage(document) && (
        <img
          src={url}
          alt={document.name}
          className="min-h-0 w-full flex-1 rounded-md border border-border object-contain"
        />
      )}
      {document.kind === 'other' && !isImage(document) && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-brand hover:underline"
        >
          <ExternalLink className="size-4" />
          Download / open
        </a>
      )}
    </>
  )
}
