import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'
import { today } from '../utils/dateUtils'

export function useProjectTasks(routineId) {
  return useLiveQuery(
    () => routineId ? db.projectTasks.where('routineId').equals(routineId).sortBy('order') : [],
    [routineId]
  ) || []
}

export function useTodayTasks(routineId) {
  return useLiveQuery(async () => {
    if (!routineId) return []
    const todayStr = today()
    const tasks = await db.projectTasks
      .where('routineId').equals(routineId)
      .sortBy('order')
    return tasks.filter(t => t.status === 'available' || t.status === 'in_progress')
      .filter(t => t.assignedDate <= todayStr)
  }, [routineId]) || []
}

export async function unlockDueTasks() {
  const todayStr = today()
  const locked = await db.projectTasks
    .where('status').equals('locked')
    .toArray()
  for (const task of locked) {
    if (task.assignedDate && task.assignedDate <= todayStr) {
      await db.projectTasks.update(task.id, { status: 'available' })
    }
  }
}

export async function completeTask(taskId, xpReward = 30, coinReward = 10) {
  await db.projectTasks.update(taskId, {
    status: 'done',
    completedAt: new Date().toISOString(),
  })
}

export async function recalculateTaskDates(routineId) {
  const routine = await db.routines.get(routineId)
  if (!routine) return

  const tasks = await db.projectTasks
    .where('routineId').equals(routineId)
    .sortBy('order')

  const incompleteTasks = tasks.filter(t => t.status !== 'done')
  const startDate = new Date(routine.startDate || today())
  const tasksPerDay = routine.tasksPerDay || 1

  let dayIndex = 0
  for (let i = 0; i < incompleteTasks.length; i++) {
    const taskDay = Math.floor(i / tasksPerDay)
    const d = new Date(startDate)
    d.setDate(d.getDate() + taskDay)
    const dateStr = d.toISOString().split('T')[0]
    await db.projectTasks.update(incompleteTasks[i].id, { assignedDate: dateStr })
    dayIndex = taskDay
  }
}
