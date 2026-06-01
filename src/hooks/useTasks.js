import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'

export function useTasks() {
  return useLiveQuery(() => db.tasks.orderBy('createdAt').reverse().toArray(), []) || []
}

export async function createTask({ name, fields = [], subtasks = [], deadline = null, weight = null }) {
  await db.tasks.put({
    id: crypto.randomUUID(),
    name: name.trim(),
    fields,
    values: {},
    subtasks: subtasks.map(s => ({
      id: crypto.randomUUID(),
      name: s.name.trim(),
      status: 'pending',
      doneAt: null,
    })).filter(s => s.name),
    deadline: deadline || null,
    weight: weight != null ? Number(weight) : null,
    status: 'pending',
    doneAt: null,
    createdAt: new Date().toISOString(),
  })
}

export async function completeTask(id, values = {}) {
  await db.tasks.update(id, { status: 'done', doneAt: new Date().toISOString(), values })
}

export async function uncompleteTask(id) {
  await db.tasks.update(id, { status: 'pending', doneAt: null, values: {} })
}

export async function updateTask(id, updates) {
  await db.tasks.update(id, updates)
}

export async function deleteTask(id) {
  await db.tasks.delete(id)
}

async function patchSubtasks(taskId, updater) {
  const task = await db.tasks.get(taskId)
  if (!task) return
  await db.tasks.update(taskId, { subtasks: updater(task.subtasks || []) })
}

export async function addSubtask(taskId, name) {
  const trimmed = name.trim()
  if (!trimmed) return
  await patchSubtasks(taskId, prev => [
    ...prev,
    { id: crypto.randomUUID(), name: trimmed, status: 'pending', doneAt: null },
  ])
}

export async function toggleSubtask(taskId, subtaskId) {
  await patchSubtasks(taskId, prev => prev.map(s => {
    if (s.id !== subtaskId) return s
    const done = s.status !== 'done'
    return { ...s, status: done ? 'done' : 'pending', doneAt: done ? new Date().toISOString() : null }
  }))
}

export async function deleteSubtask(taskId, subtaskId) {
  await patchSubtasks(taskId, prev => prev.filter(s => s.id !== subtaskId))
}
