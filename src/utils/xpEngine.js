import levelsConfig from '../config/levels.json'
import db from '../db/db'
import { today } from './dateUtils'

export function calcLevel(totalXp) {
  const levels = [...levelsConfig.levels].reverse()
  for (const l of levels) {
    if (totalXp >= l.xpRequired) return l
  }
  return levelsConfig.levels[0]
}

export function calcXpToNextLevel(totalXp) {
  const levels = levelsConfig.levels
  for (let i = 0; i < levels.length - 1; i++) {
    if (totalXp >= levels[i].xpRequired && totalXp < levels[i + 1].xpRequired) {
      const cur = levels[i]
      const next = levels[i + 1]
      return {
        current: cur,
        next,
        progress: totalXp - cur.xpRequired,
        needed: next.xpRequired - cur.xpRequired,
        pct: Math.round(((totalXp - cur.xpRequired) / (next.xpRequired - cur.xpRequired)) * 100),
      }
    }
  }
  const last = levels[levels.length - 1]
  return { current: last, next: null, progress: 0, needed: 0, pct: 100 }
}

export async function awardXp(xp, coins) {
  const player = await db.playerProfile.get('player')
  if (!player) return

  const newXp    = (player.xp    || 0) + xp
  const newCoins = (player.coins || 0) + coins
  const levelInfo = calcLevel(newXp)

  const todayStr = today()
  let streak = player.globalStreak || 0
  if (player.lastEntryDate) {
    const prev = new Date(player.lastEntryDate)
    const cur  = new Date(todayStr)
    const diff = Math.round((cur - prev) / 86400000)
    if (diff === 1) streak += 1
    else if (diff === 0) { /* same day, keep streak */ }
    else streak = 1
  } else {
    streak = 1
  }

  await db.playerProfile.update('player', {
    xp: newXp,
    coins: newCoins,
    level: levelInfo.level,
    rank: levelInfo.rank,
    globalStreak: streak,
    lastEntryDate: todayStr,
  })

  return { xp: newXp, coins: newCoins, levelInfo, streak }
}

export async function deductXp(xp, coins) {
  const player = await db.playerProfile.get('player')
  if (!player) return
  const newXp    = Math.max(0, (player.xp    || 0) - xp)
  const newCoins = Math.max(0, (player.coins || 0) - coins)
  const levelInfo = calcLevel(newXp)
  await db.playerProfile.update('player', {
    xp: newXp,
    coins: newCoins,
    level: levelInfo.level,
    rank: levelInfo.rank,
  })
}

export async function recalcGlobalStreak() {
  const player = await db.playerProfile.get('player')
  if (!player) return
  const [allEntries, allRoutines] = await Promise.all([
    db.entries.orderBy('date').toArray(),
    db.routines.toArray(),
  ])
  const logExcluded = new Set(allRoutines.filter(r => r.visibility?.log === false).map(r => r.id))
  const eligible = allEntries.filter(e => !logExcluded.has(e.routineId))
  if (!eligible.length) {
    await db.playerProfile.update('player', { globalStreak: 0, lastEntryDate: null })
    return
  }
  const dates = [...new Set(eligible.map(e => e.date))].sort().reverse()
  const lastDate = dates[0]
  let streak = 1
  for (let i = 1; i < dates.length; i++) {
    const diff = Math.round(
      (new Date(dates[i - 1]) - new Date(dates[i])) / 86400000
    )
    if (diff === 1) streak++
    else break
  }
  await db.playerProfile.update('player', { globalStreak: streak, lastEntryDate: lastDate })
}

export const { rewards } = levelsConfig
