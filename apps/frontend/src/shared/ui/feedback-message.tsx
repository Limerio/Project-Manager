import { cn } from 'cn'

import type { Feedback } from '@/shared/lib/use-feedback'

interface Props {
  feedback: Feedback | null
  className?: string
}

export const FeedbackMessage = ({ feedback, className }: Props) =>
  feedback === null ? null : (
    <p
      role={feedback.kind === 'error' ? 'alert' : 'status'}
      className={cn(
        feedback.kind === 'error' ? 'text-destructive' : 'text-brand',
        feedback.kind === 'success' &&
          feedback.entrance === 'fade' &&
          'transition-opacity duration-[125ms] ease-[var(--ease-out)] motion-reduce:duration-100 starting:opacity-0',
        className,
      )}
    >
      {feedback.message}
    </p>
  )
