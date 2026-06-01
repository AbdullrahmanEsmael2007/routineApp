import db from '../db/db'
import { today } from './dateUtils'
import { submitEntry, updateEntry } from '../hooks/useEntries'

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

export async function finalizeDate(dateStr) {
  const routines = await db.routines.toArray()
  for (const r of routines) {
    if (r.loggable === false) continue
    try {
      const finalEntry = await db.entries.where('[routineId+date]').equals([r.id, dateStr]).filter(e => !e.draft).first()
      if (finalEntry) continue

      const draft = await db.entries.where('[routineId+date]').equals([r.id, dateStr]).filter(e => !!e.draft).first()
      if (draft) {
        await updateEntry(draft.id, draft.values, { draft: false })
      } else {
        await submitEntry(r.id, {}, { date: dateStr, draft: false })
      }
    } catch (e) {
      console.error('finalizeDate: failed for', r.id, e)
    }
  }
}

export function scheduleMidnightFinalizer() {
  // Finalize yesterday on load (in case app wasn't open at midnight)
  const yesterday = addDays(today(), -1)
  finalizeDate(yesterday).catch(e => console.error('finalize yesterday failed', e))

  // Schedule for next midnight and every 24h after
  const now = Date.now()
  const nextMidnight = new Date()
  nextMidnight.setHours(24, 0, 0, 0)
  const msUntil = nextMidnight.getTime() - now

  setTimeout(() => {
    const dateToFinalize = addDays(today(), -1)
    finalizeDate(dateToFinalize).catch(e => console.error('midnight finalize failed', e))
    setInterval(() => {
      const d = addDays(today(), -1)
      finalizeDate(d).catch(e => console.error('scheduled finalize failed', e))
    }, 24 * 60 * 60 * 1000)
  }, msUntil)
}

export default scheduleMidnightFinalizer
