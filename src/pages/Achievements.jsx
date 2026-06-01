import { useState } from 'react'
import { useAchievements } from '../hooks/useAchievements'
import { usePlayer } from '../hooks/usePlayer'
import { useRoutines } from '../hooks/useRoutine'
import achievementsConfig from '../config/achievements.json'

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']

function AchievementCard({ ach, isUnlocked }) {
  const { rarityConfig } = achievementsConfig
  const rarity = rarityConfig[ach.rarity] || rarityConfig.common
  return (
    <div className={`achievement-card ${isUnlocked ? 'unlocked' : ''}`}
      style={{ opacity: isUnlocked ? 1 : 0.55 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
          background: isUnlocked ? `${rarity.color}22` : 'rgba(255,255,255,0.05)',
          border: `1px solid ${isUnlocked ? rarity.color + '44' : 'var(--border)'}`,
          flexShrink: 0,
        }}>
          {isUnlocked ? '🏆' : '🔒'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {ach.name}
            </span>
            <span className={`badge badge-${ach.rarity === 'legendary' ? 'yellow' : ach.rarity === 'epic' ? 'purple' : ach.rarity === 'rare' ? 'blue' : ach.rarity === 'uncommon' ? 'green' : 'gray'}`}
              style={{ fontSize: 9, flexShrink: 0 }}>
              {ach.rarity}
            </span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, lineHeight: '1.4' }}>
            {ach.description}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {isUnlocked ? (
              <span style={{ fontSize: 11, color: 'var(--green)', fontWeight: 600 }}>
                ✓ Unlocked {ach.unlockedAt ? new Date(ach.unlockedAt).toLocaleDateString() : ''}
              </span>
            ) : (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Locked</span>
            )}
            <span style={{ fontSize: 11, color: 'var(--yellow)', fontWeight: 600 }}>
              +{rarity.xpBonus} XP
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Achievements() {
  const achievements = useAchievements()
  const player = usePlayer()
  const routines = useRoutines()
  const [filter, setFilter] = useState({ rarity: '', routine: '', status: '' })

  const unlocked = new Set(player?.unlockedAchievements || [])

  if (!routines.length) {
    return (
      <div style={{ padding: '48px 24px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="empty-state">
          <span className="icon">🏆</span>
          <h3>No Achievements Yet</h3>
          <p>Create a routine to unlock achievements automatically.</p>
        </div>
      </div>
    )
  }

  const filtered = achievements.filter(a => {
    if (filter.rarity && a.rarity !== filter.rarity) return false
    if (filter.routine && a.routineId !== filter.routine) return false
    if (filter.status === 'unlocked' && !unlocked.has(a.id)) return false
    if (filter.status === 'locked' && unlocked.has(a.id)) return false
    return true
  })

  const sorted = [...filtered].sort((a, b) => {
    const au = unlocked.has(a.id), bu = unlocked.has(b.id)
    if (au !== bu) return bu ? 1 : -1
    const ri = RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)
    return ri
  })

  const unlockedCount = achievements.filter(a => unlocked.has(a.id)).length

  return (
    <div style={{ padding: '24px 24px 48px' }}>
      {/* header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 900, color: 'var(--text)', marginBottom: 8, letterSpacing: '-0.02em' }}>
          🏆 Hall of Achievements
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          {unlockedCount} / {achievements.length} unlocked
        </p>
        {/* overall progress */}
        <div style={{ marginTop: 12, maxWidth: 400 }}>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${achievements.length ? (unlockedCount/achievements.length)*100 : 0}%`, background: 'var(--yellow)' }} />
          </div>
        </div>
      </div>

      {/* filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        <select className="input" style={{ width: 150 }} value={filter.status} onChange={e => setFilter(f => ({...f, status: e.target.value}))}>
          <option value="">All Status</option>
          <option value="unlocked">Unlocked</option>
          <option value="locked">Locked</option>
        </select>
        <select className="input" style={{ width: 150 }} value={filter.rarity} onChange={e => setFilter(f => ({...f, rarity: e.target.value}))}>
          <option value="">All Rarities</option>
          {RARITIES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase()+r.slice(1)}</option>)}
        </select>
        <select className="input" style={{ width: 200 }} value={filter.routine} onChange={e => setFilter(f => ({...f, routine: e.target.value}))}>
          <option value="">All Routines</option>
          {routines.map(r => <option key={r.id} value={r.id}>{r.icon} {r.name}</option>)}
        </select>
        {(filter.status || filter.rarity || filter.routine) && (
          <button className="btn btn-ghost" onClick={() => setFilter({rarity:'',routine:'',status:''})}>Clear filters</button>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="empty-state">
          <span className="icon">🔍</span>
          <h3>No achievements match this filter</h3>
          <button className="btn btn-ghost" onClick={() => setFilter({rarity:'',routine:'',status:''})}>Clear filters</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
          {sorted.map(ach => (
            <AchievementCard key={ach.id} ach={ach} isUnlocked={unlocked.has(ach.id)} />
          ))}
        </div>
      )}
    </div>
  )
}
