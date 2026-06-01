import { useLiveQuery } from 'dexie-react-hooks'
import db from '../db/db'

export function useCategories() {
  return useLiveQuery(() => db.categories.toArray(), []) || []
}

export async function saveCategory(cat) {
  if (!cat.id) cat.id = cat.name.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '')
  const existing = await db.categories.get(cat.id)
  if (!existing) cat.createdAt = new Date().toISOString()
  await db.categories.put(cat)
}

export async function deleteCategory(id) {
  await db.categories.delete(id)
  const routines = await db.routines.where('categoryId').equals(id).toArray()
  for (const r of routines) {
    await db.routines.update(r.id, { categoryId: null })
  }
}
