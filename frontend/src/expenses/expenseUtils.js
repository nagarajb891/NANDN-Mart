const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatRupee(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

// Dates are kept as YYYY-MM-DD strings and formatted by hand to avoid timezone shifts.
export function formatDate(iso) {
  if (!iso) return '-'
  const [year, month, day] = iso.split('-')
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`
}

export function monthKey(iso) {
  return iso.slice(0, 7)
}

export function sumAmount(items) {
  return items.reduce((total, item) => total + Number(item.amount || 0), 0)
}

export function groupTotals(items, keyOf) {
  const totals = {}
  items.forEach(item => {
    const key = keyOf(item)
    const current = totals[key] || { key, total: 0, count: 0 }
    totals[key] = { key, total: current.total + Number(item.amount || 0), count: current.count + 1 }
  })
  return Object.values(totals)
}

function toUtcDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

// Week starts on Monday.
export function weekStart(iso) {
  const date = toUtcDate(iso)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

export function daysBetween(fromIso, toIso) {
  return Math.round((toUtcDate(toIso) - toUtcDate(fromIso)) / 86400000)
}
