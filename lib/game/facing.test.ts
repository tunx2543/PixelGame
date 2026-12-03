import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveStableFacing } from './facing'

test('resolveStableFacing prevents back-and-forth flipping on diagonal movement and joystick jitter', () => {
  // Exact 45-degree diagonal keeps current horizontal or vertical axis
  assert.equal(resolveStableFacing(1, -1, 'right'), 'right')
  assert.equal(resolveStableFacing(1, -1, 'up'), 'up')
  assert.equal(resolveStableFacing(-1, 1, 'left'), 'left')
  assert.equal(resolveStableFacing(-1, 1, 'down'), 'down')

  // Jittering around 45 degrees stays locked to active axis
  let dir = resolveStableFacing(0.72, 0.69, 'down')
  assert.equal(dir, 'down')
  dir = resolveStableFacing(0.68, 0.73, dir)
  assert.equal(dir, 'down')
  dir = resolveStableFacing(0.74, 0.67, dir)
  assert.equal(dir, 'down')
  dir = resolveStableFacing(0.66, 0.75, dir)
  assert.equal(dir, 'down')

  // Switching clearly to horizontal transitions cleanly and locks horizontal against jitter
  dir = resolveStableFacing(0.95, 0.25, dir)
  assert.equal(dir, 'right')
  dir = resolveStableFacing(0.69, 0.72, dir)
  assert.equal(dir, 'right')
})

test('resolveStableFacing resists overlap jitter near zero delta and allows deliberate reversals', () => {
  // Overlapping target near dx=0 does not spin left<->right
  assert.equal(
    resolveStableFacing(-2, 0.5, 'right', {
      minDistance: 2.5,
      axisHysteresis: 1.28,
      oppositeFlipThreshold: 4.5,
    }),
    'right',
  )

  // Deliberate reversal or dominant perpendicular axis switches cleanly
  assert.equal(
    resolveStableFacing(-10, 1, 'right', {
      minDistance: 2.5,
      axisHysteresis: 1.28,
      oppositeFlipThreshold: 4.5,
    }),
    'left',
  )
  assert.equal(
    resolveStableFacing(2, -12, 'right', {
      minDistance: 2.5,
      axisHysteresis: 1.28,
      oppositeFlipThreshold: 4.5,
    }),
    'up',
  )
})
