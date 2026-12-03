export type CardinalDir = 'down' | 'up' | 'left' | 'right'

export interface StableFacingOptions {
  /** Minimum vector component length before changing direction at all. */
  minDistance?: number
  /** Hysteresis multiplier required to switch between horizontal and vertical axes. */
  axisHysteresis?: number
  /** Minimum delta required to flip between opposite directions on the active axis (left<->right or up<->down). */
  oppositeFlipThreshold?: number
}

/**
 * Resolves a cardinal 4-way facing direction from a delta vector `(dx, dy)` while
 * applying axis hysteresis and small-delta deadbands so diagonal movement, wall sliding,
 * or overlapping targets never cause rapid back-and-forth direction flipping.
 */
export function resolveStableFacing(
  dx: number,
  dy: number,
  current: CardinalDir,
  opts?: StableFacingOptions,
): CardinalDir {
  const minDist = opts?.minDistance ?? 0.02
  const hysteresis = opts?.axisHysteresis ?? 1.25
  const flipThresh = opts?.oppositeFlipThreshold ?? minDist

  const ax = Math.abs(dx)
  const ay = Math.abs(dy)
  if (!Number.isFinite(ax) || !Number.isFinite(ay)) return current
  if (ax < minDist && ay < minDist) return current

  const isHorizontal = current === 'left' || current === 'right'
  if (isHorizontal) {
    if (ay > ax * hysteresis && ay >= minDist) {
      return dy < 0 ? 'up' : 'down'
    }
    if (ax < flipThresh) {
      if (ay >= minDist && ay > ax * hysteresis) {
        return dy < 0 ? 'up' : 'down'
      }
      return current
    }
    return dx < 0 ? 'left' : 'right'
  }

  if (ax > ay * hysteresis && ax >= minDist) {
    return dx < 0 ? 'left' : 'right'
  }
  if (ay < flipThresh) {
    if (ax >= minDist && ax > ay * hysteresis) {
      return dx < 0 ? 'left' : 'right'
    }
    return current
  }
  return dy < 0 ? 'up' : 'down'
}
