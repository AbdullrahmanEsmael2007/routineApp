import db from '../db/db'
import achievementsConfig from '../config/achievements.json'
import { rewards } from './xpEngine'
import { today } from './dateUtils'

function slugify(str) {
  return str.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
}

export async function generateAchievementsForRoutine(routine) {
  const { conditionTypes } = achievementsConfig
  const generated = []

  for (const ct of conditionTypes) {
    if (ct.appliesTo === 'global') continue

    if (ct.appliesTo === 'any_routine') {
      if (ct.instances) {
        for (const inst of ct.instances) {
          generated.push({
            id: `${routine.id}_${ct.id}_${slugify(inst.name)}`,
            routineId: routine.id,
            conditionType: ct.id,
            name: `${inst.name} — ${routine.name}`,
            description: `Log ${routine.name} between ${inst.from} and ${inst.to}`,
            rarity: inst.rarity || 'common',
            params: { routineId: routine.id, from: inst.from, to: inst.to },
            unlockedAt: null,
          })
        }
      } else if (ct.thresholds) {
        for (const threshold of ct.thresholds) {
          const rarity = threshold >= 100 ? 'rare' : threshold >= 30 ? 'uncommon' : 'common'
          generated.push({
            id: `${routine.id}_${ct.id}_${threshold}`,
            routineId: routine.id,
            conditionType: ct.id,
            name: `${ct.label} ×${threshold} — ${routine.name}`,
            description: ct.id === 'streak_days'
              ? `Log ${routine.name} ${threshold} days in a row`
              : `Log ${routine.name} ${threshold} times total`,
            rarity,
            params: { routineId: routine.id, threshold },
            unlockedAt: null,
          })
        }
      } else {
        generated.push({
          id: `${routine.id}_${ct.id}`,
          routineId: routine.id,
          conditionType: ct.id,
          name: `${ct.label} — ${routine.name}`,
          description: `Complete a full calendar month of ${routine.name}`,
          rarity: ct.rarity || 'common',
          params: { routineId: routine.id },
          unlockedAt: null,
        })
      }
    }

    if (ct.appliesTo === 'number_field') {
      const numFields = (routine.fields || []).filter(f =>
        ['int', 'float', 'slider', 'computed'].includes(f.type)
      )
      for (const field of numFields) {
        if (ct.id === 'field_value_pr') {
          generated.push({
            id: `${routine.id}_${field.id}_pr`,
            routineId: routine.id,
            conditionType: ct.id,
            name: `First PR — ${routine.name} / ${field.label}`,
            description: `Set a personal record in ${field.label}`,
            rarity: ct.rarity || 'uncommon',
            params: { routineId: routine.id, fieldId: field.id },
            unlockedAt: null,
          })
        } else if (ct.id === 'exact_round_number') {
          generated.push({
            id: `${routine.id}_${field.id}_round`,
            routineId: routine.id,
            conditionType: ct.id,
            name: `Round Number — ${field.label}`,
            description: `Log an exact round number in ${field.label}`,
            rarity: ct.rarity || 'uncommon',
            params: { routineId: routine.id, fieldId: field.id },
            unlockedAt: null,
          })
        }
      }
    }
  }

  // global multi-routine achievements
  for (const ct of conditionTypes) {
    if (ct.appliesTo !== 'global') continue
    for (const t of (ct.thresholds || [])) {
      const id = `global_${ct.id}_${t}`
      const exists = await db.generatedAchievements.get(id)
      if (!exists) {
        await db.generatedAchievements.put({
          id,
          routineId: null,
          conditionType: ct.id,
          name: `${t} Routines In A Day`,
          description: `Complete ${t} different routines on the same day`,
          rarity: t >= 4 ? 'epic' : t >= 3 ? 'rare' : 'uncommon',
          params: { count: t },
          unlockedAt: null,
        })
      }
    }
  }

  for (const ach of generated) {
    await db.generatedAchievements.put(ach)
  }
}

export async function runAchievementEngine(routineId, newEntry) {
  const player = await db.playerProfile.get('player')
  if (!player) return []

  // Skip if routine opted out of the engine via visibility.log
  const routine = await db.routines.get(routineId)
  if (routine && routine.visibility?.log === false) return []

  const achievements = await db.generatedAchievements
    .where('routineId').equals(routineId)
    .toArray()

  const globalAchs = await db.generatedAchievements
    .where('routineId').equals(null).toArray()

  const allToCheck = [...achievements, ...globalAchs]
  const newlyUnlocked = []

  for (const ach of allToCheck) {
    if (player.unlockedAchievements.includes(ach.id)) continue

    const unlocked = await checkCondition(ach, newEntry, player)
    if (unlocked) {
      newlyUnlocked.push(ach)
      const { rarityConfig } = achievementsConfig
      const bonus = rarityConfig[ach.rarity] || rarityConfig.common
      await db.playerProfile.update('player', {
        unlockedAchievements: [...player.unlockedAchievements, ach.id],
        xp: (player.xp || 0) + bonus.xpBonus,
        coins: (player.coins || 0) + bonus.coinBonus,
      })
      await db.generatedAchievements.update(ach.id, { unlockedAt: new Date().toISOString() })
      player.unlockedAchievements = [...player.unlockedAchievements, ach.id]
      player.xp = (player.xp || 0) + bonus.xpBonus
      player.coins = (player.coins || 0) + bonus.coinBonus
    }
  }

  return newlyUnlocked
}

async function checkCondition(ach, newEntry, player) {
  const p = ach.params

  switch (ach.conditionType) {
    case 'total_entries': {
      const count = await db.entries.where('routineId').equals(p.routineId).count()
      return count >= p.threshold
    }
    case 'streak_days': {
      const streak = await calcRoutineStreak(p.routineId)
      return streak >= p.threshold
    }
    case 'field_value_pr': {
      const pr = await db.personalRecords
        .where('[routineId+fieldId]').equals([p.routineId, p.fieldId]).first()
      return !!pr
    }
    case 'full_calendar_month': {
      const d = new Date(newEntry.date)
      const year = d.getFullYear()
      const month = d.getMonth()
      const daysInMonth = new Date(year, month + 1, 0).getDate()
      const entries = await db.entries.where('routineId').equals(p.routineId).toArray()
      const daysLogged = new Set(
        entries.filter(e => {
          const ed = new Date(e.date)
          return ed.getFullYear() === year && ed.getMonth() === month
        }).map(e => e.date)
      )
      return daysLogged.size >= daysInMonth
    }
    case 'multi_routine_same_day': {
      const date = newEntry.date
      const todayEntries = await db.entries.where('date').equals(date).toArray()
      const uniqueRoutines = new Set(todayEntries.map(e => e.routineId))
      return uniqueRoutines.size >= p.count
    }
    case 'entry_time_between': {
      const time = new Date(newEntry.createdAt)
      const h = time.getHours()
      const m = time.getMinutes()
      const [fh, fm] = p.from.split(':').map(Number)
      const [th, tm] = p.to.split(':').map(Number)
      const cur = h * 60 + m
      const from = fh * 60 + fm
      const to = th * 60 + tm
      return cur >= from && cur <= to
    }
    case 'exact_round_number': {
      const val = newEntry.values?.[p.fieldId]
      return typeof val === 'number' && val > 0 && val % 10 === 0
    }
    default:
      return false
  }
}

async function calcRoutineStreak(routineId) {
  const entries = await db.entries
    .where('routineId').equals(routineId)
    .sortBy('date')
  if (!entries.length) return 0

  const dates = [...new Set(entries.map(e => e.date))].sort().reverse()
  let streak = 1
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i])
    const cur  = new Date(dates[i - 1])
    const diff = Math.round((cur - prev) / 86400000)
    if (diff === 1) streak++
    else break
  }
  return streak
}
