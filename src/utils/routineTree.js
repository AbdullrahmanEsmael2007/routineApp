export function getDescendants(routineId, allRoutines) {
  const result = []
  const queue = [routineId]
  while (queue.length) {
    const id = queue.shift()
    const children = allRoutines.filter(r => r.parentId === id)
    for (const child of children) {
      result.push(child)
      queue.push(child.id)
    }
  }
  return result
}

export function getAncestors(routineId, allRoutines) {
  const result = []
  let current = allRoutines.find(r => r.id === routineId)
  while (current?.parentId) {
    const parent = allRoutines.find(r => r.id === current.parentId)
    if (!parent) break
    result.push(parent)
    current = parent
  }
  return result
}

export function wouldCreateCycle(subjectId, proposedParentId, allRoutines) {
  if (!proposedParentId) return false
  if (subjectId === proposedParentId) return true
  const descendants = getDescendants(subjectId, allRoutines)
  return descendants.some(d => d.id === proposedParentId)
}

export function getRootRoutines(allRoutines) {
  return allRoutines.filter(r => !r.parentId)
}

export function buildTree(allRoutines) {
  const byParent = {}
  for (const r of allRoutines) {
    const key = r.parentId || null
    if (!byParent[key]) byParent[key] = []
    byParent[key].push(r)
  }
  function makeNodes(parentId) {
    return (byParent[parentId] || []).map(r => ({
      ...r,
      children: makeNodes(r.id),
    }))
  }
  return makeNodes(null)
}
