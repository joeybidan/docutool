import test from 'node:test'
import assert from 'node:assert/strict'
import { fingerprintNote, hasUncopiedDraft, alarmNeedsAttention, formatMinimizedElapsed } from '../src/utils/miniAttention.js'

test('Only nonempty not-yet-copied drafts warn, including formatting changes', () => {
  assert.equal(hasUncopiedDraft('', '', null), false)
  assert.equal(hasUncopiedDraft('  ', '', null), false)
  const signature = fingerprintNote('Follow-up completed', '<b>Follow-up completed</b>')
  assert.equal(hasUncopiedDraft('Follow-up completed', '<b>Follow-up completed</b>', signature), false)
  assert.equal(hasUncopiedDraft('Follow-up completed!', '<b>Follow-up completed</b>', signature), true)
  assert.equal(hasUncopiedDraft('Follow-up completed', '<i>Follow-up completed</i>', signature), true)
})
test('Ringing and overdue armed alarms warn, but future ones do not', () => {
  assert.equal(alarmNeedsAttention({}), false)
  assert.equal(alarmNeedsAttention({ east: { status: 'armed', at: 5000 } }, 1000), false)
  assert.equal(alarmNeedsAttention({ east: { status: 'armed', at: 1000 } }, 5000), true)
  assert.equal(alarmNeedsAttention({ east: { status: 'ringing', at: 1000 } }, 5000), true)
})
test('Collapsed duration begins at collapse and handles hours', () => {
  assert.equal(formatMinimizedElapsed(1000, 1000), '00:00')
  assert.equal(formatMinimizedElapsed(1000, 62000), '01:01')
  assert.equal(formatMinimizedElapsed(1000, 3601000), '1:00:00')
})
