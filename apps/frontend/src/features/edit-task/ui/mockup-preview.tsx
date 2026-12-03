import { cn } from 'cn'

import { filePath, withToken, type TaskMockup } from '@/shared/api'

const FRAME = 'min-h-[360px] w-full rounded-md border border-border bg-[#111]'

interface Props {
  projectId: string
  mockup: TaskMockup
  className?: string
}

export const MockupPreview = ({ projectId, mockup, className }: Props) => {
  const { id, kind, mime, title, url } = mockup
  const fileUrl = withToken(
    filePath('/api/projects/{project_id}/mockups/{mockup_id}/raw', {
      project_id: projectId,
      mockup_id: id,
    }),
  )
  const frame = cn(FRAME, className)

  if (kind === 'iframe') {
    // oxlint-disable-next-line react/iframe-missing-sandbox -- embeds such as Figma need their own origin
    return url === null ? null : <iframe title={title} src={url} className={frame} />
  }
  if (kind === 'html') {
    return <iframe title={title} src={fileUrl} className={frame} sandbox="allow-scripts" />
  }
  if (mime?.startsWith('image/')) {
    return (
      <img
        src={fileUrl}
        alt={title}
        className={cn(
          'max-h-full max-w-full rounded-md border border-border object-contain',
          className,
        )}
      />
    )
  }
  // oxlint-disable-next-line react/iframe-missing-sandbox -- browsers refuse to run their PDF viewer in a sandbox
  return <iframe title={title} src={fileUrl} className={frame} />
}
