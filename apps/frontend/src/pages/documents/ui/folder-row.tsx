import { useEffect, useRef, useState } from 'react'

import type { DocFolder } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'

import type { useFolderMutations } from '../api/use-document-mutations'
import { RenameFolderForm } from './rename-folder-form'

const DOUBLE_CLICK_DELAY = 250
const ROW = 'w-full rounded-md border border-dashed border-border bg-card px-3 py-[0.65rem]'

interface Props {
  folder: DocFolder
  mutations: ReturnType<typeof useFolderMutations>
  report: FeedbackReport
  onOpen: () => void
}

export const FolderRow = ({ folder, mutations, report, onOpen }: Props) => {
  const [isRenaming, setIsRenaming] = useState(false)
  const openTimer = useRef(0)
  const params = { path: { project_id: folder.project_id, folder_id: folder.id } }

  useEffect(() => () => window.clearTimeout(openTimer.current), [])

  const openAfterDoubleClickDelay = () => {
    window.clearTimeout(openTimer.current)
    openTimer.current = window.setTimeout(onOpen, DOUBLE_CLICK_DELAY)
  }

  const startRenaming = () => {
    window.clearTimeout(openTimer.current)
    setIsRenaming(true)
  }

  const rename = (name: string) => {
    setIsRenaming(false)
    report.clear()
    const options = { onError: report.failure }
    if (name === '') mutations.remove.mutate({ params }, options)
    else if (name !== folder.name) mutations.update.mutate({ params, body: { name } }, options)
  }

  const tag = (
    <span className="mr-[0.2rem] inline-block rounded-xs bg-white/6 px-[0.3rem] py-[0.08rem] align-[0.05em] text-[0.62rem] font-bold tracking-[0.06em] text-muted-foreground">
      DIR
    </span>
  )

  if (isRenaming) {
    return (
      <div className={`${ROW} flex items-center gap-[0.45rem]`}>
        {tag}
        <RenameFolderForm
          name={folder.name}
          onRename={rename}
          onCancel={() => setIsRenaming(false)}
        />
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`${ROW} grid gap-[0.2rem] text-left font-semibold hover:bg-secondary`}
      title="Double-click to rename"
      onClick={openAfterDoubleClickDelay}
      onDoubleClick={startRenaming}
    >
      <span className="leading-[1.35] font-[650] wrap-anywhere">
        {tag} {folder.name}
      </span>
      <small className="text-muted-foreground">folder</small>
    </button>
  )
}
