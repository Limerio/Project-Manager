import { useEffect, useRef } from 'react'

/** Runs `effect` after `delayMs` whenever `deps` change, skipping the first mount sync. */
export function useDebouncedEffect(
  effect: () => void | Promise<void>,
  deps: unknown[],
  delayMs = 450,
  enabled = true,
) {
  const first = useRef(true)
  const latest = useRef(effect)
  latest.current = effect

  useEffect(() => {
    if (!enabled) return
    if (first.current) {
      first.current = false
      return
    }
    const id = window.setTimeout(() => {
      void latest.current()
    }, delayMs)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
