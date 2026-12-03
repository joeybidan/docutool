import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2, ChevronDown, ChevronRight, ExternalLink,
  FilePlus2, LoaderCircle, MapPin, SearchCheck, ShieldCheck, TriangleAlert,
} from 'lucide-react'
import {
  OFFICIAL_USPS_LOOKUP_URL,
  lookupZipAndCity,
  formatZipReferenceForNote,
} from '../utils/zipAddressLookup.js'

export function ZipAddressCheck({ compact = false, onAddToNote, noteName }) {
  const [expanded, setExpanded] = useState(false)
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [zip, setZip] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [noteFeedback, setNoteFeedback] = useState('')
  const abortRef = useRef(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  function changeField(setter, value) {
    abortRef.current?.abort()
    setter(value)
    setResult(null)
    setError('')
    setLoading(false)
    setNoteFeedback('')
  }

  async function check(event) {
    event.preventDefault()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setResult(null)
    setError('')
    setNoteFeedback('')

    try {
      const found = await lookupZipAndCity({ city, state, zip }, { signal: controller.signal })
      if (!controller.signal.aborted) setResult(found)
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason?.message || 'Could not look up this ZIP or city. Try USPS directly.')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  function addToNote() {
    if (!result || !onAddToNote) return
    const block = formatZipReferenceForNote(result)
    if (!block) return
    onAddToNote(block)
    setNoteFeedback('Reference details added to ' + (noteName || 'your active note') + '.')
  }

  return (
    <section className={`zip-check${compact ? ' zip-check--compact' : ''}`}
      aria-label="ZIP and address checking tools">
      <button type="button" className="zip-check__toggle" aria-expanded={expanded}
        onClick={() => setExpanded(current => !current)}>
        <span className="zip-check__identity">
          <MapPin size={16} aria-hidden="true" />
          <strong>Address &amp; ZIP Checker</strong>
          <small>City / state / ZIP + USPS lookup</small>
        </span>
        <span className="zip-check__expand">
          {expanded ? 'Hide' : 'Expand'}
          {expanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
        </span>
      </button>

      {expanded && (
        <div className="zip-check__content">
          <div className="zip-check__intro">
            <SearchCheck size={16} aria-hidden="true" />
            <p><strong>Quick ZIP reference.</strong> Enter a ZIP to see its listed city/state, or enter a city and state to find possible ZIPs. This is not USPS address verification.</p>
          </div>

          <form className="zip-check__form" onSubmit={check} autoComplete="off">
            <label className="zip-check__city">
              <span>City <small>(optional with ZIP)</small></span>
              <input value={city} onChange={e => changeField(setCity, e.target.value)}
                placeholder="e.g., Brooklyn" aria-label="City name, no street address"
                maxLength={65} spellCheck="false" />
            </label>
            <label className="zip-check__state">
              <span>State</span>
              <input value={state} onChange={e => changeField(setState, e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2))}
                placeholder="NY" aria-label="Two-letter state code"
                maxLength={2} spellCheck="false" />
            </label>
            <label className="zip-check__zip">
              <span>ZIP <small>(optional with city/state)</small></span>
              <input value={zip} onChange={e => changeField(setZip, e.target.value)}
                placeholder="11201" aria-label="Five-digit ZIP code"
                inputMode="numeric" maxLength={10} spellCheck="false" />
            </label>
            <button className="zip-check__submit" type="submit" disabled={loading}>
              {loading ? <LoaderCircle size={15} aria-hidden="true" /> : <SearchCheck size={15} aria-hidden="true" />}
              {loading ? 'Looking up…' : 'Check location'}
            </button>
          </form>
          <p className="zip-check__privacy">ZIP and city searches use a public postal reference, not USPS. Do not enter street addresses or customer details.</p>

          {error && <p className="zip-check__error" role="alert"><TriangleAlert size={16} aria-hidden="true" /> {error}</p>}
          {result && (
            <div className={`zip-check__result${result.needsReview ? ' zip-check__result--review' : ''}`} role="status">
              <div className="zip-check__result-title">
                {result.needsReview ? <TriangleAlert size={17} aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />}
                <div>
                  <strong>{result.needsReview ? 'Location needs a second look' : 'ZIP reference found'}</strong>
                  <small>Public reference data · not an official USPS verification</small>
                </div>
              </div>
              {result.mode === 'zip' ? (
                <div className="zip-check__result-body">
                  <div className="zip-check__zip-tag">{result.zip}</div>
                  <div className="zip-check__listed">
                    <span>Listed city / state</span>
                    <strong>{result.cities.slice(0, 4).join(', ')}{result.cities.length > 4 ? '…' : ''} · {result.states.join(' / ')}</strong>
                    {result.needsReview
                      ? <small>The entered city or state is not in this reference. USPS may recognize additional city names—check the official site before making a correction.</small>
                      : <small>ZIP and any entered city/state are consistent with this directory. This does not validate a street address.</small>}
                  </div>
                </div>
              ) : (
                <div className="zip-check__city-result">
                  <strong>Possible ZIPs for {result.city}, {result.state}</strong>
                  <div className="zip-check__zip-list">
                    {result.zipCodes.slice(0, 14).map(code => <span key={code}>{code}</span>)}
                    {result.zipCodes.length > 14 && <span>+{result.zipCodes.length - 14} more</span>}
                  </div>
                  <small>A city may have multiple ZIPs. USPS can identify the right one for an individual street address.</small>
                </div>
              )}
              {onAddToNote && (
                <button type="button" className="zip-check__add" onClick={addToNote}>
                  <FilePlus2 size={14} aria-hidden="true" /> Add ZIP reference to note
                </button>
              )}
              {noteFeedback && <p className="zip-check__feedback" role="status">{noteFeedback}</p>}
            </div>
          )}

          <div className="zip-check__usps">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>Need to verify a full street address?</strong>
              <p>Use the official USPS Address Lookup. Enter the street address on USPS directly; DocuTool does not send it anywhere.</p>
              <a href={OFFICIAL_USPS_LOOKUP_URL} target="_blank" rel="noopener noreferrer"
                aria-label="Open USPS official ZIP and address lookup in a new tab">
                Open official USPS lookup <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
