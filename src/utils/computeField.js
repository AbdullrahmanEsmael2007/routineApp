function parseDurationMins(str) {
  if (typeof str !== 'string' || !str.includes(':')) return 0
  const [h, m] = str.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function formatDuration(totalMins) {
  const sign = totalMins < 0 ? '-' : ''
  const abs = Math.abs(Math.round(totalMins))
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export const NUMERIC_TYPES = ['int', 'float', 'slider']
export const COMPUTABLE_TYPES = [...NUMERIC_TYPES, 'duration']

export const OPERATORS = [
  { value: '+', label: '+  Add'      },
  { value: '-', label: '−  Subtract' },
  { value: '*', label: '×  Multiply' },
  { value: '/', label: '÷  Divide'   },
]

export function compatibleFields(fieldA, allFields) {
  if (!fieldA) return []
  const aType = fieldA.type === 'duration' ? 'duration' : 'numeric'
  return allFields.filter(f => {
    if (f.type === 'computed') return false
    const fType = f.type === 'duration' ? 'duration' : 'numeric'
    return fType === aType && f.id !== fieldA.id
  })
}

export function computeFieldValue(field, values, allFields) {
  if (field.type !== 'computed') return undefined
  // Support both v2 (pathA/pathB) and pre-migration data (fieldA/fieldB)
  const c = field.computedConfig || {}
  const refA = c.pathA ?? c.fieldA
  const refB = c.pathB ?? c.fieldB
  const op = c.op
  if (!refA || !op || !refB) return ''

  const defA = allFields.find(f => f.id === refA)
  const defB = allFields.find(f => f.id === refB)
  if (!defA || !defB) return ''

  const rawA = values[refA]
  const rawB = values[refB]
  if (rawA === '' || rawA === undefined || rawA === null) return ''
  if (rawB === '' || rawB === undefined || rawB === null) return ''

  if (defA.type === 'duration') {
    const a = parseDurationMins(rawA)
    const b = parseDurationMins(rawB)
    if (op === '+') return formatDuration(a + b)
    if (op === '-') return formatDuration(a - b)
    return ''
  }

  const a = Number(rawA)
  const b = Number(rawB)
  if (isNaN(a) || isNaN(b)) return ''
  if (op === '+') return round(a + b)
  if (op === '-') return round(a - b)
  if (op === '*') return round(a * b)
  if (op === '/') return b !== 0 ? round(a / b) : ''
  return ''
}

function round(n) {
  return Math.round(n * 10000) / 10000
}

export function recomputeAll(values, fields) {
  const next = { ...values }
  for (const f of fields) {
    if (f.type !== 'computed') continue
    next[f.id] = computeFieldValue(f, next, fields)
  }
  return next
}
