import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'

export function useAchievements(routineId) {
  return useLiveQuery(async () => {
    // If a specific routineId is requested, return its achievements only if the routine still exists
    if (routineId) {
      const rut = await db.routines.get(routineId)
      if (!rut) return []
      return db.generatedAchievements.where('routineId').equals(routineId).toArray()
    }

    // For the global list, exclude achievements that reference deleted routines.
    const [achs, routines] = await Promise.all([
      db.generatedAchievements.toArray(),
      db.routines.toArray(),
    ])
    const existingRoutineIds = new Set(routines.map(r => r.id))
    return achs.filter(a => a.routineId === null || existingRoutineIds.has(a.routineId))
  }, [routineId]) || []
}
