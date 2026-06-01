import FieldInput from './FieldInput'
import RepeatingGroupInput from './RepeatingGroupInput'

function GroupFieldInputInner({ field, value, onChange, depth = 0 }) {
  const subValues = value || {}
  const subFields = (field.fields || []).filter(f => f.visibility?.form !== false)

  const handleSubChange = (subId, subVal) => {
    onChange({ ...subValues, [subId]: subVal })
  }

  if (!subFields.length) {
    return <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>No fields in group.</p>
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: 12,
      padding: '12px 14px',
      background: depth === 0 ? 'rgba(139,92,246,0.04)' : 'rgba(139,92,246,0.02)',
      border: `1px solid rgba(139,92,246,${depth === 0 ? '0.2' : '0.12'})`,
      borderRadius: 8,
    }}>
      {subFields.map(subField => {
        if (subField.type === 'computed') return null
        return (
          <div key={subField.id}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
              <label className="label" style={{ marginBottom: 0, fontSize: 12 }}>{subField.label}</label>
              {subField.required && !subField.repeating && (
                <span style={{ fontSize: 10, color: 'var(--red)', fontWeight: 700 }}>REQUIRED</span>
              )}
            </div>
            {subField.type === 'group' ? (
              subField.repeating ? (
                <RepeatingGroupInput
                  field={subField}
                  value={subValues[subField.id]}
                  onChange={v => handleSubChange(subField.id, v)}
                />
              ) : (
                <GroupFieldInputInner
                  field={subField}
                  value={subValues[subField.id]}
                  onChange={v => handleSubChange(subField.id, v)}
                  depth={depth + 1}
                />
              )
            ) : (
              <FieldInput
                field={subField}
                value={subValues[subField.id] ?? ''}
                onChange={v => handleSubChange(subField.id, v)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default GroupFieldInputInner
