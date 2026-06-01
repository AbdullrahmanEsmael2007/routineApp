import { useState } from 'react'
import { useRoutines } from '../hooks/useRoutine'
import { submitEntry } from '../hooks/useEntries'
import EntryForm from '../components/forms/EntryForm'
import { today, formatDate, formatTime } from '../utils/dateUtils'
import { awardXp, rewards } from '../utils/xpEngine'
import { runAchievementEngine } from '../utils/achievementEngine'
import { checkGoalsForRoutine } from '../utils/goalEngine'
import db from '../db/db'

function currentTimeStr() {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

function buildLoggedAt(date, time) {
  return new Date(`${date}T${time}:00`).toISOString()
}

function RoutineLogRow({ routine, date, time }) {
  const [open, setOpen] = useState(false)
  const [flash, setFlash] = useState(null)

  const handleSubmit = async (values) => {
    const loggedAt = buildLoggedAt(date, time)
    const entry = await submitEntry(routine.id, values, { date, loggedAt })

    // Always update PRs
    for (const field of (routine.fields || [])) {
      if (!['int', 'float', 'slider', 'computed'].includes(field.type)) continue
      const val = values[field.id]
      if (val === undefined || val === '' || val === null) continue
      const numVal = Number(val)
      const existing = await db.personalRecords.where('[routineId+fieldId]').equals([routine.id, field.id]).first()
      if (!existing || numVal > existing.value) {
        await db.personalRecords.put({
          id: existing?.id ?? crypto.randomUUID(),
          routineId: routine.id, fieldId: field.id,
          value: numVal, entryId: entry.id,
          achievedAt: new Date().toISOString(),
        })
      }
    }

    // XP + achievements only for today
    if (date === today() && routine.visibility?.log !== false) {
      await awardXp(rewards.xpPerEntry, rewards.coinsPerEntry)
      await runAchievementEngine(routine.id, entry)
      await checkGoalsForRoutine(routine.id)
    }

    setOpen(false)
    setFlash(`Logged for ${formatDate(date)} ${formatTime(loggedAt)}`)
    setTimeout(() => setFlash(null), 3000)
  }

  return (
    <div style={{
      background: 'var(--card)',
      border: `1px solid ${open ? 'rgba(99,102,241,0.4)' : 'var(--border)'}`,
      borderRadius: 'var(--radius)',
      overflow: 'hidden',
      transition: 'border-color 0.15s',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: routine.color || '#6366f1', position: 'relative' }} />

      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '14px 18px',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setOpen(v => !v)}
      >
        <span style={{ fontSize: 22 }}>{routine.icon || '📋'}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{routine.name}</div>
          {flash && <div style={{ fontSize: 11, color: '#22c55e', fontWeight: 600, marginTop: 2 }}>✓ {flash}</div>}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {(routine.fields || []).filter(f => !['computed'].includes(f.type)).length} fields
          </span>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}>▾</span>
        </div>
      </div>

      {open && (
        <div style={{ padding: '0 18px 18px', borderTop: '1px solid var(--border)' }}>
          <div style={{ paddingTop: 16 }}>
            <EntryForm
              routine={routine}
              existingEntry={null}
              onSubmit={handleSubmit}
              onCancel={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default function Log() {
  const allRoutines = useRoutines()
  const loggable = allRoutines.filter(r => r.loggable !== false && r.type !== 'project')
  const projects = allRoutines.filter(r => r.type === 'project' && r.loggable !== false)

  const [date, setDate] = useState(today())
  const [time, setTime] = useState(currentTimeStr())

  const isToday = date === today()

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 780, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', margin: 0, letterSpacing: '-0.02em' }}>
          📝 Log Entry
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
          Log any routine at a specific date and time
        </p>
      </div>

      {/* date + time picker */}
      <div style={{
        display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap',
        padding: '16px 20px',
        background: 'var(--card)',
        border: `1px solid ${isToday ? 'rgba(99,102,241,0.35)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)',
        marginBottom: 28,
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 140 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date</label>
          <input
            type="date"
            className="input"
            value={date}
            max={today()}
            onChange={e => setDate(e.target.value)}
            style={{ fontSize: 14 }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 120 }}>
          <label style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Time</label>
          <input
            type="time"
            className="input"
            value={time}
            onChange={e => setTime(e.target.value)}
            style={{ fontSize: 14 }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignSelf: 'flex-end' }}>
          <button
            className="btn btn-ghost"
            style={{ fontSize: 12 }}
            onClick={() => { setDate(today()); setTime(currentTimeStr()) }}
          >
            Reset to now
          </button>
        </div>

        <div style={{ alignSelf: 'flex-end', paddingBottom: 2 }}>
          {isToday ? (
            <span className="badge badge-green" style={{ fontSize: 11 }}>Today · XP awarded</span>
          ) : (
            <span className="badge badge-gray" style={{ fontSize: 11 }}>Backdated · No XP</span>
          )}
        </div>
      </div>

      {loggable.length === 0 && projects.length === 0 ? (
        <div className="empty-state">
          <span className="icon">📋</span>
          <h3>No loggable routines</h3>
          <p>Create routines in Settings to start logging.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {loggable.map(r => (
            <RoutineLogRow key={r.id} routine={r} date={date} time={time} />
          ))}
          {projects.map(r => (
            <RoutineLogRow key={r.id} routine={r} date={date} time={time} />
          ))}
        </div>
      )}
    </div>
  )
}
