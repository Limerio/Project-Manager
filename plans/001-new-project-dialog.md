# 001 — Animate the New project dialog

- **Status** — TODO
- **Commit** — `a804fdc`
- **Severity** — MEDIUM
- **Category** — Missed opportunity, preventing a jarring change
- **Estimated scope** — Create-project form and app stylesheet

## Problem

The occasional New project dialog opens as an immediate jump from the workspace. Its Base UI popup and backdrop have no transition. [Dialog source](../apps/frontend/src/pages/projects/ui/create-project-form.tsx#L37)

```tsx
<Dialog.Root open={open} onOpenChange={setOpen} disablePointerDismissal>
  <Dialog.Trigger render={<Button />}>New project</Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/65" />
```

## Target

Pointer open fades the backdrop from opacity 0 to 1 in 150ms and the popup from opacity 0 and scale 0.97 to opacity 1 and scale 1 in 200ms. Pointer Cancel reverses both over 150ms. Use `cubic-bezier(0.23, 1, 0.32, 1)` and center origin. Reduced motion uses opacity only at 100ms in either direction. Keyboard open, Escape, keyboard Cancel, and successful submission update immediately.

## Repo conventions

Use Base UI's transition lifecycle, the existing centered positioning, and local CSS classes in `apps/frontend/src/app/styles/index.css`. The top-bar underline already distinguishes pointer activation using click detail. [Pointer gating example](../apps/frontend/src/app/layouts/authed-layout.tsx#L151)

## Steps

1. In `apps/frontend/src/pages/projects/ui/create-project-form.tsx`, replace `onOpenChange={setOpen}` with a handler that records the mode and updates `open` together. Set a boolean for pointer motion when `eventDetails.event instanceof MouseEvent && eventDetails.event.detail > 0` and the reason is `trigger-press` or `close-press`. Reset that boolean before the existing successful-submit close. Pass the boolean to `ProjectDialog` and expose it as `data-pointer-motion` on both backdrop and popup only when true.
2. Give the backdrop and popup local classes `create-project-backdrop` and `create-project-popup`. In `apps/frontend/src/app/styles/index.css`, scope transition styles to these classes with `[data-pointer-motion]`. Use `[data-starting-style]` and `[data-ending-style]` for opacity 0 and, on the popup only, `scale: 0.97`. Use the individual CSS `scale` property so the existing Tailwind centering translation stays intact.
3. Set explicit opacity and scale transition properties and the exact timings from Target. Change the popup duration to 150ms during `[data-ending-style]`. In `@media (prefers-reduced-motion: reduce)`, set scale to 1 in all states and both transitions to opacity over 100ms. Let Base UI retain the closing elements for the CSS transition.

## Boundaries

Keep the existing dialog, focus behavior, Cancel action, mutations, routing, and dismissal policy. Keep dependencies and shared dialog styles outside this change. Check the installed Base UI event declarations if implementation details have drifted.

## Verification

Run `pnpm check` from the root. On a populated workspace and an empty workspace, open with a pointer, cancel, and reopen rapidly. Confirm the dialog stays centered, the input receives focus and accepts typing immediately, Cancel restores focus, and rapid reopening reverses from the current visual state. Check at 10% playback in DevTools. Toggle reduced motion and use Enter and Escape to confirm the specified behavior. Submit a valid name and confirm direct navigation to the new board. Done when each interaction exhibits its specified timing and focus behavior.
