import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'
import { today, getWeekNumber, getTimeRange } from '../utils/dateUtils'

export function useEntries(routineId, timeRange) {
  return useLiveQuery(async () => {
    if (!routineId) return []
    let q = db.entries.where('routineId').equals(routineId)
    const entries = await q.sortBy('date')
    if (!timeRange || timeRange === 'all') return entries
    const from = getTimeRange(timeRange)
    return entries.filter(e => e.date >= from)
  }, [routineId, timeRange]) || []
}

export function useTodayEntry(routineId) {
  const todayStr = today()
  return useLiveQuery(() =>
    routineId
      ? db.entries.where('[routineId+date]').equals([routineId, todayStr]).first()
      : undefined,
    [routineId, todayStr]
  )
}

export async function submitEntry(routineId, values, { date: dateOverride, loggedAt: loggedAtOverride } = {}) {
  const dateStr = dateOverride || today()
  const now = new Date().toISOString()
  const loggedAt = loggedAtOverride || now

  const entry = {
    id: crypto.randomUUID(),
    routineId,
    createdAt: now,
    loggedAt,
    date: dateStr,
    weekNumber: getWeekNumber(dateStr),
    values,
  }

  await db.entries.put(entry)
  return entry
}

export async function updateEntry(entryId, values) {
  await db.entries.update(entryId, { values })
}

export async function deleteEntry(entryId) {
  await db.entries.delete(entryId)
}

export function useAllEntries() {
  return useLiveQuery(() => db.entries.orderBy('date').toArray(), []) || []
}
