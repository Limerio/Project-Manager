import type { Feature } from '../api/types'

interface Props {
  features: Feature[]
  selectedIds: string[]
  onToggle: (id: string) => void
}

export function FeaturePicks({ features, selectedIds, onToggle }: Props) {
  const visible = features.slice(0, 3)
  const overflow = features.slice(3)
  const selectedOverflow = overflow.filter((f) => selectedIds.includes(f.id))

  return (
    <fieldset className="feature-picks">
      <legend>Features</legend>
      {features.length === 0 && <p className="muted">No features yet.</p>}
      <div className="feature-pick-list">
        {visible.map((f) => (
          <label key={f.id} className="feature-pick">
            <input
              type="checkbox"
              checked={selectedIds.includes(f.id)}
              onChange={() => onToggle(f.id)}
            />
            <span
              className="feature-chip"
              style={{ '--feat': f.color } as React.CSSProperties}
            >
              {f.name}
            </span>
          </label>
        ))}
        {selectedOverflow.map((f) => (
          <label key={f.id} className="feature-pick">
            <input
              type="checkbox"
              checked
              onChange={() => onToggle(f.id)}
            />
            <span
              className="feature-chip"
              style={{ '--feat': f.color } as React.CSSProperties}
            >
              {f.name}
            </span>
          </label>
        ))}
        {overflow.length > 0 && (
          <label className="seg-select feature-more-select">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onToggle(e.target.value)
              }}
              aria-label="More features"
            >
              <option value="">More…</option>
              {overflow.map((f) => (
                <option key={f.id} value={f.id}>
                  {selectedIds.includes(f.id) ? '✓ ' : ''}
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </fieldset>
  )
}
