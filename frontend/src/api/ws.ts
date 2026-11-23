import { useEffect, useRef } from 'react'
import { getToken } from './client'
import type { WsEvent } from './types'

export function useProjectSocket(
  projectId: string | undefined,
  onEvent: (event: WsEvent) => void,
) {
  const handler = useRef(onEvent)
  handler.current = onEvent

  useEffect(() => {
    if (!projectId) return
    const token = getToken()
    if (!token) return

    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const host = window.location.host
    const url = `${proto}://${host}/ws/projects/${projectId}?token=${encodeURIComponent(token)}`
    let ws: WebSocket | null = null
    let closed = false
    let retry = 0
    let timer: number | undefined

    const connect = () => {
      if (closed) return
      ws = new WebSocket(url)
      ws.onopen = () => {
        retry = 0
      }
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as WsEvent
          handler.current(data)
        } catch {
          /* ignore */
        }
      }
      ws.onclose = () => {
        if (closed) return
        const delay = Math.min(1000 * 2 ** retry, 15000)
        retry += 1
        timer = window.setTimeout(connect, delay)
      }
    }

    connect()
    return () => {
      closed = true
      if (timer) window.clearTimeout(timer)
      ws?.close()
    }
  }, [projectId])
}
