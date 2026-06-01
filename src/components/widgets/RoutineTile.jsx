import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useTodayEntry, useTodayDraft, submitEntry, updateEntry, useEntries } from '../../hooks/useEntries'
import { useLiveQuery } from 'dexie-react-hooks'
import EntryForm from '../forms/EntryForm'
import LineChartWidget from './LineChart'
import db from '../../db/db'
import { awardXp, deductXp, recalcGlobalStreak, rewards } from '../../utils/xpEngine'
import { runAchievementEngine } from '../../utils/achievementEngine'
import { checkGoalsForRoutine } from '../../utils/goalEngine'
import { today } from '../../utils/dateUtils'
import { deleteEntry } from '../../hooks/useEntries'

function useRoutineStreak(routineId) {
  return useLiveQuery(async () => {
    if (!routineId) return 0
    const entries = await db.entries.where('routineId').equals(routineId).sortBy('date')
    if (!entries.length) return 0
    const dates = [...new Set(entries.map(e => e.date))].sort().reverse()
    let streak = 0
    const todayStr = today()
    if (dates[0] !== todayStr) {
      const prev = new Date(dates[0])
      const cur  = new Date(todayStr)
      if (Math.round((cur - prev) / 86400000) > 1) return 0
    }
    for (let i = 0; i < dates.length; i++) {
      if (i === 0) { streak = 1; continue }
      const prev = new Date(dates[i])
      const cur  = new Date(dates[i - 1])
      if (Math.round((cur - prev) / 86400000) === 1) streak++
      else break
    }
    return streak
  }, [routineId]) || 0
}

export default function RoutineTile({ routine, onAchievements }) {
  const todayEntry = useTodayEntry(routine.id)
  const todayDraft = useTodayDraft(routine.id)
  const streak = useRoutineStreak(routine.id)
  const primaryEntries = useEntries(routine.id, '7d')
  const [editing, setEditing] = useState(false)
  const [flash, setFlash] = useState(null)
  const [unlogging, setUnlogging] = useState(false)

  const handleUnlog = async () => {
    if (!todayEntry || unlogging) return
    setUnlogging(true)
    try {
      // Revert PRs that were set by this entry
      for (const field of (routine.fields || [])) {
        if (!['int','float','slider','computed'].includes(field.type)) continue
        const pr = await db.personalRecords
          .where('[routineId+fieldId]').equals([routine.id, field.id]).first()
        if (pr?.entryId === todayEntry.id) {
          const allEntries = await db.entries.where('routineId').equals(routine.id).toArray()
          const prevVals = allEntries
            .filter(e => e.id !== todayEntry.id)
            .map(e => ({ id: e.id, val: Number(e.values?.[field.id]), at: e.createdAt }))
            .filter(x => !isNaN(x.val))
            .sort((a, b) => b.val - a.val)
          if (!prevVals.length) {
            await db.personalRecords.delete(pr.id)
          } else {
            await db.personalRecords.update(pr.id, {
              value: prevVals[0].val,
              entryId: prevVals[0].id,
              achievedAt: prevVals[0].at,
            })
          }
        }
      }
      await deleteEntry(todayEntry.id)
      if (routine.visibility?.log !== false) {
        await deductXp(rewards.xpPerEntry, rewards.coinsPerEntry)
        await recalcGlobalStreak()
        setFlash('−XP')
        setTimeout(() => setFlash(null), 2000)
      }
    } finally {
      setUnlogging(false)
    }
  }

  const color = routine.color || '#8b5cf6'

  const hasPrimaryField = routine.primaryFieldId &&
    (routine.fields || []).find(f => f.id === routine.primaryFieldId)

  const handleSubmit = async (values) => {
    const isEdit = !!(todayEntry && editing)
    let entry
    if (isEdit) {
      await updateEntry(todayEntry.id, values)
      entry = { ...todayEntry, values }
    } else if (todayDraft && !todayEntry) {
      // Promote draft to final entry
      await updateEntry(todayDraft.id, values, { draft: false })
      entry = { ...todayDraft, values, draft: false }
    } else {
      entry = await submitEntry(routine.id, values)
    }

    // Always update personal records — an edit might set a new PR
    for (const field of (routine.fields || [])) {
      if (!['int','float','slider','computed'].includes(field.type)) continue
      const val = values[field.id]
      if (val === undefined || val === '' || val === null) continue
      const numVal = Number(val)
      const existing = await db.personalRecords
        .where('[routineId+fieldId]').equals([routine.id, field.id]).first()
      if (!existing || numVal > existing.value) {
        await db.personalRecords.put({
          id: existing?.id ?? crypto.randomUUID(),
          routineId: routine.id,
          fieldId: field.id,
          value: numVal,
          entryId: entry.id,
          achievedAt: new Date().toISOString(),
        })
      }
    }

    // Only award XP and check achievements for a brand-new entry, not edits
    // Skip entirely if routine is marked silent (visibility.log === false)
    if (!isEdit && routine.visibility?.log !== false) {
      await awardXp(rewards.xpPerEntry, rewards.coinsPerEntry)
      const unlocked = await runAchievementEngine(routine.id, entry)
      if (unlocked.length > 0) onAchievements?.(unlocked)
      await checkGoalsForRoutine(routine.id)
      setFlash(`+${rewards.xpPerEntry} XP`)
      setTimeout(() => setFlash(null), 2000)
    }

    setEditing(false)
  }

  const isLoggedToday = !!todayEntry && !editing

  return (
    <div style={{
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      overflow: 'hidden',
      position: 'relative',
      transition: 'box-shadow 0.2s',
    }}>
      {/* color accent bar */}
      <div className="routine-tile-accent" style={{ background: color }} />

      <div style={{ padding: '18px 18px 16px' }}>
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 22 }}>{routine.icon || '📋'}</span>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.01em' }}>
                {routine.name}
              </div>
              {routine.categoryId && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                  {routine.categoryId}
                </div>
              )}
            </div>
          </div>

          {/* right side meta */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {streak >= 2 && (
              <span className="badge badge-green" style={{ fontSize: 10 }}>
                🔥 {streak}d
              </span>
            )}
            {isLoggedToday && (
              <span className="badge badge-green" style={{ fontSize: 10 }}>✓ LOGGED</span>
            )}
            {routine.hasDedicatedPage && (
              <Link to={`/routine/${routine.id}`} style={{ textDecoration: 'none' }}>
                <button className="btn-icon" title="Open page" style={{ fontSize: 12 }}>↗</button>
              </Link>
            )}
          </div>
        </div>

        {/* flash */}
        {flash && (
          <div style={{
            position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
            background: `${color}dd`, color: '#fff', borderRadius: 99,
            padding: '4px 12px', fontSize: 13, fontWeight: 800, zIndex: 10,
            animation: 'slideUp 0.2s ease',
          }}>
            {flash}
          </div>
        )}

        {/* mini sparkline */}
        {hasPrimaryField && primaryEntries.length >= 2 && (
          <div style={{ marginBottom: 12 }}>
            <LineChartWidget
              config={{ routineId: routine.id, fieldId: routine.primaryFieldId, timeRange: '7d', color }}
              routineName={routine.name}
            />
          </div>
        )}

        {/* form / logged state */}
        {isLoggedToday ? (
          <div style={{
            background: `${color}11`,
            border: `1px solid ${color}33`,
            borderRadius: 8,
            padding: '12px 14px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 14, fontWeight: 600, color }}>
                ✓ Logged today
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="btn btn-ghost"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => setEditing(true)}
                >
                  Edit
                </button>
                <button
                  className="btn btn-danger"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={handleUnlog}
                  disabled={unlogging}
                  title="Remove this entry and reverse XP"
                >
                  {unlogging ? '…' : 'Unlog'}
                </button>
              </div>
            </div>
            {/* show logged values summary */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px 14px', marginTop: 8 }}>
              {(routine.fields || [])
                .filter(f => f.visibility?.tile !== false)
                .slice(0, 4).map(f => {
                const v = todayEntry.values?.[f.id]
                if (v === undefined || v === '' || v === null) return null
                let display
                if (f.type === 'group') {
                  display = Array.isArray(v) ? `[${v.length} items]` : `{${Object.keys(v || {}).length} fields}`
                } else {
                  display = String(v)
                }
                return (
                  <span key={f.id} style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{f.label}:</span>{' '}
                    <span style={{ fontWeight: 700, color: f.type === 'group' ? 'var(--purple)' : 'var(--text)' }}>{display}</span>
                  </span>
                )
              })}
            </div>
          </div>
        ) : (
          <EntryForm
              routine={routine}
              existingEntry={editing ? todayEntry : (todayDraft || null)}
              onSubmit={handleSubmit}
              onCancel={editing ? () => setEditing(false) : null}
              onAutoSave={async (vals) => {
                try {
                  if (todayDraft) {
                    await updateEntry(todayDraft.id, vals, { draft: true })
                  } else if (!todayEntry) {
                    await submitEntry(routine.id, vals, { draft: true })
                  }
                } catch (e) {
                  console.error('autosave failed', e)
                }
              }}
            />
        )}
      </div>
    </div>
  )
}
