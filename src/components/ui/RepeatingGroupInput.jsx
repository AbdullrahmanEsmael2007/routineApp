import GroupFieldInput from './GroupFieldInput'

function initInstance(subFields) {
  const init = {}
  for (const f of subFields || []) {
    if (f.type === 'computed') continue
    if (f.type === 'group') {
      init[f.id] = f.repeating ? [] : initInstance(f.fields || [])
    } else {
      init[f.id] = f.default ?? ''
    }
  }
  return init
}

export default function RepeatingGroupInput({ field, value, onChange }) {
  const items = Array.isArray(value) ? value : []
  const minItems = field.minItems ?? 1
  const maxItems = field.maxItems ?? 100
  const SOFT_CAP = 200
  const color = 'var(--purple)'

  const totalScalars = items.length * countSubScalars(field.fields || [])
  const overSoftCap = totalScalars > SOFT_CAP

  const add = () => {
    if (items.length >= maxItems) return
    onChange([...items, initInstance(field.fields || [])])
  }

  const remove = (idx) => {
    if (items.length <= minItems) return
    onChange(items.filter((_, i) => i !== idx))
  }

  const update = (idx, val) => onChange(items.map((it, i) => i === idx ? val : it))

  const moveUp = (idx) => {
    if (idx === 0) return
    const next = [...items]
    ;[next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]
    onChange(next)
  }

  const moveDown = (idx) => {
    if (idx === items.length - 1) return
    const next = [...items]
    ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
    onChange(next)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {overSoftCap && (
        <div style={{ fontSize: 12, color: 'var(--yellow)', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 6, padding: '6px 10px' }}>
          ⚠ Large dataset ({totalScalars} values). Consider reducing the number of items.
        </div>
      )}

      {items.map((inst, idx) => (
        <div key={idx} style={{
          background: 'rgba(139,92,246,0.04)',
          border: '1px solid rgba(139,92,246,0.2)',
          borderRadius: 8,
          padding: '10px 12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color, minWidth: 28 }}>#{idx + 1}</span>
            <div style={{ flex: 1 }} />
            <button
              type="button"
              className="btn-icon"
              onClick={() => moveUp(idx)}
              disabled={idx === 0}
              title="Move up"
              style={{ fontSize: 11, opacity: idx === 0 ? 0.3 : 1 }}
            >↑</button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => moveDown(idx)}
              disabled={idx === items.length - 1}
              title="Move down"
              style={{ fontSize: 11, opacity: idx === items.length - 1 ? 0.3 : 1 }}
            >↓</button>
            {items.length > minItems && (
              <button
                type="button"
                className="btn-icon"
                onClick={() => remove(idx)}
                title="Remove"
                style={{ fontSize: 13, color: 'var(--red)' }}
              >×</button>
            )}
          </div>
          <GroupFieldInput
            field={field}
            value={inst}
            onChange={val => update(idx, val)}
          />
        </div>
      ))}

      {items.length < maxItems && (
        <button
          type="button"
          className="btn btn-ghost"
          style={{ fontSize: 12, padding: '5px 12px', alignSelf: 'flex-start' }}
          onClick={add}
        >
          + Add Item
        </button>
      )}

      {items.length === maxItems && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Maximum {maxItems} item{maxItems !== 1 ? 's' : ''} reached.
        </div>
      )}
    </div>
  )
}

function countSubScalars(fields) {
  let count = 0
  for (const f of fields || []) {
    if (f.type === 'group') count += countSubScalars(f.fields)
    else if (f.type !== 'computed') count++
  }
  return count
}
