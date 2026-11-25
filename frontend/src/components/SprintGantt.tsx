import { useMemo } from 'react'
import type { SprintDetail } from '../api/types'

type Props = {
  sprints: SprintDetail[]
}

function parseDay(value: string | null): Date | null {
  if (!value) return null
  const d = new Date(`${value}T00:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function addDays(d: Date, n: number) {
  const next = new Date(d)
  next.setDate(next.getDate() + n)
  return next
}

function daysBetween(a: Date, b: Date) {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000)
}

function formatTick(d: Date, spanDays: number) {
  if (spanDays > 120) {
    return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function SprintGantt({ sprints }: Props) {
  const chart = useMemo(() => {
    const rows = sprints
      .map((s) => {
        const start = parseDay(s.starts_on) ?? parseDay(s.started_at?.slice(0, 10) ?? null)
        const end =
          parseDay(s.ends_on) ??
          parseDay(s.ended_at?.slice(0, 10) ?? null) ??
          (start ? addDays(start, 13) : null)
        if (!start || !end) return null
        const from = start <= end ? start : end
        const to = start <= end ? end : start
        return { sprint: s, start: from, end: to }
      })
      .filter((r): r is NonNullable<typeof r> => !!r)
      .sort((a, b) => a.start.getTime() - b.start.getTime())

    if (rows.length === 0) return null

    let min = rows[0].start
    let max = rows[0].end
    for (const row of rows) {
      if (row.start < min) min = row.start
      if (row.end > max) max = row.end
    }
    min = addDays(min, -2)
    max = addDays(max, 2)
    const span = Math.max(daysBetween(min, max), 1)

    const tickEvery = span > 120 ? 14 : span > 60 ? 7 : span > 30 ? 4 : 2
    const ticks: Date[] = []
    for (let i = 0; i <= span; i += tickEvery) {
      ticks.push(addDays(min, i))
    }
    if (daysBetween(ticks[ticks.length - 1], max) > 0) {
      ticks.push(max)
    }

    const today = startOfDay(new Date())
    const todayPct =
      today >= min && today <= max ? (daysBetween(min, today) / span) * 100 : null

    return { rows, min, span, ticks, todayPct }
  }, [sprints])

  if (!chart) {
    return (
      <div className="gantt-empty">
        <p className="muted">
          No sprint dates to chart yet. Set start and end dates on your sprints, then generate
          again.
        </p>
      </div>
    )
  }

  return (
    <div className="gantt">
      <div className="gantt-head">
        <div className="gantt-label-col">Sprint</div>
        <div className="gantt-track-col">
          <div className="gantt-ticks">
            {chart.ticks.map((tick, i) => (
              <span
                key={`${tick.toISOString()}-${i}`}
                className="gantt-tick"
                style={{ left: `${(daysBetween(chart.min, tick) / chart.span) * 100}%` }}
              >
                {formatTick(tick, chart.span)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="gantt-rows">
        {chart.todayPct != null && (
          <div
            className="gantt-today"
            style={{ left: `calc(11.5rem + (100% - 11.5rem) * ${chart.todayPct / 100})` }}
          >
            <span>Today</span>
          </div>
        )}
        {chart.rows.map(({ sprint, start, end }) => {
          const left = (daysBetween(chart.min, start) / chart.span) * 100
          const width = Math.max((daysBetween(start, end) / chart.span) * 100, 1.5)
          return (
            <div key={sprint.id} className="gantt-row">
              <div className="gantt-label">
                <strong>{sprint.name}</strong>
                <span className={`badge status-${sprint.status}`}>{sprint.status}</span>
              </div>
              <div className="gantt-track">
                <div
                  className={`gantt-bar status-${sprint.status}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                  title={`${sprint.name}: ${sprint.starts_on || '…'} → ${sprint.ends_on || '…'}`}
                >
                  <span className="gantt-bar-label">{sprint.name}</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
