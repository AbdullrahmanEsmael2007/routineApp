export function evalConditional(conditional, values) {
  if (!conditional) return true
  const { path, op, value: condValue } = conditional
  const rawVal = values?.[path]

  if (op === 'truthy') return !!rawVal && rawVal !== '0' && rawVal !== 'false' && rawVal !== false
  if (op === 'falsy')  return !rawVal || rawVal === '0' || rawVal === 'false' || rawVal === false

  const numA = Number(rawVal)
  const numB = Number(condValue)
  if (!isNaN(numA) && !isNaN(numB) && condValue !== '' && condValue !== undefined) {
    if (op === '>')  return numA > numB
    if (op === '>=') return numA >= numB
    if (op === '<')  return numA < numB
    if (op === '<=') return numA <= numB
    if (op === '==') return numA === numB
    if (op === '!=') return numA !== numB
  }

  const strA = String(rawVal ?? '')
  const strB = String(condValue ?? '')
  if (op === '==') return strA === strB
  if (op === '!=') return strA !== strB
  return true
}
