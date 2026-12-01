import type { Ref } from 'react'

import { Textarea } from '@/shared/ui/textarea'

interface Props {
  ref: Ref<HTMLTextAreaElement>
  value: string
  onChange: (value: string) => void
  onFile: (file: File) => void
}

export const MarkdownEditor = ({ ref, value, onChange, onFile }: Props) => (
  <Textarea
    ref={ref}
    aria-label="Document content"
    className="min-h-0 flex-1 resize-none px-6 py-[1.35rem] text-[1.05rem] leading-[1.7] tracking-[0.01em]"
    value={value}
    spellCheck
    onChange={(event) => onChange(event.target.value)}
    onPaste={(event) => {
      const image = [...event.clipboardData.items].find(({ type }) => type.startsWith('image/'))
      const file = image?.getAsFile()
      if (!file) return
      event.preventDefault()
      onFile(file)
    }}
    onDrop={(event) => {
      const [file] = event.dataTransfer.files
      if (file === undefined) return
      event.preventDefault()
      onFile(file)
    }}
    onDragOver={(event) => event.preventDefault()}
  />
)
