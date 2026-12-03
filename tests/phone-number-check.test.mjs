import test from 'node:test'
import assert from 'node:assert/strict'
import { checkPhoneNumber, phoneCheckNoteSummary } from '../src/utils/phoneNumberCheck.js'

test('handles properly formatted ten digit and +1 numbers locally', () => {
  const a = checkPhoneNumber('(212) 234-6789')
  assert.equal(a.status, 'plausible')
  assert.equal(a.formatted, '(212) 234-6789')
  assert.equal(a.e164, '+12122346789')
  const b = checkPhoneNumber('+1 212 234 6789')
  assert.equal(b.status, 'plausible')
  assert.equal(b.e164, a.e164)
  assert.equal(a.lineType, 'Not verified')
  assert.equal(a.sms, 'Not verified')
  assert.equal(a.carrier, 'Not available')
})

test('recognizes documented NANPA fictional-number range without claiming active lookup', () => {
  const x = checkPhoneNumber('2025550119')
  assert.equal(x.status, 'reserved')
  assert.equal(x.numberingCategory, 'Fictitious reserved range')
  const y = checkPhoneNumber('+18005550199')
  assert.equal(y.status, 'reserved')
})

test('rejects invalid lengths, special service patterns and bad input', () => {
  assert.equal(checkPhoneNumber('1111111111').status, 'invalid')
  assert.equal(checkPhoneNumber('212-111-1234').status, 'invalid')
  assert.equal(checkPhoneNumber('212-911-1234').status, 'invalid')
  assert.equal(checkPhoneNumber('12345').status, 'invalid')
  assert.equal(checkPhoneNumber('2122346789 ext 12').status, 'invalid')
  assert.equal(checkPhoneNumber('').status, 'invalid')
  assert.equal(checkPhoneNumber('+442071838750').status, 'unsupported')
})

test('does not mislabel U.S. toll-free pattern as cellular or confirm texting', () => {
  const x = checkPhoneNumber('888-234-6789')
  assert.equal(x.numberingCategory, 'Toll-free numbering range')
  assert.equal(x.lineType, 'Not verified')
  assert.equal(x.sms, 'Not verified')
})

test('note summary masks full number and makes uncertainty explicit', () => {
  const result = checkPhoneNumber('2122346789')
  const summary = phoneCheckNoteSummary(result)
  assert.match(summary, /••••6789/)
  assert.doesNotMatch(summary, /2122346789|\+12122346789/)
  assert.match(summary, /NOT verified active/)
  assert.equal(phoneCheckNoteSummary(checkPhoneNumber('123')), '')
})
