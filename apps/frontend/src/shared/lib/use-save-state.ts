import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

const SAVED_DURATION = 800

export const useSaveState = () => {
  const [state, setState] = useState<SaveState>('idle')
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const track = useCallback(async <T>(save: () => Promise<T>): Promise<T> => {
    window.clearTimeout(timer.current)
    setState('saving')
    try {
      const result = await save()
      setState('saved')
      timer.current = window.setTimeout(() => setState('idle'), SAVED_DURATION)
      return result
    } catch (error) {
      setState('error')
      throw error
    }
  }, [])

  return { state, track }
}
