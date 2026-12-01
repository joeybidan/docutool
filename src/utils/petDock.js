export const PET_DOCK_KEY = 'docutool:pet-dock:v1'
export const PET_POSITION_KEY = 'docutool:pet-position:v1'
export const PET_SIZE = { width: 68, height: 82 }

export function clampPetPosition(x, y, viewportWidth, viewportHeight) {
  const margin = 6
  return {
    x: Math.max(margin, Math.min(Math.max(margin, viewportWidth - PET_SIZE.width - margin), Math.round(x))),
    y: Math.max(margin, Math.min(Math.max(margin, viewportHeight - PET_SIZE.height - margin), Math.round(y))),
  }
}

export function readPetSession(raw, now = Date.now()) {
  try {
    const parsed = JSON.parse(raw)
    const startedAt = parsed?.startedAt
    if (!Number.isFinite(startedAt) || startedAt <= 0 || startedAt > now + 1000) return null
    return { startedAt }
  } catch { return null }
}
