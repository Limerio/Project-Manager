import { Link } from '@tanstack/react-router'

import { PageMessage } from '@/shared/ui/page-message'

export const NotFoundScreen = () => (
  <PageMessage>
    This page does not exist.{' '}
    <Link to="/" className="text-brand hover:underline">
      Back to projects
    </Link>
  </PageMessage>
)
