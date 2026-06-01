import { useState, useMemo } from 'react'
import { useRoutines } from '../hooks/useRoutine'
import { useAllEntries } from '../hooks/useEntries'
import { useTasks } from '../hooks/useTasks'
import { useGoals } from '../hooks/useGoals'
import { today, getDaysInMonth, getFirstDayOfMonth, formatDate } from '../utils/dateUtils'

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function buildGrid(year, month) {
  const firstDay = getFirstDayOfMonth(year, month)
  const daysInMonth = getDaysInMonth(year, month)
  const cells = []

  for (let i = 0; i < firstDay; i++) cells.push(null)

  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(month + 1).padStart(2, '0')
    const dd = String(d).padStart(2, '0')
    cells.push(`${year}-${mm}-${dd}`)
  }

  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export default function Calendar() {
  const todayStr = today()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState(null)

  const routines = useRoutines()
  const allEntries = useAllEntries()
  const tasks = useTasks()
  const goals = useGoals()

  // Lookup maps
  const routineMap = useMemo(() => {
    const m = {}
    for (const r of routines) m[r.id] = r
    return m
  }, [routines])

  // dateStr → Set<routineId>
  const entriesByDate = useMemo(() => {
    const m = {}
    for (const e of allEntries) {
      if (!m[e.date]) m[e.date] = new Set()
      m[e.date].add(e.routineId)
    }
    return m
  }, [allEntries])

  // dateStr → Task[]
  const tasksByDate = useMemo(() => {
    const m = {}
    for (const t of tasks) {
      if (t.deadline) {
        if (!m[t.deadline]) m[t.deadline] = []
        m[t.deadline].push(t)
      }
    }
    return m
  }, [tasks])

  // dateStr → Goal[]
  const goalsByDate = useMemo(() => {
    const m = {}
    for (const g of goals) {
      if (g.deadline) {
        if (!m[g.deadline]) m[g.deadline] = []
        m[g.deadline].push(g)
      }
    }
    return m
  }, [goals])

  const cells = useMemo(() => buildGrid(year, month), [year, month])

  const prevMonth = () => {
    setSelectedDay(null)
    if (month === 0) { setYear(y => y - 1); setMonth(11) }
    else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    setSelectedDay(null)
    if (month === 11) { setYear(y => y + 1); setMonth(0) }
    else setMonth(m => m + 1)
  }
  const goToday = () => {
    setYear(now.getFullYear())
    setMonth(now.getMonth())
    setSelectedDay(todayStr)
  }

  const visibleRoutines = routines.filter(r => r.loggable !== false)

  // Detail panel data
  const detailRoutines = selectedDay
    ? [...(entriesByDate[selectedDay] || [])].map(id => routineMap[id]).filter(Boolean)
    : []
  const detailTasks = selectedDay ? (tasksByDate[selectedDay] || []) : []
  const detailGoals = selectedDay ? (goalsByDate[selectedDay] || []) : []

  return (
    <div style={{ padding: '24px 24px 48px', maxWidth: 960, margin: '0 auto' }}>

      {/* Page header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: 'var(--text)', letterSpacing: '-0.02em', margin: 0 }}>
            📅 Calendar
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Activity, deadlines, and milestones at a glance
          </p>
        </div>

        {/* Month nav */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn btn-ghost" onClick={prevMonth} style={{ padding: '6px 10px', fontSize: 18, lineHeight: 1 }}>‹</button>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', minWidth: 160, textAlign: 'center', letterSpacing: '-0.01em' }}>
            {MONTH_NAMES[month]} {year}
          </div>
          <button className="btn btn-ghost" onClick={nextMonth} style={{ padding: '6px 10px', fontSize: 18, lineHeight: 1 }}>›</button>
          <button className="btn btn-ghost" style={{ fontSize: 12, marginLeft: 4 }} onClick={goToday}>Today</button>
        </div>
      </div>

      {/* Calendar card */}
      <div className="card" style={{ padding: '16px 12px' }}>

        {/* Day-of-week headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3, marginBottom: 6 }}>
          {DAY_LABELS.map(d => (
            <div key={d} style={{
              textAlign: 'center', fontSize: 11, fontWeight: 700,
              color: 'var(--text-muted)', paddingBottom: 4,
              textTransform: 'uppercase', letterSpacing: '0.06em',
            }}>
              {d}
            </div>
          ))}
        </div>

        {/* Day grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
          {cells.map((dateStr, i) => {
            if (!dateStr) return <div key={`pad-${i}`} style={{ minHeight: 70 }} />

            const isToday = dateStr === todayStr
            const isFuture = dateStr > todayStr
            const isSelected = dateStr === selectedDay
            const routineIds = entriesByDate[dateStr] || new Set()
            const hasTasks = !!(tasksByDate[dateStr]?.length)
            const hasGoals = !!(goalsByDate[dateStr]?.length)
            const dayNum = parseInt(dateStr.slice(8))

            // Up to 5 routine dots, show overflow count
            const loggedRoutines = [...routineIds]
              .map(id => routineMap[id])
              .filter(r => r?.loggable !== false)
            const visibleDots = loggedRoutines.slice(0, 5)
            const overflow = loggedRoutines.length - visibleDots.length

            return (
              <div
                key={dateStr}
                onClick={() => setSelectedDay(isSelected ? null : dateStr)}
                style={{
                  minHeight: 40,
                  borderRadius: 6,
                  padding: '3px 3px 3px',
                  cursor: 'pointer',
                  border: isSelected
                    ? '1.5px solid var(--purple)'
                    : isToday
                      ? '1px solid rgba(99,102,241,0.5)'
                      : '1px solid transparent',
                  background: isSelected
                    ? 'rgba(99,102,241,0.13)'
                    : isToday
                      ? 'rgba(99,102,241,0.06)'
                      : 'rgba(255,255,255,0.015)',
                  opacity: isFuture ? 0.4 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  transition: 'background 0.12s, border 0.12s',
                }}
              >
                {/* Day number */}
                <div style={{
                  fontSize: 10, fontWeight: isToday ? 900 : 500,
                  color: isToday ? 'var(--purple)' : 'var(--text-secondary)',
                  textAlign: 'right', lineHeight: 1,
                }}>
                  {dayNum}
                </div>

                {/* Routine dots */}
                {visibleDots.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 1, marginTop: 1 }}>
                    {visibleDots.map(r => (
                      <div
                        key={r.id}
                        title={r.name}
                        style={{
                          width: 5, height: 5, borderRadius: '50%',
                          background: r.color || 'var(--purple)',
                          flexShrink: 0,
                        }}
                      />
                    ))}
                    {overflow > 0 && (
                      <div style={{ fontSize: 7, color: 'var(--text-muted)', lineHeight: '5px' }}>+{overflow}</div>
                    )}
                  </div>
                )}

                {/* Deadline indicators — pinned to bottom */}
                {(hasTasks || hasGoals) && (
                  <div style={{ display: 'flex', gap: 2, marginTop: 'auto' }}>
                    {hasTasks && (
                      <div
                        title={`${tasksByDate[dateStr].length} task${tasksByDate[dateStr].length > 1 ? 's' : ''} due`}
                        style={{ flex: 1, height: 2, borderRadius: 99, background: '#ef4444' }}
                      />
                    )}
                    {hasGoals && (
                      <div
                        title={`${goalsByDate[dateStr].length} goal${goalsByDate[dateStr].length > 1 ? 's' : ''} due`}
                        style={{ flex: 1, height: 3, borderRadius: 99, background: '#f59e0b' }}
                      />
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14, alignItems: 'center' }}>
        {visibleRoutines.slice(0, 10).map(r => (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: r.color || 'var(--purple)', flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.icon} {r.name}</span>
          </div>
        ))}
        {visibleRoutines.length > 10 && (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>+{visibleRoutines.length - 10} more</span>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div style={{ width: 20, height: 3, borderRadius: 99, background: '#ef4444' }} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Task deadline</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div style={{ width: 20, height: 3, borderRadius: 99, background: '#f59e0b' }} />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Goal deadline</span>
        </div>
      </div>

      {/* Day detail panel */}
      {selectedDay && (
        <div className="card" style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', margin: 0 }}>
                {formatDate(selectedDay)}
              </h3>
              {selectedDay === todayStr && (
                <span className="badge badge-purple" style={{ fontSize: 10 }}>Today</span>
              )}
              {selectedDay > todayStr && (
                <span className="badge badge-gray" style={{ fontSize: 10 }}>Future</span>
              )}
            </div>
            <button className="btn-icon" style={{ fontSize: 16, color: 'var(--text-muted)' }}
              onClick={() => setSelectedDay(null)}>×</button>
          </div>

          {detailRoutines.length === 0 && detailTasks.length === 0 && detailGoals.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
              {selectedDay > todayStr ? 'Nothing scheduled for this day.' : 'Nothing logged or due on this day.'}
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

              {detailRoutines.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                    Logged ({detailRoutines.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {detailRoutines.map(r => (
                      <div key={r.id} style={{
                        display: 'flex', alignItems: 'center', gap: 7,
                        background: `${r.color || '#6366f1'}12`,
                        border: `1px solid ${r.color || '#6366f1'}2a`,
                        borderRadius: 10, padding: '6px 12px',
                      }}>
                        <span style={{ fontSize: 16 }}>{r.icon}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{r.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailTasks.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                    Tasks due ({detailTasks.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {detailTasks.map(t => (
                      <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                        <span style={{
                          fontSize: 10, color: '#fff',
                          background: t.status === 'done' ? '#22c55e' : '#ef4444',
                          borderRadius: 4, padding: '2px 6px', fontWeight: 700, flexShrink: 0,
                        }}>
                          {t.status === 'done' ? 'DONE' : 'PENDING'}
                        </span>
                        <span style={{
                          color: 'var(--text)',
                          textDecoration: t.status === 'done' ? 'line-through' : 'none',
                          flex: 1,
                        }}>
                          {t.name}
                        </span>
                        {t.weight != null && (
                          <span className="badge badge-gray" style={{ fontSize: 10 }}>w{t.weight}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailGoals.length > 0 && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                    Goals due ({detailGoals.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {detailGoals.map(g => (
                      <div key={g.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                        <span style={{ fontSize: 16, flexShrink: 0 }}>
                          {g.status === 'achieved' ? '🏆' : '🎯'}
                        </span>
                        <span style={{ color: 'var(--text)', flex: 1 }}>{g.name}</span>
                        <span className={`badge ${g.status === 'achieved' ? 'badge-green' : 'badge-yellow'}`} style={{ fontSize: 10 }}>
                          {g.status === 'achieved' ? 'Achieved' : 'Active'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
