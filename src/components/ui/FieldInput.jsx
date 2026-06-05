import { parseTimeOfDayValue, combineDateTimeValue } from '../../utils/dateUtils'

export function formatTime12h(t) {
  if (!t) return ''
  const [hStr, mStr] = t.split(':')
  const h = parseInt(hStr, 10)
  const m = mStr || '00'
  const period = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 || 12
  return `${h12}:${m} ${period}`
}

export default function FieldInput({ field, value, onChange }) {
  const { type, label, sliderConfig, default: def } = field
  const val = value !== undefined ? value : def ?? ''

  if (type === 'boolean') {
    return (
      <button
        type="button"
        title={label}
        onClick={() => onChange(!val)}
        style={{
          width: 40,
          height: 40,
          borderRadius: 8,
          border: `2px solid ${val ? 'var(--purple)' : 'rgba(255,255,255,0.2)'}`,
          background: val ? 'var(--purple)' : 'transparent',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto',
          padding: 0,
          transition: 'all 0.15s',
        }}
      >
        {val && <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M4 10L8 14.5L16 6" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </button>
    )
  }

  if (type === 'slider') {
    const min = sliderConfig?.min ?? 0
    const max = sliderConfig?.max ?? 100
    const step = sliderConfig?.step ?? 1
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <input
          type="range" min={min} max={max} step={step}
          value={val || min}
          onChange={e => onChange(Number(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ minWidth: 32, textAlign: 'right', fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
          {val || min}
        </span>
      </div>
    )
  }

  if (type === 'long_text') {
    return (
      <textarea
        className="input"
        value={val}
        onChange={e => onChange(e.target.value)}
        placeholder={`Enter ${label}...`}
        rows={3}
      />
    )
  }

  if (type === 'time') {
    const { date, time } = parseTimeOfDayValue(val)
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 160 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date</label>
          <input
            type="date"
            className="input"
            value={date}
            onChange={e => onChange(combineDateTimeValue(e.target.value, time))}
            style={{ width: '100%', fontSize: 14 }}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 140 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Time</label>
          <input
            type="time"
            className="input"
            value={time}
            onChange={e => onChange(combineDateTimeValue(date, e.target.value))}
            style={{ width: '100%', fontSize: 14 }}
          />
        </div>
        {time && (
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600, marginTop: 6 }}>
            {formatTime12h(time)}
          </span>
        )}
      </div>
    )
  }

  if (type === 'duration') {
    const parts = String(val || '00:00').split(':')
    const h = parts[0] || '00'
    const m = parts[1] || '00'
    return (
      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        <input
          type="number" min={0} max={23} className="input" style={{ width: 64 }}
          value={h} onChange={e => onChange(`${e.target.value.padStart(2,'0')}:${m}`)}
          placeholder="HH"
        />
        <span style={{ color: 'var(--text-secondary)' }}>:</span>
        <input
          type="number" min={0} max={59} className="input" style={{ width: 64 }}
          value={m} onChange={e => onChange(`${h}:${e.target.value.padStart(2,'0')}`)}
          placeholder="MM"
        />
      </div>
    )
  }

  if (type === 'date') {
    return (
      <input type="date" className="input" value={val} onChange={e => onChange(e.target.value)} />
    )
  }

  if (type === 'int') {
    return (
      <div className="stepper">
        <button type="button" onClick={() => onChange((Number(val) || 0) - 1)}>−</button>
        <input
          type="number" value={val === '' ? '' : Number(val) || 0}
          onChange={e => onChange(e.target.value === '' ? '' : parseInt(e.target.value))}
        />
        <button type="button" onClick={() => onChange((Number(val) || 0) + 1)}>+</button>
      </div>
    )
  }

  if (type === 'float') {
    return (
      <input
        type="number" step="0.01" className="input"
        value={val} onChange={e => onChange(e.target.value === '' ? '' : parseFloat(e.target.value))}
        placeholder={`Enter ${label}`}
      />
    )
  }

  return (
    <input
      type="text" className="input"
      value={val} onChange={e => onChange(e.target.value)}
      placeholder={`Enter ${label}`}
    />
  )
}
