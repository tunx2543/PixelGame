// Offscreen pre-rendered HDR-style 2D VFX texture cache & additive light helpers.
// Replaces crude stroke/pixel-block canvas primitives with smooth multi-stop radial blooms,
// anti-aliased optical lens flares, feathered shockwave rings, and isometric geometric seals.

const MAX_TEXTURE_CACHE = 220
const textureCache = new Map<string, HTMLCanvasElement>()

function canUseOffscreenCanvas(): boolean {
  return typeof document !== 'undefined' && typeof document.createElement === 'function'
}

function setCachedTexture(key: string, canvas: HTMLCanvasElement): void {
  if (textureCache.size >= MAX_TEXTURE_CACHE) {
    const oldestKey = textureCache.keys().next().value
    if (oldestKey !== undefined) textureCache.delete(oldestKey)
  }
  textureCache.set(key, canvas)
}

export function parseHexColor(color: string): [number, number, number] {
  const c = color.trim()
  if (c.startsWith('#')) {
    const hex = c.slice(1)
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16) || 255,
        parseInt(hex[1] + hex[1], 16) || 255,
        parseInt(hex[2] + hex[2], 16) || 255,
      ]
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16) || 0,
        parseInt(hex.slice(2, 4), 16) || 0,
        parseInt(hex.slice(4, 6), 16) || 0,
      ]
    }
  }
  const rgbMatch = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (rgbMatch) {
    return [Number(rgbMatch[1]) || 0, Number(rgbMatch[2]) || 0, Number(rgbMatch[3]) || 0]
  }
  return [255, 255, 255]
}

export function rgba(color: string, alpha: number): string {
  const [r, g, b] = parseHexColor(color)
  const a = Math.max(0, Math.min(1, alpha))
  return `rgba(${r},${g},${b},${a.toFixed(3)})`
}

export function mixWithWhite(color: string, whiteWeight: number): string {
  const [r, g, b] = parseHexColor(color)
  const w = Math.max(0, Math.min(1, whiteWeight))
  const mr = Math.round(r + (255 - r) * w)
  const mg = Math.round(g + (255 - g) * w)
  const mb = Math.round(b + (255 - b) * w)
  return `rgb(${mr},${mg},${mb})`
}

/**
 * Pre-renders an exponential-falloff HDR radial light bloom disc (128x128).
 * Blitting with globalCompositeOperation='lighter' produces smooth optical glow at 60 FPS
 * without expensive per-frame ctx.shadowBlur.
 */
export function getGlowDiscTexture(color: string, coreColor = '#ffffff'): HTMLCanvasElement | null {
  if (!canUseOffscreenCanvas()) return null
  const key = `glow:${color.toLowerCase()}:${coreColor.toLowerCase()}`
  const hit = textureCache.get(key)
  if (hit) return hit

  const size = 128
  const half = size / 2
  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const g = off.getContext('2d')
  if (!g) return null

  const grad = g.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, rgba(coreColor, 0.96))
  grad.addColorStop(0.14, rgba(mixWithWhite(color, 0.55), 0.78))
  grad.addColorStop(0.36, rgba(color, 0.42))
  grad.addColorStop(0.68, rgba(color, 0.12))
  grad.addColorStop(1, rgba(color, 0))

  g.fillStyle = grad
  g.fillRect(0, 0, size, size)

  setCachedTexture(key, off)
  return off
}

/**
 * Pre-renders a sleek anamorphic optical 4-point star flare with diagonal micro-rays and soft corona.
 */
export function getOpticalFlareTexture(color: string, coreColor = '#ffffff'): HTMLCanvasElement | null {
  if (!canUseOffscreenCanvas()) return null
  const key = `flare:${color.toLowerCase()}:${coreColor.toLowerCase()}`
  const hit = textureCache.get(key)
  if (hit) return hit

  const size = 128
  const half = size / 2
  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const g = off.getContext('2d')
  if (!g) return null

  // Outer soft corona
  const corona = g.createRadialGradient(half, half, 0, half, half, half * 0.86)
  corona.addColorStop(0, rgba(coreColor, 0.85))
  corona.addColorStop(0.25, rgba(color, 0.45))
  corona.addColorStop(0.65, rgba(color, 0.08))
  corona.addColorStop(1, rgba(color, 0))
  g.fillStyle = corona
  g.fillRect(0, 0, size, size)

  g.save()
  g.translate(half, half)
  g.globalCompositeOperation = 'lighter'

  const drawNeedleRay = (len: number, width: number, angle: number, col: string, alpha: number) => {
    g.save()
    g.rotate(angle)
    const rg = g.createLinearGradient(-len, 0, len, 0)
    rg.addColorStop(0, rgba(col, 0))
    rg.addColorStop(0.32, rgba(col, alpha * 0.45))
    rg.addColorStop(0.5, rgba(coreColor, alpha))
    rg.addColorStop(0.68, rgba(col, alpha * 0.45))
    rg.addColorStop(1, rgba(col, 0))
    g.fillStyle = rg
    g.beginPath()
    g.moveTo(-len, 0)
    g.quadraticCurveTo(0, -width, len, 0)
    g.quadraticCurveTo(0, width, -len, 0)
    g.closePath()
    g.fill()
    g.restore()
  }

  // Primary cardinal optical needles
  drawNeedleRay(half * 0.95, 4.2, 0, color, 0.92)
  drawNeedleRay(half * 0.95, 4.2, Math.PI / 2, color, 0.92)
  // Crisp white inner needles
  drawNeedleRay(half * 0.72, 1.8, 0, coreColor, 0.95)
  drawNeedleRay(half * 0.72, 1.8, Math.PI / 2, coreColor, 0.95)
  // Secondary diagonal shimmer rays
  drawNeedleRay(half * 0.46, 2.2, Math.PI / 4, color, 0.55)
  drawNeedleRay(half * 0.46, 2.2, -Math.PI / 4, color, 0.55)

  // Hot white lens core
  const hot = g.createRadialGradient(0, 0, 0, 0, 0, half * 0.22)
  hot.addColorStop(0, '#ffffff')
  hot.addColorStop(0.45, rgba(coreColor, 0.85))
  hot.addColorStop(1, rgba(color, 0))
  g.fillStyle = hot
  g.beginPath()
  g.arc(0, 0, half * 0.22, 0, Math.PI * 2)
  g.fill()
  g.restore()

  setCachedTexture(key, off)
  return off
}

/**
 * Pre-renders an intricate modern geometric arcane magic seal (256x256) with concentric precision arcs,
 * radial degree ticks, inscribed sacred polygons, and glowing vertex nodes.
 */
export function getMagicSealTexture(
  primaryColor: string,
  secondaryColor: string,
  sides = 6,
  innerSides = 0,
): HTMLCanvasElement | null {
  if (!canUseOffscreenCanvas()) return null
  const key = `seal:${primaryColor.toLowerCase()}:${secondaryColor.toLowerCase()}:${sides}:${innerSides}`
  const hit = textureCache.get(key)
  if (hit) return hit

  const size = 256
  const half = size / 2
  const r = half * 0.84
  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const g = off.getContext('2d')
  if (!g) return null

  // Subtle radial luminescence floor wash
  const baseGlow = g.createRadialGradient(half, half, r * 0.1, half, half, r * 1.15)
  baseGlow.addColorStop(0, rgba(secondaryColor, 0.16))
  baseGlow.addColorStop(0.58, rgba(primaryColor, 0.12))
  baseGlow.addColorStop(0.88, rgba(primaryColor, 0.04))
  baseGlow.addColorStop(1, rgba(primaryColor, 0))
  g.fillStyle = baseGlow
  g.fillRect(0, 0, size, size)

  g.save()
  g.translate(half, half)
  g.globalCompositeOperation = 'lighter'

  // Outer atmospheric glow ring
  g.strokeStyle = rgba(primaryColor, 0.45)
  g.lineWidth = 7
  g.beginPath()
  g.arc(0, 0, r * 0.94, 0, Math.PI * 2)
  g.stroke()

  // Crisp outer precision rim
  g.strokeStyle = rgba(mixWithWhite(primaryColor, 0.4), 0.95)
  g.lineWidth = 2.2
  g.beginPath()
  g.arc(0, 0, r * 0.94, 0, Math.PI * 2)
  g.stroke()

  // Segmented orbital technical arcs
  const arcCount = Math.max(4, sides)
  g.strokeStyle = rgba(secondaryColor, 0.85)
  g.lineWidth = 2.4
  for (let i = 0; i < arcCount; i++) {
    const a0 = (i * Math.PI * 2) / arcCount + 0.09
    const a1 = ((i + 1) * Math.PI * 2) / arcCount - 0.09
    g.beginPath()
    g.arc(0, 0, r * 1.03, a0, a1)
    g.stroke()
  }

  // Fine radial measurement ticks between outer and middle rings
  const tickCount = 24
  g.strokeStyle = rgba(secondaryColor, 0.52)
  g.lineWidth = 1.4
  for (let i = 0; i < tickCount; i++) {
    const ang = (i * Math.PI * 2) / tickCount
    const isMajor = i % (24 / Math.min(8, Math.max(4, sides))) === 0
    const r0 = r * (isMajor ? 0.78 : 0.83)
    const r1 = r * 0.91
    g.beginPath()
    g.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0)
    g.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1)
    g.stroke()
  }

  // Middle ring
  g.strokeStyle = rgba(secondaryColor, 0.78)
  g.lineWidth = 1.8
  g.beginPath()
  g.arc(0, 0, r * 0.74, 0, Math.PI * 2)
  g.stroke()

  // Inner core ring
  g.strokeStyle = rgba(mixWithWhite(secondaryColor, 0.5), 0.72)
  g.lineWidth = 1.4
  g.beginPath()
  g.arc(0, 0, r * 0.44, 0, Math.PI * 2)
  g.stroke()

  // Helper to draw clean inscribed geometric polygon + subtle inner aura
  const drawPoly = (polySides: number, polyR: number, rotOffset: number, col: string, lw: number) => {
    g.strokeStyle = rgba(col, 0.32)
    g.lineWidth = lw * 3
    g.beginPath()
    for (let i = 0; i <= polySides; i++) {
      const a = rotOffset + (i * Math.PI * 2) / polySides
      const px = Math.cos(a) * polyR
      const py = Math.sin(a) * polyR
      if (i === 0) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    g.stroke()

    g.strokeStyle = rgba(mixWithWhite(col, 0.35), 0.92)
    g.lineWidth = lw
    g.stroke()
  }

  drawPoly(sides, r * 0.91, -Math.PI / 2, primaryColor, 1.8)
  if (innerSides >= 3) {
    drawPoly(innerSides, r * 0.73, -Math.PI / 2 + Math.PI / innerSides, secondaryColor, 1.5)
  } else {
    drawPoly(sides, r * 0.73, -Math.PI / 2 + Math.PI / sides, secondaryColor, 1.4)
  }

  // Glowing vertex diamond nodes around perimeter
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / sides
    const nx = Math.cos(a) * r * 0.94
    const ny = Math.sin(a) * r * 0.94
    const ng = g.createRadialGradient(nx, ny, 0, nx, ny, 10)
    ng.addColorStop(0, '#ffffff')
    ng.addColorStop(0.35, rgba(secondaryColor, 0.9))
    ng.addColorStop(1, rgba(primaryColor, 0))
    g.fillStyle = ng
    g.beginPath()
    g.arc(nx, ny, 10, 0, Math.PI * 2)
    g.fill()
  }

  g.restore()
  setCachedTexture(key, off)
  return off
}

/**
 * Draws an additive radial HDR glow orb at (x, y). Uses cached offscreen sprite when available.
 */
export function drawAdditiveGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  coreColor = '#ffffff',
  alpha = 1,
  useAdditive = true,
): void {
  if (alpha <= 0.01 || radius <= 0.4) return
  ctx.save()
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  if (useAdditive) ctx.globalCompositeOperation = 'lighter'

  const tex = getGlowDiscTexture(color, coreColor)
  if (tex) {
    ctx.drawImage(tex, x - radius, y - radius, radius * 2, radius * 2)
  } else {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius)
    grad.addColorStop(0, coreColor)
    grad.addColorStop(0.35, color)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Draws a sleek modern optical star flare at (x, y) using cached anti-aliased flare texture.
 */
export function drawOpticalFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  coreColor = '#ffffff',
  alpha = 1,
  rotation = 0,
  useAdditive = true,
): void {
  if (alpha <= 0.01 || radius <= 0.4) return
  ctx.save()
  ctx.translate(x, y)
  if (rotation !== 0) ctx.rotate(rotation)
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  if (useAdditive) ctx.globalCompositeOperation = 'lighter'

  const tex = getOpticalFlareTexture(color, coreColor)
  if (tex) {
    ctx.drawImage(tex, -radius, -radius, radius * 2, radius * 2)
  } else {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, -radius)
    ctx.quadraticCurveTo(radius * 0.16, -radius * 0.16, radius, 0)
    ctx.quadraticCurveTo(radius * 0.16, radius * 0.16, 0, radius)
    ctx.quadraticCurveTo(-radius * 0.16, radius * 0.16, -radius, 0)
    ctx.quadraticCurveTo(-radius * 0.16, -radius * 0.16, 0, -radius)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Draws a smooth feathered shockwave torus with crisp leading edge & additive dispersion halo.
 */
export function drawFeatheredShockwave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  outerColor: string,
  coreColor: string,
  alpha: number,
  bandThickness: number,
): void {
  if (alpha <= 0.01 || rx <= 1 || ry <= 0.5) return
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / Math.max(0.01, rx))
  ctx.globalCompositeOperation = 'lighter'

  // Soft wide optical ring bloom
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.42))
  ctx.strokeStyle = outerColor
  ctx.lineWidth = Math.max(2, bandThickness * 2.4)
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.stroke()

  // Crisp bright crest ring
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.92))
  ctx.strokeStyle = mixWithWhite(coreColor, 0.45)
  ctx.lineWidth = Math.max(1, bandThickness * 0.72)
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.stroke()

  // Inner trailing ripple
  if (rx > 4) {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.48))
    ctx.strokeStyle = outerColor
    ctx.lineWidth = Math.max(0.8, bandThickness * 0.45)
    ctx.beginPath()
    ctx.arc(0, 0, rx * 0.76, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
}

/**
 * Draws a sleek modern geometric magic circle projected onto a 2.5D ground plane.
 */
export function drawModernMagicSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  primaryColor: string,
  secondaryColor: string,
  sides: number,
  innerSides: number,
  rotation: number,
  alpha: number,
): void {
  if (alpha <= 0.01 || rx <= 1) return
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / Math.max(0.01, rx))
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

  const seal = getMagicSealTexture(primaryColor, secondaryColor, sides, innerSides)
  if (seal) {
    ctx.rotate(rotation)
    const drawR = rx * 1.18
    ctx.drawImage(seal, -drawR, -drawR, drawR * 2, drawR * 2)
  } else {
    ctx.strokeStyle = primaryColor
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Draws a velocity-aligned directional spark streak with glowing white-hot needle core.
 */
export function drawVelocitySpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  thickness: number,
  color: string,
  coreColor = '#ffffff',
  alpha = 1,
): void {
  if (alpha <= 0.01 || length <= 0.5) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))

  const tail = length * 0.7
  const head = length * 0.3
  const grad = ctx.createLinearGradient(-tail, 0, head, 0)
  grad.addColorStop(0, rgba(color, 0))
  grad.addColorStop(0.45, rgba(color, 0.85))
  grad.addColorStop(0.85, coreColor)
  grad.addColorStop(1, rgba(coreColor, 0))

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(-tail, 0)
  ctx.quadraticCurveTo(0, -thickness, head, 0)
  ctx.quadraticCurveTo(0, thickness, -tail, 0)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/**
 * Draws a sleek volumetric light pillar with soft horizontal bell-curve falloff & rising highlights.
 */
export function drawVolumetricBeam(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  bottomY: number,
  halfWidth: number,
  outerColor: string,
  coreColor: string,
  alpha: number,
): void {
  if (alpha <= 0.01 || halfWidth <= 0.5 || bottomY <= topY) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // Outer volumetric haze column
  const hGrad = ctx.createLinearGradient(cx - halfWidth, topY, cx + halfWidth, topY)
  hGrad.addColorStop(0, rgba(outerColor, 0))
  hGrad.addColorStop(0.24, rgba(outerColor, 0.42))
  hGrad.addColorStop(0.5, rgba(coreColor, 0.92))
  hGrad.addColorStop(0.76, rgba(outerColor, 0.42))
  hGrad.addColorStop(1, rgba(outerColor, 0))

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.85))
  ctx.fillStyle = hGrad
  ctx.fillRect(cx - halfWidth, topY, halfWidth * 2, bottomY - topY)

  // Tight laser-sharp core shaft
  const coreW = halfWidth * 0.32
  const cGrad = ctx.createLinearGradient(cx - coreW, topY, cx + coreW, topY)
  cGrad.addColorStop(0, rgba(coreColor, 0))
  cGrad.addColorStop(0.5, '#ffffff')
  cGrad.addColorStop(1, rgba(coreColor, 0))
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.92))
  ctx.fillStyle = cGrad
  ctx.fillRect(cx - coreW, topY, coreW * 2, bottomY - topY)

  // Soft vertical fade mask at top edge so beam blends seamlessly into sky
  const topFadeH = Math.min(28, (bottomY - topY) * 0.35)
  const capGrad = ctx.createLinearGradient(cx, topY, cx, topY + topFadeH)
  capGrad.addColorStop(0, rgba(outerColor, 0))
  capGrad.addColorStop(1, rgba(coreColor, 0.12))
  ctx.fillStyle = capGrad
  ctx.fillRect(cx - halfWidth * 0.65, topY, halfWidth * 1.3, topFadeH)

  ctx.restore()
}

/**
 * Draws a sleek tapered gradient plasma crescent slash with additive outer bloom and razor-sharp white core.
 */
export function drawTaperedCrescentSlash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  thickness: number,
  startAng: number,
  endAng: number,
  outerColor: string,
  innerColor: string,
  alpha: number,
  tiltX = 1,
  tiltY = 0.85,
): void {
  if (alpha <= 0.01 || radius <= 1) return
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(tiltX, tiltY)
  ctx.globalCompositeOperation = 'lighter'

  const steps = 26
  const traceCrescent = (rad: number, thick: number) => {
    ctx.beginPath()
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const ang = startAng + (endAng - startAng) * f
      const taper = Math.pow(Math.sin(f * Math.PI), 0.78)
      const rOut = rad + taper * thick * 0.56
      const px = Math.cos(ang) * rOut
      const py = Math.sin(ang) * rOut
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    for (let i = steps; i >= 0; i--) {
      const f = i / steps
      const ang = startAng + (endAng - startAng) * f
      const taper = Math.pow(Math.sin(f * Math.PI), 0.78)
      const rIn = rad - taper * thick * 0.44
      ctx.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn)
    }
    ctx.closePath()
  }

  const midAng = (startAng + endAng) * 0.5
  const gx0 = Math.cos(startAng) * radius
  const gy0 = Math.sin(startAng) * radius
  const gx1 = Math.cos(endAng) * radius
  const gy1 = Math.sin(endAng) * radius

  // Wide atmospheric outer energy bloom
  const auraGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1)
  auraGrad.addColorStop(0, rgba(outerColor, 0))
  auraGrad.addColorStop(0.35, rgba(outerColor, 0.48))
  auraGrad.addColorStop(0.75, rgba(mixWithWhite(outerColor, 0.35), 0.62))
  auraGrad.addColorStop(1, rgba(outerColor, 0.08))
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.78))
  ctx.fillStyle = auraGrad
  traceCrescent(radius, thickness * 1.85)
  ctx.fill()

  // Main saturated plasma arc
  const bodyGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1)
  bodyGrad.addColorStop(0, rgba(outerColor, 0.05))
  bodyGrad.addColorStop(0.28, rgba(outerColor, 0.92))
  bodyGrad.addColorStop(0.72, rgba(mixWithWhite(innerColor, 0.35), 0.98))
  bodyGrad.addColorStop(1, rgba(innerColor, 0.15))
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha))
  ctx.fillStyle = bodyGrad
  traceCrescent(radius, thickness)
  ctx.fill()

  // Razor-sharp white-hot leading edge
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.95))
  ctx.fillStyle = '#ffffff'
  traceCrescent(radius + thickness * 0.18, thickness * 0.34)
  ctx.fill()

  // Specular glint at crest apex
  const apexX = Math.cos(midAng) * (radius + thickness * 0.25)
  const apexY = Math.sin(midAng) * (radius + thickness * 0.25)
  drawOpticalFlare(ctx, apexX, apexY, Math.max(4, thickness * 1.4), outerColor, '#ffffff', alpha * 0.72, midAng, true)

  ctx.restore()
}

/**
 * Draws a modern translucent holographic hexagonal barrier dome with glowing rim & prism lattice.
 */
export function drawHexShieldDome(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  primaryColor: string,
  highlightColor: string,
  pulse: number,
  alpha: number,
): void {
  if (alpha <= 0.01 || rx <= 2 || ry <= 2) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // Translucent dome energy fill
  const domeGrad = ctx.createRadialGradient(cx - rx * 0.2, cy - ry * 0.3, rx * 0.08, cx, cy, Math.max(rx, ry))
  domeGrad.addColorStop(0, rgba('#ffffff', 0.14))
  domeGrad.addColorStop(0.55, rgba(primaryColor, 0.22))
  domeGrad.addColorStop(0.86, rgba(highlightColor, 0.52))
  domeGrad.addColorStop(1, rgba(primaryColor, 0))
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.9))
  ctx.fillStyle = domeGrad
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Crisp luminous outer prism octagon/hexagon frame
  const sides = 6
  const traceHex = (scaleMul: number, rotOff: number) => {
    ctx.beginPath()
    for (let i = 0; i <= sides; i++) {
      const a = rotOff + (i * Math.PI * 2) / sides
      const px = cx + Math.cos(a) * rx * scaleMul
      const py = cy + Math.sin(a) * ry * scaleMul
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  }

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.78))
  ctx.strokeStyle = highlightColor
  ctx.lineWidth = Math.max(1.2, rx * 0.065)
  traceHex(0.92, pulse * 0.35)
  ctx.stroke()

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.45))
  ctx.strokeStyle = primaryColor
  ctx.lineWidth = Math.max(0.9, rx * 0.04)
  traceHex(0.62, -pulse * 0.5)
  ctx.stroke()

  // Vertex specular nodes
  for (let i = 0; i < sides; i++) {
    const a = pulse * 0.35 + (i * Math.PI * 2) / sides
    const nx = cx + Math.cos(a) * rx * 0.92
    const ny = cy + Math.sin(a) * ry * 0.92
    drawOpticalFlare(ctx, nx, ny, Math.max(3, rx * 0.16), primaryColor, '#ffffff', alpha * 0.75, a, true)
  }

  ctx.restore()
}

/**
 * Draws a sleek modern spectral/holographic phantom afterimage (no hand-drawn outline).
 */
export function drawSpectralAfterimage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flipX: number,
  primary: string,
  secondary: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return
  drawAdditiveGlow(ctx, x, y - 4 * scale, 18 * scale, primary, '#ffffff', alpha * 0.42, true)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flipX * scale, scale)
  ctx.globalCompositeOperation = 'lighter'

  // Faceted vertical spectral prism core
  const bodyGrad = ctx.createLinearGradient(0, -22, 0, 14)
  bodyGrad.addColorStop(0, rgba('#ffffff', 0.85))
  bodyGrad.addColorStop(0.3, rgba(primary, 0.75))
  bodyGrad.addColorStop(0.75, rgba(secondary, 0.42))
  bodyGrad.addColorStop(1, rgba(secondary, 0))
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.9))
  ctx.fillStyle = bodyGrad
  ctx.beginPath()
  ctx.moveTo(0, -21)
  ctx.lineTo(6.5, -13)
  ctx.lineTo(9.5, -3)
  ctx.lineTo(5, 13)
  ctx.lineTo(0, 7)
  ctx.lineTo(-7, 13)
  ctx.lineTo(-9, -4)
  ctx.lineTo(-5.5, -13)
  ctx.closePath()
  ctx.fill()

  // Razor-sharp inner diamond crest & visor velocity streak
  ctx.fillStyle = rgba('#ffffff', 0.82)
  ctx.beginPath()
  ctx.moveTo(0, -18)
  ctx.lineTo(3.5, -10)
  ctx.lineTo(0, 4)
  ctx.lineTo(-3.5, -10)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
  drawVelocitySpark(ctx, x + flipX * 2 * scale, y - 13 * scale, flipX > 0 ? -0.08 : Math.PI + 0.08, 12 * scale, 1.5 * scale, primary, '#ffffff', alpha)
}

