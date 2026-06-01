const COND_OPS = [
  { value: '==',     label: '= equals' },
  { value: '!=',     label: '≠ not equals' },
  { value: '>',      label: '> greater than' },
  { value: '>=',     label: '≥ at least' },
  { value: '<',      label: '< less than' },
  { value: '<=',     label: '≤ at most' },
  { value: 'truthy', label: 'is checked / filled' },
  { value: 'falsy',  label: 'is unchecked / empty' },
]

export default function ConditionalRuleEditor({ value, onChange, availableFields }) {
  const cond = value || null

  if (!availableFields.length) {
    return (
      <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>
        Add other fields first to use conditions.
      </p>
    )
  }

  if (!cond) {
    return (
      <button
        type="button"
        className="btn btn-ghost"
        style={{ fontSize: 12, padding: '4px 10px' }}
        onClick={() => onChange({ path: availableFields[0].id, op: '==', value: '' })}
      >
        + Add Condition
      </button>
    )
  }

  const needsValue = !['truthy', 'falsy'].includes(cond.op)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Show when</span>
        <select
          className="input"
          style={{ flex: '1 1 120px' }}
          value={cond.path}
          onChange={e => onChange({ ...cond, path: e.target.value })}
        >
          {availableFields.map(f => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
        <select
          className="input"
          style={{ flex: '1 1 140px' }}
          value={cond.op}
          onChange={e => onChange({ ...cond, op: e.target.value })}
        >
          {COND_OPS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {needsValue && (
          <input
            className="input"
            style={{ flex: '1 1 90px' }}
            value={cond.value ?? ''}
            onChange={e => onChange({ ...cond, value: e.target.value })}
            placeholder="Value…"
          />
        )}
      </div>
      <button
        type="button"
        className="btn btn-ghost"
        style={{ fontSize: 11, padding: '3px 8px', color: 'var(--red)', alignSelf: 'flex-start' }}
        onClick={() => onChange(null)}
      >
        × Remove condition
      </button>
    </div>
  )
}
