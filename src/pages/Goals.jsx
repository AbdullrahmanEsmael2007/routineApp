import { useState, useEffect } from 'react'
import { useGoals, createGoal, updateGoal, deleteGoal } from '../hooks/useGoals'
import { useRoutines } from '../hooks/useRoutine'
import { calcGoalProgress } from '../utils/goalEngine'
import { daysUntil } from '../utils/taskScheduler'
import GoalProgressChart from '../components/widgets/GoalProgressChart'
import { today } from '../utils/dateUtils'

const NUMERIC_TYPES = ['int', 'float', 'slider', 'computed']

// ─── Deadline badge ────────────────────────────────────────────────────────

function DeadlineBadge({ deadline, achieved }) {
  if (!deadline || achieved) return null
  const days = daysUntil(deadline)
  if (days < 0) return <span className="badge" style={{ fontSize: 10, background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>Overdue</span>
  if (days === 0) return <span className="badge" style={{ fontSize: 10, background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>Due today</span>
  if (days <= 3) return <span className="badge" style={{ fontSize: 10, background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)' }}>{days}d left</span>
  return <span className="badge badge-gray" style={{ fontSize: 10 }}>{days}d left</span>
}

// ─── Goal card ─────────────────────────────────────────────────────────────

function GoalCard({ goal, routines, onDelete, onUpdate }) {
  const routine = routines.find(r => r.id === goal.routineId)
  const field = (routine?.fields || []).find(f => f.id === goal.fieldId)
  const achieved = goal.status === 'achieved'
  const [showChart, setShowChart] = useState(false)
  const [progress, setProgress] = useState({ current: 0, pct: 0 })
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(goal.name)
  const [editTarget, setEditTarget] = useState(goal.target)
  const [editDeadline, setEditDeadline] = useState(goal.deadline || '')
  const [saving, setSaving] = useState(false)
  const color = routine?.color || '#6366f1'

  useEffect(() => {
    calcGoalProgress(goal).then(setProgress)
  }, [goal])

  const handleSave = async () => {
    if (!editName.trim() || Number(editTarget) <= 0) return
    setSaving(true)
    try {
      await updateGoal(goal.id, {
        name: editName.trim(),
        target: Number(editTarget),
        deadline: editDeadline || null,
      })
      setEditing(false)
      onUpdate?.()
    } finally {
      setSaving(false)
    }
  }

  const displayPct = Math.min(100, progress.pct)
  const barGradient = achieved
    ? 'linear-gradient(90deg, #22c55e, #16a34a)'
    : 'linear-gradient(90deg, var(--purple), #a855f7)'

  // Daily requirement
  const days = goal.deadline ? daysUntil(goal.deadline) : null
  const remaining = goal.target - progress.current
  const dailyRequired = (days != null && days > 0 && remaining > 0)
    ? Math.ceil((remaining / days) * 10) / 10
    : null

  if (editing) {
    return (
      <div className="card" style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.25)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Goal name</label>
              <input className="input" type="text" value={editName} onChange={e => setEditName(e.target.value)} maxLength={80} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Target</label>
              <input className="input" type="number" value={editTarget} onChange={e => setEditTarget(e.target.value)} min={1} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Deadline (optional)</label>
            <input className="input" type="date" value={editDeadline} onChange={e => setEditDeadline(e.target.value)} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); setEditName(goal.name); setEditTarget(goal.target); setEditDeadline(goal.deadline || '') }} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!editName.trim() || Number(editTarget) <= 0 || saving}>
              {saving ? '…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      background: 'var(--card)',
      border: `1px solid ${achieved ? '#22c55e44' : 'var(--border)'}`,
      borderRadius: 'var(--radius)',
      padding: '18px 20px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: achieved ? 'linear-gradient(90deg, #22c55e, #16a34a)' : color }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            {achieved && <span style={{ fontSize: 16 }}>🏆</span>}
            <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.01em' }}>{goal.name}</span>
            {achieved && <span className="badge badge-green" style={{ fontSize: 10 }}>Achieved</span>}
            <DeadlineBadge deadline={goal.deadline} achieved={achieved} />
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{routine?.icon} {routine?.name || 'Unknown routine'}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>·</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{field?.label || 'Unknown field'}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>·</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{goal.aggregation === 'max' ? 'Best single entry' : 'Cumulative total'}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexShrink: 0, marginLeft: 8 }}>
          <button className="btn btn-ghost" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => setShowChart(v => !v)}>
            📈 {showChart ? 'Hide' : 'Chart'}
          </button>
          <button className="btn btn-ghost" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => setEditing(true)} title="Edit goal">
            ✏️ Edit
          </button>
          <button className="btn-icon" style={{ fontSize: 14, color: 'var(--text-muted)' }} onClick={() => onDelete(goal.id)} title="Delete goal">×</button>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ marginBottom: dailyRequired ? 8 : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {progress.current.toLocaleString()}
            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> / {goal.target.toLocaleString()}</span>
          </span>
          <span style={{ fontSize: 12, color: achieved ? '#22c55e' : 'var(--text-muted)', fontWeight: 700 }}>{Math.round(progress.pct)}%</span>
        </div>
        <div style={{ height: 7, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${displayPct}%`, background: barGradient, borderRadius: 99, transition: 'width 0.5s ease' }} />
        </div>
      </div>

      {/* Daily requirement */}
      {dailyRequired && (
        <div style={{ marginTop: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: days <= 3 ? '#f59e0b' : 'var(--text-muted)' }}>
            Need <strong style={{ color: days <= 3 ? '#f59e0b' : 'var(--text-secondary)' }}>{dailyRequired.toLocaleString()}</strong> {field?.label || 'units'}/day
          </span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>to hit deadline in {days}d</span>
        </div>
      )}

      {achieved && goal.achievedAt && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#22c55e', fontWeight: 600 }}>
          Achieved on {new Date(goal.achievedAt).toLocaleDateString()}
        </div>
      )}

      {showChart && (
        <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Daily Progress — <span style={{ color: '#22c55e' }}>— — —</span> target
          </div>
          <GoalProgressChart goal={goal} color={color} />
        </div>
      )}
    </div>
  )
}

// ─── Goal creator ──────────────────────────────────────────────────────────

function GoalCreator({ routines, onCreated }) {
  const [routineId, setRoutineId] = useState('')
  const [fieldId, setFieldId]     = useState('')
  const [name, setName]           = useState('')
  const [target, setTarget]       = useState('')
  const [aggregation, setAggregation] = useState('sum')
  const [deadline, setDeadline]   = useState('')
  const [saving, setSaving]       = useState(false)

  const eligibleRoutines = routines.filter(r =>
    r.loggable !== false && (r.fields || []).some(f => NUMERIC_TYPES.includes(f.type))
  )
  const selectedRoutine = routines.find(r => r.id === routineId)
  const numericFields = (selectedRoutine?.fields || []).filter(f => NUMERIC_TYPES.includes(f.type))

  const canSubmit = routineId && fieldId && name.trim() && Number(target) > 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!canSubmit || saving) return
    setSaving(true)
    try {
      await createGoal({ routineId, fieldId, name, target, aggregation, deadline: deadline || null })
      setName(''); setTarget(''); setFieldId(''); setRoutineId(''); setAggregation('sum'); setDeadline('')
      onCreated?.()
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Routine</label>
          <select className="input" value={routineId} onChange={e => { setRoutineId(e.target.value); setFieldId('') }}>
            <option value="">Select routine…</option>
            {eligibleRoutines.map(r => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Field</label>
          <select className="input" value={fieldId} onChange={e => setFieldId(e.target.value)} disabled={!routineId}>
            <option value="">Select field…</option>
            {numericFields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Goal name</label>
        <input className="input" type="text" placeholder="e.g. Read Atomic Habits" value={name} onChange={e => setName(e.target.value)} maxLength={80} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Target</label>
          <input className="input" type="number" placeholder="e.g. 150" value={target} onChange={e => setTarget(e.target.value)} min={1} />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Measured by</label>
          <select className="input" value={aggregation} onChange={e => setAggregation(e.target.value)}>
            <option value="sum">Cumulative total</option>
            <option value="max">Best single entry</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Deadline (optional)</label>
          <input className="input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} min={today()} />
        </div>
      </div>

      <button type="submit" className="btn btn-primary" disabled={!canSubmit || saving}>
        {saving ? 'Creating…' : '+ Create Goal'}
      </button>
    </form>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default function Goals() {
  const goals = useGoals()
  const routines = useRoutines()
  const [filter, setFilter] = useState('all')
  const [showCreator, setShowCreator] = useState(false)

  const filtered = goals.filter(g => {
    if (filter === 'active') return g.status === 'active'
    if (filter === 'achieved') return g.status === 'achieved'
    return true
  })

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 780, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', margin: 0, letterSpacing: '-0.02em' }}>🎯 Goals</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>One-time milestones tracked across your routines</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreator(v => !v)}>
          {showCreator ? '× Cancel' : '+ New Goal'}
        </button>
      </div>

      {showCreator && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16, color: 'var(--text)' }}>New Goal</h3>
          <GoalCreator routines={routines} onCreated={() => setShowCreator(false)} />
        </div>
      )}

      <div className="tabs" style={{ marginBottom: 20, maxWidth: 360 }}>
        {[
          { key: 'all',      label: `All (${goals.length})` },
          { key: 'active',   label: `Active (${goals.filter(g => g.status === 'active').length})` },
          { key: 'achieved', label: `Achieved (${goals.filter(g => g.status === 'achieved').length})` },
        ].map(({ key, label }) => (
          <button key={key} className={`tab ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <span className="icon">🎯</span>
          <h3>{filter === 'all' ? 'No goals yet' : `No ${filter} goals`}</h3>
          {filter === 'all' && <p>Create a goal to track a milestone across your routine entries.</p>}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(goal => <GoalCard key={goal.id} goal={goal} routines={routines} onDelete={deleteGoal} onUpdate={() => {}} />)}
        </div>
      )}
    </div>
  )
}
