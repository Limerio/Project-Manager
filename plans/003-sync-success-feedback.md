# 003 — Fade in repository sync success

- **Status** — TODO
- **Commit** — `a804fdc`
- **Severity** — LOW
- **Category** — Missed opportunity, feedback
- **Estimated scope** — Repositories, settings feedback, and app stylesheet

## Problem

Settings shows the outcome of an occasional **Sync all** action as an immediate inline message. A brief fade can help users connect a successful result to the action. [Repository sync](../apps/frontend/src/pages/settings/ui/repositories.tsx#L20)

```tsx
onSuccess: async ({ synced, errors }) => {
  await queryClient.invalidateQueries(projectQueries.commitCounts(projectId))
  const details = errors.length > 0 ? ` (${errors.length} repo error(s))` : ''
  report.success(`Synced ${synced} commits${details}`)
},
```

## Target

Only a pointer-triggered, error-free **Sync all** result fades from opacity 0 to 1 over 125ms with `cubic-bezier(0.23, 1, 0.32, 1)`. Reduced motion uses a 100ms opacity fade. Keyboard results, partial failures, errors, and other settings messages appear immediately. Clearing a message takes effect immediately.

## Repo conventions

Use the existing `useFeedback` reporter and `FeedbackMessage` status semantics. Follow the top-bar `event.detail > 0` convention to distinguish pointer activation. [Feedback message](../apps/frontend/src/shared/ui/feedback-message.tsx#L10)

## Steps

1. In `apps/frontend/src/shared/lib/use-feedback.ts`, add optional `entrance?: 'fade'` to `Feedback` and an optional second parameter of that type to `FeedbackReport.success`. Have `useFeedback` store the option only on the newly created success object. All existing one-argument callers retain their behavior.
2. In `apps/frontend/src/pages/settings/ui/repositories.tsx`, keep commit-count invalidation in the existing mutation's hook-level `onSuccess`. Move the success message to the per-call `onSuccess` passed by the **Sync all** click handler. Capture `const pointer = event.detail > 0` at activation. Keep the existing message text and pass `pointer && errors.length === 0 ? 'fade' : undefined` as the second argument to `report.success`. Keep `onMutate: report.clear` and `onError: report.failure`.
3. In `apps/frontend/src/shared/ui/feedback-message.tsx`, apply a scoped `feedback-success-entrance` CSS class only when `feedback.kind === 'success' && feedback.entrance === 'fade'`. In `apps/frontend/src/app/styles/index.css`, use an opacity transition and `@starting-style` with the exact Target values. Keep the existing status and alert roles.

## Boundaries

Do not change sync, cache invalidation, message text, layout, error behavior, or dependencies. Keep the opt-in at the Sync all call site. Other callers can continue to use the reporter without motion metadata.

## Verification

Run `pnpm check`. In Settings, use a test project with a linked repository that can sync successfully. Click **Sync all** and confirm the success text fades in place. Press Enter on the same button and confirm the next result appears immediately. Exercise a repository sync with a partial failure and an outright error and confirm both are immediate. At 10% playback in DevTools, verify only opacity changes and test the 100ms reduced-motion variant. Done when those paths retain their original feedback text and only the qualifying result fades.
