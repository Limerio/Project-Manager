import type { Feedback } from '@/shared/lib/use-feedback'

interface OauthSearch {
  github?: 'connected' | 'error'
  message?: string
}

export const oauthFeedback = ({ github, message }: OauthSearch): Feedback | null => {
  if (github === 'connected') return { kind: 'success', message: 'GitHub connected' }
  if (github === 'error') {
    return { kind: 'error', message: message ?? 'GitHub connection failed' }
  }
  return null
}
