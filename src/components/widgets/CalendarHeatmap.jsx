import { useMemo, useState } from 'react'
import { useEntries } from '../../hooks/useEntries'
import { getDaysInMonth, getFirstDayOfMonth } from '../../utils/dateUtils'

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

export default function CalendarHeatmap({ config, routineColor }) {
  const { routineId, color } = config || {}
  const tileColor = color || routineColor || '#10b981'

  const now = new Date()
  const [year, setYear]   = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  const entries = useEntries(routineId, 'all')

  const loggedDates = useMemo(() => {
    const set = new Set()
    for (const e of entries) {
      const d = new Date(e.date)
      if (d.getFullYear() === year && d.getMonth() === month) {
        set.add(e.date)
      }
    }
    return set
  }, [entries, year, month])

  const daysInMonth = getDaysInMonth(year, month)
  // getFirstDayOfMonth returns 0=Sun..6=Sat, convert to 0=Mon..6=Sun
  const rawFirst = getFirstDayOfMonth(year, month)
  const firstDay = (rawFirst + 6) % 7

  const prev = () => { if (month === 0) { setMonth(11); setYear(y => y-1) } else setMonth(m => m-1) }
  const next = () => { if (month === 11) { setMonth(0); setYear(y => y+1) } else setMonth(m => m+1) }

  const todayStr = new Date().toISOString().split('T')[0]

  return (
    <div style={{ width: '100%', maxWidth: 760, margin: '0 auto' }}>
      {/* month nav */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em' }}>
          {MONTHS[month]} {year}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-icon" style={{ fontSize: 12, padding: '6px 10px' }} onClick={prev}>←</button>
          <button className="btn-icon" style={{ fontSize: 12, padding: '6px 10px' }} onClick={next}>→</button>
        </div>
      </div>

      {/* day headers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginBottom: 8 }}>
        {DAYS.map(d => (
          <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
            {d}
          </div>
        ))}
      </div>

      {/* cells */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {Array.from({ length: firstDay }).map((_, i) => <div key={`pad-${i}`} />)}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1
          const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
          const logged = loggedDates.has(dateStr)
          const isToday = dateStr === todayStr
          const isFuture = dateStr > todayStr

          return (
            <div
              key={day}
              title={dateStr}
              style={{
                minHeight: 72,
                borderRadius: 12,
                background: logged
                  ? `${tileColor}14`
                  : isFuture
                    ? 'rgba(255,255,255,0.03)'
                    : 'rgba(255,255,255,0.06)',
                border: isToday
                  ? `1px solid ${tileColor}`
                  : logged
                    ? `1px solid ${tileColor}33`
                    : '1px solid rgba(255,255,255,0.08)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '8px 10px',
                cursor: 'default',
                transition: 'transform 0.1s',
                boxShadow: logged ? `0 0 12px ${tileColor}22` : 'none',
              }}
              className="heatmap-cell"
            >
              <span style={{
                fontSize: 11,
                fontWeight: isToday ? 700 : 500,
                color: logged ? '#fff' : isFuture ? 'var(--text-muted)' : 'var(--text)',
                opacity: isFuture ? 0.35 : 1,
              }}>
                {day}
              </span>
            </div>
          )
        })}
      </div>

      {loggedDates.size === 0 && (
        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 12 }}>
          Nothing logged this month
        </p>
      )}
    </div>
  )
}
