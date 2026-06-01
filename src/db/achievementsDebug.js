// helper not used in production; can be imported from UI for debugging
import db from './db'

export async function listAchievementsWithRoutine() {
  const [achs, routines] = await Promise.all([
    db.generatedAchievements.toArray(),
    db.routines.toArray(),
  ])
  const routineMap = new Map(routines.map(r => [r.id, r.name]))
  return achs.map(a => ({
    id: a.id,
    name: a.name,
    routineId: a.routineId,
    routineName: a.routineId ? routineMap.get(a.routineId) || null : null,
    unlockedAt: a.unlockedAt || null,
  }))
}
