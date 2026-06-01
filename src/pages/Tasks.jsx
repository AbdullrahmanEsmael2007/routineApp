import { useState, useRef } from 'react'
import {
  useTasks, createTask, updateTask, completeTask, uncompleteTask, deleteTask,
  addSubtask, toggleSubtask, deleteSubtask,
} from '../hooks/useTasks'
import FieldInput from '../components/ui/FieldInput'
import { scheduleTasks, daysUntil } from '../utils/taskScheduler'
import { today } from '../utils/dateUtils'

const FIELD_TYPES = [
  { value: 'text',      label: 'Text' },
  { value: 'long_text', label: 'Long text' },
  { value: 'int',       label: 'Integer' },
  { value: 'float',     label: 'Decimal' },
  { value: 'boolean',   label: 'Checkbox' },
  { value: 'date',      label: 'Date' },
  { value: 'time',      label: 'Time' },
]

// ─── Helpers ───────────────────────────────────────────────────────────────

function DeadlineBadge({ deadline }) {
  if (!deadline) return null
  const days = daysUntil(deadline)
  if (days < 0)  return <span className="badge" style={{ fontSize: 10, background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>Overdue</span>
  if (days === 0) return <span className="badge" style={{ fontSize: 10, background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}>Due today</span>
  if (days <= 3)  return <span className="badge" style={{ fontSize: 10, background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.3)' }}>{days}d left</span>
  return <span className="badge badge-gray" style={{ fontSize: 10 }}>📅 {new Date(deadline + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
}

function WeightBadge({ weight }) {
  if (weight == null) return null
  const w = Number(weight)
  const color = w >= 0.8 ? '#a855f7' : w >= 0.5 ? '#6366f1' : 'var(--text-muted)'
  return <span className="badge badge-gray" style={{ fontSize: 10, color }}>⚖ {w}</span>
}

// ─── Checkbox button ───────────────────────────────────────────────────────

function CheckBox({ done, inProgress, size = 20, radius = 6, onClick, title }) {
  return (
    <button type="button" onClick={onClick} title={title} style={{
      flexShrink: 0, width: size, height: size, borderRadius: radius,
      border: `2px solid ${done ? '#22c55e' : inProgress ? 'var(--purple)' : 'rgba(255,255,255,0.2)'}`,
      background: done ? '#22c55e' : 'transparent',
      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 0, transition: 'all 0.15s',
    }}>
      {done && <svg width="11" height="9" viewBox="0 0 11 9" fill="none"><path d="M1 4L4 7.5L10 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      {!done && inProgress && <div style={{ width: size * 0.4, height: size * 0.4, borderRadius: 2, background: 'var(--purple)' }} />}
    </button>
  )
}

// ─── Subtask section ───────────────────────────────────────────────────────

function SubtaskSection({ task }) {
  const subtasks = task.subtasks || []
  const [newName, setNewName] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const inputRef = useRef(null)

  const handleAdd = async () => {
    if (!newName.trim()) return
    await addSubtask(task.id, newName)
    setNewName('')
    inputRef.current?.focus()
  }

  return (
    <div style={{ marginLeft: 32, marginTop: 8 }}>
      {subtasks.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 6 }}>
          {subtasks.map(sub => (
            <div key={sub.id} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '6px 10px',
              background: sub.status === 'done' ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.03)',
              borderRadius: 7, border: '1px solid rgba(255,255,255,0.05)',
              opacity: sub.status === 'done' ? 0.55 : 1,
            }}>
              <CheckBox done={sub.status === 'done'} size={16} radius={4} onClick={() => toggleSubtask(task.id, sub.id)} />
              <span style={{ flex: 1, fontSize: 13, color: sub.status === 'done' ? 'var(--text-muted)' : 'var(--text-secondary)', textDecoration: sub.status === 'done' ? 'line-through' : 'none' }}>
                {sub.name}
              </span>
              <button className="btn-icon" style={{ fontSize: 13, color: 'var(--text-muted)', padding: 0 }} onClick={() => deleteSubtask(task.id, sub.id)}>×</button>
            </div>
          ))}
        </div>
      )}
      {showAdd ? (
        <div style={{ display: 'flex', gap: 6 }}>
          <input ref={inputRef} className="input" style={{ flex: 1, fontSize: 12 }} placeholder="Subtask name…" value={newName}
            onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd() } }} autoFocus />
          <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={handleAdd}>Add</button>
          <button type="button" className="btn-icon" style={{ fontSize: 13 }} onClick={() => { setShowAdd(false); setNewName('') }}>×</button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '3px 8px', opacity: 0.7 }} onClick={() => setShowAdd(true)}>+ subtask</button>
      )}
    </div>
  )
}

// ─── Field editor ──────────────────────────────────────────────────────────

function TaskFieldEditor({ fields, onChange }) {
  const addField = () => onChange([...fields, { id: crypto.randomUUID(), label: '', type: 'text' }])
  const updateField = (id, patch) => onChange(fields.map(f => f.id === id ? { ...f, ...patch } : f))
  const removeField = (id) => onChange(fields.filter(f => f.id !== id))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {fields.map((f, i) => (
        <div key={f.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input className="input" style={{ flex: 1, fontSize: 12 }} placeholder={`Field ${i + 1} name…`} value={f.label} onChange={e => updateField(f.id, { label: e.target.value })} />
          <select className="input" style={{ width: 120, fontSize: 12, flexShrink: 0 }} value={f.type} onChange={e => updateField(f.id, { type: e.target.value })}>
            {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <button type="button" className="btn-icon" style={{ fontSize: 14, color: 'var(--text-muted)' }} onClick={() => removeField(f.id)}>×</button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" style={{ fontSize: 12, alignSelf: 'flex-start', padding: '4px 10px' }} onClick={addField}>+ Add field</button>
    </div>
  )
}

// ─── Subtask pre-editor ────────────────────────────────────────────────────

function TaskSubtaskEditor({ subtasks, onChange }) {
  const [newName, setNewName] = useState('')
  const handleAdd = () => {
    if (!newName.trim()) return
    onChange([...subtasks, { id: crypto.randomUUID(), name: newName.trim() }])
    setNewName('')
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {subtasks.map((s, i) => (
        <div key={s.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', width: 16, textAlign: 'right', flexShrink: 0 }}>{i + 1}.</span>
          <input className="input" style={{ flex: 1, fontSize: 12 }} value={s.name} onChange={e => onChange(subtasks.map(x => x.id === s.id ? { ...x, name: e.target.value } : x))} placeholder="Subtask name…" />
          <button type="button" className="btn-icon" style={{ fontSize: 14, color: 'var(--text-muted)' }} onClick={() => onChange(subtasks.filter(x => x.id !== s.id))}>×</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        <input className="input" style={{ flex: 1, fontSize: 12 }} placeholder="Add subtask…" value={newName} onChange={e => setNewName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd() } }} />
        <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={handleAdd} disabled={!newName.trim()}>Add</button>
      </div>
    </div>
  )
}

// ─── Inline completion form ────────────────────────────────────────────────

function TaskCompleteForm({ task, onDone, onCancel }) {
  const [values, setValues] = useState(() => {
    const init = {}
    for (const f of task.fields || []) init[f.id] = f.default ?? ''
    return init
  })
  const handleSubmit = async (e) => {
    e.preventDefault()
    await completeTask(task.id, values)
    onDone()
  }
  return (
    <form onSubmit={handleSubmit} style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {(task.fields || []).map(field => (
          <div key={field.id}>
            <label className="label" style={{ marginBottom: 4 }}>{field.label || 'Untitled field'}</label>
            <FieldInput field={field} value={values[field.id]} onChange={v => setValues(prev => ({ ...prev, [field.id]: v }))} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-green" style={{ fontSize: 12 }}>Mark done</button>
      </div>
    </form>
  )
}

// ─── Task row ──────────────────────────────────────────────────────────────

function TaskRow({ task, scheduledDay }) {
  const done = task.status === 'done'
  const hasFields = (task.fields || []).length > 0
  const subtasks = task.subtasks || []
  const subDone = subtasks.filter(s => s.status === 'done').length
  const [completing, setCompleting] = useState(false)
  const [showSubs, setShowSubs] = useState(subtasks.length > 0)
  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(task.name)
  const [editDeadline, setEditDeadline] = useState(task.deadline || '')
  const [editWeight, setEditWeight] = useState(task.weight != null ? String(task.weight) : '')
  const [editFields, setEditFields] = useState(task.fields || [])
  const [editSubtasks, setEditSubtasks] = useState(task.subtasks || [])
  const [saving, setSaving] = useState(false)
  const todayStr = today()

  const handleCheck = () => {
    if (done) uncompleteTask(task.id)
    else if (hasFields) setCompleting(v => !v)
    else completeTask(task.id)
  }

  const handleSave = async () => {
    if (!editName.trim()) return
    setSaving(true)
    try {
      await updateTask(task.id, {
        name: editName.trim(),
        deadline: editDeadline || null,
        weight: editWeight !== '' ? Number(editWeight) : null,
        fields: editFields.filter(f => f.label.trim()),
        subtasks: editSubtasks,
      })
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const isScheduledToday = scheduledDay === todayStr
  const isScheduledFuture = scheduledDay && scheduledDay > todayStr

  if (editing) {
    return (
      <div className="card" style={{ background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.25)', marginBottom: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>Task name</label>
            <input className="input" type="text" value={editName} onChange={e => setEditName(e.target.value)} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>📅 Deadline (optional)</label>
              <input className="input" type="date" value={editDeadline} onChange={e => setEditDeadline(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>⚖ Weight (optional)</label>
              <input className="input" type="number" min="0.1" max="1" step="0.1" placeholder="0.1–1.0" value={editWeight} onChange={e => setEditWeight(e.target.value)} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, display: 'block', marginBottom: 4 }}>⚙ Fields</label>
            <TaskFieldEditor fields={editFields} onChange={setEditFields} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost" onClick={() => { setEditing(false); setEditName(task.name); setEditDeadline(task.deadline || ''); setEditWeight(task.weight != null ? String(task.weight) : ''); setEditFields(task.fields || []); setEditSubtasks(task.subtasks || []) }} disabled={saving}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!editName.trim() || saving}>
              {saving ? '…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      padding: '12px 16px',
      background: done ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)',
      border: `1px solid ${done ? 'rgba(255,255,255,0.05)' : completing ? 'rgba(99,102,241,0.35)' : 'var(--border)'}`,
      borderRadius: 10,
      opacity: done ? 0.6 : 1,
      transition: 'opacity 0.2s, border-color 0.15s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <CheckBox done={done} inProgress={completing} onClick={handleCheck}
          title={done ? 'Mark as pending' : hasFields ? 'Fill in fields to complete' : 'Mark as done'} />

        <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: done ? 'var(--text-muted)' : 'var(--text)', textDecoration: done ? 'line-through' : 'none' }}>
          {task.name}
        </span>

        <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <DeadlineBadge deadline={task.deadline} />
          <WeightBadge weight={task.weight} />
          {isScheduledFuture && (
            <span className="badge badge-gray" style={{ fontSize: 10 }}>
              📅 {new Date(scheduledDay + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
          {subtasks.length > 0 && (
            <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '2px 7px' }} onClick={() => setShowSubs(v => !v)}>
              {subDone}/{subtasks.length} {showSubs ? '▴' : '▾'}
            </button>
          )}
          {hasFields && !done && <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{task.fields.length} field{task.fields.length !== 1 ? 's' : ''}</span>}
          {done && task.doneAt && <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(task.doneAt).toLocaleDateString()}</span>}
          <button className="btn btn-ghost" style={{ fontSize: 11, padding: '2px 7px' }} onClick={() => setEditing(true)} title="Edit task">✏️ Edit</button>
          <button className="btn-icon" style={{ fontSize: 14, color: 'var(--text-muted)' }} onClick={() => deleteTask(task.id)} title="Delete task">×</button>
        </div>
      </div>

      {showSubs && !done && <SubtaskSection task={task} />}
      {!showSubs && !done && subtasks.length === 0 && (
        <div style={{ marginLeft: 32, marginTop: 4 }}>
          <button type="button" className="btn btn-ghost" style={{ fontSize: 11, padding: '2px 7px', opacity: 0.6 }} onClick={() => setShowSubs(true)}>+ subtask</button>
        </div>
      )}

      {done && hasFields && Object.keys(task.values || {}).length > 0 && (
        <div style={{ marginTop: 8, paddingLeft: 32, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
          {(task.fields || []).map(f => {
            const v = task.values?.[f.id]
            if (v === undefined || v === '' || v === null) return null
            return (
              <span key={f.id} style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--text-muted)' }}>{f.label}: </span>
                <span style={{ fontWeight: 700, color: 'var(--text)' }}>{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}</span>
              </span>
            )
          })}
        </div>
      )}

      {completing && !done && <TaskCompleteForm task={task} onDone={() => setCompleting(false)} onCancel={() => setCompleting(false)} />}
    </div>
  )
}

// ─── Add task form ─────────────────────────────────────────────────────────

function AddTaskForm({ onAdded }) {
  const [name, setName]         = useState('')
  const [deadline, setDeadline] = useState('')
  const [weight, setWeight]     = useState('')
  const [fields, setFields]     = useState([])
  const [subtasks, setSubtasks] = useState([])
  const [tab, setTab]           = useState(null)
  const inputRef = useRef(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    await createTask({
      name: trimmed,
      fields: fields.filter(f => f.label.trim()),
      subtasks,
      deadline: deadline || null,
      weight: weight !== '' ? Number(weight) : null,
    })
    setName(''); setDeadline(''); setWeight(''); setFields([]); setSubtasks([]); setTab(null)
    inputRef.current?.focus()
    onAdded?.()
  }

  const fieldCount   = fields.filter(f => f.label.trim()).length
  const subtaskCount = subtasks.filter(s => s.name.trim()).length

  return (
    <form onSubmit={handleSubmit} className="card" style={{ marginBottom: 24 }}>
      {/* main row */}
      <div style={{ display: 'flex', gap: 8, marginBottom: (deadline || weight !== '' || tab) ? 12 : 0 }}>
        <input ref={inputRef} className="input" type="text" placeholder="Add a task…" value={name}
          onChange={e => setName(e.target.value)} style={{ flex: 1 }} autoFocus />
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Add</button>
      </div>

      {/* secondary options row */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>📅 Deadline</label>
          <input className="input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={{ fontSize: 12, width: 140 }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, whiteSpace: 'nowrap' }}>⚖ Weight</label>
          <input className="input" type="number" min="0.1" max="1" step="0.1" placeholder="0.1–1.0"
            value={weight} onChange={e => setWeight(e.target.value)} style={{ fontSize: 12, width: 90 }} />
        </div>
        <button type="button" className={`btn ${tab === 'fields' ? 'btn-primary' : 'btn-ghost'}`}
          style={{ fontSize: 12 }} onClick={() => setTab(t => t === 'fields' ? null : 'fields')}>
          ⚙ Fields{fieldCount > 0 ? ` (${fieldCount})` : ''}
        </button>
        <button type="button" className={`btn ${tab === 'subtasks' ? 'btn-primary' : 'btn-ghost'}`}
          style={{ fontSize: 12 }} onClick={() => setTab(t => t === 'subtasks' ? null : 'subtasks')}>
          ≡ Subtasks{subtaskCount > 0 ? ` (${subtaskCount})` : ''}
        </button>
      </div>

      {tab === 'fields' && (
        <div style={{ paddingTop: 14, marginTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>Custom fields — filled in when completing the task</div>
          <TaskFieldEditor fields={fields} onChange={setFields} />
        </div>
      )}
      {tab === 'subtasks' && (
        <div style={{ paddingTop: 14, marginTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 8 }}>Subtasks</div>
          <TaskSubtaskEditor subtasks={subtasks} onChange={setSubtasks} />
        </div>
      )}
    </form>
  )
}

// ─── Page ──────────────────────────────────────────────────────────────────

export default function Tasks() {
  const tasks = useTasks()
  const [filter, setFilter] = useState('pending')
  const todayStr = today()

  const pending = tasks.filter(t => t.status === 'pending')
  const done    = tasks.filter(t => t.status === 'done')

  // Schedule
  const schedule = scheduleTasks(tasks)
  const todayTasks = pending.filter(t => schedule[t.id] === todayStr)

  const filtered = filter === 'pending' ? pending
                 : filter === 'done'    ? done
                 : tasks

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 680, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', margin: 0, letterSpacing: '-0.02em' }}>✅ Tasks</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>One-off things to get done</p>
      </div>

      <AddTaskForm onAdded={() => setFilter('pending')} />

      {/* Scheduled today */}
      {todayTasks.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>
            Today's Schedule
            <span style={{ marginLeft: 8, fontWeight: 800, fontSize: 11, color: 'var(--purple)' }}>
              {todayTasks.reduce((s, t) => s + (t.weight ?? 0), 0).toFixed(1)} / 1.0 capacity
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {todayTasks.map(t => <TaskRow key={t.id} task={t} scheduledDay={todayStr} />)}
          </div>
        </div>
      )}

      <div className="tabs" style={{ marginBottom: 20, maxWidth: 360 }}>
        {[
          { key: 'pending', label: `Pending (${pending.length})` },
          { key: 'done',    label: `Done (${done.length})` },
          { key: 'all',     label: `All (${tasks.length})` },
        ].map(({ key, label }) => (
          <button key={key} className={`tab ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <span className="icon">{filter === 'done' ? '🎉' : '✅'}</span>
          <h3>{filter === 'pending' && tasks.length > 0 ? 'All caught up!' : filter === 'done' ? 'Nothing done yet' : 'No tasks yet'}</h3>
          {tasks.length === 0 && <p>Add a task above to get started.</p>}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {filtered.map(task => <TaskRow key={task.id} task={task} scheduledDay={schedule[task.id]} />)}
        </div>
      )}
    </div>
  )
}
