import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DocuToolMini } from '../components/DocuToolMini.jsx'
import { FULL_MINI_SIZE, COMPACT_PIP_SIZE, PET_PIP_SIZE, getRestoreSize } from '../utils/petDock.js'
import { CLOCK_ALARMS_KEY, parseClockAlarms } from '../utils/clockAlarms.js'
import { alarmNeedsAttention } from '../utils/miniAttention.js'

function prepareMiniDocument(targetWindow) {
  const targetDocument = targetWindow.document
  targetDocument.title = 'DocuTool Mini'
  targetDocument.head.innerHTML = ''
  targetDocument.body.innerHTML = ''
  targetDocument.documentElement.className = 'docutool-mini-document'
  targetDocument.body.className = 'docutool-mini-body'

  const viewport = targetDocument.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width, initial-scale=1'
  targetDocument.head.appendChild(viewport)

  document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
    targetDocument.head.appendChild(node.cloneNode(true))
  })
}

export function useDocuToolMini({ onNotify, onCopy, ...miniProps }) {
  const [targetWindow, setTargetWindow] = useState(null)
  const [mode, setMode] = useState(null)
  const targetRef = useRef(null)
  const restoreSizeRef = useRef({ width: 440, height: 760 })
  const [isMinimized, setIsMinimized] = useState(false)
  const [minimizedAt, setMinimizedAt] = useState(null)
  const [hasAlarmAttention, setHasAlarmAttention] = useState(false)
  const [isPetMode, setIsPetMode] = useState(false)

  useEffect(() => {
    if (!targetWindow) return undefined
    const refreshAlarm = () => {
      try {
        const alarms = parseClockAlarms(window.localStorage.getItem(CLOCK_ALARMS_KEY))
        setHasAlarmAttention(alarmNeedsAttention(alarms))
      } catch {
        setHasAlarmAttention(false)
      }
    }
    refreshAlarm()
    // Keep the alarm check ticking in the visible PiP context while DocuTool is in the background.
    const timerWindow = targetWindow?.closed ? window : targetWindow
    const timer = timerWindow.setInterval(refreshAlarm, 1000)
    window.addEventListener('storage', refreshAlarm)
    return () => {
      timerWindow.clearInterval(timer)
      window.removeEventListener('storage', refreshAlarm)
    }
  }, [targetWindow])

  // Keep the browser's always-on-top PiP open. Resize only on a user click.
  const collapseMini = useCallback((petMode) => {
    const child = targetRef.current
    if (!child || child.closed) return
    if (!isMinimized) {
      restoreSizeRef.current = getRestoreSize(child.outerWidth, child.outerHeight)
    }
    setMinimizedAt(current => current ?? Date.now())
    setIsPetMode(petMode)
    setIsMinimized(true)
    const size = petMode ? PET_PIP_SIZE : COMPACT_PIP_SIZE
    try { child.resizeTo(size.width, size.height) }
    catch { /* Browser or enterprise policy may restrict resizing. */ }
  }, [isMinimized])

  const minimizeMini = useCallback(() => collapseMini(false), [collapseMini])
  const dockAsPet = useCallback(() => collapseMini(true), [collapseMini])

  const restoreMini = useCallback(() => {
    const child = targetRef.current
    if (!child || child.closed) return
    setIsMinimized(false)
    setIsPetMode(false)
    setMinimizedAt(null)
    const size = restoreSizeRef.current
    try { child.resizeTo(size.width, size.height) }
    catch { /* Manual resize is still available if Chrome blocks this request. */ }
  }, [])

  const closeMini = useCallback(() => {
    const current = targetRef.current
    targetRef.current = null
    setTargetWindow(null)
    setMode(null)
    setIsMinimized(false)
    setIsPetMode(false)
    setMinimizedAt(null)
    try { if (current && !current.closed) current.close() }
    catch { /* Window may already be closed. */ }
  }, [])

  const attachWindow = useCallback((child, nextMode) => {
    if (!child) return false

    prepareMiniDocument(child)
    targetRef.current = child
    setTargetWindow(child)
    setMode(nextMode)
    setIsPetMode(false)
    setIsMinimized(false)
    setMinimizedAt(null)

    const handleClosed = () => {
      if (targetRef.current === child) {
        targetRef.current = null
        setTargetWindow(null)
        setMode(null)
        setIsPetMode(false)
        setIsMinimized(false)
        setMinimizedAt(null)
      }
    }

    child.addEventListener('pagehide', handleClosed, { once: true })
    child.addEventListener('beforeunload', handleClosed, { once: true })
    return true
  }, [])

  const openMini = useCallback(async () => {
    const existing = targetRef.current
    if (existing && !existing.closed) {
      if (isMinimized) restoreMini()
      try { existing.focus() } catch {}
      return
    }

    if (window.documentPictureInPicture?.requestWindow) {
      try {
        const pipWindow = await window.documentPictureInPicture.requestWindow({
          width: FULL_MINI_SIZE.width,
          height: FULL_MINI_SIZE.height,
        })
        attachWindow(pipWindow, 'pip')
        return
      } catch (error) {
        console.warn('Document Picture-in-Picture is unavailable; trying a popup fallback.', error)
      }
    }

    const popup = window.open(
      '',
      'docutool-mini',
      'popup=yes,width=440,height=760,resizable=yes,scrollbars=yes',
    )

    if (!popup) {
      onNotify(
        'DocuTool Mini was blocked by the browser. Allow pop-ups for DocuTool, then try Open Mini again.',
        'error',
      )
      return
    }

    attachWindow(popup, 'popup')
    onNotify('Always-on-top mode is unavailable here, so DocuTool Mini opened as a compact window.')
  }, [attachWindow, onNotify, isMinimized, restoreMini])

  useEffect(() => () => {
    const current = targetRef.current
    if (current && !current.closed) {
      try { current.close() } catch {}
    }
  }, [])

  const miniPortal = targetWindow
    ? createPortal(
        <DocuToolMini
          {...miniProps}
          onCopy={() => onCopy?.(targetWindow)}
          onClose={closeMini}
          onMinimize={minimizeMini}
          onDockPet={dockAsPet}
          onRestore={restoreMini}
          isMinimized={isMinimized}
          isPetMode={isPetMode}
          minimizedAt={minimizedAt}
          hasAlarmAttention={hasAlarmAttention}
          mode={mode}
        />,
        targetWindow.document.body,
      )
    : null

  return {
    openMini,
    closeMini,
    miniPortal,
    isMiniOpen: Boolean(targetWindow),
    miniMode: mode,
  }
}
