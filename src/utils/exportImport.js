import db, { applyRoutineDefaults, applyFieldDefaults } from '../db/db'

export async function exportData() {
  const [categories, routines, rawEntries, projectTasks, personalRecords, pages, playerProfile, goals, generatedAchievements] =
    await Promise.all([
      db.categories.toArray(),
      db.routines.toArray(),
      db.entries.toArray(),
      db.projectTasks.toArray(),
      db.personalRecords.toArray(),
      db.pages.toArray(),
      db.playerProfile.toArray(),
      db.goals.toArray(),
      db.generatedAchievements.toArray(),
    ])

  // Strip values for fields where visibility.export === false
  const exportedFieldsByRoutine = {}
  for (const r of routines) {
    exportedFieldsByRoutine[r.id] = new Set(
      (r.fields || [])
        .filter(f => f.visibility?.export !== false)
        .map(f => f.id)
    )
  }
  const entries = rawEntries.map(e => {
    const allowed = exportedFieldsByRoutine[e.routineId]
    if (!allowed || !e.values) return e
    const cleanValues = {}
    for (const [k, v] of Object.entries(e.values)) {
      if (allowed.has(k)) cleanValues[k] = v
    }
    return { ...e, values: cleanValues }
  })

  const payload = {
    exportedAt: new Date().toISOString(),
    version: '2.0',
    categories,
    routines,
    entries,
    projectTasks,
    personalRecords,
    pages,
    playerProfile: playerProfile[0] || null,
    goals,
    generatedAchievements,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `life-tracker-backup-${new Date().toISOString().split('T')[0]}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export async function importData(file) {
  let text
  if (typeof file === 'string') {
    text = file
  } else if (file && typeof file.text === 'function') {
    text = await file.text()
  } else {
    throw new Error('importData: unsupported file input')
  }

  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    console.error('importData: invalid JSON', e)
    throw new Error('Invalid JSON file')
  }

  // Normalize shapes
  const categories = Array.isArray(data.categories) ? data.categories : []
  const routines = Array.isArray(data.routines) ? data.routines.map(r => applyRoutineDefaults(r)) : []
  const entries = Array.isArray(data.entries) ? data.entries.map(e => ({ ...e, draft: !!e.draft })) : []
  const projectTasks = Array.isArray(data.projectTasks) ? data.projectTasks : []
  const personalRecords = Array.isArray(data.personalRecords) ? data.personalRecords : []
  const pages = Array.isArray(data.pages) ? data.pages : []
  const playerProfile = data.playerProfile && typeof data.playerProfile === 'object' ? data.playerProfile : null
  const goals = Array.isArray(data.goals) ? data.goals : []
  const generatedAchievements = Array.isArray(data.generatedAchievements) ? data.generatedAchievements : []

  await db.transaction('rw',
    [db.categories, db.routines, db.entries, db.projectTasks, db.personalRecords,
     db.pages, db.playerProfile, db.goals, db.generatedAchievements],
    async () => {
      await db.categories.clear()
      await db.routines.clear()
      await db.entries.clear()
      await db.projectTasks.clear()
      await db.personalRecords.clear()
      await db.pages.clear()
      await db.playerProfile.clear()
      await db.goals.clear()
      await db.generatedAchievements.clear()

      if (categories.length)           await db.categories.bulkPut(categories)
      if (routines.length)             await db.routines.bulkPut(routines)
      if (entries.length)              await db.entries.bulkPut(entries)
      if (projectTasks.length)         await db.projectTasks.bulkPut(projectTasks)
      if (personalRecords.length)      await db.personalRecords.bulkPut(personalRecords)
      if (pages.length)                await db.pages.bulkPut(pages)
      if (playerProfile)               await db.playerProfile.put({ ...playerProfile, id: playerProfile.id ?? 'player' })
      if (goals.length)                await db.goals.bulkPut(goals)
      if (generatedAchievements.length) await db.generatedAchievements.bulkPut(generatedAchievements)
    }
  )
}
