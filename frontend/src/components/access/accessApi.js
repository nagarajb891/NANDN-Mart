export const ACTION_ORDER = ['View', 'Create', 'Update', 'Void', 'Delete', 'Export', 'Approve']

export async function requestJson(url, { method = 'GET', body } = {}) {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const text = await response.text()
    let message = `Request failed (${response.status})`
    try {
      const parsed = JSON.parse(text)
      message = parsed.message || parsed.error || message
    } catch {
      if (text) message = text
    }
    throw new Error(message)
  }
  if (response.status === 204) return null
  return response.json()
}

export function toPermissionCodes(items) {
  return (items || []).map(item => (typeof item === 'string' ? item : item.code))
}

export function formatDateTime(value, fallback = '—') {
  return value ? new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : fallback
}
