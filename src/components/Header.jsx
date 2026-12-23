import { ClipboardList, Settings } from 'lucide-react'
import { HourlyQuote } from './HourlyQuote.jsx'
import { QuickAccessLinks } from './QuickAccessLinks.jsx'
import { Button } from './ui/Button.jsx'
import { TimezoneClocks } from './TimezoneClocks.jsx'
import { VisitorCounter } from './VisitorCounter.jsx'

export function Header({ onOpenAdmin, onOpenMini, showVisitorCounter = true }) {
  return (
    <header className="app-header">
      <div className="brand-group">
        <a className="brand" href="/" aria-label="DocuTool home — return to dashboard" title="Return to DocuTool dashboard">
          Docu<span>Tool</span>
        </a>
        <HourlyQuote />
        {showVisitorCounter && <VisitorCounter />}
      </div>

      <QuickAccessLinks onOpenMini={onOpenMini} />

      <div className="header-utilities">
        <TimezoneClocks />
        <a className="button button--ghost button--small" href="/coaching" style={{display: 'inline-flex', alignItems: 'center', gap: 6}}><ClipboardList size={15} aria-hidden="true" /> Coaching (Demo)</a>
        <Button variant="ghost" size="small" onClick={onOpenAdmin}>
          <Settings size={15} aria-hidden="true" />
          Admin
        </Button>
      </div>
    </header>
  )
}
