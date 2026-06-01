import Dexie from 'dexie'

const db = new Dexie('LifeTracker')

const DEFAULT_ROUTINE_VISIBILITY = {
  dashboard: true,
  parent:    true,
  compare:   true,
  log:       true,
}

const DEFAULT_FIELD_VISIBILITY = {
  form:    true,
  tile:    true,
  history: true,
  export:  true,
}

const DEFAULT_WIDGET_VISIBILITY = {
  compare: true,
}

function applyFieldDefaults(field) {
  if (!field || typeof field !== 'object') return field
  field.visibility = { ...DEFAULT_FIELD_VISIBILITY, ...(field.visibility || {}) }
  if (field.conditional === undefined) field.conditional = null

  // Migrate computed config: fieldA/fieldB → pathA/pathB
  if (field.type === 'computed' && field.computedConfig) {
    const c = field.computedConfig
    if (c.fieldA !== undefined && c.pathA === undefined) c.pathA = c.fieldA
    if (c.fieldB !== undefined && c.pathB === undefined) c.pathB = c.fieldB
    delete c.fieldA
    delete c.fieldB
  }

  // Recurse into sub-fields if this is a group
  if (field.type === 'group' && Array.isArray(field.fields)) {
    field.fields = field.fields.map(applyFieldDefaults)
  }
  return field
}

function applyRoutineDefaults(r) {
  if (r.parentId === undefined) r.parentId = null
  if (r.order === undefined) r.order = 0
  if (r.loggable === undefined) r.loggable = (r.fields?.length ?? 0) > 0 || r.type === 'project'
  r.visibility = { ...DEFAULT_ROUTINE_VISIBILITY, ...(r.visibility || {}) }
  if (Array.isArray(r.fields)) r.fields = r.fields.map(applyFieldDefaults)
  return r
}

function applyWidgetDefaults(w) {
  if (!w || typeof w !== 'object') return w
  if (w.scope === undefined) w.scope = 'page'
  if (w.dashboardOrder === undefined) w.dashboardOrder = null
  w.visibility = { ...DEFAULT_WIDGET_VISIBILITY, ...(w.visibility || {}) }
  return w
}

db.version(1).stores({
  categories:          '&id, name, createdAt',
  routines:            '&id, name, type, categoryId, createdAt',
  entries:             '++id, routineId, date, weekNumber, createdAt, [routineId+date]',
  personalRecords:     '++id, routineId, fieldId, [routineId+fieldId]',
  pages:               '&id, routineId',
  projectTasks:        '++id, routineId, order, status, assignedDate',
  playerProfile:       '&id',
  goals:               '++id, routineId, status, createdAt',
  insights:            '++id, routineIdA, type, detectedAt',
  notes:               '++id, widgetId, pageId, date',
  generatedAchievements: '&id, routineId, conditionType',
})

db.version(2).stores({
  categories:          '&id, name, createdAt',
  routines:            '&id, name, type, categoryId, parentId, createdAt',
  entries:             '++id, routineId, date, weekNumber, createdAt, [routineId+date]',
  personalRecords:     '++id, routineId, fieldId, fieldPath, [routineId+fieldId]',
  pages:               '&id, routineId',
  projectTasks:        '++id, routineId, order, status, assignedDate',
  playerProfile:       '&id',
  goals:               '++id, routineId, status, createdAt',
  insights:            '++id, routineIdA, type, detectedAt',
  notes:               '++id, widgetId, pageId, date',
  generatedAchievements: '&id, routineId, conditionType',
}).upgrade(async tx => {
  await tx.table('routines').toCollection().modify(applyRoutineDefaults)

  await tx.table('pages').toCollection().modify(p => {
    if (Array.isArray(p.widgets)) p.widgets = p.widgets.map(applyWidgetDefaults)
  })

  await tx.table('personalRecords').toCollection().modify(pr => {
    if (pr.fieldPath === undefined && pr.fieldId !== undefined) {
      pr.fieldPath = pr.fieldId
    }
    if (pr.aggregation === undefined) pr.aggregation = null
  })
})

db.version(3).stores({
  categories:          '&id, name, createdAt',
  routines:            '&id, name, type, categoryId, parentId, createdAt',
  entries:             '++id, routineId, date, weekNumber, createdAt, [routineId+date]',
  personalRecords:     '++id, routineId, fieldId, fieldPath, [routineId+fieldId]',
  pages:               '&id, routineId',
  projectTasks:        '++id, routineId, order, status, assignedDate',
  playerProfile:       '&id',
  goals:               '++id, routineId, status, createdAt',
  tasks:               '&id, status, createdAt',
  insights:            '++id, routineIdA, type, detectedAt',
  notes:               '++id, widgetId, pageId, date',
  generatedAchievements: '&id, routineId, conditionType',
})

db.version(4).stores({
  categories:          '&id, name, createdAt',
  routines:            '&id, name, type, categoryId, parentId, createdAt',
  entries:             '++id, routineId, date, weekNumber, createdAt, [routineId+date]',
  personalRecords:     '++id, routineId, fieldId, fieldPath, [routineId+fieldId]',
  pages:               '&id, routineId',
  projectTasks:        '++id, routineId, order, status, assignedDate',
  playerProfile:       '&id',
  goals:               '++id, routineId, status, createdAt',
  tasks:               '&id, status, createdAt',
  insights:            '++id, routineIdA, type, detectedAt',
  notes:               '++id, widgetId, pageId, date',
  generatedAchievements: '&id, routineId, conditionType',
}).upgrade(async tx => {
  // Ensure existing entries have a draft flag set to false
  try {
    await tx.table('entries').toCollection().modify(e => {
      if (e.draft === undefined) e.draft = false
    })
  } catch (e) {
    console.error('upgrade to v4 failed', e)
  }
})

export async function initDb() {
  const existing = await db.playerProfile.get('player')
  if (!existing) {
    await db.playerProfile.put({
      id: 'player',
      xp: 0,
      coins: 0,
      level: 1,
      rank: 'Novice',
      globalStreak: 0,
      lastEntryDate: null,
      unlockedAchievements: [],
    })
  }

  const dashPage = await db.pages.get('dashboard')
  if (!dashPage) {
    await db.pages.put({
      id: 'dashboard',
      routineId: null,
      title: 'Dashboard',
      widgets: [],
    })
  }

  // Cleanup: remove any generated achievements that reference routines that no longer exist
  try {
    const [allAchs, routines, player] = await Promise.all([
      db.generatedAchievements.toArray(),
      db.routines.toArray(),
      db.playerProfile.get('player'),
    ])
    const routineIds = new Set(routines.map(r => r.id))
    const orphaned = allAchs.filter(a => a.routineId && !routineIds.has(a.routineId))
    if (orphaned.length) {
      for (const a of orphaned) {
        await db.generatedAchievements.delete(a.id)
      }
      if (player && Array.isArray(player.unlockedAchievements) && player.unlockedAchievements.length) {
        const remaining = player.unlockedAchievements.filter(id => !orphaned.find(o => o.id === id))
        await db.playerProfile.update('player', { unlockedAchievements: remaining })
      }
    }
  } catch (e) {
    console.error('initDb: failed cleaning orphaned achievements', e)
  }

  // Promote orphaned routines (parentId points to deleted routine) to root
  const allRoutines = await db.routines.toArray()
  const ids = new Set(allRoutines.map(r => r.id))
  const orphans = allRoutines.filter(r => r.parentId && !ids.has(r.parentId))
  if (orphans.length) {
    await db.routines.bulkPut(orphans.map(r => ({ ...r, parentId: null })))
  }
}

export async function cleanupOrphanAchievements() {
  try {
    const [allAchs, routines, player] = await Promise.all([
      db.generatedAchievements.toArray(),
      db.routines.toArray(),
      db.playerProfile.get('player'),
    ])
    const routineIds = new Set(routines.map(r => r.id))
    const orphaned = allAchs.filter(a => a.routineId && !routineIds.has(a.routineId))
    if (orphaned.length) {
      for (const a of orphaned) {
        await db.generatedAchievements.delete(a.id)
      }
      if (player && Array.isArray(player.unlockedAchievements) && player.unlockedAchievements.length) {
        const remaining = player.unlockedAchievements.filter(id => !orphaned.find(o => o.id === id))
        await db.playerProfile.update('player', { unlockedAchievements: remaining })
      }
    }
    return { removed: orphaned.length }
  } catch (e) {
    console.error('cleanupOrphanAchievements failed', e)
    throw e
  }
}

export async function findOrphanedAchievements() {
  const [allAchs, routines] = await Promise.all([
    db.generatedAchievements.toArray(),
    db.routines.toArray(),
  ])
  const routineIds = new Set(routines.map(r => r.id))
  return allAchs.filter(a => a.routineId && !routineIds.has(a.routineId))
}

export {
  DEFAULT_ROUTINE_VISIBILITY,
  DEFAULT_FIELD_VISIBILITY,
  DEFAULT_WIDGET_VISIBILITY,
  applyRoutineDefaults,
  applyFieldDefaults,
  applyWidgetDefaults,
}

export default db
