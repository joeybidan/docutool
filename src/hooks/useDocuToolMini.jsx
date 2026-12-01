import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DocuToolMini } from '../components/DocuToolMini.jsx'
import { DocuToolPet } from '../components/DocuToolPet.jsx'
import { PET_DOCK_KEY, readPetSession } from '../utils/petDock.js'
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

function loadPetDock() {
  try { return readPetSession(window.sessionStorage.getItem(PET_DOCK_KEY)) }
  catch { return null }
}

export function useDocuToolMini({ onNotify, onCopy, ...miniProps }) {
  const [targetWindow, setTargetWindow] = useState(null)
  const [mode, setMode] = useState(null)
  const targetRef = useRef(null)
  const restoreSizeRef = useRef({ width: 440, height: 760 })
  const [isMinimized, setIsMinimized] = useState(false)
  const [minimizedAt, setMinimizedAt] = useState(null)
  const [hasAlarmAttention, setHasAlarmAttention] = useState(false)
  const [petDock, setPetDock] = useState(loadPetDock)

  // The docked state and timer survive navigation between DocuTool focus pages.
  // No note contents are included.
  useEffect(() => {
    try {
      if (petDock) window.sessionStorage.setItem(PET_DOCK_KEY, JSON.stringify(petDock))
      else window.sessionStorage.removeItem(PET_DOCK_KEY)
    } catch {}
  }, [petDock])

  useEffect(() => {
    if (!targetWindow && !petDock) return undefined
    const refreshAlarm = () => {
      try {
        const alarms = parseClockAlarms(window.localStorage.getItem(CLOCK_ALARMS_KEY))
        setHasAlarmAttention(alarmNeedsAttention(alarms))
      } catch {
        setHasAlarmAttention(false)
      }
    }
    refreshAlarm()
    const timer = window.setInterval(refreshAlarm, 1000)
    window.addEventListener('storage', refreshAlarm)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('storage', refreshAlarm)
    }
  }, [targetWindow, petDock])

  // The browser controls PiP placement. resizeTo must be called directly from a click.
  const minimizeMini = useCallback(() => {
    const child = targetRef.current
    if (!child || child.closed) return
    const width = child.outerWidth
    const height = child.outerHeight
    restoreSizeRef.current = {
      width: width > 300 ? width : 440,
      height: height > 250 ? height : 760,
    }
    setMinimizedAt(Date.now())
    setIsMinimized(true)
    try { child.resizeTo(240, 74) } catch { /* Browser may prevent window resizing. */ }
  }, [])

  const restoreMini = useCallback(() => {
    const child = targetRef.current
    if (!child || child.closed) return
    const { width, height } = restoreSizeRef.current
    setIsMinimized(false)
    setMinimizedAt(null)
    try { child.resizeTo(width, height) } catch { /* User may resize the PiP manually. */ }
  }, [])

  const closeMini = useCallback(() => {
    const current = targetRef.current
    targetRef.current = null
    setTargetWindow(null)
    setMode(null)
    setIsMinimized(false)
    setMinimizedAt(null)
    try {
      if (current && !current.closed) current.close()
    } catch {
      // The window may already be closing.
    }
  }, [])

  // Pet Mode closes the browser frame entirely; it is tiny, but only on the DocuTool tab.
  const dockAsPet = useCallback(() => {
    closeMini()
    setPetDock({ startedAt: Date.now() })
  }, [closeMini])

  const attachWindow = useCallback((child, nextMode) => {
    if (!child) return false

    prepareMiniDocument(child)
    targetRef.current = child
    setTargetWindow(child)
    setMode(nextMode)
    setPetDock(null)
    setIsMinimized(false)
    setMinimizedAt(null)

    const handleClosed = () => {
      if (targetRef.current === child) {
        targetRef.current = null
        setTargetWindow(null)
        setMode(null)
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
          width: 440,
          height: 760,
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
          minimizedAt={minimizedAt}
          hasAlarmAttention={hasAlarmAttention}
          mode={mode}
        />,
        targetWindow.document.body,
      )
    : null

  const miniPetDock = petDock
    ? createPortal(
        <DocuToolPet
          minimizedAt={petDock.startedAt}
          hasAlarmAttention={hasAlarmAttention}
          hasUncopiedDraft={miniProps.hasUncopiedDraft}
          onRestore={openMini}
          onDismiss={() => setPetDock(null)}
        />,
        document.body,
      )
    : null

  return {
    miniPetDock,
    openMini,
    closeMini,
    miniPortal,
    isMiniOpen: Boolean(targetWindow),
    miniMode: mode,
  }
}
