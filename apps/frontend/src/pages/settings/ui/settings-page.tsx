import { getRouteApi } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { useFeedback } from '@/shared/lib/use-feedback'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { ProjectTopbar } from '@/shared/ui/project-topbar'

import { oauthFeedback } from '../model/oauth-feedback'
import { GithubAccount } from './github-account'
import { Members } from './members'
import { Repositories } from './repositories'

const route = getRouteApi('/_authed/projects/$projectId/settings')

export const SettingsPage = () => {
  const { projectId } = route.useParams()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [initialFeedback] = useState(() => oauthFeedback(search))
  const { feedback, report } = useFeedback(initialFeedback)

  useEffect(() => {
    if (search.github !== undefined) void navigate({ search: {}, replace: true })
  }, [navigate, search.github])

  return (
    <div className="flex min-h-screen flex-col">
      <ProjectTopbar projectId={projectId} title="Settings" />
      <main className="mx-auto grid w-[min(720px,100%)] gap-4 px-[1.35rem] pt-[1.6rem] pb-[2.4rem]">
        <h1 className="mt-5 mb-2">Project settings</h1>
        <FeedbackMessage feedback={feedback} />
        <GithubAccount report={report} />
        <Repositories projectId={projectId} report={report} />
        <Members projectId={projectId} report={report} />
      </main>
    </div>
  )
}
