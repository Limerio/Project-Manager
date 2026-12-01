import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'

import { $api, accountQueries } from '@/shared/api'
import type { FeedbackReport } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'

interface Props {
  report: FeedbackReport
}

export const GithubAccount = ({ report }: Props) => {
  const queryClient = useQueryClient()
  const { data: github } = useSuspenseQuery(accountQueries.github())
  const connect = $api.useMutation('post', '/api/auth/github', {
    onSuccess: ({ url }) => window.location.assign(url),
    onError: report.failure,
  })
  const disconnect = $api.useMutation('delete', '/api/auth/github', {
    onSuccess: async () => {
      await queryClient.invalidateQueries(accountQueries.github())
      report.success('GitHub disconnected')
    },
    onError: report.failure,
  })

  return (
    <Panel>
      <h2 className="my-4">GitHub account</h2>
      <p className="mb-4 text-muted-foreground">
        Connect your GitHub account once. Commit sync uses that OAuth token — no personal access
        token per repo.
      </p>
      {github.connected ? (
        <div className="flex items-center justify-between gap-3">
          <p>
            Connected as <strong>@{github.login}</strong>
          </p>
          <Button
            variant="outline"
            disabled={disconnect.isPending}
            onClick={() => disconnect.mutate({})}
          >
            Disconnect
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-[0.45rem]">
          <Button
            disabled={!github.configured || connect.isPending}
            onClick={() => connect.mutate({ body: { return_to: window.location.pathname } })}
          >
            Connect GitHub
          </Button>
          {!github.configured && (
            <span className="text-muted-foreground">
              Server needs <code>GITHUB_CLIENT_ID</code> / <code>GITHUB_CLIENT_SECRET</code>
            </span>
          )}
        </div>
      )}
    </Panel>
  )
}
