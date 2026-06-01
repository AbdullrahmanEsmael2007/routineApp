import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import db from '../../db/db'
import { today } from '../../utils/dateUtils'

function SubRoutineStatus({ child, todayStr, color }) {
  const entry = useLiveQuery(
    () => db.entries.where('[routineId+date]').equals([child.id, todayStr]).first(),
    [child.id, todayStr]
  )
  const logged = !!entry
  return (
    <span style={{
      fontSize: 11,
      color: logged ? color : 'var(--text-muted)',
      fontWeight: logged ? 700 : 400,
      display: 'flex', alignItems: 'center', gap: 3,
    }}>
      {logged ? '✓' : '○'} {child.icon} {child.name}
    </span>
  )
}

export default function ContainerTile({ routine }) {
  const todayStr = today()

  const data = useLiveQuery(async () => {
    const children = await db.routines.where('parentId').equals(routine.id).toArray()
    const loggable = children.filter(c => c.loggable !== false)
    const entries = await Promise.all(
      loggable.map(c => db.entries.where('[routineId+date]').equals([c.id, todayStr]).first())
    )
    return {
      children,
      loggable,
      loggedCount: entries.filter(Boolean).length,
    }
  }, [routine.id, todayStr])

  const children = data?.children || []
  const loggable = data?.loggable || []
  const loggedCount = data?.loggedCount ?? 0
  const totalLoggable = loggable.length
  const allDone = totalLoggable > 0 && loggedCount === totalLoggable
  const color = routine.color || '#8b5cf6'

  return (
    <div style={{
      background: 'var(--card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      overflow: 'hidden',
      position: 'relative',
    }}>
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
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                {children.length} sub-routine{children.length !== 1 ? 's' : ''}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="badge badge-gray" style={{ fontSize: 10 }}>container</span>
            {allDone && <span className="badge badge-green" style={{ fontSize: 10 }}>✓ ALL DONE</span>}
            {routine.hasDedicatedPage && (
              <Link to={`/routine/${routine.id}`} style={{ textDecoration: 'none' }}>
                <button className="btn-icon" title="Open page" style={{ fontSize: 12 }}>↗</button>
              </Link>
            )}
          </div>
        </div>

        {/* progress */}
        {totalLoggable > 0 ? (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Today's progress</span>
              <span style={{ fontSize: 12, fontWeight: 700, color }}>
                {loggedCount} / {totalLoggable}
              </span>
            </div>
            <div style={{ height: 6, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${(loggedCount / totalLoggable) * 100}%`,
                background: color,
                borderRadius: 99,
                transition: 'width 0.4s ease',
              }} />
            </div>
            {children.length > 0 && (
              <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                {children.map(c => (
                  <SubRoutineStatus key={c.id} child={c} todayStr={todayStr} color={color} />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '8px 0' }}>
            {children.length === 0
              ? 'No sub-routines yet. Add them via Settings.'
              : 'All sub-routines are containers.'}
          </div>
        )}
      </div>
    </div>
  )
}
