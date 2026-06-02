export const CHARTABLE_FIELD_TYPES = ['int', 'float', 'slider', 'computed', 'boolean']

// Convert various field values to a numeric value usable by charts.
// Returns a Number or null if the value should be ignored.
export function valueToNumber(v) {
  if (v === null || v === undefined) return null
  // Booleans: true -> 1, false -> 0
  if (typeof v === 'boolean') return v ? 1 : 0

  // Empty string -> ignore
  if (typeof v === 'string') {
    const s = v.trim().toLowerCase()
    if (s === '') return null
    if (s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'on') return 1
    if (s === 'false' || s === 'no' || s === 'n' || s === '0' || s === 'off') return 0
    // fallthrough to numeric parse for strings like "0" or "12"
  }

  // Numbers and numeric-like strings
  const n = Number(v)
  if (Number.isFinite(n)) return n

  return null
}

export default valueToNumber
