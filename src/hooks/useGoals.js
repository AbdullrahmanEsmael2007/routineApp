import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'

export function useGoals() {
  return useLiveQuery(() => db.goals.orderBy('createdAt').reverse().toArray(), []) || []
}

export function useRoutineGoals(routineId) {
  return useLiveQuery(
    () => routineId ? db.goals.where('routineId').equals(routineId).toArray() : [],
    [routineId]
  ) || []
}

export async function createGoal({ routineId, fieldId, name, target, aggregation = 'sum', deadline = null }) {
  await db.goals.add({
    id: crypto.randomUUID(),
    routineId,
    fieldId,
    name: name.trim(),
    target: Number(target),
    aggregation,
    deadline: deadline || null,
    status: 'active',
    achievedAt: null,
    createdAt: new Date().toISOString(),
  })
}

export async function updateGoal(id, updates) {
  await db.goals.update(id, updates)
}

export async function deleteGoal(id) {
  await db.goals.delete(id)
}
