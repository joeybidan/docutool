import test from 'node:test'
import assert from 'node:assert/strict'
import { FULL_MINI_SIZE, COMPACT_PIP_SIZE, PET_PIP_SIZE, getRestoreSize } from '../src/utils/petDock.js'

test('Pet requests a smaller PiP window than compact Mini, with full editor larger', () => {
  assert.ok(PET_PIP_SIZE.width < COMPACT_PIP_SIZE.width)
  assert.ok(PET_PIP_SIZE.height > 0)
  assert.ok(COMPACT_PIP_SIZE.width < FULL_MINI_SIZE.width)
  assert.ok(COMPACT_PIP_SIZE.height < FULL_MINI_SIZE.height)
})

test('Preserve expanded PiP dimensions for restoration, never collapsed ones', () => {
  assert.deepEqual(getRestoreSize(420, 690), { width: 420, height: 690 })
  assert.deepEqual(getRestoreSize(112, 128), FULL_MINI_SIZE)
  assert.deepEqual(getRestoreSize(undefined, NaN), FULL_MINI_SIZE)
})
