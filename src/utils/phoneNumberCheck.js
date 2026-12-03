// Privacy-first, offline North American phone NUMBER FORMAT check.
// This does not query a carrier or verify that a line is active, reachable,
// owned by a caller, or capable of SMS. No numbers are sent to other services.
export const PHONE_LOOKUP_URL = 'https://www.phonevalidator.com/'

const NANP_TOLL_FREE_AREAS = new Set(['800', '833', '844', '855', '866', '877', '888'])

function outcome(status, headline, explanation, extras = {}) {
  return {
    status,
    headline,
    explanation,
    formatted: '',
    e164: '',
    lastFour: '',
    numberingCategory: 'Not confirmed',
    lineType: 'Not verified',
    carrier: 'Not available',
    sms: 'Not verified',
    origin: 'Not available',
    ...extras,
  }
}

export function checkPhoneNumber(rawValue) {
  const input = String(rawValue ?? '').trim()
  if (!input) {
    return outcome('invalid', 'Enter a phone number', 'Type a 10-digit U.S./Canada number or +1 followed by 10 digits.')
  }
  if (input.length > 40 || !/^\+?[0-9()\-\.\s]+$/.test(input) || (input.match(/\+/g) || []).length > 1) {
    return outcome('invalid', 'Number needs correction', 'Enter digits with optional spaces, parentheses, +1 or hyphens. Remove names, extensions and other text.')
  }
  const digits = input.replace(/\D/g, '')
  if (input.startsWith('+') && !digits.startsWith('1')) {
    return outcome('unsupported', 'International number', 'This quick check currently supports +1 numbers (U.S., Canada and other North American Numbering Plan regions). Use a qualified phone-number service for other countries.')
  }
  let local = digits
  if (digits.length === 11 && digits.startsWith('1')) local = digits.slice(1)
  if (local.length !== 10) {
    return outcome('invalid', 'Wrong number length', 'A standard +1 phone number has 10 digits after the country code. This does not match.')
  }

  const area = local.slice(0, 3)
  const exchange = local.slice(3, 6)
  const suffix = local.slice(6)
  const formatted = '(' + area + ') ' + exchange + '-' + suffix
  const extras = {
    formatted,
    e164: '+1' + local,
    lastFour: suffix,
    numberingCategory: NANP_TOLL_FREE_AREAS.has(area) ? 'Toll-free numbering range' : 'Standard +1 number pattern',
    origin: NANP_TOLL_FREE_AREAS.has(area) ? 'Toll-free range (no geographic origin)' : 'Not verified (area code is not a current location)',
  }

  if (!/^[2-9]/.test(area) || !/^[2-9]/.test(exchange) || exchange.slice(1) === '11') {
    return outcome('invalid', 'Number pattern is not valid', 'Its area code or local exchange does not match basic North American numbering rules. This is not a live phone-line test.', extras)
  }

  // NANPA reserves NPA-555-0100 through NPA-555-0199 as fictional/non-working.
  if (exchange === '555' && Number(suffix) >= 100 && Number(suffix) <= 199) {
    return outcome('reserved', 'Reserved / fictional number', 'This number is in the NANPA 555-0100 through 555-0199 fictional-number range and is not for ordinary subscriber service.', {
      ...extras,
      numberingCategory: 'Fictitious reserved range',
    })
  }

  return outcome('plausible', 'Number format looks plausible',
    'The number follows basic North American numbering rules. This does NOT prove that it exists, is active, is safe to call, or can receive texts.', extras)
}

export function phoneCheckNoteSummary(result) {
  if (!result || !result.lastFour) return ''
  const labels = {
    plausible: 'Format plausible (NOT verified active)',
    reserved: 'Known fictitious/reserved number',
    invalid: 'Does not match basic numbering rules',
  }
  return [
    'PHONE NUMBER SCREEN (local format check only)',
    'Number ending: ••••' + result.lastFour,
    'Result: ' + (labels[result.status] || 'Needs verification'),
    'Line type / carrier / SMS: Not verified.',
    'No network/ownership check performed; confirm using an approved lookup provider.',
  ].join('\n')
}
