// Local-only draft state: no note content or fingerprint is sent to a server.
export function fingerprintNote(text = '', html = '') {
  let hash = 2166136261
  const value = String(text) + '\u0000' + String(html)
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return value.length + ':' + (hash >>> 0).toString(16)
}

export function hasUncopiedDraft(text, html, lastCopiedFingerprint) {
  return Boolean(text?.trim()) && fingerprintNote(text, html) !== lastCopiedFingerprint
}

export function alarmNeedsAttention(alarms, now = Date.now()) {
  return Object.values(alarms || {}).some(alarm =>
    alarm && (alarm.status === 'ringing' ||
      (alarm.status === 'armed' && Number.isFinite(alarm.at) && alarm.at <= now)))
}

export function formatMinimizedElapsed(startedAt, now = Date.now()) {
  if (!Number.isFinite(startedAt) || startedAt <= 0) return '00:00'
  const total = Math.max(0, Math.floor((now - startedAt) / 1000))
  const seconds = String(total % 60).padStart(2, '0')
  const minutes = String(Math.floor(total / 60) % 60).padStart(2, '0')
  const hours = Math.floor(total / 3600)
  return hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`
}
