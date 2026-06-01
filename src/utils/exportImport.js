import db from '../db/db'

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
  const text = await file.text()
  const data = JSON.parse(text)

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

      if (data.categories?.length)           await db.categories.bulkPut(data.categories)
      if (data.routines?.length)             await db.routines.bulkPut(data.routines)
      if (data.entries?.length)              await db.entries.bulkPut(data.entries)
      if (data.projectTasks?.length)         await db.projectTasks.bulkPut(data.projectTasks)
      if (data.personalRecords?.length)      await db.personalRecords.bulkPut(data.personalRecords)
      if (data.pages?.length)                await db.pages.bulkPut(data.pages)
      if (data.playerProfile)                await db.playerProfile.put(data.playerProfile)
      if (data.goals?.length)                await db.goals.bulkPut(data.goals)
      if (data.generatedAchievements?.length) await db.generatedAchievements.bulkPut(data.generatedAchievements)
    }
  )
}
