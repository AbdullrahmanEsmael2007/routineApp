// Reusable visibility toggle grid. Renders a labeled checkbox set.
// Splits into "Display" (rendering only) and "Data" (export/log) subsections
// to make the data-affecting flags visually distinct.

const DISPLAY_FLAGS_ROUTINE = [
  { key: 'dashboard', label: 'Dashboard', desc: 'Show on main dashboard' },
  { key: 'parent',    label: 'Inside parent', desc: 'Show inside parent routine page' },
  { key: 'compare',   label: 'Compare',   desc: 'Selectable on Compare page' },
]
const DATA_FLAGS_ROUTINE = [
  { key: 'log', label: 'Counts for streak / achievements', desc: 'Include entries in global engines' },
]

const DISPLAY_FLAGS_FIELD = [
  { key: 'form',    label: 'Entry form', desc: 'Show in the log form' },
  { key: 'tile',    label: 'Tile summary', desc: 'Show in dashboard tile summary' },
  { key: 'history', label: 'History',  desc: 'Show in entry history widget' },
]
const DATA_FLAGS_FIELD = [
  { key: 'export', label: 'Included in export', desc: 'Save in JSON export files' },
]

const DISPLAY_FLAGS_WIDGET = [
  { key: 'compare', label: 'Available on Compare page', desc: 'Allow selecting this widget on Compare' },
]
const DATA_FLAGS_WIDGET = []

const PRESETS = {
  routine: { display: DISPLAY_FLAGS_ROUTINE, data: DATA_FLAGS_ROUTINE },
  field:   { display: DISPLAY_FLAGS_FIELD,   data: DATA_FLAGS_FIELD },
  widget:  { display: DISPLAY_FLAGS_WIDGET,  data: DATA_FLAGS_WIDGET },
}

function FlagRow({ flag, value, onToggle }) {
  return (
    <label style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
      background: value ? 'rgba(99,102,241,0.08)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${value ? 'rgba(99,102,241,0.25)' : 'var(--border)'}`,
      transition: 'all 0.12s',
    }}>
      <input
        type="checkbox"
        checked={!!value}
        onChange={onToggle}
        style={{ marginTop: 2, accentColor: 'var(--purple)' }}
      />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{flag.label}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{flag.desc}</div>
      </div>
    </label>
  )
}

export default function VisibilityPanel({ kind = 'routine', value = {}, onChange, hiddenFlags = [] }) {
  const preset = PRESETS[kind]
  if (!preset) return null

  const setFlag = (key, next) => onChange({ ...value, [key]: next })

  const visibleDisplay = preset.display.filter(f => !hiddenFlags.includes(f.key))
  const visibleData    = preset.data.filter(f => !hiddenFlags.includes(f.key))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {visibleDisplay.length > 0 && (
        <div>
          <div style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 6,
          }}>
            Display
          </div>
          <div style={{ display: 'grid', gap: 6, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {visibleDisplay.map(f => (
              <FlagRow key={f.key} flag={f} value={value[f.key]} onToggle={e => setFlag(f.key, e.target.checked)} />
            ))}
          </div>
        </div>
      )}
      {visibleData.length > 0 && (
        <div>
          <div style={{
            fontSize: 11, fontWeight: 700, letterSpacing: '0.08em',
            textTransform: 'uppercase', color: 'var(--yellow)', marginBottom: 6,
          }}>
            Data (affects engines + exports)
          </div>
          <div style={{ display: 'grid', gap: 6, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            {visibleData.map(f => (
              <FlagRow key={f.key} flag={f} value={value[f.key]} onToggle={e => setFlag(f.key, e.target.checked)} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
