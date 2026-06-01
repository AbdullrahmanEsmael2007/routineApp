// ── Field path utilities ──
//
// Path grammar:
//   Path        := Segment ('.' Segment)*
//   Segment     := Identifier | Identifier '[*]'
//
// Examples:
//   "weight"                       → scalar at top level
//   "workout.duration"             → into a group
//   "sets[*].weight"               → array of all weights across repeating group
//   "workout.sets[*].weight"       → nested: group → repeating → scalar
//
// Any path containing [*] resolves to an array; consumers MUST aggregate.

export const AGGREGATIONS = ['max', 'min', 'sum', 'avg', 'count', 'first', 'last']

const SEGMENT_RE = /^([a-zA-Z_][a-zA-Z0-9_]*)(\[\*\])?$/

export function parsePath(path) {
  if (typeof path !== 'string' || !path) return []
  return path.split('.').map(seg => {
    const m = seg.match(SEGMENT_RE)
    if (!m) throw new Error(`Invalid path segment: "${seg}"`)
    return { id: m[1], wildcard: !!m[2] }
  })
}

export function isRepeatingPath(path) {
  return typeof path === 'string' && path.includes('[*]')
}

// Walk `values` along `path`. Wildcards expand to arrays; downstream segments
// flatten the result. Missing keys return undefined (or [] inside wildcards).
export function getByPath(values, path) {
  const segs = parsePath(path)
  if (!segs.length) return values

  function walk(node, i) {
    if (i >= segs.length) return node
    if (node === null || node === undefined) return undefined
    const { id, wildcard } = segs[i]
    const next = node[id]
    if (wildcard) {
      if (!Array.isArray(next)) return []
      const out = []
      for (const item of next) {
        const v = walk(item, i + 1)
        if (v === undefined) continue
        if (Array.isArray(v)) out.push(...v)
        else out.push(v)
      }
      return out
    }
    return walk(next, i + 1)
  }

  return walk(values, 0)
}

// Write `value` at `path` in `values` (immutable; returns new object).
// Does NOT support wildcards — caller must write to specific indices.
export function setByPath(values, path, value) {
  const segs = parsePath(path)
  if (segs.some(s => s.wildcard)) {
    throw new Error(`setByPath cannot write to wildcard path: "${path}"`)
  }
  if (!segs.length) return value

  function write(node, i) {
    const isObj = node && typeof node === 'object' && !Array.isArray(node)
    const base = isObj ? { ...node } : {}
    const { id } = segs[i]
    if (i === segs.length - 1) {
      base[id] = value
    } else {
      base[id] = write(base[id], i + 1)
    }
    return base
  }
  return write(values, 0)
}

export function aggregate(values, mode) {
  if (!Array.isArray(values)) return values
  const nums = values.map(Number).filter(n => !Number.isNaN(n))
  switch (mode) {
    case 'count': return values.length
    case 'first': return values[0]
    case 'last':  return values[values.length - 1]
    case 'sum':   return nums.reduce((s, n) => s + n, 0)
    case 'avg':   return nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null
    case 'max':   return nums.length ? Math.max(...nums) : null
    case 'min':   return nums.length ? Math.min(...nums) : null
    default:      return values
  }
}

// Resolve `path` to a single value, applying `aggregation` if the path expanded.
export function evalPath(values, path, aggregation = null) {
  const result = getByPath(values, path)
  if (isRepeatingPath(path) && aggregation) return aggregate(result, aggregation)
  return result
}

// Flatten a fields[] tree into a list of { path, field, depth } for picker UIs.
// `parentPath` is the path prefix already accumulated.
// `parentRepeating` indicates whether we're inside a repeating group — emitted
// children paths will use [*] for their parent segment.
export function flattenFields(fields, parentPath = '', parentRepeating = false, depth = 0) {
  if (!Array.isArray(fields)) return []
  const out = []
  for (const f of fields) {
    if (!f || !f.id) continue
    const seg = parentRepeating ? `${parentPath}[*]` : parentPath
    const path = seg ? `${seg}.${f.id}` : f.id
    out.push({ path, field: f, depth })
    if (f.type === 'group' && Array.isArray(f.fields)) {
      out.push(...flattenFields(f.fields, path, !!f.repeating, depth + 1))
    }
  }
  return out
}

// Find a single field at a path. Returns { field, ancestorPath } or null.
export function findFieldByPath(fields, path) {
  const segs = parsePath(path)
  let cur = fields
  let field = null
  for (const { id } of segs) {
    field = (cur || []).find(f => f.id === id)
    if (!field) return null
    cur = field.fields
  }
  return field
}

// Validates that `path` exists in the fields tree. Returns true/false.
export function pathExists(fields, path) {
  return !!findFieldByPath(fields, path)
}
