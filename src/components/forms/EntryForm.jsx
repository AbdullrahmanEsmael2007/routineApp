import { useState } from 'react'
import { useEffect } from 'react'
import FieldInput from '../ui/FieldInput'
import GroupFieldInput from '../ui/GroupFieldInput'
import RepeatingGroupInput from '../ui/RepeatingGroupInput'
import { recomputeAll } from '../../utils/computeField'
import { evalConditional } from '../../utils/conditionEval'
import { today } from '../../utils/dateUtils'

function initGroupValues(subFields, existingGroupValues) {
  const init = {}
  for (const f of subFields || []) {
    if (f.type === 'computed') continue
    if (f.type === 'group') {
      if (f.repeating) {
        const existing = existingGroupValues?.[f.id]
        if (Array.isArray(existing) && existing.length > 0) {
          init[f.id] = existing.map(inst => initGroupValues(f.fields || [], inst))
        } else {
          const n = Math.max(1, f.minItems ?? 1)
          init[f.id] = Array.from({ length: n }, () => initGroupValues(f.fields || [], {}))
        }
      } else {
        init[f.id] = initGroupValues(f.fields || [], existingGroupValues?.[f.id])
      }
    } else {
      init[f.id] = existingGroupValues?.[f.id] ?? f.default ?? ''
    }
  }
  return init
}

function normalizeTimeFieldValue(raw, entryDate) {
  if (!raw) return ''
  if (typeof raw !== 'string') return raw
  if (/^\d{2}:\d{2}$/.test(raw)) {
    return `${entryDate || today()}T${raw}`
  }
  return raw
}

function initValues(fields, existingEntry) {
  const init = {}
  for (const f of fields) {
    if (f.type === 'computed') continue
    if (f.type === 'group') {
      if (f.repeating) {
        const existing = existingEntry?.values?.[f.id]
        if (Array.isArray(existing) && existing.length > 0) {
          init[f.id] = existing.map(inst => initGroupValues(f.fields || [], inst))
        } else {
          const n = Math.max(1, f.minItems ?? 1)
          init[f.id] = Array.from({ length: n }, () => initGroupValues(f.fields || [], {}))
        }
      } else {
        init[f.id] = initGroupValues(f.fields || [], existingEntry?.values?.[f.id])
      }
    } else {
      const raw = existingEntry?.values?.[f.id] ?? f.default ?? ''
      init[f.id] = f.type === 'time'
        ? normalizeTimeFieldValue(raw, existingEntry?.date)
        : raw
    }
  }
  return recomputeAll(init, fields)
}

export default function EntryForm({ routine, existingEntry, onSubmit, onCancel, onAutoSave }) {
  const fields = routine.fields || []

  const [values, setValues] = useState(() => initValues(fields, existingEntry))
  const [submitting, setSubmitting] = useState(false)

  // Apply both visibility and conditional filters
  const visibleFields = fields.filter(f =>
    f.visibility?.form !== false &&
    evalConditional(f.conditional, values)
  )

  const handleChange = (fieldId, val) => {
    const next = recomputeAll({ ...values, [fieldId]: val }, fields)
    setValues(next)
    if (onAutoSave) onAutoSave(next)
  }

  // If an existing entry (including draft) is provided asynchronously, update local state
  useEffect(() => {
    setValues(initValues(fields, existingEntry))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingEntry?.id])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await onSubmit(values)
    } finally {
      setSubmitting(false)
    }
  }

  if (!fields.length) return <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No fields defined.</p>
  if (!visibleFields.length) return <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>All fields are hidden from the form.</p>

  return (
    <form onSubmit={handleSubmit}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {visibleFields.map(field => {
          const isComputed = field.type === 'computed'
          const isGroup = field.type === 'group'
          const computedVal = isComputed ? values[field.id] : undefined
          const c = field.computedConfig || {}
          const refA = c.pathA ?? c.fieldA
          const refB = c.pathB ?? c.fieldB
          const op = c.op
          const depA = fields.find(f => f.id === refA)
          const depB = fields.find(f => f.id === refB)

          return (
            <div key={field.id}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label className="label" style={{ marginBottom: 0 }}>{field.label}</label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {isComputed && (
                    <span style={{
                      fontSize: 10, color: 'var(--cyan)', fontWeight: 700,
                      background: 'rgba(6,182,212,0.1)', border: '1px solid rgba(6,182,212,0.2)',
                      padding: '2px 6px', borderRadius: 4, letterSpacing: '0.04em',
                    }}>AUTO</span>
                  )}
                  {isGroup && (
                    <span style={{
                      fontSize: 10, color: 'var(--purple)', fontWeight: 700,
                      background: 'rgba(139,92,246,0.1)', border: '1px solid rgba(139,92,246,0.2)',
                      padding: '2px 6px', borderRadius: 4, letterSpacing: '0.04em',
                    }}>
                      {field.repeating ? 'ARRAY' : 'GROUP'}
                    </span>
                  )}
                  {field.required && !isComputed && !isGroup && (
                    <span style={{ fontSize: 10, color: 'var(--red)', fontWeight: 700 }}>REQUIRED</span>
                  )}
                </div>
              </div>

              {isGroup ? (
                field.repeating ? (
                  <RepeatingGroupInput
                    field={field}
                    value={values[field.id]}
                    onChange={v => handleChange(field.id, v)}
                  />
                ) : (
                  <GroupFieldInput
                    field={field}
                    value={values[field.id]}
                    onChange={v => handleChange(field.id, v)}
                  />
                )
              ) : isComputed ? (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  background: 'rgba(6,182,212,0.05)',
                  border: '1px solid rgba(6,182,212,0.15)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '9px 12px',
                  minHeight: 40,
                }}>
                  <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--cyan)', fontVariantNumeric: 'tabular-nums' }}>
                    {computedVal !== '' && computedVal !== undefined && computedVal !== null
                      ? String(computedVal)
                      : <span style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 400 }}>Waiting for inputs…</span>
                    }
                  </span>
                  {computedVal !== '' && computedVal !== undefined && depA && depB && (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 'auto' }}>
                      {depA.label} {op} {depB.label}
                    </span>
                  )}
                </div>
              ) : (
                <FieldInput
                  field={field}
                  value={values[field.id]}
                  onChange={v => handleChange(field.id, v)}
                />
              )}
            </div>
          )
        })}
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 20, justifyContent: 'flex-end' }}>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        )}
        <button type="submit" className="btn btn-green" disabled={submitting}>
          {submitting ? 'Saving…' : (existingEntry ? 'Update' : 'Save')}
        </button>
      </div>
    </form>
  )
}
