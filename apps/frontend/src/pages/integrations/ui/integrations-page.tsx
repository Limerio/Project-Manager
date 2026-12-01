import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'

import { $api, accountQueries, projectQueries } from '@/shared/api'
import { useFeedback } from '@/shared/lib/use-feedback'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { FeedbackMessage } from '@/shared/ui/feedback-message'
import { Field, FieldLabel } from '@/shared/ui/field'
import { useAppForm } from '@/shared/ui/form'
import { Input } from '@/shared/ui/input'
import { Panel } from '@/shared/ui/panel'

const route = getRouteApi('/_authed/projects/$projectId/integrations')

const schema = z.object({
  email_enabled: z.boolean(),
  discord_enabled: z.boolean(),
  discord_webhook_url: z.string(),
  days: z.string().regex(/^(?:[0-9]|[12][0-9]|30)$/, 'Enter a whole number from 0 to 30'),
})

export const IntegrationsPage = () => {
  const { projectId } = route.useParams()
  const queryClient = useQueryClient()
  const { feedback, report } = useFeedback()
  const { data: user } = useSuspenseQuery(accountQueries.currentUser())
  const { data: members } = useSuspenseQuery(projectQueries.members(projectId))
  const { data: settings } = useSuspenseQuery(projectQueries.integrations(projectId))
  const canEdit = members.some(({ user_id, role }) => user_id === user.id && role === 'owner')
  const save = $api.useMutation('put', '/api/projects/{project_id}/integrations')
  const [clearWebhook, setClearWebhook] = useState(false)

  const form = useAppForm({
    defaultValues: {
      email_enabled: settings.email_enabled,
      discord_enabled: settings.discord_enabled,
      discord_webhook_url: '',
      days: String(settings.days_in_column),
    },
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      report.clear()
      try {
        const webhook = value.discord_webhook_url.trim()
        const saved = await save.mutateAsync({
          params: { path: { project_id: projectId } },
          body: {
            email_enabled: value.email_enabled,
            discord_enabled: value.discord_enabled,
            discord_webhook_url: clearWebhook ? '' : webhook.length > 0 ? webhook : undefined,
            days_in_column: Number(value.days),
          },
        })
        queryClient.setQueryData(projectQueries.integrations(projectId).queryKey, saved)
        formApi.reset({
          email_enabled: saved.email_enabled,
          discord_enabled: saved.discord_enabled,
          discord_webhook_url: '',
          days: String(saved.days_in_column),
        })
        setClearWebhook(false)
        report.success('Integrations saved')
      } catch (error) {
        report.failure(error)
      }
    },
  })

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6">
      <h1 className="mb-3 text-xl font-semibold">Integrations</h1>
      <p className="mb-3 text-sm text-muted-foreground">
        Choose how this project delivers sprint and stalled-task alerts.
      </p>
      {feedback && <FeedbackMessage className="mb-3" feedback={feedback} />}

      {canEdit ? (
        <form.AppForm>
          <form.FormElement className="grid gap-3">
            <Panel className="gap-3">
              <h2 className="text-base font-semibold">Email</h2>
              <p className="text-sm text-muted-foreground">
                Send project alert emails to verified members.
              </p>
              <form.AppField name="email_enabled">
                {(field) => (
                  <label
                    htmlFor="email-enabled"
                    className="inline-flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id="email-enabled"
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(checked)}
                    />
                    Enable email alerts for this project
                  </label>
                )}
              </form.AppField>
            </Panel>

            <Panel className="gap-3">
              <h2 className="text-base font-semibold">Discord</h2>
              <p className="text-sm text-muted-foreground">
                Post sprint and stalled-task alerts to a Discord channel via webhook. After saving,
                the URL is stored encrypted and cannot be viewed again — only replaced or cleared.
              </p>
              <form.AppField name="discord_enabled">
                {(field) => (
                  <label
                    htmlFor="discord-enabled"
                    className="inline-flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      id="discord-enabled"
                      checked={field.state.value}
                      onCheckedChange={(checked) => field.handleChange(checked)}
                    />
                    Enable Discord alerts for this project
                  </label>
                )}
              </form.AppField>
              <form.AppField name="discord_webhook_url">
                {(field) => (
                  <Field>
                    <FieldLabel htmlFor={field.name}>Webhook URL</FieldLabel>
                    <Input
                      id={field.name}
                      type="password"
                      autoComplete="off"
                      placeholder={
                        settings.discord_webhook_configured && !clearWebhook
                          ? 'Configured'
                          : 'https://discord.com/api/webhooks/…'
                      }
                      value={field.state.value}
                      disabled={clearWebhook}
                      onChange={(event) => {
                        setClearWebhook(false)
                        field.handleChange(event.target.value)
                      }}
                      onBlur={field.handleBlur}
                    />
                  </Field>
                )}
              </form.AppField>
              {settings.discord_webhook_configured && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setClearWebhook(true)
                      form.setFieldValue('discord_webhook_url', '')
                    }}
                  >
                    Clear webhook
                  </Button>
                  {clearWebhook && (
                    <span className="text-sm text-muted-foreground">
                      Webhook will be removed on save.
                    </span>
                  )}
                </div>
              )}
            </Panel>

            <Panel className="gap-3">
              <h2 className="text-base font-semibold">Stalled task threshold</h2>
              <p className="text-sm text-muted-foreground">
                Alert when someone else&apos;s assigned task sits in the same column too long. Done
                columns are ignored.
              </p>
              <form.AppField name="days">
                {(field) => (
                  <field.TextField
                    label="Days in the same column (0 turns alerts off)"
                    type="number"
                    min={0}
                    max={30}
                    step={1}
                    required
                  />
                )}
              </form.AppField>
            </Panel>

            <form.SubmitButton className="justify-self-start">Save integrations</form.SubmitButton>
          </form.FormElement>
        </form.AppForm>
      ) : (
        <div className="grid gap-3">
          <Panel className="gap-2">
            <h2 className="text-base font-semibold">Email</h2>
            <p className="text-sm">{settings.email_enabled ? 'Enabled' : 'Disabled'}</p>
          </Panel>
          <Panel className="gap-2">
            <h2 className="text-base font-semibold">Discord</h2>
            <p className="text-sm">
              {settings.discord_enabled ? 'Enabled' : 'Disabled'}
              {settings.discord_webhook_configured ? ' · webhook configured' : ''}
            </p>
          </Panel>
          <Panel className="gap-2">
            <h2 className="text-base font-semibold">Stalled task threshold</h2>
            <p className="text-sm">
              {settings.days_in_column === 0 ? 'Off' : `${settings.days_in_column} days`}
            </p>
          </Panel>
        </div>
      )}
    </main>
  )
}
