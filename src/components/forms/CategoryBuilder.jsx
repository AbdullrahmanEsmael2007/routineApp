import { useState } from 'react'
import { saveCategory, deleteCategory, useCategories } from '../../hooks/useCategories'
import Modal from '../ui/Modal'

const ICONS = ['💪','📚','🏃','🧘','❤️','🍎','🧠','⚙️','🎯','🌙','✨','🏠']
const COLORS = ['#10b981','#f59e0b','#8b5cf6','#3b82f6','#ef4444','#ec4899','#06b6d4','#f97316']

export default function CategoryBuilder() {
  const categories = useCategories()
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const [form, setForm] = useState({ id: '', name: '', icon: '🎯', color: COLORS[0] })

  const openCreate = () => {
    setForm({ id: '', name: '', icon: '🎯', color: COLORS[0] })
    setEditing('new')
  }
  const openEdit = (cat) => {
    setForm({ ...cat })
    setEditing(cat.id)
  }

  const handleSave = async () => {
    await saveCategory({ ...form })
    setEditing(null)
  }

  const handleDelete = async (id) => {
    await deleteCategory(id)
    setConfirmDelete(null)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <button className="btn btn-green" onClick={openCreate}>+ New Category</button>
      </div>

      {categories.length === 0 ? (
        <div className="empty-state">
          <span className="icon">🏷️</span>
          <h3>No categories yet</h3>
          <p>Group related routines together with a category.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {categories.map(cat => (
            <div key={cat.id} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)',
              borderRadius: 8, padding: '12px 16px',
            }}>
              <span style={{ fontSize: 22 }}>{cat.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{cat.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{cat.id}</div>
              </div>
              <div style={{ width: 16, height: 16, borderRadius: '50%', background: cat.color }} />
              <button className="btn-icon" onClick={() => openEdit(cat)}>✏️</button>
              <button className="btn-icon" style={{ color: 'var(--red)' }} onClick={() => setConfirmDelete(cat)}>🗑️</button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing === 'new' ? 'New Category' : 'Edit Category'} onClose={() => setEditing(null)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label className="label">Name</label>
              <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Health & Fitness" />
            </div>
            <div>
              <label className="label">Icon</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ICONS.map(ic => (
                  <button key={ic} onClick={() => setForm(f => ({ ...f, icon: ic }))}
                    style={{ fontSize: 18, width: 32, height: 32, border: 'none', borderRadius: 6, background: form.icon === ic ? 'var(--purple-dim)' : 'rgba(255,255,255,0.04)', cursor: 'pointer', outline: form.icon === ic ? '2px solid var(--purple)' : 'none' }}>
                    {ic}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Color</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {COLORS.map(c => (
                  <button key={c} onClick={() => setForm(f => ({ ...f, color: c }))}
                    style={{ width: 24, height: 24, borderRadius: '50%', background: c, border: 'none', cursor: 'pointer', outline: form.color === c ? `3px solid ${c}88` : 'none', outlineOffset: 2 }} />
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
              <button className="btn btn-green" onClick={handleSave} disabled={!form.name.trim()}>Save</button>
            </div>
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title="Delete Category" onClose={() => setConfirmDelete(null)}>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
            Routines in "{confirmDelete.name}" will have their category removed. No routines or entries will be deleted.
          </p>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => handleDelete(confirmDelete.id)}>Delete</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
