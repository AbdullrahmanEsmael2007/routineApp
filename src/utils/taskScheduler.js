import { today } from './dateUtils'

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

export function daysUntil(dateStr) {
  if (!dateStr) return null
  const diff = Math.ceil(
    (new Date(dateStr + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 86400000
  )
  return diff
}

// Returns { [taskId]: 'YYYY-MM-DD' } for pending tasks that have weight or deadline.
// Packs tasks into days (capacity = 1.0/day) sorted by deadline ASC.
export function scheduleTasks(tasks) {
  const todayStr = today()

  const pending = tasks.filter(
    t => t.status === 'pending' && (t.weight != null || t.deadline != null)
  )

  const sorted = [...pending].sort((a, b) => {
    const da = a.deadline || '9999-99-99'
    const db = b.deadline || '9999-99-99'
    return da.localeCompare(db)
  })

  const taskDay = {}
  let dayStr = todayStr
  let capacity = 1.0

  for (const task of sorted) {
    const w = Math.min(1.0, Math.max(0.05, task.weight ?? 0.5))

    // Overdue: always show today
    if (task.deadline && task.deadline < todayStr) {
      taskDay[task.id] = todayStr
      continue
    }

    // Day full → advance
    if (capacity < 0.05) {
      dayStr = addDays(dayStr, 1)
      capacity = 1.0
    }

    // Doesn't fit and day isn't empty → advance
    if (w > capacity && capacity < 0.95) {
      dayStr = addDays(dayStr, 1)
      capacity = 1.0
    }

    // Don't schedule past the task's own deadline
    const scheduledDay =
      task.deadline && dayStr > task.deadline ? task.deadline : dayStr

    taskDay[task.id] = scheduledDay

    if (scheduledDay === dayStr) {
      capacity = Math.max(0, capacity - w)
    }
  }

  return taskDay
}
