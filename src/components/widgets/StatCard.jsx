import { useMemo } from 'react'
import { useEntries } from '../../hooks/useEntries'

export default function StatCard({ config, label: labelOverride }) {
  const { routineId, fieldId, aggregation = 'sum', timeRange = '30d', color = '#8b5cf6', label } = config || {}
  const entries = useEntries(routineId, timeRange)

  const value = useMemo(() => {
    if (!entries.length || !fieldId) return null
    const vals = entries
      .map(e => e.values?.[fieldId])
      .filter(v => v !== undefined && v !== '' && v !== null)
      .map(Number)
      .filter(n => !isNaN(n))
    if (!vals.length) return null
    switch (aggregation) {
      case 'avg': return (vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1)
      case 'max': return Math.max(...vals)
      case 'min': return Math.min(...vals)
      case 'count': return vals.length
      default: return vals.reduce((a,b)=>a+b,0)
    }
  }, [entries, fieldId, aggregation])

  const displayLabel = labelOverride || label || fieldId || 'Stat'

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: 6,
    }}>
      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        {displayLabel}
      </span>
      <span style={{ fontSize: 36, fontWeight: 900, color, lineHeight: 1 }}>
        {value ?? '—'}
      </span>
      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        {aggregation} · {timeRange}
      </span>
    </div>
  )
}
