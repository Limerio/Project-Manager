import { LoaderCircle, Paperclip } from 'lucide-react'

import { FileButton } from '@/shared/ui/file-button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip'

interface Props {
  isPending: boolean
  onSelect: (file: File) => void
}

export const AttachButtons = ({ isPending, onSelect }: Props) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <FileButton
          className="size-9 justify-center border-solid p-0 text-foreground"
          label={isPending ? 'Uploading' : 'Attach'}
          disabled={isPending}
          onSelect={onSelect}
        >
          {isPending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Paperclip />}
        </FileButton>
      }
    />
    <TooltipContent>{isPending ? 'Uploading…' : 'Attach'}</TooltipContent>
  </Tooltip>
)
