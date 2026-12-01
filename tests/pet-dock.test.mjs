import test from 'node:test'
import assert from 'node:assert/strict'
import { clampPetPosition, readPetSession } from '../src/utils/petDock.js'

test('Pet stays inside viewport corners even when dragged far off-screen', () => {
  assert.deepEqual(clampPetPosition(-500, -100, 1200, 800), { x: 6, y: 6 })
  assert.deepEqual(clampPetPosition(2000, 2000, 1200, 800), { x: 1126, y: 712 })
  assert.deepEqual(clampPetPosition(300, 350, 1200, 800), { x: 300, y: 350 })
})

test('Pet remains reachable on very small browser viewports', () => {
  assert.deepEqual(clampPetPosition(300, 300, 45, 50), { x: 6, y: 6 })
})

test('Pet session tolerates missing, invalid, and future timestamps', () => {
  assert.equal(readPetSession(null, 5000), null)
  assert.equal(readPetSession('not JSON', 5000), null)
  assert.equal(readPetSession('{"startedAt":0}', 5000), null)
  assert.equal(readPetSession('{"startedAt":9000}', 5000), null)
  assert.deepEqual(readPetSession('{"startedAt":4000}', 5000), { startedAt: 4000 })
})
