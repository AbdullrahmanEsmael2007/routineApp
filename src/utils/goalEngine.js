import db from '../db/db'

export async function calcGoalProgress(goal) {
  const entries = await db.entries.where('routineId').equals(goal.routineId).toArray()
  const values = entries
    .map(e => Number(e.values?.[goal.fieldId]))
    .filter(v => !isNaN(v))

  if (!values.length) return { current: 0, pct: 0 }

  const current = goal.aggregation === 'max'
    ? Math.max(...values)
    : values.reduce((a, b) => a + b, 0)

  const pct = (current / goal.target) * 100
  return { current, pct }
}

export async function checkGoalsForRoutine(routineId) {
  const goals = await db.goals.where('routineId').equals(routineId).toArray()
  const justAchieved = []

  for (const goal of goals) {
    if (goal.status !== 'active') continue
    const { current } = await calcGoalProgress(goal)
    if (current >= goal.target) {
      await db.goals.update(goal.id, { status: 'achieved', achievedAt: new Date().toISOString() })
      justAchieved.push(goal)
    }
  }

  return justAchieved
}
