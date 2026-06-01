import { useLiveQuery } from 'dexie-react-hooks'
import db, { applyRoutineDefaults } from '../db/db'
import { getDescendants } from '../utils/routineTree'

export function useRoutines() {
  return useLiveQuery(() => db.routines.orderBy('createdAt').toArray(), []) || []
}

export function useRoutine(id) {
  return useLiveQuery(() => db.routines.get(id), [id])
}

export async function saveRoutine(routine) {
  const existing = await db.routines.get(routine.id)
  const next = applyRoutineDefaults({ ...routine })
  if (existing) {
    await db.routines.put({ createdAt: existing.createdAt, ...next })
  } else {
    await db.routines.put({ ...next, createdAt: new Date().toISOString() })
  }
}

async function deleteOne(id) {
  await db.routines.delete(id)
  await db.entries.where('routineId').equals(id).delete()
  await db.personalRecords.where('routineId').equals(id).delete()
  await db.pages.where('routineId').equals(id).delete()
  await db.projectTasks.where('routineId').equals(id).delete()
  await db.goals.where('routineId').equals(id).delete()
  await db.generatedAchievements.where('routineId').equals(id).delete()
}

export async function deleteRoutine(id) {
  const allRoutines = await db.routines.toArray()
  const descendants = getDescendants(id, allRoutines)
  const toDelete = [id, ...descendants.map(d => d.id)]

  await db.transaction('rw',
    [db.routines, db.entries, db.personalRecords, db.pages, db.projectTasks, db.goals, db.generatedAchievements],
    async () => {
      for (const rid of toDelete) await deleteOne(rid)
    }
  )
}
