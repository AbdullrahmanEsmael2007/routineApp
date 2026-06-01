import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRoutines, saveRoutine } from '../hooks/useRoutine'
import { usePlayer } from '../hooks/usePlayer'
import { calcXpToNextLevel } from '../utils/xpEngine'
import RoutineTile from '../components/widgets/RoutineTile'
import ProjectTile from '../components/widgets/ProjectTile'
import ContainerTile from '../components/widgets/ContainerTile'
import Modal from '../components/ui/Modal'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTasks, completeTask, uncompleteTask } from '../hooks/useTasks'
import db from '../db/db'

function AchievementToast({ achievements, onClose }) {
  if (!achievements.length) return null
  return (
    <div className="toast" style={{ maxWidth: 320 }}>
      {achievements.map(a => (
        <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: achievements.length > 1 ? 10 : 0 }}>
          <span style={{ fontSize: 24 }}>🏆</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--yellow)' }}>Achievement Unlocked!</div>
            <div style={{ fontSize: 13, color: 'var(--text)' }}>{a.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.description}</div>
          </div>
          <button className="btn-icon" onClick={onClose} style={{ marginLeft: 'auto', fontSize: 16 }}>×</button>
        </div>
      ))}
    </div>
  )
}

function DashboardTasksWidget() {
  const tasks = useTasks()
  const pending = tasks.filter(t => t.status === 'pending')
  const visible = pending.slice(0, 5)
  const overflow = pending.length - visible.length

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.01em', margin: 0 }}>
          ✅ Tasks
          {pending.length > 0 && (
            <span style={{
              marginLeft: 8, fontSize: 11, fontWeight: 800,
              background: '#ef4444', color: '#fff',
              borderRadius: 99, padding: '2px 7px',
            }}>{pending.length}</span>
          )}
        </h2>
        <Link to="/tasks" style={{ textDecoration: 'none' }}>
          <button className="btn btn-ghost" style={{ fontSize: 12 }}>View all →</button>
        </Link>
      </div>

      {pending.length === 0 ? (
        <div style={{ padding: '14px 16px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
          🎉 All caught up!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {visible.map(task => {
            const subtasks = task.subtasks || []
            const subDone = subtasks.filter(s => s.status === 'done').length
            return (
              <div key={task.id} style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 14px',
                background: 'var(--card)', border: '1px solid var(--border)',
                borderRadius: 8,
              }}>
                <button
                  onClick={() => completeTask(task.id)}
                  style={{
                    flexShrink: 0, width: 18, height: 18, borderRadius: 5,
                    border: '2px solid rgba(255,255,255,0.2)', background: 'transparent',
                    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    padding: 0, transition: 'all 0.15s',
                  }}
                  title="Mark done"
                />
                <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                  {task.name}
                </span>
                {subtasks.length > 0 && (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                    {subDone}/{subtasks.length}
                  </span>
                )}
              </div>
            )
          })}
          {overflow > 0 && (
            <Link to="/tasks" style={{ textDecoration: 'none' }}>
              <div style={{ padding: '8px 14px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }}>
                +{overflow} more pending task{overflow !== 1 ? 's' : ''} →
              </div>
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

function DashboardCustomizer({ allRoutines, showTasks, onClose }) {
  const topLevel = [...allRoutines.filter(r => !r.parentId)]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const reassignOrders = async (sorted) => {
    for (let i = 0; i < sorted.length; i++) {
      if (sorted[i].order !== i) {
        await saveRoutine({ ...sorted[i], order: i })
      }
    }
  }

  const toggleDashboard = async (r) => {
    const next = r.visibility?.dashboard !== false ? false : true
    await saveRoutine({ ...r, visibility: { ...r.visibility, dashboard: next } })
  }

  const move = async (r, direction) => {
    const sorted = [...topLevel]
    const idx = sorted.findIndex(x => x.id === r.id)
    const newIdx = idx + direction
    if (newIdx < 0 || newIdx >= sorted.length) return
    ;[sorted[idx], sorted[newIdx]] = [sorted[newIdx], sorted[idx]]
    await reassignOrders(sorted)
  }

  const toggleShowTasks = async () => {
    await db.pages.update('dashboard', { showTasks: !showTasks })
  }

  return (
    <Modal title="Customize Dashboard" onClose={onClose}>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
        Reorder routine tiles or hide/show them on the dashboard. Hidden routines still track data.
      </p>

      {/* Tasks panel toggle */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 14px', marginBottom: 12,
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${showTasks ? 'rgba(99,102,241,0.35)' : 'rgba(255,255,255,0.06)'}`,
        borderRadius: 8,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 18 }}>✅</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>Tasks Panel</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Show pending tasks on the dashboard</div>
          </div>
        </div>
        <button
          className={`btn ${showTasks ? 'btn-ghost' : 'btn-green'}`}
          style={{ fontSize: 11, padding: '4px 10px' }}
          onClick={toggleShowTasks}
        >
          {showTasks ? 'Hide' : 'Show'}
        </button>
      </div>

      <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
        Routine tiles
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {topLevel.map((r, idx) => {
          const visible = r.visibility?.dashboard !== false
          return (
            <div key={r.id} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 14px',
              background: 'rgba(255,255,255,0.03)',
              border: `1px solid ${visible ? 'var(--border)' : 'rgba(255,255,255,0.06)'}`,
              borderRadius: 8,
              opacity: visible ? 1 : 0.5,
            }}>
              <div style={{ width: 4, height: 32, background: r.color || '#8b5cf6', borderRadius: 2, flexShrink: 0 }} />
              <span style={{ fontSize: 18 }}>{r.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{r.name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.type}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button className="btn-icon" onClick={() => move(r, -1)} disabled={idx === 0} style={{ opacity: idx === 0 ? 0.3 : 1, fontSize: 13 }} title="Move up">↑</button>
                <button className="btn-icon" onClick={() => move(r, 1)} disabled={idx === topLevel.length - 1} style={{ opacity: idx === topLevel.length - 1 ? 0.3 : 1, fontSize: 13 }} title="Move down">↓</button>
                <button className={`btn ${visible ? 'btn-ghost' : 'btn-green'}`} style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => toggleDashboard(r)}>
                  {visible ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

export default function Dashboard() {
  const allRoutines = useRoutines()
  const routines = allRoutines
    .filter(r => !r.parentId && r.visibility?.dashboard !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const player = usePlayer()
  const dashboardPage = useLiveQuery(() => db.pages.get('dashboard'), [])
  const showTasks = !!dashboardPage?.showTasks
  const [newAchievements, setNewAchievements] = useState([])
  const [showCustomizer, setShowCustomizer] = useState(false)

  const xpInfo = player ? calcXpToNextLevel(player.xp || 0) : null

  const handleAchievements = (unlocked) => {
    setNewAchievements(unlocked)
    setTimeout(() => setNewAchievements([]), 5000)
  }

  if (!routines.length && !allRoutines.filter(r => !r.parentId).length) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 20 }}>
        <div style={{ fontSize: 64 }}>🎯</div>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text)', textAlign: 'center' }}>
          Welcome to Life Tracker
        </h2>
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', maxWidth: 400 }}>
          Create your first routine to start tracking your progress, earning XP, and unlocking achievements.
        </p>
        <Link to="/settings">
          <button className="btn btn-green" style={{ fontSize: 15, padding: '12px 24px' }}>
            Create First Routine →
          </button>
        </Link>
      </div>
    )
  }

  return (
    <div style={{ padding: '24px 24px 48px' }}>
      {/* stats bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 28 }}>
        <div className="stat-gold">
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.7)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total XP</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--yellow)', marginTop: 4 }}>
            {(player?.xp || 0).toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.6)' }}>Level {player?.level || 1} · {player?.rank || 'Novice'}</div>
        </div>

        <div className="stat-gold">
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.7)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Coins</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--yellow)', marginTop: 4 }}>
            🪙 {(player?.coins || 0).toLocaleString()}
          </div>
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.6)' }}>Total earned</div>
        </div>

        <div className="stat-gold">
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.7)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Streak</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--yellow)', marginTop: 4 }}>
            🔥 {player?.globalStreak || 0}
          </div>
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.6)' }}>Days in a row</div>
        </div>

        <div className="stat-gold" style={{ position: 'relative' }}>
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.7)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Routines</div>
          <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--yellow)', marginTop: 4 }}>
            {routines.length}
          </div>
          <div style={{ fontSize: 12, color: 'rgba(245,158,11,0.6)' }}>Active</div>
        </div>
      </div>

      {/* XP progress */}
      {xpInfo && xpInfo.next && (
        <div style={{ marginBottom: 28, padding: '16px 20px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
              Ready {player?.rank}
            </span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {xpInfo.progress.toLocaleString()} / {xpInfo.needed.toLocaleString()} XP to Level {xpInfo.next.level}
            </span>
          </div>
          <div className="xp-track">
            <div className="xp-fill" style={{ width: `${xpInfo.pct}%` }} />
          </div>
        </div>
      )}

      {/* tasks panel */}
      {showTasks && <DashboardTasksWidget />}

      {/* routine tiles */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.01em' }}>
            Today's Routines
          </h2>
          <button className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => setShowCustomizer(true)}>
            ⚙ Customize
          </button>
        </div>

        {routines.length === 0 ? (
          <div className="empty-state">
            <span className="icon">👁</span>
            <h3>All routines hidden</h3>
            <p>Click "Customize" to show routines on the dashboard.</p>
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: 16,
          }}>
            {routines.map(r => {
              if (r.loggable === false) return <ContainerTile key={r.id} routine={r} />
              if (r.type === 'project') return <ProjectTile key={r.id} routine={r} />
              return <RoutineTile key={r.id} routine={r} onAchievements={handleAchievements} />
            })}
          </div>
        )}
      </div>

      {/* achievement toast */}
      {newAchievements.length > 0 && (
        <AchievementToast achievements={newAchievements} onClose={() => setNewAchievements([])} />
      )}

      {showCustomizer && (
        <DashboardCustomizer allRoutines={allRoutines} showTasks={showTasks} onClose={() => setShowCustomizer(false)} />
      )}
    </div>
  )
}
