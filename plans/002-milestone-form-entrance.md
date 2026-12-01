# 002 — Reveal the new milestone form

- **Status** — TODO
- **Commit** — `a804fdc`
- **Severity** — LOW
- **Category** — Missed opportunity, state indication
- **Estimated scope** — Roadmap page and app stylesheet

## Problem

The occasional **+ Milestone** action inserts a form above the roadmap with no visual cue that connects the button to the new form. [Roadmap source](../apps/frontend/src/pages/roadmap/ui/roadmap-page.tsx#L53)

```tsx
aria-expanded={isCreating}
onClick={() => setIsCreating((isOpen) => !isOpen)}
```

## Target

On pointer activation, the form occupies its layout space immediately. Only its wrapper animates from opacity 0 and `translateY(-4px)` to opacity 1 and no translation over 150ms with `cubic-bezier(0.23, 1, 0.32, 1)`. Reduced motion uses opacity only over 100ms. Keyboard activation, cancellation, and successful submission stay instant.

## Repo conventions

Reuse the existing conditional render and pointer activation check used by the top-bar underline. Add a scoped CSS rule in `apps/frontend/src/app/styles/index.css`. [Pointer gating example](../apps/frontend/src/app/layouts/authed-layout.tsx#L151)

## Steps

1. In `apps/frontend/src/pages/roadmap/ui/roadmap-page.tsx`, capture `event.detail > 0` in the toggle handler before flipping `isCreating`. Store the activation mode in state and apply class `milestone-form-entrance` to a wrapper around `CreateMilestoneForm` only for pointer activation.
2. In `apps/frontend/src/app/styles/index.css`, define the wrapper's entry using `@starting-style` and explicit opacity and transform transitions with the Target values. In `@media (prefers-reduced-motion: reduce)`, apply a 100ms opacity transition and set starting transform to none.
3. Leave the existing `onClose={() => setIsCreating(false)}` path and conditional unmount in place.

## Boundaries

Scope motion to the form wrapper. The roadmap, dragging, Gantt bars, focus, and scrolling are outside the change. Keep the existing form component, mutation, and dependencies.

## Verification

Run `pnpm check`. On Roadmap, click **+ Milestone**, cancel, quickly reopen, and submit a valid milestone. At 10% playback in DevTools, verify only the form translates by four pixels, the board settles immediately, and Cancel restores the normal view at once. Test keyboard activation and enable reduced motion. Done when keyboard activation is instant, reduced motion only fades, and normal pointer activation follows the Target.
