import test from 'node:test'
import assert from 'node:assert/strict'
import { parseZipLookupInput, normalizePostalCity, lookupZipAndCity, formatZipReferenceForNote } from '../src/utils/zipAddressLookup.js'

test('ZIP-only lookup and ZIP+4 accept strictly postal input', () => {
  assert.deepEqual(parseZipLookupInput({ zip: '11201-1234' }), { city: '', state: '', zip: '11201' })
  assert.deepEqual(parseZipLookupInput({ city: 'Brooklyn', state: 'ny', zip: '11201' }),
    { city: 'Brooklyn', state: 'NY', zip: '11201' })
  assert.throws(() => parseZipLookupInput({ city: '123 Main Street', state: 'NY', zip: '11201' }), /city name only/)
  assert.throws(() => parseZipLookupInput({ state: 'XX', zip: '11201' }), /state or territory/)
  assert.deepEqual(parseZipLookupInput({ city: 'Brooklyn', state: 'NY' }),
    { city: 'Brooklyn', state: 'NY', zip: '' })
  assert.throws(() => parseZipLookupInput({ city: 'Brooklyn' }), /ZIP code, or enter both a city/)
  assert.throws(() => parseZipLookupInput({ state: 'NY' }), /ZIP code, or enter both a city/)
  assert.throws(() => parseZipLookupInput({ zip: '123456' }), /5-digit/)
  assert.deepEqual(parseZipLookupInput({ city: 'St. Louis', state: 'MO' }),
    { city: 'St. Louis', state: 'MO', zip: '' })
})

test('City comparison ignores punctuation and diacritics but not different names', () => {
  assert.equal(normalizePostalCity('St. Louis'), normalizePostalCity('St Louis'))
  assert.equal(normalizePostalCity('San José'), normalizePostalCity('San Jose'))
  assert.notEqual(normalizePostalCity('Brooklyn'), normalizePostalCity('Queens'))
})

test('ZIP results cross-check city and state without claiming USPS certification', async () => {
  const calls = []
  const fetchImpl = async (url) => {
    calls.push(url)
    return { ok: true, status: 200, json: async () => ({
      places: [
        { 'place name': 'Brooklyn', 'state abbreviation': 'NY' },
        { 'place name': 'Kings County', 'state abbreviation': 'NY' },
      ],
    }) }
  }
  const found = await lookupZipAndCity({ zip: '11201', city: 'Brooklyn', state: 'NY' }, { fetchImpl })
  assert.equal(calls[0], 'https://api.zippopotam.us/us/11201')
  assert.equal(found.needsReview, false)
  assert.equal(found.cities.length, 2)
  assert.match(formatZipReferenceForNote(found), /not USPS address verified/)
  const mismatch = await lookupZipAndCity({ zip: '11201', city: 'Queens', state: 'CA' }, { fetchImpl })
  assert.equal(mismatch.needsReview, true)
  assert.equal(mismatch.cityMatch, false)
  assert.equal(mismatch.stateMatch, false)
})

test('City/state lookup lists distinct ZIPs, with no customer data sent', async () => {
  const fetched = []
  const fetchImpl = async (url) => {
    fetched.push(url)
    return { ok: true, status: 200, json: async () => ({
      places: [
        { 'post code': '11201' }, { 'post code': '11215' }, { 'post code': '11201' },
        { 'post code': 'INVALID' },
      ],
    }) }
  }
  const result = await lookupZipAndCity({ city: 'Brooklyn', state: 'NY' }, { fetchImpl })
  assert.deepEqual(result.zipCodes, ['11201', '11215'])
  assert.equal(fetched[0], 'https://api.zippopotam.us/us/ny/Brooklyn')
})

test('No ZIP result and server errors direct users to official USPS', async () => {
  await assert.rejects(() => lookupZipAndCity({ zip: '00000' }, {
    fetchImpl: async () => ({ status: 404, ok: false }),
  }), /Confirm using USPS/)
  await assert.rejects(() => lookupZipAndCity({ zip: '11201' }, {
    fetchImpl: async () => ({ status: 502, ok: false }),
  }), /official USPS lookup/)
  await assert.rejects(() => lookupZipAndCity({ zip: '11201' }, {
    fetchImpl: async () => ({ status: 200, ok: true, json: async () => ({ places: [] }) }),
  }), /No usable location/)
})
