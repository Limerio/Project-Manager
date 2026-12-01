import { useMemo, useState } from 'react'

import { errorMessage } from '@/shared/api'

export interface Feedback {
  kind: 'success' | 'error'
  message: string
  entrance?: 'fade'
}

export interface FeedbackReport {
  clear: () => void
  success: (message: string, entrance?: Feedback['entrance']) => void
  failure: (error: unknown) => void
}

export const useFeedback = (initial: Feedback | null = null) => {
  const [feedback, setFeedback] = useState(initial)

  const report = useMemo<FeedbackReport>(
    () => ({
      clear: () => setFeedback(null),
      success: (message: string) => setFeedback({ kind: 'success', message }),
      failure: (error: unknown) => setFeedback({ kind: 'error', message: errorMessage(error) }),
    }),
    [],
  )

  return { feedback, report }
}
