import { today } from './dateUtils'

function daysBetween(laterStr, earlierStr) {
  return Math.round(
    (new Date(laterStr + 'T00:00:00') - new Date(earlierStr + 'T00:00:00')) / 86400000
  )
}

// entries: array of entry objects with a .date string field
// returns { current, best }
export function computeStreaks(entries) {
  if (!entries.length) return { current: 0, best: 0 }

  const dates = [...new Set(entries.map(e => e.date))].sort().reverse()
  const todayStr = today()

  // Current streak: starts from today or yesterday
  let current = 0
  if (daysBetween(todayStr, dates[0]) <= 1) {
    current = 1
    for (let i = 1; i < dates.length; i++) {
      if (daysBetween(dates[i - 1], dates[i]) === 1) current++
      else break
    }
  }

  // Best streak: full history scan (ascending)
  const asc = [...dates].reverse()
  let best = asc.length ? 1 : 0
  let run = asc.length ? 1 : 0
  for (let i = 1; i < asc.length; i++) {
    if (daysBetween(asc[i], asc[i - 1]) === 1) {
      run++
    } else {
      if (run > best) best = run
      run = 1
    }
  }
  if (run > best) best = run
  if (current > best) best = current

  return { current, best }
}
