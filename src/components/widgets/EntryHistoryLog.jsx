import { useEntries } from '../../hooks/useEntries'
import { formatDate, formatTime, formatTimeOfDay } from '../../utils/dateUtils'

export default function EntryHistoryLog({ config, routine }) {
  const { routineId, timeRange = '30d' } = config || {}
  const entries = [...(useEntries(routineId, timeRange) || [])].reverse().slice(0, 20)
  const fields = (routine?.fields || []).filter(f => f.visibility?.history !== false)

  if (!entries.length) {
    return (
      <div className="empty-state" style={{ padding: 20 }}>
        <span className="icon">📋</span>
        <p>No entries logged yet.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
      {entries.map(e => (
        <div key={e.id} style={{
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: '10px 12px',
        }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600, display: 'flex', gap: 8 }}>
            <span>{formatDate(e.date)}</span>
            {(e.loggedAt || e.createdAt) && (
              <span style={{ color: 'var(--text-muted)', opacity: 0.7 }}>{formatTime(e.loggedAt || e.createdAt)}</span>
            )}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
            {fields.filter(f => e.values?.[f.id] !== undefined && f.type !== 'group').map(f => (
              <span key={f.id} style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--text-muted)' }}>{f.label}:</span>{' '}
                <span style={{ color: 'var(--text)', fontWeight: 600 }}>
                  {f.type === 'time'
                    ? formatTimeOfDay(e.values[f.id], e.date)
                    : String(e.values[f.id])}
                </span>
              </span>
            ))}
            {fields.filter(f => f.type === 'group' && e.values?.[f.id] !== undefined).map(f => {
              const v = e.values[f.id]
              const summary = Array.isArray(v)
                ? `[${v.length} items]`
                : typeof v === 'object' && v !== null
                  ? `{${Object.keys(v).length} fields}`
                  : String(v)
              return (
                <span key={f.id} style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{f.label}:</span>{' '}
                  <span style={{ color: 'var(--purple)', fontWeight: 600 }}>{summary}</span>
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
