export function today() {
  return new Date().toISOString().split('T')[0]
}

export function toDateStr(date) {
  return new Date(date).toISOString().split('T')[0]
}

export function getWeekNumber(dateStr) {
  const d = new Date(dateStr)
  const jan1 = new Date(d.getFullYear(), 0, 1)
  return Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7)
}

export function getTimeRange(rangeKey) {
  const now = new Date()
  if (rangeKey === 'all') return null
  const days = { '7d': 7, '30d': 30, '90d': 90 }[rangeKey] || 30
  const from = new Date(now)
  from.setDate(from.getDate() - days)
  return from.toISOString().split('T')[0]
}

export function datesInRange(startStr, endStr) {
  const dates = []
  const cur = new Date(startStr)
  const end = new Date(endStr)
  while (cur <= end) {
    dates.push(cur.toISOString().split('T')[0])
    cur.setDate(cur.getDate() + 1)
  }
  return dates
}

export function formatDate(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateShort(dateStr) {
  if (!dateStr) return ''
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatTime(isoString) {
  if (!isoString) return ''
  return new Date(isoString).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function parseTimeOfDayValue(raw, fallbackDate = today()) {
  if (!raw) return { date: fallbackDate, time: '' }
  if (typeof raw !== 'string') raw = String(raw)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    const [date, time] = raw.split('T')
    return { date, time }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { date: raw, time: '' }
  }
  if (/^\d{2}:\d{2}$/.test(raw)) {
    return { date: fallbackDate, time: raw }
  }
  const parsed = new Date(raw)
  if (!Number.isNaN(parsed.getTime())) {
    const date = parsed.toISOString().split('T')[0]
    const time = parsed.toISOString().slice(11, 16)
    return { date, time }
  }
  return { date: fallbackDate, time: raw }
}

export function combineDateTimeValue(date, time) {
  if (date && time) return `${date}T${time}`
  if (date) return date
  if (time) return `${today()}T${time}`
  return ''
}

export function formatTimeOfDay(raw, fallbackDate = today()) {
  const { date, time } = parseTimeOfDayValue(raw, fallbackDate)
  if (!date) return ''
  if (!time) return formatDate(date)
  return `${formatDate(date)} ${formatTime(`${date}T${time}`)}`
}

export function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good Morning'
  if (h < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

export function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay()
}
