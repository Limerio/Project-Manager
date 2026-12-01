import { FileButton } from '@/shared/ui/file-button'

interface Props {
  isPending: boolean
  onSelect: (file: File) => void
}

export const AttachButtons = ({ isPending, onSelect }: Props) => (
  <>
    <FileButton accept="image/*" disabled={isPending} onSelect={onSelect}>
      {isPending ? 'Uploading…' : 'Photo'}
    </FileButton>
    <FileButton disabled={isPending} onSelect={onSelect}>
      Attach
    </FileButton>
  </>
)
