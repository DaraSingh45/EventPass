const locale = 'en-IN'

export const formatDate = (value) =>
  new Date(value).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export const formatTime = (value) =>
  new Date(value).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: true })

export const formatDateTime = (value) => `${formatDate(value)}, ${formatTime(value)}`

export function formatTimeRange(start, end) {
  const s = new Date(start)
  const e = new Date(end)
  const sameDay = s.toDateString() === e.toDateString()
  return sameDay ? `${formatTime(s)} to ${formatTime(e)}` : `${formatDateTime(s)} to ${formatDateTime(e)}`
}

export function dateParts(value) {
  const d = new Date(value)
  return {
    day: d.getDate(),
    month: d.toLocaleDateString(locale, { month: 'short' }),
    weekday: d.toLocaleDateString(locale, { weekday: 'short' }),
  }
}

// "in 3 days", "in 2 hours", "5 minutes ago"
export function relativeTime(value) {
  const diff = new Date(value).getTime() - Date.now()
  const units = [
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000],
  ]
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  for (const [unit, ms] of units) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit)
  }
  return 'just now'
}

export function eventPhase(event) {
  const now = Date.now()
  if (event.status === 'cancelled') return 'cancelled'
  if (new Date(event.endsAt).getTime() < now) return 'ended'
  if (new Date(event.startsAt).getTime() <= now) return 'live'
  return 'upcoming'
}

// <input type="datetime-local"> needs "YYYY-MM-DDTHH:mm" in local time.
export function toLocalInput(value) {
  if (!value) return ''
  const d = new Date(value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// EP-3F9A...  ->  EP-3F9A 21C0 ... (easier to read aloud at the gate)
export const groupCode = (code = '') =>
  code
    .replace(/^EP-/, '')
    .match(/.{1,4}/g)
    ?.join(' ') ?? code
