import { NavLink } from 'react-router-dom'
import { usePlayer } from '../../hooks/usePlayer'
import { calcXpToNextLevel } from '../../utils/xpEngine'
import { getGreeting, formatDate, today } from '../../utils/dateUtils'
import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db/db'

function getLevelClass(level) {
  if (level >= 10) return 'level-border level-legendary'
  if (level >= 9)  return 'level-border level-red-glow'
  if (level >= 8)  return 'level-border level-carbon'
  if (level >= 7)  return 'level-border level-dark-gold'
  if (level >= 6)  return 'level-border level-gold'
  if (level >= 5)  return 'level-border level-silver'
  if (level >= 4)  return 'level-border level-bronze'
  return ''
}

export default function GlobalHeader() {
  const player = usePlayer()
  const xpInfo = player ? calcXpToNextLevel(player.xp || 0) : null
  const levelClass = getLevelClass(player?.level || 1)
  const pendingTasks = useLiveQuery(() => db.tasks.where('status').equals('pending').count(), []) || 0

  return (
    <header style={{
      background: 'rgba(7, 7, 9, 0.75)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      borderBottom: '1px solid var(--border)',
      padding: '0 24px',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      display: 'flex',
      flexDirection: 'column',
      gap: 0,
      animation: 'fadeInDown 0.35s ease',
    }}>
      {/* top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0 8px' }}>
        {/* left: greeting + date */}
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.02em' }}>
            {getGreeting()}, <span style={{ color: 'var(--purple)' }}>ready to grind?</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            {formatDate(today())}
          </div>
        </div>

        {/* right: stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* coins */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 18 }}>🪙</span>
            <span style={{ fontWeight: 700, color: 'var(--yellow)', fontSize: 15 }}>
              {(player?.coins || 0).toLocaleString()}
            </span>
          </div>
          {/* streak */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 18, ...(player?.globalStreak >= 3 ? { animation: 'streakPulse 2s ease-in-out infinite' } : {}) }}>🔥</span>
            <span style={{ fontWeight: 700, color: '#f97316', fontSize: 15 }}>
              {player?.globalStreak || 0}
            </span>
          </div>
          {/* level + rank */}
          <div className={levelClass} style={{
            background: 'var(--purple-dim)',
            border: '1px solid rgba(99,102,241,0.3)',
            borderRadius: 8,
            padding: '4px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>LVL</span>
            <span style={{ fontSize: 18, fontWeight: 900, color: 'var(--purple)', lineHeight: 1 }}>
              {player?.level || 1}
            </span>
            <span style={{ fontSize: 12, color: 'var(--purple)', fontWeight: 600 }}>
              {player?.rank || 'Novice'}
            </span>
          </div>
        </div>
      </div>

      {/* XP bar + nav row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 10 }}>
        {/* nav links */}
        <nav style={{ display: 'flex', gap: 4, marginRight: 'auto' }}>
          {[
            { to: '/', label: '⚡ Dashboard' },
            { to: '/log', label: '📝 Log' },
            { to: '/achievements', label: '🏆 Achievements' },
            { to: '/goals', label: '🎯 Goals' },
            { to: '/tasks', label: '✅ Tasks', badge: pendingTasks || null },
            { to: '/compare', label: '📊 Compare' },
            { to: '/settings', label: '⚙️ Settings' },
            { to: '/streaks', label: '🔥 Streaks' },
            { to: '/calendar', label: '📅 Calendar' },
            { to: '/ai', label: '🤖 AI' },
          ].map(({ to, label, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              style={{ padding: '6px 12px', fontSize: 13, width: 'auto', position: 'relative' }}
            >
              {label}
              {badge != null && (
                <span style={{
                  position: 'absolute', top: 1, right: 2,
                  background: '#ef4444',
                  color: '#fff',
                  borderRadius: 99,
                  fontSize: 9,
                  fontWeight: 800,
                  lineHeight: 1,
                  padding: '2px 5px',
                  minWidth: 15,
                  textAlign: 'center',
                  pointerEvents: 'none',
                }}>
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* XP progress */}
        {xpInfo && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 220 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', fontWeight: 600 }}>
              {(player?.xp || 0).toLocaleString()} XP
            </span>
            <div style={{ flex: 1 }}>
              <div className="xp-track">
                <div className="xp-fill" style={{ width: `${xpInfo.pct}%` }} />
              </div>
            </div>
            {xpInfo.next && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', fontWeight: 600 }}>
                {xpInfo.next.xpRequired.toLocaleString()}
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
