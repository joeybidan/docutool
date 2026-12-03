import { useState } from 'react'
import {
  CheckCircle2, ChevronDown, ChevronRight, ClipboardCopy,
  ExternalLink, FilePlus2, Info, Phone, RotateCcw, ShieldAlert, Smartphone,
  TriangleAlert, Wifi,
} from 'lucide-react'
import { checkPhoneNumber, phoneCheckNoteSummary, PHONE_LOOKUP_URL } from '../utils/phoneNumberCheck.js'

export function PhoneNumberCheck({ compact = false, onAddToNote, noteName }) {
  const [expanded, setExpanded] = useState(false)
  const [value, setValue] = useState('')
  const [result, setResult] = useState(null)
  const [feedback, setFeedback] = useState('')

  function check(event) {
    event.preventDefault()
    setResult(checkPhoneNumber(value))
    setFeedback('')
  }

  function clear() {
    setValue('')
    setResult(null)
    setFeedback('')
  }

  async function copyNumber() {
    if (!result?.e164) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard not available')
      await navigator.clipboard.writeText(result.e164)
      setFeedback('Phone number copied. You can paste it into your approved lookup site.')
    } catch {
      setFeedback('Copy unavailable here. Select and copy the number manually.')
    }
  }

  function addToNote() {
    if (!result || !onAddToNote) return
    const note = phoneCheckNoteSummary(result)
    if (!note) return
    onAddToNote(note)
    setFeedback('Masked check summary added to ' + (noteName || 'your active note') + '.')
  }

  const bad = result && ['invalid', 'reserved'].includes(result.status)
  const positive = result?.status === 'plausible'

  return (
    <section className={`phone-check${compact ? ' phone-check--compact' : ''}`}
      aria-label="Phone number format checker">
      <button type="button" className="phone-check__toggle" aria-expanded={expanded}
        onClick={() => setExpanded(current => !current)}>
        <span className="phone-check__identity">
          <Phone size={16} aria-hidden="true" />
          <strong>Phone Number Checker</strong>
          <small>Format, known fake ranges &amp; detailed lookup</small>
        </span>
        <span className="phone-check__expand">
          {expanded ? 'Hide' : 'Expand'}
          {expanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
        </span>
      </button>

      {expanded && (
        <div className="phone-check__content">
          <div className="phone-check__intro">
            <Info size={16} aria-hidden="true" />
            <p><strong>Quick local check.</strong> Identify invalid-looking or known fictional +1 numbers without leaving DocuTool. A real carrier lookup is needed to identify mobile, landline or VoIP.</p>
          </div>

          <form className="phone-check__form" onSubmit={check} autoComplete="off">
            <label>
              <span>Phone number <small>(U.S. / Canada / +1 regions)</small></span>
              <input type="tel" inputMode="tel" autoComplete="off" spellCheck="false"
                aria-label="Phone number for local format check" placeholder="Enter a 10-digit number"
                maxLength={40} value={value}
                onChange={event => { setValue(event.target.value); setResult(null); setFeedback('') }} />
            </label>
            <button type="submit" className="phone-check__submit">Check number</button>
            <button type="button" className="phone-check__clear" onClick={clear} aria-label="Clear phone number check">
              <RotateCcw size={15} aria-hidden="true" /> Clear
            </button>
          </form>
          <p className="phone-check__privacy">
            This first check runs only in your browser. No number is uploaded, tracked, or saved by DocuTool.
          </p>

          {result && (
            <div className={`phone-check__result${bad ? ' phone-check__result--bad' : ''}${positive ? ' phone-check__result--possible' : ''}`}
              role="status">
              <div className="phone-check__result-heading">
                {bad ? <TriangleAlert size={20} aria-hidden="true" />
                  : positive ? <CheckCircle2 size={20} aria-hidden="true" />
                    : <Info size={20} aria-hidden="true" />}
                <div>
                  <strong>{result.headline}</strong>
                  {result.formatted && <span className="phone-check__number">{result.formatted}</span>}
                  <p>{result.explanation}</p>
                </div>
              </div>

              {result.formatted && (
                <>
                  <div className="phone-check__result-grid">
                    <div className="phone-check__metric">
                      <span>NUMBER PATTERN</span>
                      <strong>{result.numberingCategory}</strong>
                    </div>
                    <div className="phone-check__metric">
                      <span>LINE TYPE</span>
                      <strong>{result.lineType}</strong>
                      <small>Mobile / landline / VoIP requires carrier data</small>
                    </div>
                    <div className="phone-check__metric">
                      <span>TEXT MESSAGE SUPPORT</span>
                      <strong>{result.sms}</strong>
                      <small>Even some landlines and VoIP services accept SMS</small>
                    </div>
                    <div className="phone-check__metric">
                      <span>PHONE CARRIER</span>
                      <strong>{result.carrier}</strong>
                    </div>
                    <div className="phone-check__metric phone-check__metric--wide">
                      <span>NUMBER ORIGIN</span>
                      <strong>{result.origin}</strong>
                      <small>An area code cannot reveal a person's current location.</small>
                    </div>
                  </div>
                  <div className="phone-check__note-actions">
                    <button type="button" onClick={copyNumber} className="phone-check__copy">
                      <ClipboardCopy size={15} aria-hidden="true" /> Copy number
                    </button>
                    {onAddToNote && (
                      <button type="button" onClick={addToNote} className="phone-check__copy">
                        <FilePlus2 size={15} aria-hidden="true" /> Add masked result to note
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {feedback && <p className="phone-check__feedback" role="status">{feedback}</p>}

          <div className="phone-check__provider">
            <div className="phone-check__provider-icon"><Smartphone size={21} aria-hidden="true" /></div>
            <div>
              <strong>Need mobile, landline, VoIP, carrier or texting details?</strong>
              <p>
                Use an authorized carrier-data lookup. PhoneValidator.com offers detailed line type,
                carrier, original region and SMS-routing information for business use.
                Results are estimates, not proof of ownership, consent or delivery.
              </p>
              <a href={PHONE_LOOKUP_URL} target="_blank" rel="noopener noreferrer">
                Open PhoneValidator free lookup <ExternalLink size={14} aria-hidden="true" />
              </a>
              <small>Check company privacy rules before entering a caller's number on another site. The number is not sent automatically.</small>
            </div>
          </div>
          <div className="phone-check__advisory">
            <ShieldAlert size={16} aria-hidden="true" />
            <span>A plausible number may still be disconnected or unassigned. Do not mark someone unreachable, textable, or fraudulent based only on this format screen.</span>
          </div>
        </div>
      )}
    </section>
  )
}
