import { useMemo } from 'react'
import { useRoutines } from '../hooks/useRoutine'
import { useAllEntries } from '../hooks/useEntries'
import { computeStreaks } from '../utils/streakUtils'
import { today } from '../utils/dateUtils'

function buildLast30Days() {
  const days = []
  const now = new Date()
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    days.push(d.toISOString().split('T')[0])
  }
  return days
}

const LAST_30 = buildLast30Days()

function StreakCard({ routine, current, best, loggedDates, totalDays }) {
  const color = routine.color || '#6366f1'
  const isHot = current >= 7
  const isWarm = current >= 3

  return (
    <div style={{
      background: 'var(--card)',
      border: `1px solid ${isHot ? color + '55' : 'var(--border)'}`,
      borderRadius: 'var(--radius)',
      padding: '18px 20px',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: color }} />

      {/* Flame icon for active streaks */}
      {current >= 3 && (
        <div style={{ position: 'absolute', top: 12, right: 14, fontSize: 18, opacity: 0.9 }}>
          {current >= 14 ? '🔥🔥' : '🔥'}
        </div>
      )}

      {/* Routine identity */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 26 }}>{routine.icon}</span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{routine.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{routine.type}</div>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'flex', gap: 20, marginBottom: 16 }}>
        <div>
          <div style={{
            fontSize: 30, fontWeight: 900, lineHeight: 1,
            color: isHot ? color : isWarm ? '#f59e0b' : current > 0 ? 'var(--text)' : 'var(--text-muted)',
          }}>
            {current}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
            {current === 1 ? 'day' : 'days'} now
          </div>
        </div>
        <div style={{ width: 1, background: 'var(--border)', alignSelf: 'stretch' }} />
        <div>
          <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1, color: 'var(--text-secondary)' }}>
            {best}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>best ever</div>
        </div>
        <div style={{ width: 1, background: 'var(--border)', alignSelf: 'stretch' }} />
        <div>
          <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1, color: 'var(--text-secondary)' }}>
            {totalDays}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>total days</div>
        </div>
      </div>

      {/* 30-day activity grid */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
          Last 30 days
        </div>
        <div style={{ display: 'flex', gap: 3 }}>
          {LAST_30.map(d => (
            <div
              key={d}
              title={d}
              style={{
                flex: 1,
                height: 10,
                borderRadius: 2,
                background: loggedDates.has(d) ? color : 'rgba(255,255,255,0.06)',
                transition: 'opacity 0.1s',
              }}
            />
          ))}
        </div>
        {/* Week labels */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          {['4w ago', '3w ago', '2w ago', 'last week', 'this week'].map(l => (
            <span key={l} style={{ fontSize: 9, color: 'var(--text-muted)' }}>{l}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Streaks() {
  const routines = useRoutines().filter(r => r.loggable !== false)
  const allEntries = useAllEntries()
  const todayStr = today()

  const entriesByRoutine = useMemo(() => {
    const map = {}
    for (const e of allEntries) {
      if (!map[e.routineId]) map[e.routineId] = []
      map[e.routineId].push(e)
    }
    return map
  }, [allEntries])

  const streakData = useMemo(() =>
    routines.map(r => {
      const entries = entriesByRoutine[r.id] || []
      const { current, best } = computeStreaks(entries)
      const loggedDates = new Set(entries.map(e => e.date))
      const totalDays = loggedDates.size
      return { routine: r, current, best, loggedDates, totalDays }
    }).sort((a, b) => b.current - a.current || b.best - a.best),
    [routines, entriesByRoutine]
  )

  // Summary stats
  const activeStreaks = streakData.filter(d => d.current >= 1).length
  const longestCurrent = streakData[0]?.current || 0
  const bestEver = Math.max(...streakData.map(d => d.best), 0)
  const loggedToday = streakData.filter(d => d.loggedDates.has(todayStr)).length

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
          🔥 Streaks
        </h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
          Consecutive-day streaks across all your routines
        </p>
      </div>

      {/* Summary bar */}
      {routines.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
          {[
            { label: 'Active streaks', value: activeStreaks, color: '#f59e0b' },
            { label: 'Logged today', value: `${loggedToday} / ${routines.length}`, color: '#22c55e' },
            { label: 'Longest current', value: `${longestCurrent}d`, color: '#6366f1' },
            { label: 'All-time best', value: `${bestEver}d`, color: '#ec4899' },
          ].map(({ label, value, color }) => (
            <div key={label} className="card" style={{ textAlign: 'center', padding: '14px 12px' }}>
              <div style={{ fontSize: 22, fontWeight: 900, color, marginBottom: 4 }}>{value}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>
      )}

      {routines.length === 0 ? (
        <div className="empty-state">
          <span className="icon">🔥</span>
          <h3>No routines yet</h3>
          <p>Create routines and start logging to track your streaks.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {streakData.map(d => <StreakCard key={d.routine.id} {...d} />)}
        </div>
      )}
    </div>
  )
}
