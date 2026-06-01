import { useState, useEffect } from 'react'
import { saveRoutine, useRoutines } from '../../hooks/useRoutine'
import { generateAchievementsForRoutine } from '../../utils/achievementEngine'
import db, { applyWidgetDefaults, DEFAULT_ROUTINE_VISIBILITY, DEFAULT_FIELD_VISIBILITY } from '../../db/db'
import { useCategories } from '../../hooks/useCategories'
import { useLiveQuery } from 'dexie-react-hooks'
import { today } from '../../utils/dateUtils'
import { OPERATORS, NUMERIC_TYPES, compatibleFields } from '../../utils/computeField'
import VisibilityPanel from '../ui/VisibilityPanel'
import ConditionalRuleEditor from '../ui/ConditionalRuleEditor'
import { wouldCreateCycle } from '../../utils/routineTree'

const FIELD_TYPES = [
  { value: 'int',       label: 'Integer'   },
  { value: 'float',     label: 'Decimal'   },
  { value: 'string',    label: 'Text'      },
  { value: 'long_text', label: 'Long Text' },
  { value: 'boolean',   label: 'Yes/No'    },
  { value: 'slider',    label: 'Slider'    },
  { value: 'date',      label: 'Date'      },
  { value: 'duration',  label: 'Duration'  },
  { value: 'time',      label: 'Time of Day'},
  { value: 'computed',  label: '= Computed' },
  { value: 'group',     label: '▶ Group'   },
]

const COLORS = ['#10b981','#f59e0b','#8b5cf6','#3b82f6','#ef4444','#ec4899','#06b6d4','#f97316','#a78bfa','#34d399','#fb923c','#f472b6']

function slugify(name) {
  return name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').slice(0, 32)
}

function newField() {
  return {
    id: crypto.randomUUID().slice(0,8),
    label: '', type: 'int', required: false, default: '',
    visibility: { ...DEFAULT_FIELD_VISIBILITY },
    conditional: null,
  }
}

function FieldListEditor({ fields, onChange, depth = 0, hasEntries = false, originalFieldIds = null }) {
  const [expandedFields, setExpandedFields] = useState(new Set())
  const toggleExpanded = (idx) => setExpandedFields(prev => {
    const next = new Set(prev)
    next.has(idx) ? next.delete(idx) : next.add(idx)
    return next
  })

  const add = () => onChange([...fields, newField()])
  const remove = (idx) => onChange(fields.filter((_, i) => i !== idx))
  const update = (idx, patch) => onChange(fields.map((f, i) => i === idx ? { ...f, ...patch } : f))

  const nonComputedFields = fields.filter(f => f.type !== 'computed')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {fields.map((field, idx) => {
        const isComputed = field.type === 'computed'
        const isGroup = field.type === 'group'
        const isExisting = originalFieldIds?.has(field.id)
        const typeBlocked = hasEntries && isExisting

        const selA = nonComputedFields.find(f => f.id === field.computedConfig?.pathA)
        const opsForType = selA?.type === 'duration'
          ? OPERATORS.filter(o => o.value === '+' || o.value === '-')
          : OPERATORS
        const fieldsForB = selA ? compatibleFields(selA, nonComputedFields) : []

        const canRemove = depth > 0 || fields.length > 1

        return (
          <div key={field.id || idx} style={{
            background: isComputed
              ? 'rgba(6,182,212,0.04)'
              : isGroup
                ? 'rgba(139,92,246,0.05)'
                : 'rgba(255,255,255,0.03)',
            border: `1px solid ${isComputed
              ? 'rgba(6,182,212,0.2)'
              : isGroup
                ? 'rgba(139,92,246,0.25)'
                : 'var(--border)'}`,
            borderRadius: 8,
            padding: '12px 14px',
            marginLeft: depth > 0 ? 0 : 0,
          }}>
            {/* row: label + type + req + ⚙ + × */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px auto', gap: 8, alignItems: 'center' }}>
              <input
                className="input" placeholder="Field label" value={field.label}
                onChange={e => update(idx, { label: e.target.value, id: field.id || slugify(e.target.value) })}
              />
              <select
                className="input" value={field.type}
                disabled={typeBlocked}
                title={typeBlocked ? 'Cannot change type after entries exist' : ''}
                onChange={e => {
                  const t = e.target.value
                  update(idx, {
                    type: t,
                    computedConfig: t === 'computed' ? { pathA: '', op: '-', pathB: '' } : undefined,
                    fields: t === 'group' ? (field.fields || []) : undefined,
                  })
                }}
                style={{
                  color: isComputed ? 'var(--cyan)' : isGroup ? 'var(--purple)' : undefined,
                  opacity: typeBlocked ? 0.5 : 1,
                }}
              >
                {FIELD_TYPES.map(ft => <option key={ft.value} value={ft.value}>{ft.label}</option>)}
              </select>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {!isComputed && !isGroup && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    <input type="checkbox" checked={!!field.required} onChange={e => update(idx, { required: e.target.checked })} style={{ accentColor: 'var(--purple)' }} />
                    Req
                  </label>
                )}
                {!isGroup && (
                  <button
                    className="btn-icon" type="button"
                    onClick={() => toggleExpanded(idx)}
                    style={{ fontSize: 13, color: expandedFields.has(idx) ? 'var(--purple)' : 'var(--text-muted)' }}
                    title="Field settings"
                  >
                    ⚙
                  </button>
                )}
                {canRemove && (
                  <button className="btn-icon" type="button" onClick={() => remove(idx)} style={{ fontSize: 14, color: 'var(--red)' }}>×</button>
                )}
              </div>
            </div>

            {/* visibility + conditional panel */}
            {expandedFields.has(idx) && !isGroup && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed var(--border)', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Visibility</div>
                  <VisibilityPanel
                    kind="field"
                    value={field.visibility || { ...DEFAULT_FIELD_VISIBILITY }}
                    onChange={v => update(idx, { visibility: v })}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Conditional (show only when…)</div>
                  <ConditionalRuleEditor
                    value={field.conditional || null}
                    onChange={cond => update(idx, { conditional: cond })}
                    availableFields={fields.filter((f, i) => i !== idx && f.type !== 'group' && f.type !== 'computed' && f.label)}
                  />
                </div>
              </div>
            )}

            {/* slider config */}
            {field.type === 'slider' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 8 }}>
                {[['Min','min',0], ['Max','max',100], ['Step','step',1]].map(([lbl, key, def]) => (
                  <div key={key}>
                    <label className="label">{lbl}</label>
                    <input type="number" className="input"
                      value={field.sliderConfig?.[key] ?? def}
                      onChange={e => update(idx, { sliderConfig: { ...field.sliderConfig, [key]: Number(e.target.value) } })}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* computed config */}
            {isComputed && (
              <div style={{ marginTop: 10 }}>
                {nonComputedFields.length < 2 ? (
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    Add at least 2 numeric or duration fields first.
                  </p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <select
                      className="input" style={{ flex: '1 1 120px', color: selA ? 'var(--text)' : 'var(--text-muted)' }}
                      value={field.computedConfig?.pathA || ''}
                      onChange={e => update(idx, { computedConfig: { pathA: e.target.value, op: field.computedConfig?.op || '-', pathB: '' } })}
                    >
                      <option value="">Field A…</option>
                      {nonComputedFields.filter(f => ['int','float','slider','duration'].includes(f.type) && f.label).map(f => (
                        <option key={f.id} value={f.id}>{f.label}</option>
                      ))}
                    </select>
                    <select
                      className="input" style={{ width: 110, fontFamily: 'monospace', flexShrink: 0 }}
                      value={field.computedConfig?.op || '-'}
                      onChange={e => update(idx, { computedConfig: { ...field.computedConfig, op: e.target.value } })}
                      disabled={!selA}
                    >
                      {opsForType.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select
                      className="input" style={{ flex: '1 1 120px', color: field.computedConfig?.pathB ? 'var(--text)' : 'var(--text-muted)' }}
                      value={field.computedConfig?.pathB || ''}
                      onChange={e => update(idx, { computedConfig: { ...field.computedConfig, pathB: e.target.value } })}
                      disabled={!selA || fieldsForB.length === 0}
                    >
                      <option value="">Field B…</option>
                      {fieldsForB.filter(f => f.label).map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                )}
                {field.computedConfig?.pathA && field.computedConfig?.op && field.computedConfig?.pathB && (
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--cyan)', fontStyle: 'italic' }}>
                    = {nonComputedFields.find(f => f.id === field.computedConfig.pathA)?.label || '?'}
                    {' '}{field.computedConfig.op}{' '}
                    {nonComputedFields.find(f => f.id === field.computedConfig.pathB)?.label || '?'}
                  </div>
                )}
              </div>
            )}

            {/* group: sub-field editor */}
            {isGroup && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed rgba(139,92,246,0.2)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ fontSize: 12, color: 'var(--purple)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                    Group Fields
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={!!field.repeating}
                      disabled={typeBlocked}
                      onChange={e => update(idx, { repeating: e.target.checked })}
                      style={{ accentColor: 'var(--purple)' }}
                    />
                    Repeating (array)
                  </label>
                </div>
                {field.repeating && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                    <div>
                      <label className="label">Min items</label>
                      <input type="number" className="input" min={0}
                        value={field.minItems ?? 1}
                        onChange={e => update(idx, { minItems: Math.max(0, parseInt(e.target.value) || 0) })}
                      />
                    </div>
                    <div>
                      <label className="label">Max items</label>
                      <input type="number" className="input" min={1}
                        value={field.maxItems ?? 100}
                        onChange={e => update(idx, { maxItems: Math.max(1, parseInt(e.target.value) || 100) })}
                      />
                    </div>
                  </div>
                )}
                <FieldListEditor
                  fields={field.fields || []}
                  onChange={subFields => update(idx, { fields: subFields })}
                  depth={depth + 1}
                  hasEntries={hasEntries}
                  originalFieldIds={originalFieldIds}
                />
              </div>
            )}
          </div>
        )
      })}

      <button
        type="button" className="btn btn-ghost"
        style={{ fontSize: 12, padding: '4px 10px', alignSelf: 'flex-start' }}
        onClick={add}
      >
        + {depth > 0 ? 'Add Sub-field' : 'Add Field'}
      </button>
    </div>
  )
}

export default function RoutineBuilder({ existing, onSave, onCancel }) {
  const categories = useCategories()
  const allRoutines = useRoutines()
  const [type, setType] = useState(existing?.type || 'habit')
  const [name, setName] = useState(existing?.name || '')
  const [id, setId]   = useState(existing?.id || '')
  const [icon, setIcon] = useState(existing?.icon || '📋')
  const [color, setColor] = useState(existing?.color || COLORS[0])
  const [categoryId, setCategoryId] = useState(existing?.categoryId || '')
  const [hasDedicatedPage, setHasDedicatedPage] = useState(existing?.hasDedicatedPage || false)
  const [schedule, setSchedule] = useState(existing?.schedule || { type: 'daily' })
  const [fields, setFields] = useState(existing?.fields || [newField()])
  const [primaryFieldId, setPrimaryFieldId] = useState(existing?.primaryFieldId || '')
  const [parentId, setParentId] = useState(existing?.parentId || '')

  // project fields
  const [startDate, setStartDate] = useState(existing?.startDate || today())
  const [tasksPerDay, setTasksPerDay] = useState(existing?.tasksPerDay || 1)

  // visibility + loggable
  const [visibility, setVisibility] = useState({ ...DEFAULT_ROUTINE_VISIBILITY, ...(existing?.visibility || {}) })
  const [loggable, setLoggable] = useState(existing?.loggable ?? true)

  const [idEdited, setIdEdited] = useState(!!existing)
  const [saving, setSaving] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)

  const hasEntries = useLiveQuery(async () => {
    if (!existing) return false
    const count = await db.entries.where('routineId').equals(existing.id).count()
    return count > 0
  }, [existing?.id]) ?? false

  const originalFieldIds = existing ? new Set((existing.fields || []).map(f => f.id)) : null

  useEffect(() => {
    if (!idEdited) setId(slugify(name))
  }, [name, idEdited])

  const validParents = allRoutines.filter(r => {
    if (existing && r.id === existing.id) return false
    if (existing && wouldCreateCycle(existing.id, r.id, allRoutines)) return false
    return true
  })

  const numericFields = fields.filter(f => ['int','float','slider','computed'].includes(f.type))

  const validHabit = type === 'habit' && name.trim() && id.trim() && fields.length >= 1 && fields.every(f => f.label.trim())
  const validProject = type === 'project' && name.trim() && id.trim() && startDate && tasksPerDay >= 1
  const canSave = type === 'habit' ? validHabit : validProject

  const handleSave = async () => {
    setSaving(true)
    try {
      const routine = {
        id: id.trim(),
        name: name.trim(),
        icon,
        color,
        type,
        categoryId: categoryId || null,
        parentId: parentId || null,
        schedule,
        hasDedicatedPage,
        visibility,
        loggable,
        ...(type === 'habit' ? {
          fields: fields.map(f => ({ ...f, id: f.id || slugify(f.label) })),
          primaryFieldId: primaryFieldId || null,
        } : {
          tasksPerDay: Number(tasksPerDay),
          startDate,
        }),
      }

      await saveRoutine(routine)

      if (hasDedicatedPage) {
        const existing = await db.pages.get(routine.id)
        if (!existing) {
          const defaultWidgets = []
          if (type === 'habit') {
            if (numericFields.length > 0) {
              const pf = routine.primaryFieldId || numericFields[0].id
              defaultWidgets.push(
                { id: crypto.randomUUID(), type: 'calendar_heatmap', gridCol: 1, gridRow: 1, colSpan: 12, rowSpan: 2, config: { routineId: routine.id, color } },
                { id: crypto.randomUUID(), type: 'pr_board',         gridCol: 1, gridRow: 3, colSpan: 4,  rowSpan: 2, config: { routineId: routine.id } },
                { id: crypto.randomUUID(), type: 'line_chart',       gridCol: 5, gridRow: 3, colSpan: 8,  rowSpan: 2, config: { routineId: routine.id, fieldId: pf, timeRange: '30d', color } },
              )
            } else {
              defaultWidgets.push(
                { id: crypto.randomUUID(), type: 'calendar_heatmap', gridCol: 1, gridRow: 1, colSpan: 12, rowSpan: 2, config: { routineId: routine.id, color } },
                { id: crypto.randomUUID(), type: 'entry_history',    gridCol: 1, gridRow: 3, colSpan: 12, rowSpan: 2, config: { routineId: routine.id } },
              )
            }
          }
          await db.pages.put({ id: routine.id, routineId: routine.id, title: routine.name, widgets: defaultWidgets.map(applyWidgetDefaults) })
        } else if (existing.title !== routine.name) {
          await db.pages.update(routine.id, { title: routine.name })
        }
      }

      if (type === 'habit') {
        await generateAchievementsForRoutine(routine)
      }

      onSave?.(routine)
    } finally {
      setSaving(false)
    }
  }


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* type toggle */}
      <div>
        <label className="label">Routine Type</label>
        <div className="tabs" style={{ maxWidth: 260 }}>
          <button className={`tab ${type==='habit' ? 'active' : ''}`} onClick={() => setType('habit')}>Habit</button>
          <button className={`tab ${type==='project' ? 'active' : ''}`} onClick={() => setType('project')}>Project</button>
        </div>
      </div>

      {/* name + id */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <label className="label">Name *</label>
          <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Gym" />
        </div>
        <div>
          <label className="label">ID *</label>
          <input
            className="input" value={id}
            onChange={e => { setId(e.target.value); setIdEdited(true) }}
            placeholder="e.g. gym"
            style={{ fontFamily: 'monospace' }}
          />
        </div>
      </div>

      {/* icon — free text input */}
      <div>
        <label className="label">Icon</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            fontSize: 32, width: 54, height: 54, border: '1px solid var(--border-bright)',
            borderRadius: 10, background: 'rgba(255,255,255,0.04)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            {icon || '?'}
          </div>
          <div style={{ flex: 1 }}>
            <input
              className="input"
              value={icon}
              onChange={e => setIcon(e.target.value)}
              placeholder="Emoji, letter, or symbol…"
              style={{ fontSize: 18 }}
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              Type any emoji 🏋️, letter A, or symbol ★
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="label">Color</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {COLORS.map(c => (
            <button
              key={c}
              onClick={() => setColor(c)}
              style={{
                width: 28, height: 28, borderRadius: '50%', background: c, border: 'none', cursor: 'pointer',
                outline: color === c ? `3px solid ${c}88` : 'none',
                outlineOffset: 2,
              }}
            />
          ))}
        </div>
      </div>

      {/* category */}
      {categories.length > 0 && (
        <div>
          <label className="label">Category</label>
          <select className="input" value={categoryId} onChange={e => setCategoryId(e.target.value)}>
            <option value="">None</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.icon} {cat.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* parent routine */}
      <div>
        <label className="label">Parent Routine (optional)</label>
        <select className="input" value={parentId} onChange={e => setParentId(e.target.value)}>
          <option value="">None (top-level)</option>
          {validParents.map(r => (
            <option key={r.id} value={r.id}>{r.icon} {r.name}</option>
          ))}
        </select>
        {parentId && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            This routine will appear nested under its parent and on the parent's page.
          </div>
        )}
      </div>

      {/* schedule */}
      <div>
        <label className="label">Schedule</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="input" value={schedule.type} onChange={e => setSchedule({ type: e.target.value })}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="every_n_days">Every N Days</option>
          </select>
          {schedule.type === 'every_n_days' && (
            <input
              type="number" className="input" min={1} style={{ width: 80 }}
              value={schedule.n || 2}
              onChange={e => setSchedule(s => ({ ...s, n: parseInt(e.target.value) }))}
            />
          )}
        </div>
      </div>

      {/* HABIT: fields */}
      {type === 'habit' && (
        <div>
          <label className="label" style={{ marginBottom: 10 }}>Fields *</label>
          {hasEntries && (
            <div style={{ marginBottom: 10, fontSize: 12, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 12px' }}>
              ℹ Existing field types are locked because this routine has entries. Add new fields freely.
            </div>
          )}
          <FieldListEditor
            fields={fields}
            onChange={setFields}
            hasEntries={hasEntries}
            originalFieldIds={originalFieldIds}
          />
          {numericFields.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <label className="label">Primary Field (mini graph)</label>
              <select className="input" value={primaryFieldId} onChange={e => setPrimaryFieldId(e.target.value)}>
                <option value="">None</option>
                {numericFields.map(f => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* PROJECT: config */}
      {type === 'project' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label className="label">Start Date *</label>
            <input type="date" className="input" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Tasks Per Day *</label>
            <input type="number" min={1} max={20} className="input" value={tasksPerDay}
              onChange={e => setTasksPerDay(parseInt(e.target.value))} />
          </div>
        </div>
      )}

      {/* dedicated page toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', borderRadius: 8 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>Dedicated Page</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Enable a full analytics page for this routine</div>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={hasDedicatedPage} onChange={e => setHasDedicatedPage(e.target.checked)} />
          <span className="toggle-track" />
          <span className="toggle-thumb" />
        </label>
      </div>

      {/* Advanced: loggable + visibility */}
      <div>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ fontSize: 13 }}
          onClick={() => setShowAdvanced(v => !v)}
        >
          {showAdvanced ? '▾' : '▸'} Advanced (visibility & logging)
        </button>
        {showAdvanced && (
          <div style={{ marginTop: 12, padding: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>Loggable</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  When off, this routine becomes a pure container (no entries; aggregates from sub-routines)
                </div>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={loggable} onChange={e => setLoggable(e.target.checked)} />
                <span className="toggle-track" />
                <span className="toggle-thumb" />
              </label>
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>Visibility</div>
              <VisibilityPanel kind="routine" value={visibility} onChange={setVisibility} />
            </div>
          </div>
        )}
      </div>

      {/* actions */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 8 }}>
        {onCancel && <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
        <button
          className="btn btn-green"
          onClick={handleSave}
          disabled={!canSave || saving}
          title={!canSave ? 'Fill required fields' : ''}
        >
          {saving ? 'Saving...' : (existing ? 'Save Changes' : 'Create Routine')}
        </button>
      </div>
    </div>
  )
}
