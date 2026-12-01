// Chrome can clamp requested Document PiP dimensions to its own limits.
export const FULL_MINI_SIZE = Object.freeze({ width: 440, height: 760 })
export const COMPACT_PIP_SIZE = Object.freeze({ width: 240, height: 106 })
export const PET_PIP_SIZE = Object.freeze({ width: 112, height: 128 })

// Never save collapsed dimensions as the expanded window size.
export function getRestoreSize(width, height) {
  return {
    width: Number.isFinite(width) && width >= 300 ? width : FULL_MINI_SIZE.width,
    height: Number.isFinite(height) && height >= 250 ? height : FULL_MINI_SIZE.height,
  }
}
