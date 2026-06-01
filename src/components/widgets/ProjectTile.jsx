import { useTodayTasks, completeTask } from '../../hooks/useProjects'
import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db/db'
import { awardXp, rewards } from '../../utils/xpEngine'
import { Link } from 'react-router-dom'

export default function ProjectTile({ routine }) {
  const tasks = useTodayTasks(routine.id)
  const allTasks = useLiveQuery(
    () => db.projectTasks.where('routineId').equals(routine.id).toArray(),
    [routine.id]
  ) || []

  const doneTasks = allTasks.filter(t => t.status === 'done').length
  const totalTasks = allTasks.length
  const color = routine.color || '#8b5cf6'

  const handleComplete = async (taskId) => {
    await completeTask(taskId)
    await awardXp(rewards.xpPerEntry, rewards.coinsPerEntry)
  }

  const availableTasks = tasks.filter(t => t.status !== 'done')
  const allDoneToday = tasks.length > 0 && availableTasks.length === 0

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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 22 }}>{routine.icon || '📋'}</span>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>{routine.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>Project</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {doneTasks}/{totalTasks}
            </span>
            {routine.hasDedicatedPage && (
              <Link to={`/routine/${routine.id}`} style={{ textDecoration: 'none' }}>
                <button className="btn-icon" style={{ fontSize: 12 }}>↗</button>
              </Link>
            )}
          </div>
        </div>

        {/* progress */}
        {totalTasks > 0 && (
          <div style={{ marginBottom: 14 }}>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${(doneTasks/totalTasks)*100}%`, background: color }} />
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              {Math.round((doneTasks/totalTasks)*100)}% complete
            </div>
          </div>
        )}

        {allDoneToday ? (
          <div style={{ textAlign: 'center', padding: '12px 0', color: color, fontWeight: 700, fontSize: 14 }}>
            ✓ All done for today!
          </div>
        ) : tasks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '12px 0', color: 'var(--text-muted)', fontSize: 13 }}>
            No tasks due today
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {tasks.filter(t => t.status !== 'done').map(task => (
              <label key={task.id} style={{
                display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer',
                background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: '10px 12px',
                border: '1px solid var(--border)',
              }}>
                <input
                  type="checkbox"
                  style={{ width: 16, height: 16, accentColor: color, cursor: 'pointer' }}
                  onChange={() => handleComplete(task.id)}
                />
                <span style={{ fontSize: 14, color: 'var(--text)' }}>{task.title}</span>
                {task.xpReward && (
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
                    +{task.xpReward} XP
                  </span>
                )}
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
