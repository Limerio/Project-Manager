import { useEffect, useEffectEvent } from 'react'
import { z } from 'zod'

import { getToken } from '@/shared/auth'

import type { ProjectEvent } from './generated/schema'

const eventSchema = z.custom<ProjectEvent>(
  (value) => z.looseObject({ type: z.string() }).safeParse(value).success,
)

const MAX_RETRY_DELAY = 15_000

const parseEvent = (data: unknown): ProjectEvent | null => {
  try {
    return eventSchema.parse(JSON.parse(String(data)))
  } catch {
    return null
  }
}

export const useProjectSocket = (
  projectId: string,
  handleEvent: (event: ProjectEvent) => void,
): void => {
  const onEvent = useEffectEvent(handleEvent)

  useEffect(() => {
    const token = getToken()
    if (token === null) return undefined

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${protocol}://${window.location.host}/ws/projects/${projectId}?token=${encodeURIComponent(token)}`
    let socket: WebSocket | null = null
    let retries = 0
    let timer = 0

    const connect = () => {
      socket = new WebSocket(url)
      socket.addEventListener('open', () => {
        retries = 0
      })
      socket.addEventListener('message', ({ data }) => {
        const event = parseEvent(data)
        if (event !== null) onEvent(event)
      })
      socket.addEventListener('close', scheduleReconnect)
    }

    const scheduleReconnect = () => {
      timer = window.setTimeout(connect, Math.min(1000 * 2 ** retries, MAX_RETRY_DELAY))
      retries += 1
    }

    timer = window.setTimeout(connect, 0)

    return () => {
      window.clearTimeout(timer)
      socket?.removeEventListener('close', scheduleReconnect)
      socket?.close()
    }
  }, [projectId])
}
