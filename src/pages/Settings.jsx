import { useState, useEffect } from 'react'
import { useRoutines, deleteRoutine, saveRoutine } from '../hooks/useRoutine'
import RoutineBuilder from '../components/forms/RoutineBuilder'
import CategoryBuilder from '../components/forms/CategoryBuilder'
import Modal from '../components/ui/Modal'
import { exportData, importData } from '../utils/exportImport'
import db, { cleanupOrphanAchievements, findOrphanedAchievements } from '../db/db'
import { listAchievementsWithRoutine } from '../db/achievementsDebug'
import { useLiveQuery } from 'dexie-react-hooks'
import { calcLevel } from '../utils/xpEngine'
import { getDescendants, wouldCreateCycle } from '../utils/routineTree'
import { useRoutineGoals, createGoal, deleteGoal } from '../hooks/useGoals'
import { calcGoalProgress } from '../utils/goalEngine'

const NUMERIC_TYPES = ['int', 'float', 'slider', 'computed']

function GoalRow({ goal }) {
  const [progress, setProgress] = useState({ current: 0, pct: 0 })
  useEffect(() => { calcGoalProgress(goal).then(setProgress) }, [goal])
  const achieved = goal.status === 'achieved'
  const pct = achieved ? 100 : progress.pct

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '8px 10px',
      background: achieved ? 'rgba(34,197,94,0.06)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${achieved ? 'rgba(34,197,94,0.25)' : 'var(--border)'}`,
      borderRadius: 7,
    }}>
      <span style={{ fontSize: 13 }}>{achieved ? '🏆' : '🎯'}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>
          {goal.name}
          {achieved && <span className="badge badge-green" style={{ fontSize: 9, marginLeft: 6 }}>Done</span>}
        </div>
        <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
          <div style={{
            height: '100%', width: `${pct}%`, borderRadius: 99,
            background: achieved ? '#22c55e' : 'var(--purple)',
            transition: 'width 0.4s ease',
          }} />
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
          {achieved ? goal.target : progress.current} / {goal.target}
          {' · '}{goal.aggregation === 'max' ? 'best entry' : 'cumulative'}
        </div>
      </div>
      <button
        className="btn-icon"
        style={{ fontSize: 13, color: 'var(--text-muted)', flexShrink: 0 }}
        onClick={() => deleteGoal(goal.id)}
        title="Delete goal"
      >×</button>
    </div>
  )
}

function RoutineGoalsSection({ routine }) {
  const goals = useRoutineGoals(routine.id)
  const numericFields = (routine.fields || []).filter(f => NUMERIC_TYPES.includes(f.type))
  const [showForm, setShowForm] = useState(false)
  const [fieldId, setFieldId] = useState('')
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [aggregation, setAggregation] = useState('sum')
  const [deadline, setDeadline] = useState('')
  const [saving, setSaving] = useState(false)

  const canSubmit = fieldId && name.trim() && Number(target) > 0

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!canSubmit || saving) return
    setSaving(true)
    try {
      await createGoal({ routineId: routine.id, fieldId, name, target, aggregation, deadline: deadline || null })
      setName(''); setTarget(''); setFieldId(''); setAggregation('sum'); setDeadline('')
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  if (numericFields.length === 0) return null

  return (
    <div style={{ marginTop: 10, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: goals.length ? 8 : 0 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Goals {goals.length > 0 && `(${goals.length})`}
        </span>
        {!showForm && (
          <button
            className="btn btn-ghost"
            style={{ fontSize: 11, padding: '3px 8px' }}
            onClick={() => setShowForm(true)}
          >+ Add Goal</button>
        )}
      </div>

      {goals.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: showForm ? 10 : 0 }}>
          {goals.map(g => <GoalRow key={g.id} goal={g} />)}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: goals.length ? 6 : 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <select className="input" style={{ fontSize: 12 }} value={fieldId} onChange={e => setFieldId(e.target.value)}>
              <option value="">Field…</option>
              {numericFields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <select className="input" style={{ fontSize: 12 }} value={aggregation} onChange={e => setAggregation(e.target.value)}>
              <option value="sum">Cumulative total</option>
              <option value="max">Best single entry</option>
            </select>
          </div>
          <input
            className="input"
            style={{ fontSize: 12 }}
            type="text"
            placeholder="Goal name…"
            value={name}
            onChange={e => setName(e.target.value)}
            maxLength={80}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto auto', gap: 8, alignItems: 'center' }}>
            <input
              className="input"
              style={{ fontSize: 12 }}
              type="number"
              placeholder="Target value…"
              value={target}
              onChange={e => setTarget(e.target.value)}
              min={1}
            />
            <input
              className="input"
              style={{ fontSize: 12 }}
              type="date"
              title="Deadline (optional)"
              value={deadline}
              onChange={e => setDeadline(e.target.value)}
            />
            <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setShowForm(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ fontSize: 12 }} disabled={!canSubmit || saving}>
              {saving ? '…' : 'Create'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

function RoutinesList({ onNew }) {
  const routines = useRoutines()
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [deleteConfirmName, setDeleteConfirmName] = useState('')
  const [expandedGoals, setExpandedGoals] = useState({})

  const handleDelete = async (routine) => {
    if (deleteConfirmName !== routine.name) return
    await deleteRoutine(routine.id)
    setConfirmDelete(null)
    setDeleteConfirmName('')
  }

  const descendants = confirmDelete ? getDescendants(confirmDelete.id, routines) : []

  if (!routines.length) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
          <button className="btn btn-green" onClick={onNew}>+ New Routine</button>
        </div>
        <div className="empty-state">
          <span className="icon">📋</span>
          <h3>No routines yet</h3>
          <p>Create your first routine to get started.</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-green" onClick={onNew}>+ New Routine</button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {routines.map(r => {
          const hasNumericFields = (r.fields || []).some(f => NUMERIC_TYPES.includes(f.type))
          const goalsOpen = expandedGoals[r.id]
          return (
            <div key={r.id} style={{
              padding: '14px 16px',
              background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)',
              borderRadius: 10, position: 'relative', overflow: 'hidden',
            }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, background: r.color || '#8b5cf6', borderRadius: '10px 0 0 10px' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 24, marginLeft: 8 }}>{r.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{r.id}</div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                    <span className="badge badge-gray">{r.type}</span>
                    <span className="badge badge-gray">{r.schedule?.type}</span>
                    {r.parentId && (
                      <span className="badge badge-gray">↳ {routines.find(p => p.id === r.parentId)?.name || r.parentId}</span>
                    )}
                    {r.hasDedicatedPage && <span className="badge badge-purple">page</span>}
                    {r.fields?.length > 0 && <span className="badge badge-blue">{r.fields.length} fields</span>}
                    {r.loggable === false && <span className="badge badge-gray">container</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {hasNumericFields && (
                    <button
                      className="btn btn-ghost"
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => setExpandedGoals(prev => ({ ...prev, [r.id]: !prev[r.id] }))}
                    >
                      🎯 Goals {goalsOpen ? '▴' : '▾'}
                    </button>
                  )}
                  <button className="btn btn-ghost" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => setEditing(r)}>Edit</button>
                  <button className="btn btn-danger" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => setConfirmDelete(r)}>Delete</button>
                </div>
              </div>
              {goalsOpen && <RoutineGoalsSection routine={r} />}
            </div>
          )
        })}
      </div>

      {editing && (
        <Modal title={`Edit — ${editing.name}`} onClose={() => setEditing(null)} wide>
          <RoutineBuilder existing={editing} onSave={() => setEditing(null)} onCancel={() => setEditing(null)} />
        </Modal>
      )}

      {confirmDelete && (
        <Modal title="Delete Routine" onClose={() => { setConfirmDelete(null); setDeleteConfirmName('') }}>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>
            This will permanently delete <strong style={{ color: 'var(--text)' }}>{confirmDelete.name}</strong> and all its entries, records, and achievements.
          </p>
          {descendants.length > 0 && (
            <div style={{ marginBottom: 16, padding: '10px 14px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)', marginBottom: 8 }}>
                ⚠ Also deletes {descendants.length} sub-routine{descendants.length !== 1 ? 's' : ''}:
              </div>
              {descendants.map(d => (
                <div key={d.id} style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span>{d.icon}</span> {d.name}
                </div>
              ))}
            </div>
          )}
          <div style={{ marginBottom: 16 }}>
            <label className="label">Type "{confirmDelete.name}" to confirm</label>
            <input className="input" value={deleteConfirmName} onChange={e => setDeleteConfirmName(e.target.value)} placeholder={confirmDelete.name} />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => { setConfirmDelete(null); setDeleteConfirmName('') }}>Cancel</button>
            <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete)} disabled={deleteConfirmName !== confirmDelete.name}>
              Delete Forever
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function DataTab() {
  const entryCount = useLiveQuery(() => db.entries.count(), []) || 0
  const [importing, setImporting] = useState(false)
  const [resetConfirm, setResetConfirm] = useState(false)
  const [cleanupRunning, setCleanupRunning] = useState(false)
  const [cleanupResult, setCleanupResult] = useState(null)
  const [orphans, setOrphans] = useState(null)
  const [report, setReport] = useState(null)
  const [routineReport, setRoutineReport] = useState(null)
  const [deleteRoutineId, setDeleteRoutineId] = useState('')
  const [deleteRoutineRunning, setDeleteRoutineRunning] = useState(false)

  const handleImport = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const warn = entryCount > 0 ? confirm('This will overwrite ALL existing data. Continue?') : true
    if (!warn) return
    try {
      await importData(file)
      window.location.reload()
    } catch (err) {
      alert('Import failed: ' + err.message)
    }
  }

  const handleReset = async () => {
    await Promise.all([
      db.categories.clear(), db.routines.clear(), db.entries.clear(),
      db.projectTasks.clear(), db.personalRecords.clear(), db.pages.clear(),
      db.generatedAchievements.clear(), db.goals.clear(), db.tasks.clear(),
    ])
    await db.playerProfile.put({
      id: 'player', xp: 0, coins: 0, level: 1, rank: 'Novice',
      globalStreak: 0, lastEntryDate: null, unlockedAchievements: [],
    })
    window.location.reload()
  }

  const handleCleanup = async () => {
    if (cleanupRunning) return
    setCleanupRunning(true)
    setCleanupResult(null)
    try {
      const res = await cleanupOrphanAchievements()
      setCleanupResult(res)
      alert(`Removed ${res.removed} orphaned achievements.`)
    } catch (err) {
      alert('Cleanup failed: ' + (err?.message || err))
    } finally {
      setCleanupRunning(false)
    }
  }

  const handleListOrphans = async () => {
    try {
      const list = await findOrphanedAchievements()
      setOrphans(list)
      if (!list.length) alert('No orphaned achievements found')
    } catch (err) {
      alert('Failed listing orphans: ' + (err?.message || err))
    }
  }

  const handleShowReport = async () => {
    try {
      const list = await listAchievementsWithRoutine()
      setReport(list)
      if (!list.length) alert('No achievements found')
    } catch (err) {
      alert('Failed generating achievements report: ' + (err?.message || err))
    }
  }

  const handleShowRoutines = async () => {
    try {
      const list = await db.routines.toArray()
      setRoutineReport(list)
      if (!list.length) alert('No routines found')
    } catch (err) {
      alert('Failed loading routines: ' + (err?.message || err))
    }
  }

  const handleDeleteRoutineById = async () => {
    if (!deleteRoutineId.trim()) return
    if (!confirm(`Delete routine ${deleteRoutineId.trim()} and all its related data?`)) return
    setDeleteRoutineRunning(true)
    try {
      await deleteRoutine(deleteRoutineId.trim())
      alert(`Deleted routine ${deleteRoutineId.trim()}`)
      setRoutineReport(null)
      setReport(null)
      setOrphans(null)
      setDeleteRoutineId('')
    } catch (err) {
      alert('Routine delete failed: ' + (err?.message || err))
    } finally {
      setDeleteRoutineRunning(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Export Data</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
          Download a JSON backup of all your data ({entryCount} entries).
        </p>
        <button className="btn btn-green" onClick={exportData} disabled={entryCount === 0}>
          Export JSON
        </button>
      </div>

      <div className="card">
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Cleanup Achievements</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
          Remove generated achievements that reference routines that no longer exist.
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn" onClick={handleCleanup} disabled={cleanupRunning}>
            {cleanupRunning ? 'Running…' : 'Cleanup Orphaned Achievements'}
          </button>
          <button className="btn btn-ghost" onClick={handleListOrphans}>List Orphaned Achievements</button>
          <button className="btn btn-ghost" onClick={handleShowReport}>Show Achievements Report</button>
          <button className="btn btn-ghost" onClick={handleShowRoutines}>Show Routines</button>
          {cleanupResult && <span style={{ fontSize: 13, color: 'var(--green)', fontWeight: 600 }}>Removed {cleanupResult.removed}</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center', marginTop: 12 }}>
          <input
            className="input"
            type="text"
            value={deleteRoutineId}
            onChange={e => setDeleteRoutineId(e.target.value)}
            placeholder="Routine ID to delete"
            style={{ minWidth: 0 }}
          />
          <button className="btn btn-danger" onClick={handleDeleteRoutineById} disabled={deleteRoutineRunning || !deleteRoutineId.trim()}>
            {deleteRoutineRunning ? 'Deleting…' : 'Delete Routine by ID'}
          </button>
        </div>
        {orphans && orphans.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Orphaned achievements</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {orphans.map(o => (
                <div key={o.id} style={{ fontSize: 13, color: 'var(--text-muted)' }}>{o.id} — {o.name}</div>
              ))}
            </div>
          </div>
        )}

        {report && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Achievements Report</div>
            {report.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>No achievements found.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {report.map(r => (
                  <div key={r.id} style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    <strong>{r.id}</strong> — {r.name} — <em>{r.routineId || 'global'}</em> — {r.routineName || 'MISSING'}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {routineReport && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Routines in DB</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {routineReport.map(r => (
                <div key={r.id} style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  <strong>{r.id}</strong> — {r.name}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Import Data</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
          Restore from a backup file. {entryCount > 0 && <strong style={{ color: 'var(--red)' }}>This will overwrite all current data.</strong>}
        </p>
        <label className="btn btn-ghost" style={{ cursor: 'pointer', display: 'inline-flex' }}>
          Choose File
          <input type="file" accept=".json" style={{ display: 'none' }} onChange={handleImport} />
        </label>
      </div>

      <div className="card" style={{ border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.04)' }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--red)', marginBottom: 4 }}>Reset App</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
          Delete everything and start fresh. This cannot be undone.
        </p>
        {!resetConfirm ? (
          <button className="btn btn-danger" onClick={() => setResetConfirm(true)}>Reset Everything</button>
        ) : (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setResetConfirm(false)}>Cancel</button>
            <button className="btn btn-danger" onClick={handleReset}>Confirm Reset</button>
          </div>
        )}
      </div>
    </div>
  )
}

function PlayerTab() {
  const player = useLiveQuery(() => db.playerProfile.get('player'), [])
  const [xp, setXp]         = useState('')
  const [coins, setCoins]   = useState('')
  const [streak, setStreak] = useState('')
  const [saved, setSaved]   = useState(false)

  if (!player) return <div style={{ color: 'var(--text-muted)', fontSize: 14 }}>Loading…</div>

  const levelInfo = calcLevel(player.xp || 0)

  const handleSave = async () => {
    const updates = {}
    if (xp !== '') {
      const v = Math.max(0, parseInt(xp, 10) || 0)
      const li = calcLevel(v)
      updates.xp = v
      updates.level = li.level
      updates.rank = li.rank
    }
    if (coins !== '') updates.coins = Math.max(0, parseInt(coins, 10) || 0)
    if (streak !== '') updates.globalStreak = Math.max(0, parseInt(streak, 10) || 0)
    if (Object.keys(updates).length) {
      await db.playerProfile.update('player', updates)
      setXp(''); setCoins(''); setStreak('')
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 480 }}>
      <div className="card">
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>Current Stats</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {[
            { label: 'XP', value: (player.xp || 0).toLocaleString(), color: 'var(--purple)' },
            { label: 'Coins', value: (player.coins || 0).toLocaleString(), color: 'var(--yellow)' },
            { label: 'Level', value: player.level || 1, color: 'var(--purple)' },
            { label: 'Rank', value: player.rank || 'Novice', color: 'var(--text-secondary)' },
            { label: 'Global Streak', value: `${player.globalStreak || 0} days`, color: '#f97316' },
            { label: 'Last Entry', value: player.lastEntryDate || '—', color: 'var(--text-muted)' },
          ].map(({ label, value, color }) => (
            <div key={label} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
              <div style={{ fontSize: 16, fontWeight: 800, color }}>{value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Edit Stats</h3>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
          Leave a field blank to keep its current value. Level and rank update automatically from XP.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="label">XP (current: {(player.xp || 0).toLocaleString()})</label>
            <input className="input" type="number" min="0" value={xp} onChange={e => setXp(e.target.value)} placeholder="Enter new XP value" />
          </div>
          <div>
            <label className="label">Coins (current: {(player.coins || 0).toLocaleString()})</label>
            <input className="input" type="number" min="0" value={coins} onChange={e => setCoins(e.target.value)} placeholder="Enter new coin value" />
          </div>
          <div>
            <label className="label">Global Streak (current: {player.globalStreak || 0} days)</label>
            <input className="input" type="number" min="0" value={streak} onChange={e => setStreak(e.target.value)} placeholder="Enter new streak" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="btn btn-green" onClick={handleSave} disabled={!xp && !coins && !streak}>
              Save Changes
            </button>
            {saved && <span style={{ fontSize: 13, color: 'var(--green)', fontWeight: 600 }}>✓ Saved</span>}
          </div>
        </div>
      </div>
    </div>
  )
}

function RoutineTreeManager() {
  const routines = useRoutines()

  const getSiblings = (parentId) =>
    routines.filter(r => (r.parentId || null) === (parentId || null))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const reorderSiblings = async (siblings, movedId, direction) => {
    const sorted = [...siblings]
    const idx = sorted.findIndex(r => r.id === movedId)
    const newIdx = idx + direction
    if (newIdx < 0 || newIdx >= sorted.length) return
    ;[sorted[idx], sorted[newIdx]] = [sorted[newIdx], sorted[idx]]
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].order !== i) {
        await saveRoutine({ ...sorted[i], order: i })
      }
    }
  }

  const reparent = async (routine, newParentId) => {
    if (newParentId === routine.id) return
    if (newParentId && wouldCreateCycle(routine.id, newParentId, routines)) return
    await saveRoutine({ ...routine, parentId: newParentId || null })
  }

  function TreeNode({ routine, depth = 0 }) {
    const children = routines.filter(r => r.parentId === routine.id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const siblings = getSiblings(routine.parentId)
    const sibIdx = siblings.findIndex(r => r.id === routine.id)

    const validParents = [
      { id: '', name: '— None (top-level)' },
      ...routines.filter(r => r.id !== routine.id && !wouldCreateCycle(routine.id, r.id, routines))
        .map(r => ({ id: r.id, name: `${r.icon} ${r.name}` })),
    ]

    return (
      <div style={{ marginLeft: depth * 20 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 12px',
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid var(--border)',
          borderRadius: 8, marginBottom: 4,
        }}>
          <div style={{ width: 4, height: 28, background: routine.color || '#8b5cf6', borderRadius: 2, flexShrink: 0 }} />
          <span style={{ fontSize: 18 }}>{routine.icon}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {routine.name}
            </div>
          </div>
          <select
            className="input"
            style={{ fontSize: 12, padding: '4px 8px', maxWidth: 180 }}
            value={routine.parentId || ''}
            onChange={e => reparent(routine, e.target.value)}
          >
            {validParents.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button
            className="btn-icon"
            onClick={() => reorderSiblings(siblings, routine.id, -1)}
            disabled={sibIdx === 0}
            style={{ opacity: sibIdx === 0 ? 0.3 : 1, fontSize: 13 }}
            title="Move up among siblings"
          >↑</button>
          <button
            className="btn-icon"
            onClick={() => reorderSiblings(siblings, routine.id, 1)}
            disabled={sibIdx === siblings.length - 1}
            style={{ opacity: sibIdx === siblings.length - 1 ? 0.3 : 1, fontSize: 13 }}
            title="Move down among siblings"
          >↓</button>
        </div>
        {children.map(child => (
          <TreeNode key={child.id} routine={child} depth={depth + 1} />
        ))}
      </div>
    )
  }

  const roots = routines.filter(r => !r.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  if (!routines.length) {
    return <div className="empty-state"><span className="icon">📋</span><h3>No routines</h3></div>
  }

  return (
    <div>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
        Change a routine's parent or reorder siblings with ↑↓. Cycle-creating reparents are blocked automatically.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {roots.map(r => <TreeNode key={r.id} routine={r} depth={0} />)}
      </div>
    </div>
  )
}

function AISettingsTab() {
  const [key, setKey]   = useState(() => localStorage.getItem('openai_api_key') || '')
  const [show, setShow] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    const trimmed = key.trim()
    if (!trimmed) return
    localStorage.setItem('openai_api_key', trimmed)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleClear = () => {
    localStorage.removeItem('openai_api_key')
    setKey('')
  }

  const hasSavedKey = !!localStorage.getItem('openai_api_key')

  return (
    <div style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0 }}>OpenAI API Key</h3>
          {hasSavedKey
            ? <span className="badge badge-green" style={{ fontSize: 11 }}>Key saved</span>
            : <span className="badge badge-gray" style={{ fontSize: 11 }}>No key</span>}
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.6 }}>
          Your key is stored only in your browser's localStorage and is never sent anywhere except directly to OpenAI's API.
        </p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            className="input"
            type={show ? 'text' : 'password'}
            value={key}
            onChange={e => setKey(e.target.value)}
            placeholder="sk-..."
            style={{ flex: 1, fontFamily: 'monospace', fontSize: 13 }}
            onKeyDown={e => { if (e.key === 'Enter') handleSave() }}
          />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setShow(v => !v)}
            style={{ fontSize: 16, padding: '0 10px' }}
            title={show ? 'Hide key' : 'Show key'}
          >
            {show ? '🙈' : '👁'}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={handleSave} disabled={!key.trim()}>
            {saved ? '✓ Saved' : 'Save Key'}
          </button>
          <button className="btn btn-danger" onClick={handleClear} disabled={!hasSavedKey}>
            Clear
          </button>
        </div>
      </div>

      <div className="card" style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.2)' }}>
        <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--purple)', marginBottom: 8 }}>How to use</h4>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>
          Once your key is saved, go to the <strong style={{ color: 'var(--text)' }}>🤖 AI</strong> page and type natural language commands like:
        </p>
        <ul style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 2, marginTop: 8, paddingLeft: 18 }}>
          <li>"Create a task to review my notes by Friday with weight 0.3"</li>
          <li>"Log that I ran 5km today"</li>
          <li>"Set a goal to read 150 pages by end of June"</li>
          <li>"Create a new Sleep routine with duration and quality fields"</li>
        </ul>
      </div>
    </div>
  )
}

export default function Settings() {
  const [tab, setTab] = useState('routines')
  const [showBuilder, setShowBuilder] = useState(false)

  return (
    <div style={{ padding: '24px 24px 48px' }}>
      <h1 style={{ fontSize: 28, fontWeight: 900, color: 'var(--text)', marginBottom: 24, letterSpacing: '-0.02em' }}>
        ⚙️ Settings
      </h1>

      <div className="tabs" style={{ maxWidth: 760, marginBottom: 28 }}>
        {[['routines','Routines'], ['hierarchy','Hierarchy'], ['categories','Categories'], ['player','Player'], ['data','Data'], ['ai','AI']].map(([key, label]) => (
          <button key={key} className={`tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {tab === 'routines' && (
        showBuilder ? (
          <div>
            <button className="btn btn-ghost" style={{ marginBottom: 20, fontSize: 13 }} onClick={() => setShowBuilder(false)}>← Back</button>
            <div className="card">
              <h2 style={{ fontSize: 17, fontWeight: 800, color: 'var(--text)', marginBottom: 20 }}>New Routine</h2>
              <RoutineBuilder onSave={() => setShowBuilder(false)} onCancel={() => setShowBuilder(false)} />
            </div>
          </div>
        ) : (
          <RoutinesList onNew={() => setShowBuilder(true)} />
        )
      )}

      {tab === 'hierarchy' && <RoutineTreeManager />}
      {tab === 'categories' && <CategoryBuilder />}
      {tab === 'player' && <PlayerTab />}
      {tab === 'data' && <DataTab />}
      {tab === 'ai' && <AISettingsTab />}
    </div>
  )
}
