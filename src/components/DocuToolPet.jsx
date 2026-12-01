import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { formatMinimizedElapsed } from '../utils/miniAttention.js'
import { clampPetPosition, PET_POSITION_KEY } from '../utils/petDock.js'

// An original DocuTool notepad companion. No image assets, downloads or permissions required.
export function DocuPetIcon({ size = 42 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 5V2" stroke="#2051a4" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="24" cy="4" r="2.8" fill="#6DE0C5" stroke="#2051a4" strokeWidth="1.5" />
      <path d="M11 9H32L39 16V38C39 41.3 36.3 44 33 44H13C9.7 44 7 41.3 7 38V13C7 10.8 8.8 9 11 9Z" fill="#2072E7" stroke="#123E83" strokeWidth="2" />
      <path d="M32 9V16H39" fill="#97D7FF" stroke="#123E83" strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="11" y="19" width="24" height="18" rx="7" fill="#E7F7FF" />
      <ellipse cx="18" cy="27" rx="2.2" ry="2.8" fill="#173E7C" />
      <ellipse cx="28" cy="27" rx="2.2" ry="2.8" fill="#173E7C" />
      <path d="M20 32C22 34 25 34 27 32" stroke="#173E7C" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="13.5" cy="31.5" r="2" fill="#FBA6C4" opacity=".85" />
      <circle cx="32.5" cy="31.5" r="2" fill="#FBA6C4" opacity=".85" />
      <path d="M17 43V46M30 43V46" stroke="#123E83" strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  )
}

function readSavedPosition() {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(PET_POSITION_KEY))
    if (!Number.isFinite(value?.x) || !Number.isFinite(value?.y)) return null
    return clampPetPosition(value.x, value.y, window.innerWidth, window.innerHeight)
  } catch { return null }
}

export function DocuToolPet({ minimizedAt, hasAlarmAttention, hasUncopiedDraft, onRestore, onDismiss }) {
  const [position, setPosition] = useState(readSavedPosition)
  const [now, setNow] = useState(() => Date.now())
  const dragRef = useRef(null)
  const suppressClickRef = useRef(false)
  const hasAttention = hasAlarmAttention || hasUncopiedDraft
  const status = hasAlarmAttention ? 'Timezone alarm needs attention'
    : hasUncopiedDraft ? 'An active note has not been copied' : 'Ready for your next call'

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!position) return
    try { window.sessionStorage.setItem(PET_POSITION_KEY, JSON.stringify(position)) } catch {}
  }, [position])

  useEffect(() => {
    const keepInsideViewport = () => setPosition(current => current
      ? clampPetPosition(current.x, current.y, window.innerWidth, window.innerHeight) : null)
    window.addEventListener('resize', keepInsideViewport)
    return () => window.removeEventListener('resize', keepInsideViewport)
  }, [])

  function pointerDown(event) {
    if (event.button !== 0) return
    const bounds = event.currentTarget.getBoundingClientRect()
    dragRef.current = {
      x: event.clientX, y: event.clientY,
      left: bounds.left, top: bounds.top, moved: false, pointerId: event.pointerId,
    }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
  }

  function pointerMove(event) {
    const start = dragRef.current
    if (!start || start.pointerId !== event.pointerId) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) <= 5) return
    start.moved = true
    setPosition(clampPetPosition(start.left + dx, start.top + dy, window.innerWidth, window.innerHeight))
  }

  function pointerEnd(event) {
    const start = dragRef.current
    if (!start || start.pointerId !== event.pointerId) return
    if (start.moved) suppressClickRef.current = true
    dragRef.current = null
    try { event.currentTarget.releasePointerCapture(event.pointerId) } catch {}
  }

  function restoreFromPet() {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    onRestore()
  }

  return (
    <div className={'docutool-pet' + (hasAttention ? ' docutool-pet--attention' : '')}
      style={position ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' } : undefined}
      role="group" aria-label="DocuTool Pet">
      <button type="button" className="docutool-pet__open"
        title={'Click to restore floating DocuTool Mini. Drag to move. ' + status + '. Pet is visible on this DocuTool page only.'}
        aria-label={'Restore DocuTool Mini. ' + status}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd}
        onPointerCancel={pointerEnd} onClick={restoreFromPet}>
        <span className="docutool-pet__face"><DocuPetIcon size={43} /></span>
        <time className="docutool-pet__time" aria-label="Time since Mini was tucked away">
          {formatMinimizedElapsed(minimizedAt, now)}
        </time>
        {hasAttention && <span className="docutool-pet__warning" title={status} aria-hidden="true">!</span>}
      </button>
      <button type="button" className="docutool-pet__dismiss" onClick={onDismiss}
        aria-label="Hide DocuTool Pet" title="Hide Pet. Your saved notes are kept."><X size={12} /></button>
    </div>
  )
}
