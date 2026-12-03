import { normalizeJobId, type WeaponType } from './data'
import {
  drawClassCombatVfx,
  getClassCombatVfxProfile,
  resolveSkillCombatTier,
  type CombatVfxTier,
} from './combat-vfx-system'
import {
  getSkillVfxSpec,
  resolveRebirthAuraSpec,
  type SkillVfxStyle,
} from './vfx-specs'
import {
  drawAdditiveGlow,
  drawFeatheredShockwave,
  drawModernMagicSeal,
  drawOpticalFlare,
  drawTaperedCrescentSlash,
  drawVelocitySpark,
  drawVolumetricBeam,
  mixWithWhite,
  rgba,
} from './vfx-textures'

export interface RebirthAuraDrawOptions {
  x: number
  y: number
  timeSec: number
  rebirthCount: number
  radiusX?: number
  spriteHeight?: number
  alphaScale?: number
  layer?: 'all' | 'back' | 'front'
  disableGlow?: boolean
}

function drawStarSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.02) return
  drawOpticalFlare(ctx, x, y, Math.max(2.6, size * 1.9), color, '#ffffff', alpha, 0, true)
}

function drawFloatingCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  outerColor: string,
  innerColor: string,
  tilt: number,
  alpha: number,
) {
  if (alpha <= 0.02) return
  const w = Math.max(2, size * 0.54)
  const h = Math.max(3.4, size * 0.95)
  drawAdditiveGlow(ctx, x, y, h * 1.65, outerColor, innerColor, alpha * 0.45, true)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  ctx.globalAlpha = alpha
  const grad = ctx.createLinearGradient(-w, -h, w, h)
  grad.addColorStop(0, innerColor)
  grad.addColorStop(0.5, outerColor)
  grad.addColorStop(1, rgba(outerColor, 0.72))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(0, -h)
  ctx.lineTo(w, 0)
  ctx.lineTo(0, h)
  ctx.lineTo(-w, 0)
  ctx.closePath()
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = rgba(innerColor, 0.72)
  ctx.beginPath()
  ctx.moveTo(0, -h * 0.88)
  ctx.lineTo(w * 0.45, -h * 0.04)
  ctx.lineTo(0, h * 0.48)
  ctx.lineTo(-w * 0.62, 0)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = Math.max(0.65, w * 0.14)
  ctx.stroke()
  ctx.restore()
}

function drawCrystalSpire(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  darkColor: string,
  midColor: string,
  highlightColor: string,
  tilt: number,
  alpha: number,
) {
  if (alpha <= 0.02) return
  drawAdditiveGlow(ctx, x, groundY - h * 0.45, h * 0.72, midColor, highlightColor, alpha * 0.32, true)
  ctx.save()
  ctx.translate(x, groundY)
  ctx.rotate(tilt)
  ctx.globalAlpha = alpha

  const spireGrad = ctx.createLinearGradient(-w * 0.5, -h, w * 0.5, 0)
  spireGrad.addColorStop(0, mixWithWhite(midColor, 0.35))
  spireGrad.addColorStop(0.45, midColor)
  spireGrad.addColorStop(1, darkColor)
  ctx.fillStyle = spireGrad
  ctx.beginPath()
  ctx.moveTo(-w * 0.55, 0)
  ctx.lineTo(-w * 0.35, -h * 0.65)
  ctx.lineTo(0, -h)
  ctx.lineTo(w * 0.4, -h * 0.58)
  ctx.lineTo(w * 0.55, 0)
  ctx.closePath()
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = rgba(midColor, 0.55)
  ctx.beginPath()
  ctx.moveTo(0, -h)
  ctx.lineTo(w * 0.38, -h * 0.58)
  ctx.lineTo(w * 0.12, 0)
  ctx.lineTo(-w * 0.14, 0)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = highlightColor
  ctx.lineWidth = Math.max(0.9, w * 0.15)
  ctx.beginPath()
  ctx.moveTo(-w * 0.35, -h * 0.65)
  ctx.lineTo(0, -h)
  ctx.lineTo(w * 0.38, -h * 0.58)
  ctx.stroke()
  ctx.restore()
}

function drawDetailedWings(
  ctx: CanvasRenderingContext2D,
  x: number,
  wingBaseY: number,
  rx: number,
  h: number,
  t: number,
  variant: 'monarch_violet' | 'celestial_gold',
  alphaScale: number,
  disableGlow = false,
) {
  const flap = Math.sin(t * (variant === 'celestial_gold' ? 3.2 : 3.6)) * (h * 0.045)
  ctx.save()

  if (variant === 'monarch_violet') {
    const wingSpan = rx * 1.72
    if (!disableGlow) {
      drawAdditiveGlow(ctx, x, wingBaseY, wingSpan * 0.95, '#a855f7', '#f5d0fe', 0.35 * alphaScale, true)
    }

    for (const side of [-1, 1] as const) {
      for (let f = 0; f < 5; f++) {
        const ratio = f / 4
        const spread = 1 - ratio * 0.34
        const tipX = x + side * wingSpan * spread
        const tipY = wingBaseY - h * (0.3 - ratio * 0.34) + flap * (1 + ratio * 0.25)
        const ctrlX = x + side * wingSpan * (0.58 - ratio * 0.14)
        const ctrlY = wingBaseY - h * (0.44 - ratio * 0.28) + flap * 0.6

        const fGrad = ctx.createLinearGradient(x, wingBaseY, tipX, tipY)
        fGrad.addColorStop(0, f % 2 === 0 ? '#2e1065' : '#1e1b4b')
        fGrad.addColorStop(0.55, '#6b21a8')
        fGrad.addColorStop(1, f < 2 ? '#e879f9' : '#a855f7')

        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = (0.88 - ratio * 0.1) * alphaScale
        ctx.fillStyle = fGrad
        ctx.beginPath()
        ctx.moveTo(x + side * rx * 0.16, wingBaseY + ratio * h * 0.1)
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY)
        ctx.quadraticCurveTo(
          x + side * wingSpan * (0.44 - ratio * 0.09),
          wingBaseY + h * (0.14 + ratio * 0.12),
          x + side * rx * 0.14,
          wingBaseY + h * (0.08 + ratio * 0.08),
        )
        ctx.closePath()
        ctx.fill()

        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = f < 2 ? 'rgba(245,208,254,0.85)' : 'rgba(192,132,252,0.65)'
        ctx.lineWidth = Math.max(0.85, rx * 0.065)
        ctx.stroke()
      }

      // Luminous upper crest arc
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.9 * alphaScale
      ctx.strokeStyle = '#f5d0fe'
      ctx.lineWidth = Math.max(1.1, rx * 0.085)
      ctx.beginPath()
      ctx.moveTo(x + side * rx * 0.14, wingBaseY)
      ctx.quadraticCurveTo(
        x + side * wingSpan * 0.52,
        wingBaseY - h * 0.4 + flap * 0.6,
        x + side * wingSpan * 0.95,
        wingBaseY - h * 0.25 + flap,
      )
      ctx.stroke()
    }
  } else {
    // Tier 6: Radiant White-Gold Celestial Angel Wings with luminous feather tips
    const wingSpan = rx * 1.86
    if (!disableGlow) {
      drawAdditiveGlow(ctx, x, wingBaseY, wingSpan, '#fbbf24', '#ffffff', 0.38 * alphaScale, true)
    }

    for (const side of [-1, 1] as const) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.36 * alphaScale
      const auraGrad = ctx.createLinearGradient(x, wingBaseY, x + side * wingSpan, wingBaseY - h * 0.35)
      auraGrad.addColorStop(0, 'rgba(254,240,138,0.7)')
      auraGrad.addColorStop(0.6, 'rgba(251,191,36,0.45)')
      auraGrad.addColorStop(1, 'rgba(251,191,36,0)')
      ctx.fillStyle = auraGrad
      ctx.beginPath()
      ctx.moveTo(x + side * rx * 0.15, wingBaseY)
      ctx.quadraticCurveTo(
        x + side * wingSpan * 0.62,
        wingBaseY - h * 0.62 + flap,
        x + side * wingSpan * 1.04,
        wingBaseY - h * 0.32 + flap,
      )
      ctx.quadraticCurveTo(
        x + side * wingSpan * 0.65,
        wingBaseY + h * 0.22,
        x + side * rx * 0.15,
        wingBaseY + h * 0.14,
      )
      ctx.closePath()
      ctx.fill()

      for (let f = 0; f < 5; f++) {
        const ratio = f / 4
        const spread = 1 - ratio * 0.3
        const tipX = x + side * wingSpan * spread
        const tipY = wingBaseY - h * (0.46 - ratio * 0.42) + flap * (1 - ratio * 0.2)
        const ctrlX = x + side * wingSpan * (0.58 - ratio * 0.1)
        const ctrlY = wingBaseY - h * (0.55 - ratio * 0.32) + flap * 0.65

        const fGrad = ctx.createLinearGradient(x, wingBaseY, tipX, tipY)
        fGrad.addColorStop(0, '#fef08a')
        fGrad.addColorStop(0.5, '#fffbeb')
        fGrad.addColorStop(1, '#ffffff')

        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = (0.94 - ratio * 0.1) * alphaScale
        ctx.fillStyle = fGrad
        ctx.beginPath()
        ctx.moveTo(x + side * rx * 0.15, wingBaseY + ratio * h * 0.08)
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY)
        ctx.quadraticCurveTo(
          x + side * wingSpan * (0.42 - ratio * 0.08),
          wingBaseY + h * (0.04 + ratio * 0.14),
          x + side * rx * 0.14,
          wingBaseY + h * (0.07 + ratio * 0.07),
        )
        ctx.closePath()
        ctx.fill()

        ctx.globalCompositeOperation = 'lighter'
        ctx.strokeStyle = 'rgba(253,224,71,0.75)'
        ctx.lineWidth = Math.max(0.85, rx * 0.06)
        ctx.stroke()
      }
    }
  }

  ctx.restore()
}

function drawCrownHalo(
  ctx: CanvasRenderingContext2D,
  x: number,
  headY: number,
  rx: number,
  h: number,
  t: number,
  variant: 'monarch_violet' | 'celestial_gold',
  alphaScale: number,
  disableGlow = false,
) {
  const bob = Math.sin(t * 3.1) * (h * 0.025)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  if (variant === 'monarch_violet') {
    const cy = headY + h * 0.08 + bob
    const archR = rx * 0.78
    if (!disableGlow) {
      drawAdditiveGlow(ctx, x, cy, archR * 1.15, '#a855f7', '#f5d0fe', 0.42 * alphaScale, true)
    }
    ctx.globalAlpha = 0.9 * alphaScale
    ctx.strokeStyle = '#e9d5ff'
    ctx.lineWidth = Math.max(1.3, rx * 0.1)
    ctx.beginPath()
    ctx.arc(x, cy + archR * 0.35, archR, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()

    ctx.strokeStyle = '#a855f7'
    ctx.lineWidth = Math.max(0.9, rx * 0.06)
    ctx.beginPath()
    ctx.arc(x, cy + archR * 0.35, archR * 0.78, Math.PI * 1.18, Math.PI * 1.82)
    ctx.stroke()

    for (const offsetAng of [-0.42, 0, 0.42]) {
      const ang = -Math.PI / 2 + offsetAng
      const px = x + Math.cos(ang) * archR * 1.06
      const py = cy + archR * 0.35 + Math.sin(ang) * archR * 1.06
      drawFloatingCrystal(ctx, px, py, Math.max(2.6, rx * 0.22), '#a855f7', '#f5d0fe', offsetAng * 0.8, 0.92 * alphaScale)
    }
  } else {
    // Tier 6: Radiant Golden Sun-Cross Celestial Halo
    const cy = headY - h * 0.02 + bob
    const ringR = Math.max(4, rx * 0.44)
    if (!disableGlow) {
      drawAdditiveGlow(ctx, x, cy, ringR * 2.2, '#fbbf24', '#ffffff', 0.52 * alphaScale, true)
    }

    drawFeatheredShockwave(ctx, x, cy, ringR, ringR, '#fbbf24', '#ffffff', 0.94 * alphaScale, Math.max(1.2, rx * 0.1))
    drawOpticalFlare(ctx, x, cy, ringR * 1.75, '#fde047', '#ffffff', 0.92 * alphaScale, t * 0.35, true)
  }

  ctx.restore()
}

/**
 * Draws the 6 distinct modern 2D rebirth visual aura tiers matching the ascension progression.
 */
export function drawRebirthAura(
  ctx: CanvasRenderingContext2D,
  opts: RebirthAuraDrawOptions,
) {
  const spec = resolveRebirthAuraSpec(opts.rebirthCount)
  if (spec.style === 'none') return

  const layer = opts.layer ?? 'all'
  const disableGlow = Boolean(opts.disableGlow)
  const t = opts.timeSec
  const rx = opts.radiusX ?? 12
  const ry = Math.max(3.4, rx * 0.35)
  const h = opts.spriteHeight ?? Math.round(rx * 2.5)
  const aScale = opts.alphaScale ?? 1
  const groundY = opts.y - Math.max(1, h * 0.06)
  const tier = spec.tier
  const circleScale = 1 + (tier - 1) * 0.075
  const cRx = rx * circleScale
  const cRy = ry * circleScale

  ctx.save()

  // ---------------- BACK LAYER ----------------
  if (layer === 'all' || layer === 'back') {
    const pulse = (0.72 + Math.sin(t * 4.4) * 0.14) * aScale

    // Soft additive floor glow wash
    ctx.save()
    ctx.translate(opts.x, groundY)
    ctx.scale(1, cRy / Math.max(1, cRx))
    drawAdditiveGlow(ctx, 0, 0, cRx * 1.28, spec.primaryColor, spec.coreAccentColor, pulse * (disableGlow ? 0.28 : 0.54), true)
    ctx.restore()

    // Volumetric celestial light column & rising curtain rays
    if (spec.hasAstralPillar && !disableGlow) {
      const colH = h * (0.98 + tier * 0.08)
      const colHalfW = cRx * (0.48 + tier * 0.04)
      drawVolumetricBeam(
        ctx,
        opts.x,
        groundY - colH,
        groundY,
        colHalfW,
        spec.primaryColor,
        spec.coreAccentColor,
        (0.32 + tier * 0.05) * aScale,
      )

      // Rising soft velocity light streams
      for (let b = 0; b < spec.beamCount; b++) {
        const bxNorm = ((b / Math.max(1, spec.beamCount - 1)) - 0.5) * 1.45
        const bx = opts.x + bxNorm * cRx * 0.72
        const phase = (t * 0.8 + b * 0.37) % 1
        const beamH = h * (0.42 + Math.sin(t * 2.5 + b) * 0.15)
        const baseY = groundY - phase * h * 0.25
        drawVelocitySpark(
          ctx,
          bx,
          baseY - beamH * 0.35,
          -Math.PI / 2,
          beamH * 0.7,
          Math.max(0.9, rx * 0.065),
          spec.secondaryColor,
          '#ffffff',
          (0.28 + Math.sin(phase * Math.PI) * 0.34) * aScale,
        )
      }
    }

    // Modern high-DPI isometric rotating arcane floor seal
    const sealSides = tier >= 6 ? 8 : tier === 5 ? 6 : tier >= 3 ? 6 : 4
    const innerSides = tier >= 4 ? 4 : 0
    drawModernMagicSeal(
      ctx,
      opts.x,
      groundY,
      cRx * 1.02,
      cRy * 1.02,
      spec.primaryColor,
      tier === 4 ? '#fef08a' : spec.secondaryColor,
      sealSides,
      innerSides,
      t * 0.45,
      (0.76 + tier * 0.04) * aScale,
    )

    if (spec.ringCount >= 3) {
      drawFeatheredShockwave(
        ctx,
        opts.x,
        groundY,
        cRx * 0.54,
        cRy * 0.54,
        spec.coreAccentColor,
        '#ffffff',
        0.55 * aScale,
        Math.max(0.8, rx * 0.06),
      )
    }

    // Orbiting luminous optical star nodes around perimeter (replacing square fillRect ticks)
    for (let i = 0; i < spec.runeCount; i++) {
      const ang = t * 0.9 + (i * Math.PI * 2) / spec.runeCount
      const px = opts.x + Math.cos(ang) * cRx * 0.96
      const py = groundY + Math.sin(ang) * cRy * 0.96
      drawOpticalFlare(ctx, px, py, Math.max(2.2, rx * 0.2), spec.secondaryColor, '#ffffff', 0.86 * aScale, ang, true)
    }

    // Wings behind character (Tier 5 & Tier 6)
    if (spec.hasWings && spec.wingVariant !== 'none') {
      drawDetailedWings(ctx, opts.x, opts.y - h * 0.56, rx, h, t, spec.wingVariant, aScale, disableGlow)
    }

    // Back crystal spires / light blades on far half of circle (Tier 5 & 6)
    if (spec.spireCount > 0) {
      for (let i = 0; i < spec.spireCount; i++) {
        const ang = (i * Math.PI * 2) / spec.spireCount + (tier === 5 ? 0.35 : 0.25)
        if (Math.sin(ang) >= 0) continue
        const sx = opts.x + Math.cos(ang) * cRx * 1.04
        const sy = groundY + Math.sin(ang) * cRy * 1.04
        const spireH = h * (0.28 + (i % 2) * 0.14)
        const spireW = Math.max(3, rx * 0.26)
        const tilt = Math.cos(ang) * 0.16
        if (tier === 5) {
          drawCrystalSpire(ctx, sx, sy, spireW, spireH, '#3b0764', '#9333ea', '#f5d0fe', tilt, 0.85 * aScale)
        } else {
          drawCrystalSpire(ctx, sx, sy, spireW * 0.85, spireH * 1.12, '#b45309', '#fbbf24', '#ffffff', tilt * 0.4, 0.85 * aScale)
        }
      }
    }
  }

  // ---------------- FRONT LAYER ----------------
  if (layer === 'all' || layer === 'front') {
    if (spec.hasHaloCrown && spec.wingVariant !== 'none') {
      drawCrownHalo(ctx, opts.x, opts.y - h * 1.07, rx, h, t, spec.wingVariant, aScale, disableGlow)
    }

    if (spec.spireCount > 0) {
      for (let i = 0; i < spec.spireCount; i++) {
        const ang = (i * Math.PI * 2) / spec.spireCount + (tier === 5 ? 0.35 : 0.25)
        if (Math.sin(ang) < 0 || Math.abs(Math.cos(ang)) < 0.5) continue
        const sx = opts.x + Math.cos(ang) * cRx * 1.08
        const sy = groundY + Math.sin(ang) * cRy * 1.04
        const spireH = h * (0.14 + (i % 2) * 0.06)
        const spireW = Math.max(2.6, rx * 0.22)
        const tilt = Math.cos(ang) * 0.18
        if (tier === 5) {
          drawCrystalSpire(ctx, sx, sy, spireW, spireH, '#3b0764', '#9333ea', '#f5d0fe', tilt, 0.86 * aScale)
        } else {
          drawCrystalSpire(ctx, sx, sy, spireW * 0.85, spireH * 1.05, '#b45309', '#fbbf24', '#ffffff', tilt * 0.4, 0.86 * aScale)
        }
      }
    }

    if (spec.orbitShardCount > 0 && !disableGlow) {
      const cSize = Math.max(2.8, rx * (0.22 + (tier >= 4 ? 0.04 : 0)))
      for (let i = 0; i < spec.orbitShardCount; i++) {
        const side = i % 2 === 0 ? -1 : 1
        const slot = Math.floor(i / 2)
        const totalSlots = Math.ceil(spec.orbitShardCount / 2)
        const heightFrac = totalSlots === 1 ? 0.56 : 0.32 + (slot / Math.max(1, totalSlots - 1)) * 0.46
        const arcOffset = totalSlots === 1 ? 1.18 : 1.12 + Math.sin((slot / Math.max(1, totalSlots - 1)) * Math.PI) * 0.22
        const cx = opts.x + side * cRx * arcOffset + Math.cos(t * 1.9 + i) * rx * 0.05
        const cy = opts.y - h * heightFrac + Math.sin(t * 2.8 + i * 1.4) * (h * 0.04)
        const outerCol = tier === 6 ? '#fbbf24' : tier === 5 ? '#9333ea' : '#2563eb'
        const innerCol = tier === 6 ? '#ffffff' : tier === 5 ? '#f5d0fe' : '#bae6fd'
        drawFloatingCrystal(ctx, cx, cy, cSize, outerCol, innerCol, side * 0.08, 0.92 * aScale)
      }
    }

    if (!disableGlow) {
      const sparkCount = 4 + tier * 2
      const sparkSize = Math.max(1.6, rx * 0.125)
      for (let i = 0; i < sparkCount; i++) {
        const phase = (t * (0.7 + (i % 3) * 0.18) + i / sparkCount) % 1
        const side = i % 2 === 0 ? -1 : 1
        const outerFrac = 0.72 + ((i * 37) % 10) / 22
        const spreadX = side * cRx * outerFrac + Math.sin(i * 2.17 + t * 0.9) * rx * 0.14
        const py = groundY - phase * h * 1.12
        const fade = Math.sin(phase * Math.PI)
        const col = i % 3 === 0 ? '#ffffff' : spec.secondaryColor
        drawStarSparkle(ctx, opts.x + spreadX, py, sparkSize * (0.75 + (i % 2) * 0.35), col, fade * 0.88 * aScale)
      }
    }
  }

  ctx.restore()
}

export interface SpiritAuraDrawOptions {
  x: number
  y: number
  timeSec: number
  stage: number
  radiusX?: number
  spriteHeight?: number
  alphaScale?: number
  disableGlow?: boolean
}

/**
 * Renders modern luminous Soul Awakening (ระบบจุจิต) lotus seal & orbiting energy wisps.
 */
export function drawSpiritAwakeningAura(
  ctx: CanvasRenderingContext2D,
  opts: SpiritAuraDrawOptions,
) {
  const stage = Math.max(0, Math.min(5, Math.floor(opts.stage)))
  if (stage <= 0) return
  const t = opts.timeSec
  const rx = Math.max(9, opts.radiusX ?? 12)
  const ry = Math.max(3.5, rx * 0.36)
  const h = Math.max(20, opts.spriteHeight ?? 32)
  const aScale = Math.max(0.1, Math.min(1, opts.alphaScale ?? 1))
  const groundY = opts.y - 1

  const palette =
    stage >= 5
      ? { primary: '#fde047', secondary: '#38bdf8', petal: '#fef9c3' }
      : stage === 4
        ? { primary: '#f472b6', secondary: '#fde047', petal: '#fbcfe8' }
        : stage === 3
          ? { primary: '#c084fc', secondary: '#fb7185', petal: '#f3e8ff' }
          : stage === 2
            ? { primary: '#fbbf24', secondary: '#38bdf8', petal: '#fef08a' }
            : { primary: '#38bdf8', secondary: '#34d399', petal: '#cffafe' }

  ctx.save()

  // Rotating modern spirit lotus seal on ground
  drawModernMagicSeal(
    ctx,
    opts.x,
    groundY,
    rx * 0.92,
    ry * 0.92,
    palette.primary,
    palette.secondary,
    Math.min(8, stage + 3),
    0,
    -t * 0.65,
    (0.45 + Math.sin(t * 3.4) * 0.12) * aScale,
  )

  // Orbiting luminous spirit wisps with velocity tails
  const orbCount = Math.min(5, stage + 1)
  const orbitR = rx * (1.02 + stage * 0.05)
  for (let i = 0; i < orbCount; i++) {
    const ang = t * (1.8 + stage * 0.16) + (i * Math.PI * 2) / orbCount
    const ox = opts.x + Math.cos(ang) * orbitR
    const oy = opts.y - h * 0.46 + Math.sin(ang) * (ry * 0.9) + Math.sin(t * 3 + i) * 1.4
    const depthAlpha = (0.62 + (Math.sin(ang) + 1) * 0.19) * aScale
    const col = i % 2 === 0 ? palette.primary : palette.secondary

    drawAdditiveGlow(ctx, ox, oy, Math.max(3.6, rx * 0.34), col, '#ffffff', depthAlpha, true)
    drawOpticalFlare(ctx, ox, oy, Math.max(2.6, rx * 0.24), col, palette.petal, depthAlpha * 0.9, ang, true)
  }

  // Stage 3+: rotating spirit crown halo behind head
  if (stage >= 3) {
    const sigilY = opts.y - h * 0.88
    drawFeatheredShockwave(
      ctx,
      opts.x,
      sigilY,
      rx * 0.48,
      rx * 0.48,
      palette.secondary,
      '#ffffff',
      (0.48 + Math.sin(t * 4) * 0.14) * aScale,
      Math.max(0.9, rx * 0.07),
    )
  }

  ctx.restore()
}

export interface StageSkillVfxOptions {
  jobId?: string
  heroX: number
  heroY: number
  enemyX: number
  enemyY: number
  floorY: number
  skillId: string | null
  weaponType: WeaponType
  progress: number
  color: string | null
  disableGlow?: boolean
}

/**
 * Renders rich per-class / per-skill 6-phase VFX on the 2D encounter / tower / preview stage.
 */
export function drawStageSkillEffect(
  ctx: CanvasRenderingContext2D,
  opts: StageSkillVfxOptions,
) {
  const { jobId, heroX, enemyX, enemyY, floorY, skillId, weaponType, progress, color, disableGlow } = opts
  const k = Math.max(0, Math.min(1, progress))
  const alpha = Math.max(0, 1 - Math.pow(k, 1.8))

  if (!skillId) {
    const resolvedJob = normalizeJobId(jobId ?? 'novice')
    drawClassCombatVfx(ctx, {
      jobId: resolvedJob,
      tier: 'basic',
      skillId: null,
      sourceX: heroX + 18,
      sourceY: floorY - 36,
      targetX: enemyX - 8,
      targetY: enemyY,
      floorY,
      scale: 2.1,
      progress: k,
      alpha,
      disableGlow,
    })
    return
  }

  const spec = getSkillVfxSpec(skillId, color || '#ffd60a', undefined, weaponType)
  const resolvedJob = normalizeJobId(jobId ?? spec.jobId)
  const tier = resolveSkillCombatTier(skillId)
  const isSelfHeal = spec.style === 'holy_heal'

  drawClassCombatVfx(ctx, {
    jobId: resolvedJob,
    tier,
    skillId,
    sourceX: heroX + 18,
    sourceY: floorY - 38,
    targetX: isSelfHeal ? heroX : enemyX - 8,
    targetY: isSelfHeal ? floorY - 26 : enemyY,
    floorY,
    scale: tier === 'ultimate' ? 2.35 : 2.15,
    progress: k,
    alpha,
    disableGlow,
  })
}

export interface OverworldSkillVfxOptions {
  jobId?: string
  vfxTier?: CombatVfxTier
  skillId?: string | null
  style: SkillVfxStyle
  primaryColor: string
  secondaryColor?: string
  sourceX?: number
  sourceY?: number
  targetX: number
  targetY: number
  radius: number
  progress: number
  alpha: number
  disableGlow?: boolean
}

/**
 * Renders rich per-class / per-skill 6-phase VFX in the overworld tile canvas (`renderer.ts`).
 */
export function drawOverworldSkillEffect(
  ctx: CanvasRenderingContext2D,
  opts: OverworldSkillVfxOptions,
) {
  const scale = Math.max(0.75, opts.radius / 26)
  if (opts.jobId) {
    const tier = opts.vfxTier ?? (opts.skillId ? resolveSkillCombatTier(opts.skillId) : 'basic')
    drawClassCombatVfx(ctx, {
      jobId: opts.jobId,
      tier,
      skillId: opts.skillId,
      sourceX: opts.sourceX ?? opts.targetX - 18,
      sourceY: opts.sourceY ?? opts.targetY,
      targetX: opts.targetX,
      targetY: opts.targetY,
      floorY: opts.targetY + 8,
      scale,
      progress: opts.progress,
      alpha: opts.alpha,
      disableGlow: opts.disableGlow,
    })
    return
  }
  drawStyleEffect(ctx, {
    style: opts.style,
    primaryColor: opts.primaryColor,
    secondaryColor: opts.secondaryColor ?? '#ffffff',
    sourceX: opts.sourceX ?? opts.targetX - 18,
    sourceY: opts.sourceY ?? opts.targetY,
    targetX: opts.targetX,
    targetY: opts.targetY,
    floorY: opts.targetY + 8,
    scale,
    progress: opts.progress,
    alpha: opts.alpha,
    disableGlow: opts.disableGlow,
  })
}

export interface OverworldProjectileOptions {
  x: number
  y: number
  tx?: number
  ty?: number
  size: number
  color: string
  secondaryColor?: string
  jobId?: string
  aoe?: number
  timeSec?: number
  disableGlow?: boolean
}

/**
 * Renders stylized class-distinct projectiles in the overworld tile canvas (`renderer.ts`).
 */
export function drawOverworldProjectile(
  ctx: CanvasRenderingContext2D,
  opts: OverworldProjectileOptions,
) {
  const { x, y, tx, ty, size, color, secondaryColor, jobId, aoe = 0, timeSec = 0 } = opts
  const profile = jobId ? getClassCombatVfxProfile(jobId) : null
  const primary = profile?.palette.primary ?? color
  const secondary = profile?.palette.secondary ?? secondaryColor ?? '#ffffff'
  const angle = tx !== undefined && ty !== undefined ? Math.atan2(ty - y, tx - x) : 0
  const r = Math.max(2.4, aoe > 0 ? size + 1.4 : size)

  ctx.save()

  if (profile?.jobId === 'archer') {
    drawAdditiveGlow(ctx, x, y, r * 2.2, primary, '#ffffff', 0.45, true)
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.globalCompositeOperation = 'lighter'
    const tailGrad = ctx.createLinearGradient(-14, 0, 6, 0)
    tailGrad.addColorStop(0, rgba(primary, 0))
    tailGrad.addColorStop(0.6, secondary)
    tailGrad.addColorStop(1, '#ffffff')
    ctx.strokeStyle = tailGrad
    ctx.lineWidth = 2.0
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-14, 0)
    ctx.lineTo(5, 0)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(8, 0)
    ctx.lineTo(2, -2.5)
    ctx.lineTo(2, 2.5)
    ctx.closePath()
    ctx.fill()
  } else if (profile?.jobId === 'nekobaku') {
    drawAdditiveGlow(ctx, x, y, r * 2.1, primary, secondary, 0.55, true)
    ctx.translate(x, y)
    ctx.rotate(timeSec * 12)
    const fg = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0.5, r)
    fg.addColorStop(0, '#ffffff')
    fg.addColorStop(0.5, primary)
    fg.addColorStop(1, secondary)
    ctx.fillStyle = fg
    ctx.beginPath()
    ctx.arc(0, 0.8, r * 0.95, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e0f2fe'
    ctx.beginPath()
    ctx.roundRect(-r * 0.28, -r * 1.15, r * 0.56, r * 0.45, r * 0.14)
    ctx.fill()
  } else if (profile?.jobId === 'merchant') {
    drawAdditiveGlow(ctx, x, y, r * 2.0, primary, secondary, 0.5, true)
    ctx.translate(x, y)
    ctx.scale(Math.max(0.35, Math.abs(Math.cos(timeSec * 14))), 1)
    const cg = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 0, 0, 0, r)
    cg.addColorStop(0, '#ffffff')
    cg.addColorStop(0.5, secondary)
    cg.addColorStop(1, primary)
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
  } else {
    if (tx !== undefined && ty !== undefined) {
      drawVelocitySpark(ctx, x - Math.cos(angle) * 5, y - Math.sin(angle) * 5, angle, 15, Math.max(1.2, r * 0.55), primary, '#ffffff', 0.85)
    }
    drawAdditiveGlow(ctx, x, y, r * 2.4, primary, '#ffffff', 0.9, true)
    drawOpticalFlare(ctx, x, y, r * 1.65, secondary, '#ffffff', 0.82, angle, true)
  }
  ctx.restore()
}

function drawBasicWeaponSlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  weaponType: WeaponType,
  k: number,
  color: string,
) {
  const a = Math.max(0, 1 - k)
  if (weaponType === 'staff') {
    drawFeatheredShockwave(ctx, x, y, 12 + k * 22, 12 + k * 22, color, '#ffffff', a, 2.2)
    for (let i = 0; i < 6; i++) {
      const ang = k * 3 + (i * Math.PI) / 3
      const r = 10 + k * 20
      drawOpticalFlare(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r, 4, color, '#ffffff', a, ang, true)
    }
  } else if (weaponType === 'bow') {
    const startX = x - 75 + k * 75
    drawVelocitySpark(ctx, startX, y, 0, 26, 2.2, color, '#ffffff', a)
  } else {
    const rad = 24 + k * 9
    const startA = -1.02 + k * 0.42
    const endA = 1.02 + k * 0.42
    drawTaperedCrescentSlash(ctx, x - 10, y, rad, 7.5, startA, endA, color, mixWithWhite(color, 0.72), a, 1, 0.88)
    const tipX = x - 10 + Math.cos(endA - 0.14) * rad
    const tipY = y + Math.sin(endA - 0.14) * rad * 0.88
    drawOpticalFlare(ctx, tipX, tipY, 6 * a + 2, color, '#ffffff', a * 0.9, k * 2, true)
  }
}

function drawStyleEffect(
  ctx: CanvasRenderingContext2D,
  p: {
    style: SkillVfxStyle
    primaryColor: string
    secondaryColor: string
    sourceX: number
    sourceY: number
    targetX: number
    targetY: number
    floorY: number
    scale: number
    progress: number
    alpha: number
    disableGlow?: boolean
  },
) {
  const { style, primaryColor, secondaryColor, sourceX, sourceY, targetX, targetY, floorY, scale, progress: k, alpha } = p
  const s = scale

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  switch (style) {
    case 'heavy_cleave': {
      const r = (14 + k * 11) * s
      const startA = -1.08 + k * 0.32
      const endA = 1.08 + k * 0.32
      drawTaperedCrescentSlash(ctx, targetX - 4 * s, targetY, r, 7 * s, startA, endA, primaryColor, '#ffffff', alpha, 1, 0.88)
      drawOpticalFlare(ctx, targetX + Math.cos(endA - 0.15) * r - 4 * s, targetY + Math.sin(endA - 0.15) * r * 0.88, 7 * s, primaryColor, '#ffffff', alpha * 0.88, k * 2, true)
      drawFeatheredShockwave(ctx, targetX, floorY, (8 + k * 14) * s, (3 + k * 4.5) * s, primaryColor, secondaryColor, alpha * 0.72, 1.6 * s)
      break
    }

    case 'whirl_blades': {
      for (let i = 0; i < 3; i++) {
        const baseA = k * 8 + (i * Math.PI * 2) / 3
        const rad = (11 + i * 4 + k * 11) * s
        drawTaperedCrescentSlash(
          ctx,
          targetX,
          targetY + 4 * s,
          rad,
          (4.2 - i * 0.5) * s,
          baseA,
          baseA + Math.PI * 1.15,
          i % 2 === 0 ? primaryColor : secondaryColor,
          '#ffffff',
          alpha * (1 - i * 0.18),
          1,
          0.72,
        )
      }
      for (let i = 0; i < 6; i++) {
        const a = k * 9 + (i * Math.PI) / 3
        const rx = Math.cos(a) * (14 + k * 14) * s
        const ry = Math.sin(a) * (6 + k * 5) * s
        drawVelocitySpark(ctx, targetX + rx, targetY + ry, a + Math.PI * 0.5, 8 * s, 1.4 * s, secondaryColor, '#ffffff', alpha * 0.85)
      }
      break
    }

    case 'holy_cleave':
    case 'holy_sword_beam': {
      const fallY = targetY - (1 - Math.min(1, k * 1.7)) * 42 * s
      drawVolumetricBeam(ctx, targetX, fallY - 28 * s, fallY + 6 * s, 6 * s, primaryColor, '#ffffff', alpha)
      drawOpticalFlare(ctx, targetX, fallY - 12 * s, 14 * s, primaryColor, '#ffffff', alpha, 0, true)
      drawFeatheredShockwave(ctx, targetX, floorY, (8 + k * 20) * s, (3 + k * 6.5) * s, primaryColor, secondaryColor, alpha * 0.85, 2 * s)
      break
    }

    case 'light_judgment':
    case 'sanctuary_circle': {
      for (const offX of [-10 * s, 10 * s]) {
        drawVolumetricBeam(ctx, targetX + offX, targetY - 46 * s, floorY, 5.5 * s, primaryColor, secondaryColor, alpha * 0.78)
      }
      drawModernMagicSeal(ctx, targetX, floorY, (10 + k * 22) * s, (4 + k * 7) * s, primaryColor, secondaryColor, 6, 3, k * 2, alpha * 0.9)
      break
    }

    case 'holy_heal': {
      drawFeatheredShockwave(ctx, targetX, floorY - k * 20 * s, (12 + Math.sin(k * Math.PI) * 5) * s, 4.5 * s, primaryColor, '#ffffff', alpha, 1.8 * s)
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + k * 2.4
        const px = targetX + Math.cos(ang) * 11 * s
        const py = floorY - ((k * 36 + i * 5) % 34) * s
        drawOpticalFlare(ctx, px, py, 3.8 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha * 0.9, k * 2, true)
      }
      break
    }

    case 'fire_comet': {
      const flight = Math.min(1, k * 1.65)
      const cx = sourceX + (targetX - sourceX) * flight
      const cy = sourceY + (targetY - sourceY) * flight - Math.sin(flight * Math.PI) * 14 * s
      if (k < 0.65) {
        const ang = Math.atan2(targetY - sourceY, targetX - sourceX)
        drawVelocitySpark(ctx, cx - Math.cos(ang) * 10 * s, cy - Math.sin(ang) * 10 * s, ang, 24 * s, 3.4 * s, primaryColor, '#ffffff', alpha * 0.85)
        drawAdditiveGlow(ctx, cx, cy, 10 * s, primaryColor, '#ffffff', alpha, true)
      } else {
        const bk = (k - 0.65) / 0.35
        const fade = Math.max(0, 1 - bk)
        drawAdditiveGlow(ctx, targetX, targetY, (10 + bk * 20) * s, primaryColor, '#ffffff', fade, true)
        drawFeatheredShockwave(ctx, targetX, targetY, (6 + bk * 18) * s, (6 + bk * 18) * s, secondaryColor, '#ffffff', fade, 2 * s)
      }
      break
    }

    case 'meteor_strike': {
      const dropK = Math.min(1, k * 1.8)
      const mx = targetX - (1 - dropK) * 32 * s
      const my = targetY - (1 - dropK) * 48 * s
      if (dropK < 1) {
        drawVelocitySpark(ctx, mx - 8 * s, my - 12 * s, 0.98, 28 * s, 4.5 * s, secondaryColor, '#ffffff', alpha * 0.85)
        drawAdditiveGlow(ctx, mx, my, 12 * s, primaryColor, '#fffbeb', alpha, true)
      }
      if (k > 0.35) {
        const sk = (k - 0.35) / 0.65
        const fade = Math.max(0, 1 - sk)
        drawAdditiveGlow(ctx, targetX, floorY, (14 + sk * 22) * s, primaryColor, secondaryColor, fade * 0.72, true)
        drawFeatheredShockwave(ctx, targetX, floorY, (12 + sk * 28) * s, (4.5 + sk * 9.5) * s, secondaryColor, '#ffffff', fade, 2.2 * s)
      }
      break
    }

    case 'blizzard_storm': {
      drawModernMagicSeal(ctx, targetX, targetY, (12 + k * 18) * s, (8 + k * 12) * s, primaryColor, secondaryColor, 6, 6, k * 3, alpha * 0.9)
      for (let i = 0; i < 10; i++) {
        const ang = k * 6 + (i * Math.PI * 2) / 10
        const dist = (6 + (i % 3) * 6 + k * 14) * s
        const sx = targetX + Math.cos(ang) * dist
        const sy = targetY - 12 * s + ((k * 28 + i * 7) % 26) * s
        drawOpticalFlare(ctx, sx, sy, 3.6 * s, i % 2 === 0 ? secondaryColor : primaryColor, '#ffffff', alpha * 0.9, ang, true)
      }
      break
    }

    case 'holy_lance': {
      const flight = Math.min(1, k * 1.8)
      const lx = sourceX + (targetX - sourceX) * flight
      const ly = sourceY + (targetY - sourceY) * flight
      const ang = Math.atan2(targetY - sourceY, targetX - sourceX)
      drawVelocitySpark(ctx, lx, ly, ang, 32 * s, 3 * s, primaryColor, '#ffffff', alpha)
      if (k > 0.35) {
        const sk = (k - 0.35) / 0.65
        drawOpticalFlare(ctx, targetX, targetY, (12 + sk * 14) * s, primaryColor, '#ffffff', Math.max(0, 1 - sk), 0, true)
      }
      break
    }

    case 'arrow_barrage': {
      for (let i = 0; i < 3; i++) {
        const localK = Math.max(0, Math.min(1, k * 1.4 - i * 0.16))
        if (localK <= 0) continue
        const ax = sourceX + (targetX - sourceX) * localK
        const ay = sourceY + (i - 1) * 5 * s + (targetY - sourceY) * localK
        const ang = Math.atan2(targetY - sourceY, targetX - sourceX)
        drawVelocitySpark(ctx, ax, ay, ang, 20 * s, 1.8 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha)
      }
      break
    }

    case 'arrow_rain': {
      for (let i = 0; i < 8; i++) {
        const localK = (k * 1.5 + i * 0.11) % 1
        const rx = targetX + (i - 3.5) * 6.5 * s
        const ry = targetY - 38 * s + localK * 46 * s
        drawVelocitySpark(ctx, rx, ry, 1.15, 14 * s, 1.5 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha)
      }
      drawFeatheredShockwave(ctx, targetX, floorY, (12 + k * 16) * s, (4 + k * 5) * s, primaryColor, secondaryColor, alpha * 0.72, 1.5 * s)
      break
    }

    case 'sniper_pierce': {
      const ang = Math.atan2(targetY - sourceY, targetX - sourceX)
      const len = Math.hypot(targetX + 24 * s - sourceX, targetY - sourceY)
      drawVelocitySpark(ctx, (sourceX + targetX + 12 * s) * 0.5, (sourceY + targetY) * 0.5, ang, len, 3.2 * s, primaryColor, '#ffffff', alpha)
      for (let i = 1; i <= 3; i++) {
        const px = sourceX + ((targetX - sourceX) * i) / 3.4
        const py = sourceY + ((targetY - sourceY) * i) / 3.4
        drawFeatheredShockwave(ctx, px, py, (2 + k * 3) * s, (5 + k * 8) * s, primaryColor, '#ffffff', alpha * 0.85, 1.2 * s)
      }
      break
    }

    case 'twin_slash': {
      for (const dir of [-1, 1] as const) {
        drawVelocitySpark(ctx, targetX, targetY, dir * -0.68, 36 * s, 2.8 * s, dir === -1 ? primaryColor : secondaryColor, '#ffffff', alpha)
      }
      drawOpticalFlare(ctx, targetX, targetY, 10 * s, primaryColor, '#ffffff', alpha * 0.85, 0.4, true)
      break
    }

    case 'shadow_backstab': {
      drawVelocitySpark(ctx, targetX, targetY, 0.62, 36 * s, 3 * s, primaryColor, '#ffffff', alpha)
      drawFeatheredShockwave(ctx, targetX + 4 * s, targetY, (13 + k * 7) * s, (13 + k * 7) * s, secondaryColor, primaryColor, alpha * 0.8, 2 * s)
      break
    }

    case 'shadow_vortex': {
      drawModernMagicSeal(ctx, targetX, targetY + 4 * s, (14 + k * 14) * s, (6 + k * 6) * s, primaryColor, secondaryColor, 5, 3, k * 4, alpha * 0.9)
      for (let i = 0; i < 4; i++) {
        const ang = k * 5 + (i * Math.PI) / 2
        const bx = targetX + Math.cos(ang) * (8 + k * 12) * s
        const by = targetY + Math.sin(ang) * (5 + k * 6) * s
        drawOpticalFlare(ctx, bx, by, 6 * s, secondaryColor, '#ffffff', alpha, ang, true)
      }
      break
    }

    case 'iaijutsu_wave': {
      const sweepX = sourceX + (targetX - sourceX) * Math.min(1, k * 1.45)
      const sweepY = sourceY + (targetY - sourceY) * Math.min(1, k * 1.45)
      drawTaperedCrescentSlash(ctx, sweepX - 8 * s, sweepY, (18 + k * 12) * s, 6.2 * s, -Math.PI * 0.46, Math.PI * 0.46, primaryColor, '#ffffff', alpha, 1, 0.9)
      drawVelocitySpark(ctx, targetX, targetY, -0.24, 48 * s, 2.4 * s, secondaryColor, '#ffffff', alpha * 0.95)
      drawOpticalFlare(ctx, targetX, targetY, 9 * s, secondaryColor, '#ffffff', alpha * 0.9, k * 2, true)
      break
    }

    case 'fist_shockwave': {
      const impactX = sourceX + (targetX - sourceX) * Math.min(1, k * 1.6)
      drawAdditiveGlow(ctx, impactX, targetY, (8 + k * 8) * s, primaryColor, '#ffffff', alpha, true)
      for (let r = 0; r < 2; r++) {
        drawFeatheredShockwave(ctx, targetX, floorY, (10 + r * 6 + k * 24) * s, (4 + r * 2 + k * 8) * s, r === 0 ? primaryColor : secondaryColor, '#ffffff', alpha * (0.85 - r * 0.25), (2.2 - r * 0.7) * s)
      }
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + 0.3
        const dist = (6 + k * 20) * s
        drawVelocitySpark(ctx, targetX + Math.cos(ang) * dist, floorY - Math.sin(k * Math.PI) * 12 * s, ang, 7 * s, 1.5 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha * 0.85)
      }
      break
    }

    case 'alchemy_flask_burst': {
      const flight = Math.min(1, k * 1.7)
      if (k < 0.58) {
        const fx = sourceX + (targetX - sourceX) * flight
        const fy = sourceY + (targetY - sourceY) * flight - Math.sin(flight * Math.PI) * 24 * s
        drawAdditiveGlow(ctx, fx, fy, 9 * s, primaryColor, '#ffffff', alpha, true)
      } else {
        const bk = (k - 0.58) / 0.42
        const fade = Math.max(0, 1 - bk * 0.85)
        drawFeatheredShockwave(ctx, targetX, floorY, (10 + bk * 18) * s, (4 + bk * 7) * s, primaryColor, secondaryColor, fade, 2 * s)
        for (let b = 0; b < 6; b++) {
          const bx = targetX + Math.sin(b * 2.1 + bk * 4) * (10 + b * 2) * s
          const by = floorY - bk * (12 + (b % 3) * 8) * s
          drawAdditiveGlow(ctx, bx, by, (3 + (b % 2) * 1.5) * s, b % 2 === 0 ? secondaryColor : primaryColor, '#ffffff', fade * 0.85, true)
        }
      }
      break
    }

    case 'venom_fang_strike': {
      const pinch = Math.max(0, 1 - Math.min(1, k * 1.9))
      for (const side of [-1, 1] as const) {
        const fy = targetY + side * (5 + pinch * 9) * s
        drawTaperedCrescentSlash(
          ctx,
          targetX,
          fy,
          15 * s,
          4.8 * s,
          side < 0 ? 0.15 : -Math.PI + 0.15,
          side < 0 ? Math.PI - 0.15 : -0.15,
          primaryColor,
          secondaryColor,
          alpha * 0.95,
          1,
          0.75,
        )
      }
      drawOpticalFlare(ctx, targetX, targetY, 8 * s, secondaryColor, '#ffffff', alpha * 0.9, 0.5, true)
      for (let i = 0; i < 7; i++) {
        const ang = k * 4.5 + (i * Math.PI * 2) / 7
        const rx = Math.cos(ang) * (8 + k * 14) * s
        const ry = Math.sin(ang) * (5 + k * 7) * s
        drawVelocitySpark(ctx, targetX + rx, targetY + ry, ang, 6 * s, 1.3 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha * 0.85)
      }
      break
    }

    case 'shadow_skull_mist': {
      drawFeatheredShockwave(ctx, targetX, floorY, (10 + k * 16) * s, (4 + k * 6) * s, primaryColor, secondaryColor, alpha * 0.8, 1.8 * s)
      for (let i = 0; i < 3; i++) {
        const ang = k * 3.5 + (i * Math.PI * 2) / 3
        const sx = targetX + Math.cos(ang) * (8 + k * 8) * s
        const sy = targetY - 6 * s + Math.sin(ang) * 6 * s - k * 8 * s
        drawAdditiveGlow(ctx, sx, sy, 8 * s, i === 0 ? secondaryColor : primaryColor, '#ffffff', alpha * 0.9, true)
        drawOpticalFlare(ctx, sx, sy, 5 * s, primaryColor, '#ffffff', alpha * 0.85, ang, true)
      }
      break
    }

    case 'demon_pentagram': {
      drawModernMagicSeal(ctx, targetX, floorY, (14 + k * 10) * s, (6 + k * 4) * s, primaryColor, secondaryColor, 5, 0, k * 1.2, alpha)
      for (const offX of [-8 * s, 0, 8 * s]) {
        const h = (14 + Math.sin(k * Math.PI) * 18) * s
        drawVolumetricBeam(ctx, targetX + offX, floorY - h, floorY, 3 * s, primaryColor, secondaryColor, alpha * 0.85)
      }
      break
    }

    case 'arcane_rune_pulse': {
      drawModernMagicSeal(ctx, targetX, floorY, (12 + k * 18) * s, (4.5 + k * 6) * s, primaryColor, secondaryColor, 6, 4, k * 2.4, alpha)
      drawFeatheredShockwave(ctx, targetX, targetY, (8 + k * 20) * s, (8 + k * 20) * s, primaryColor, '#ffffff', alpha * 0.85, 2 * s)
      for (let i = 0; i < 8; i++) {
        const ang = k * 4.2 + (i * Math.PI) / 4
        const dist = (10 + k * 16) * s
        drawOpticalFlare(ctx, targetX + Math.cos(ang) * dist, targetY + Math.sin(ang) * dist * 0.65, 3.6 * s, i % 2 === 0 ? secondaryColor : primaryColor, '#ffffff', alpha, ang, true)
      }
      break
    }

    case 'coin_rain': {
      for (let i = 0; i < 9; i++) {
        const localK = (k * 1.4 + i * 0.13) % 1
        const cx = targetX + ((i % 5) - 2) * 8 * s
        const cy = targetY - 36 * s + localK * 44 * s
        drawAdditiveGlow(ctx, cx, cy, 5 * s, i % 2 === 0 ? primaryColor : secondaryColor, '#ffffff', alpha * 0.85, true)
        drawOpticalFlare(ctx, cx, cy, 4 * s, secondaryColor, '#ffffff', alpha * 0.8, localK * 6, true)
      }
      drawFeatheredShockwave(ctx, targetX, floorY, (10 + k * 18) * s, (4 + k * 6) * s, primaryColor, secondaryColor, alpha * 0.8, 1.8 * s)
      break
    }

    case 'aegis_shield_slam': {
      const drop = Math.min(1, k * 1.9)
      const sy = targetY - (1 - drop) * 20 * s
      drawAdditiveGlow(ctx, targetX, sy, 14 * s, primaryColor, secondaryColor, alpha * 0.65, true)
      drawOpticalFlare(ctx, targetX, sy, 12 * s, secondaryColor, '#ffffff', alpha, 0, true)
      drawFeatheredShockwave(ctx, targetX, floorY, (10 + k * 22) * s, (4 + k * 7) * s, secondaryColor, '#ffffff', alpha * 0.9, 2 * s)
      break
    }
  }

  ctx.restore()
}
