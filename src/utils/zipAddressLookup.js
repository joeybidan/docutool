// Public ZIP-area reference data, not an official USPS address-validation API.
// We never accept full street addresses, names, customer IDs or other personal data.
export const OFFICIAL_USPS_LOOKUP_URL = 'https://tools.usps.com/zip-code-lookup.htm'
export const ZIP_REFERENCE_BASE = 'https://api.zippopotam.us/us/'

const STATE_CODES = new Set(('AL AK AS AZ AR CA CO CT DE DC FL GA GU HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND MP OH OK OR PA PR RI SC SD TN TX UT VT VA VI WA WV WI WY').split(' '))

export function normalizePostalCity(value = '') {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function parseZipLookupInput({ city = '', state = '', zip = '' } = {}) {
  const cleanCity = String(city).trim().replace(/\s+/g, ' ')
  const cleanState = String(state).trim().toUpperCase()
  const cleanZip = String(zip).trim()

  if (cleanCity.length > 65 || (cleanCity && !/^[\p{L}\p{M} .'-]+$/u.test(cleanCity))) {
    throw new Error('Enter a city name only, without a street address or house number.')
  }
  if (cleanState && !STATE_CODES.has(cleanState)) {
    throw new Error('Enter a valid 2-letter U.S. state or territory code (for example, NY).')
  }
  if (cleanZip && !/^\d{5}(?:-\d{4})?$/.test(cleanZip)) {
    throw new Error('Enter a 5-digit U.S. ZIP code. ZIP+4 is also accepted.')
  }
  if (!cleanZip && (!cleanCity || !cleanState)) {
    throw new Error('Enter a ZIP code, or enter both a city and a state.')
  }
  return { city: cleanCity, state: cleanState, zip: cleanZip.slice(0, 5) }
}

function nonEmptyString(value) {
  return typeof value === 'string' ? value.trim().slice(0, 90) : ''
}

export async function lookupZipAndCity(input, options = {}) {
  const parsed = parseZipLookupInput(input)
  const fetcher = options.fetchImpl || globalThis.fetch
  const byZip = Boolean(parsed.zip)
  const uri = byZip
    ? ZIP_REFERENCE_BASE + parsed.zip
    : ZIP_REFERENCE_BASE + parsed.state.toLowerCase() + '/' + encodeURIComponent(parsed.city)
  const response = await fetcher(uri, { signal: options.signal })
  if (response.status === 404) {
    throw new Error(byZip
      ? 'This ZIP was not found in the reference directory. Confirm using USPS.'
      : 'No ZIPs were returned for that city and state. Try USPS for recognized city names.')
  }
  if (!response.ok) throw new Error('ZIP lookup is currently unavailable. Please use the official USPS lookup.')
  const data = await response.json()
  if (!Array.isArray(data?.places) || data.places.length === 0) {
    throw new Error('No usable location information was returned. Please check directly with USPS.')
  }

  if (byZip) {
    const places = data.places
      .map(place => ({
        city: nonEmptyString(place?.['place name']),
        state: nonEmptyString(place?.['state abbreviation']).toUpperCase(),
      }))
      .filter(place => place.city && STATE_CODES.has(place.state))
    if (!places.length) throw new Error('The ZIP reference is incomplete. Please confirm with USPS.')
    const states = [...new Set(places.map(place => place.state))]
    const cities = [...new Set(places.map(place => place.city))]
    const stateMatch = !parsed.state || places.some(place => place.state === parsed.state)
    const cityMatch = !parsed.city || places.some(place => normalizePostalCity(place.city) === normalizePostalCity(parsed.city))
    return {
      mode: 'zip',
      zip: parsed.zip,
      states,
      cities,
      stateMatch,
      cityMatch,
      needsReview: !stateMatch || !cityMatch,
      requestedCity: parsed.city,
      requestedState: parsed.state,
      source: 'Zippopotam.us ZIP reference (not USPS verification)',
    }
  }

  const zipCodes = [...new Set(data.places
    .map(place => nonEmptyString(place?.['post code']))
    .filter(code => /^\d{5}$/.test(code)))].sort()
  if (!zipCodes.length) throw new Error('No valid ZIP codes were returned. Confirm with USPS.')
  return {
    mode: 'city',
    city: parsed.city,
    state: parsed.state,
    zipCodes,
    needsReview: false,
    source: 'Zippopotam.us ZIP reference (not USPS verification)',
  }
}

export function formatZipReferenceForNote(result) {
  if (!result) return ''
  if (result.mode === 'zip') {
    const cityList = result.cities.slice(0, 3).join(', ')
    return [
      'ZIP AREA LOOKUP (reference only — not USPS address verified)',
      'ZIP: ' + result.zip,
      'Listed location: ' + cityList + (result.cities.length > 3 ? ' (and others)' : '') + ', ' + result.states.join('/'),
      result.needsReview ? 'Entered city/state may differ. Confirm with USPS before using.' : 'Confirm any full mailing address separately with USPS.',
    ].join('\n')
  }
  return [
    'CITY / STATE ZIP LOOKUP (reference only — not USPS address verified)',
    'Location: ' + result.city + ', ' + result.state,
    'Possible ZIP codes: ' + result.zipCodes.slice(0, 12).join(', ') +
      (result.zipCodes.length > 12 ? ' (and ' + (result.zipCodes.length - 12) + ' more)' : ''),
    'Confirm the correct ZIP for a specific street address with USPS.',
  ].join('\n')
}
