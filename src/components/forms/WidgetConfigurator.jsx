import { useState } from 'react'
import Modal from '../ui/Modal'
import { applyWidgetDefaults, DEFAULT_WIDGET_VISIBILITY } from '../../db/db'
import VisibilityPanel from '../ui/VisibilityPanel'

const WIDGET_TYPES = [
  { value: 'line_chart',       label: 'Line Chart',       icon: '📈', needsField: true  },
  { value: 'bar_chart',        label: 'Bar Chart',        icon: '📊', needsField: true  },
  { value: 'area_chart',       label: 'Area Chart',       icon: '🏔️', needsField: true  },
  { value: 'cumulative_chart', label: 'Cumulative Chart', icon: '📉', needsField: true  },
  { value: 'pr_board',         label: 'Personal Records', icon: '🏆', needsField: false },
  { value: 'calendar_heatmap', label: 'Calendar Heatmap', icon: '📅', needsField: false },
  { value: 'entry_history',    label: 'Entry History',    icon: '📋', needsField: false },
  { value: 'sub_routines',     label: 'Sub-Routines',     icon: '🧩', needsField: false },
  { value: 'stat_card',        label: 'Stat Card',        icon: '🔢', needsField: true  },
]

const AGGREGATIONS = [
  { value: 'sum', label: 'Sum' },
  { value: 'avg', label: 'Average' },
  { value: 'max', label: 'Max' },
  { value: 'min', label: 'Min' },
]

const TIME_RANGES = [
  { value: '7d',  label: 'Last 7 days'  },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time'     },
]

export default function WidgetConfigurator({ routine, onAdd, onClose }) {
  const [widgetType, setWidgetType] = useState('')
  const [fieldId, setFieldId]       = useState('')
  const [aggregation, setAggregation] = useState('sum')
  const [timeRange, setTimeRange]   = useState('30d')
  const [label, setLabel]           = useState('')
  const [scope, setScope]           = useState('page')
  const [visibility, setVisibility] = useState({ ...DEFAULT_WIDGET_VISIBILITY })

  const selected = WIDGET_TYPES.find(w => w.value === widgetType)
  const numericFields = (routine.fields || []).filter(f =>
    ['int','float','slider','computed','boolean'].includes(f.type)
  )
  const allFields = routine.fields || []
  const fieldsForType = selected?.needsField ? numericFields : []

  const canAdd = widgetType && (!selected?.needsField || fieldId)

  const handleAdd = () => {
    if (!canAdd) return
    const config = {
      routineId: routine.id,
      color: routine.color || '#8b5cf6',
      label: label || null,
    }
    if (selected?.needsField) config.fieldId = fieldId || null
    if (['line_chart','bar_chart','area_chart','cumulative_chart','entry_history','stat_card'].includes(widgetType)) {
      config.timeRange = timeRange
    }
    if (['bar_chart','stat_card'].includes(widgetType)) {
      config.aggregation = aggregation
    }

    const widget = applyWidgetDefaults({
      id: crypto.randomUUID(),
      type: widgetType,
      gridCol: 1, gridRow: 1, colSpan: 12, rowSpan: 2,
      scope,
      visibility,
      config,
    })
    onAdd(widget)
    onClose()
  }

  return (
    <Modal title="Add Widget" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

        {/* widget type grid */}
        <div>
          <label className="label">Widget Type</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {WIDGET_TYPES.map(wt => (
              <button
                key={wt.value}
                type="button"
                onClick={() => { setWidgetType(wt.value); setFieldId('') }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 14px', borderRadius: 8, cursor: 'pointer',
                  background: widgetType === wt.value ? 'var(--purple-dim)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${widgetType === wt.value ? 'rgba(139,92,246,0.5)' : 'var(--border)'}`,
                  color: widgetType === wt.value ? 'var(--purple)' : 'var(--text-secondary)',
                  fontWeight: widgetType === wt.value ? 700 : 500,
                  fontSize: 13,
                  transition: 'all 0.15s',
                  textAlign: 'left',
                }}
              >
                <span style={{ fontSize: 18 }}>{wt.icon}</span>
                {wt.label}
              </button>
            ))}
          </div>
        </div>

        {/* field picker */}
        {selected?.needsField && (
          <div>
            <label className="label">Field</label>
            {numericFields.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                This routine has no numeric or boolean fields. Add int, float, slider, boolean, or computed fields first.
              </p>
            ) : (
              <select className="input" value={fieldId} onChange={e => setFieldId(e.target.value)}>
                <option value="">Choose a field…</option>
                {numericFields.map(f => (
                  <option key={f.id} value={f.id}>{f.label}</option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* aggregation (charts only) */}
        {selected?.needsField && ['bar_chart','stat_card'].includes(widgetType) && (
          <div>
            <label className="label">Aggregation</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {AGGREGATIONS.map(a => (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => setAggregation(a.value)}
                  className={`btn ${aggregation === a.value ? 'btn-green' : 'btn-ghost'}`}
                  style={{ fontSize: 12, padding: '5px 12px' }}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* time range */}
        {widgetType && ['line_chart','bar_chart','area_chart','cumulative_chart','entry_history','stat_card'].includes(widgetType) && (
          <div>
            <label className="label">Time Range</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {TIME_RANGES.map(tr => (
                <button
                  key={tr.value}
                  type="button"
                  onClick={() => setTimeRange(tr.value)}
                  className={`btn ${timeRange === tr.value ? 'btn-green' : 'btn-ghost'}`}
                  style={{ fontSize: 12, padding: '5px 12px' }}
                >
                  {tr.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* optional label */}
        {widgetType && (
          <div>
            <label className="label">Label Override (optional)</label>
            <input
              className="input"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="Leave blank to use field name"
            />
          </div>
        )}

        {/* scope + visibility */}
        {widgetType && (
          <div>
            <label className="label">Where to show</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              {[
                { value: 'page',      label: 'Routine page only' },
                { value: 'dashboard', label: 'Dashboard only' },
                { value: 'both',      label: 'Both' },
              ].map(s => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setScope(s.value)}
                  className={`btn ${scope === s.value ? 'btn-green' : 'btn-ghost'}`}
                  style={{ fontSize: 12, padding: '5px 12px' }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <VisibilityPanel kind="widget" value={visibility} onChange={setVisibility} />
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 4 }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-green" onClick={handleAdd} disabled={!canAdd}>
            Add Widget
          </button>
        </div>
      </div>
    </Modal>
  )
}
