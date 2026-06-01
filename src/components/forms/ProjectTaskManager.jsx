import { useState } from 'react'
import { useProjectTasks, recalculateTaskDates } from '../../hooks/useProjects'
import db from '../../db/db'
import { today } from '../../utils/dateUtils'

export default function ProjectTaskManager({ routine }) {
  const tasks = useProjectTasks(routine.id)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [adding, setAdding] = useState(false)

  const handleAdd = async () => {
    if (!newTitle.trim()) return
    const maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order)) + 1 : 0
    await db.projectTasks.add({
      routineId: routine.id,
      title: newTitle.trim(),
      description: newDesc.trim(),
      order: maxOrder,
      status: 'locked',
      assignedDate: null,
      completedAt: null,
      xpReward: 30,
      coinReward: 10,
    })
    await recalculateTaskDates(routine.id)
    setNewTitle('')
    setNewDesc('')
    setAdding(false)
  }

  const handleDelete = async (task) => {
    await db.projectTasks.delete(task.id)
    await recalculateTaskDates(routine.id)
  }

  const statusColor = { locked: '#475569', available: '#10b981', in_progress: '#f59e0b', done: '#8b5cf6' }
  const statusLabel = { locked: '🔒', available: '▶️', in_progress: '⚡', done: '✓' }
  const todayStr = today()

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {tasks.filter(t => t.status === 'done').length} / {tasks.length} completed
        </span>
        <button className="btn btn-green" style={{ fontSize: 13 }} onClick={() => setAdding(true)}>+ Add Task</button>
      </div>

      {adding && (
        <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', borderRadius: 8, padding: 14, marginBottom: 12 }}>
          <input className="input" placeholder="Task title" value={newTitle} onChange={e => setNewTitle(e.target.value)} style={{ marginBottom: 8 }} />
          <textarea className="input" placeholder="Description (optional)" value={newDesc} onChange={e => setNewDesc(e.target.value)} rows={2} style={{ marginBottom: 8 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button>
            <button className="btn btn-green" onClick={handleAdd} disabled={!newTitle.trim()}>Add</button>
          </div>
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="empty-state">
          <span className="icon">📋</span>
          <h3>No tasks yet</h3>
          <p>Add tasks to build your project roadmap.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {tasks.map((task, idx) => (
            <div key={task.id} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              background: task.status === 'done' ? 'rgba(139,92,246,0.05)' : 'rgba(255,255,255,0.03)',
              border: `1px solid ${task.status === 'done' ? 'rgba(139,92,246,0.2)' : 'var(--border)'}`,
              borderRadius: 8, padding: '10px 12px',
              opacity: task.status === 'locked' ? 0.5 : 1,
            }}>
              <span style={{ fontSize: 14, color: statusColor[task.status] || '#fff', minWidth: 20 }}>
                {statusLabel[task.status]}
              </span>
              <span style={{ flex: 1, fontSize: 14, color: task.status === 'done' ? 'var(--text-muted)' : 'var(--text)', textDecoration: task.status === 'done' ? 'line-through' : 'none' }}>
                {task.title}
              </span>
              {task.assignedDate && (
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{task.assignedDate}</span>
              )}
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>#{idx + 1}</span>
              {task.status !== 'done' && (
                <button className="btn-icon" style={{ fontSize: 13, color: 'var(--red)' }} onClick={() => handleDelete(task)}>×</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
