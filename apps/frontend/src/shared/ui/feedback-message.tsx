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
        feedback.kind === 'success' && feedback.entrance === 'fade' && 'feedback-success-entrance',
        className,
      )}
    >
      {feedback.message}
    </p>
  )
