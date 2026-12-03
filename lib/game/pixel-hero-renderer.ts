import { normalizeJobId, type WeaponType } from './data'
import { getFashionItemDef } from './premium/fashion-pet'
import type { FashionSlot } from './premium/types'
import type { Dir, HumanColors, SpriteAction } from './sprites'

export type FashionLoadoutInput = Partial<Record<FashionSlot, string | null>>

export const PIXEL_HERO_GRID_SIZE = 72
export const PIXEL_HERO_SCALE = 2
export const PIXEL_HERO_CANVAS_SIZE = PIXEL_HERO_GRID_SIZE * PIXEL_HERO_SCALE // 144x144 (hdScale=2)

/**
 * All 15 canonical MMORPG classes implemented with high-detail 72x72 pixel art,
 * 4-tone shading, internal seam ink, bespoke weapons/outfits, 4-dir animations,
 * combat/skill VFX, and 10-slot wearable fashion support.
 */
export const BESPOKE_HERO_IDS = new Set<string>([
  'novice',
  'swordsman',
  'mage',
  'archer',
  'cleric',
  'merchant',
  'thief',
  'kensei',
  'iron_fist',
  'wicked_necromancer',
  'the_king',
  'sinister',
  'templar',
  'nekobaku',
  'mamushi',
])

// Keep alias exported so any gallery badge consumers compile cleanly
export const BATCH1_BESPOKE_HERO_IDS = BESPOKE_HERO_IDS

const INK = '#160f20'
const SEAM = '#271a38'

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return [
    Number.isFinite(r) ? r : 128,
    Number.isFinite(g) ? g : 128,
    Number.isFinite(b) ? b : 128,
  ]
}

export function shadePx(hex: string, amt: number): string {
  const [r, g, b] = parseHexRgb(hex)
  const f = (c: number) =>
    Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)))
  return `#${[f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

export class PixelGrid {
  readonly w: number
  readonly h: number
  readonly pixels: (string | null)[][]

  constructor(w = PIXEL_HERO_GRID_SIZE, h = PIXEL_HERO_GRID_SIZE) {
    this.w = w
    this.h = h
    this.pixels = Array.from({ length: h }, () => Array<string | null>(w).fill(null))
  }

  px(x: number, y: number, color: string): void {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix >= 0 && ix < this.w && iy >= 0 && iy < this.h) {
      this.pixels[iy][ix] = color
    }
  }

  get(x: number, y: number): string | null {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return null
    return this.pixels[iy][ix]
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const iw = Math.round(w)
    const ih = Math.round(h)
    for (let dy = 0; dy < ih; dy++) {
      for (let dx = 0; dx < iw; dx++) {
        this.px(x0 + dx, y0 + dy, color)
      }
    }
  }

  /** Shaded plate rectangle with upper-left highlight and lower-right shadow */
  plate(x: number, y: number, w: number, h: number, base: string, hi?: string, dark?: string): void {
    const hCol = hi ?? shadePx(base, 0.25)
    const dCol = dark ?? shadePx(base, -0.28)
    this.rect(x, y, w, h, base)
    if (w >= 2 && h >= 2) {
      this.rect(x, y, w - 1, 1, hCol)
      this.rect(x, y, 1, h - 1, hCol)
      this.rect(x + 1, y + h - 1, w - 1, 1, dCol)
      this.rect(x + w - 1, y + 1, 1, h - 1, dCol)
    }
  }

  oval(cx: number, cy: number, rx: number, ry: number, color: string): void {
    const x0 = Math.round(cx - rx)
    const x1 = Math.round(cx + rx)
    const y0 = Math.round(cy - ry)
    const y1 = Math.round(cy + ry)
    const irx = Math.max(0.5, rx)
    const iry = Math.max(0.5, ry)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / irx
        const ny = (y - cy) / iry
        if (nx * nx + ny * ny <= 1.04) {
          this.px(x, y, color)
        }
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, thick = 1): void {
    let ix0 = Math.round(x0)
    let iy0 = Math.round(y0)
    const ix1 = Math.round(x1)
    const iy1 = Math.round(y1)
    const dx = Math.abs(ix1 - ix0)
    const dy = Math.abs(iy1 - iy0)
    const sx = ix0 < ix1 ? 1 : -1
    const sy = iy0 < iy1 ? 1 : -1
    let err = dx - dy
    while (true) {
      this.px(ix0, iy0, color)
      if (thick >= 2) {
        if (dx >= dy) this.px(ix0, iy0 + 1, color)
        else this.px(ix0 + 1, iy0, color)
      }
      if (thick >= 3) {
        if (dx >= dy) this.px(ix0, iy0 - 1, color)
        else this.px(ix0 - 1, iy0, color)
      }
      if (ix0 === ix1 && iy0 === iy1) break
      const e2 = 2 * err
      if (e2 > -dy) {
        err -= dy
        ix0 += sx
      }
      if (e2 < dx) {
        err += dx
        iy0 += sy
      }
    }
  }

  arcRing(cx: number, cy: number, rx: number, ry: number, c1: string, c2?: string): void {
    const steps = Math.max(24, Math.round((rx + ry) * 3))
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const x = Math.round(cx + Math.cos(a) * rx)
      const y = Math.round(cy + Math.sin(a) * ry)
      this.px(x, y, c2 && i % 3 === 0 ? c2 : c1)
    }
  }

  sparkle4(cx: number, cy: number, radius: number, coreCol: string, outerCol: string): void {
    this.px(cx, cy, coreCol)
    for (let r = 1; r <= radius; r++) {
      const col = r === 1 ? coreCol : outerCol
      this.px(cx - r, cy, col)
      this.px(cx + r, cy, col)
      this.px(cx, cy - r, col)
      this.px(cx, cy + r, col)
    }
  }

  mirrorHorizontally(): PixelGrid {
    const out = new PixelGrid(this.w, this.h)
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        out.pixels[y][this.w - 1 - x] = this.pixels[y][x]
      }
    }
    return out
  }

  countFilled(): number {
    let count = 0
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.pixels[y][x]) count += 1
      }
    }
    return count
  }
}

export interface HeroPoseFrame {
  action: 'idle' | 'walk' | 'run' | 'attack' | 'skill' | 'hit' | 'death' | 'victory'
  frameIdx: number
  blink: boolean
  bobY: number
  leanX: number
  legAX: number
  legALift: number
  legBX: number
  legBLift: number
  armASwing: number
  armBSwing: number
  sway: number
  weaponAngle: number
  handLiftY: number
  handPushX: number
  bowPull: number
  showSlash: boolean
  slashPhase: number
  deathStage: number
}

export function resolveHeroPoseFrame(
  rawAction: SpriteAction | undefined,
  frame: number,
  weapon: WeaponType | null,
  attacking = false,
  attackFrameOverride?: number,
): HeroPoseFrame {
  const normalized: HeroPoseFrame['action'] = attacking
    ? 'attack'
    : rawAction === 'follow'
      ? 'walk'
      : rawAction === 'mount' || rawAction === 'dismount'
        ? 'idle'
        : rawAction === 'run' ||
            rawAction === 'attack' ||
            rawAction === 'skill' ||
            rawAction === 'hit' ||
            rawAction === 'death' ||
            rawAction === 'victory' ||
            rawAction === 'walk'
          ? rawAction
          : 'idle'

  const blink = normalized === 'idle' && !attacking && frame === -1
  const safeF = frame < 0 ? 0 : Math.floor(frame)

  if (normalized === 'walk') {
    const f = safeF % 6
    const seq = [
      { bob: 0, lean: 1, aX: 3, aL: 0, bX: -3, bL: 1, armA: -3, armB: 3, sway: -2 },
      { bob: -1, lean: 1, aX: 0, aL: 0, bX: 0, bL: 3, armA: 0, armB: 0, sway: -3 },
      { bob: -2, lean: 1, aX: -2, aL: 0, bX: 3, bL: 2, armA: 3, armB: -3, sway: -2 },
      { bob: 0, lean: 1, aX: -3, aL: 1, bX: 3, bL: 0, armA: 3, armB: -3, sway: -1 },
      { bob: -1, lean: 1, aX: 0, aL: 3, bX: 0, bL: 0, armA: 0, armB: 0, sway: -3 },
      { bob: -2, lean: 1, aX: 3, aL: 2, bX: -2, bL: 0, armA: -3, armB: 3, sway: -2 },
    ][f]
    return {
      action: 'walk',
      frameIdx: f,
      blink: false,
      bobY: seq.bob,
      leanX: seq.lean,
      legAX: seq.aX,
      legALift: seq.aL,
      legBX: seq.bX,
      legBLift: seq.bL,
      armASwing: seq.armA,
      armBSwing: seq.armB,
      sway: seq.sway,
      weaponAngle: weapon === 'staff' ? -1.18 + seq.armB * 0.06 : weapon === 'bow' ? 0.05 : 0.42 + seq.armB * 0.1,
      handLiftY: 0,
      handPushX: 0,
      bowPull: 0,
      showSlash: false,
      slashPhase: 0,
      deathStage: 0,
    }
  }

  if (normalized === 'run') {
    const f = safeF % 6
    const seq = [
      { bob: -1, lean: 2, aX: 5, aL: 1, bX: -5, bL: 2, armA: -5, armB: 5, sway: -4 },
      { bob: -3, lean: 2, aX: 1, aL: 0, bX: 0, bL: 4, armA: -1, armB: 1, sway: -5 },
      { bob: -2, lean: 2, aX: -4, aL: 1, bX: 4, bL: 2, armA: 4, armB: -4, sway: -4 },
      { bob: -1, lean: 2, aX: -5, aL: 2, bX: 5, bL: 1, armA: 5, armB: -5, sway: -5 },
      { bob: -3, lean: 2, aX: 0, aL: 4, bX: 1, bL: 0, armA: 1, armB: -1, sway: -4 },
      { bob: -2, lean: 2, aX: 4, aL: 2, bX: -4, bL: 1, armA: -4, armB: 4, sway: -4 },
    ][f]
    return {
      action: 'run',
      frameIdx: f,
      blink: false,
      bobY: seq.bob,
      leanX: seq.lean,
      legAX: seq.aX,
      legALift: seq.aL,
      legBX: seq.bX,
      legBLift: seq.bL,
      armASwing: seq.armA,
      armBSwing: seq.armB,
      sway: seq.sway,
      weaponAngle: weapon === 'staff' ? -1.38 : weapon === 'bow' ? -0.05 : -0.55 + seq.armB * 0.09,
      handLiftY: -1,
      handPushX: 0,
      bowPull: 0,
      showSlash: false,
      slashPhase: 0,
      deathStage: 0,
    }
  }

  if (normalized === 'attack') {
    const f = Math.abs(attackFrameOverride ?? safeF) % 5
    const seq = [
      { bob: 1, lean: -2, aX: -3, aL: 0, bX: 3, bL: 0, sway: 2, wA: -2.15, lift: -7, push: -3, pull: 1, slash: false },
      { bob: -1, lean: 3, aX: -5, aL: 0, bX: 6, bL: 1, sway: -4, wA: -0.22, lift: -3, push: 6, pull: 1, slash: true },
      { bob: 0, lean: 4, aX: -6, aL: 0, bX: 6, bL: 0, sway: -5, wA: 0.58, lift: 0, push: 7, pull: 2, slash: true },
      { bob: 0, lean: 2, aX: -3, aL: 0, bX: 3, bL: 0, sway: -3, wA: 0.85, lift: 2, push: 3, pull: 0, slash: true },
      { bob: 0, lean: 0, aX: -1, aL: 0, bX: 1, bL: 0, sway: -1, wA: 0.25, lift: 0, push: 0, pull: 0, slash: false },
    ][f]
    return {
      action: 'attack',
      frameIdx: f,
      blink: false,
      bobY: seq.bob,
      leanX: seq.lean,
      legAX: seq.aX,
      legALift: seq.aL,
      legBX: seq.bX,
      legBLift: seq.bL,
      armASwing: f === 0 ? -4 : 3,
      armBSwing: f === 0 ? -5 : 5,
      sway: seq.sway,
      weaponAngle: weapon === 'staff' ? (f === 0 ? -1.9 : f <= 2 ? -0.35 : -1.1) : weapon === 'bow' ? 0 : seq.wA,
      handLiftY: seq.lift,
      handPushX: seq.push,
      bowPull: weapon === 'bow' ? seq.pull : 0,
      showSlash: seq.slash,
      slashPhase: f,
      deathStage: 0,
    }
  }

  if (normalized === 'skill') {
    const f = Math.abs(attackFrameOverride ?? safeF) % 6
    const seq = [
      { bob: 1, lean: -1, sway: -2, wA: -1.65, lift: -5, push: -1, slash: false },
      { bob: -2, lean: 0, sway: -4, wA: -1.95, lift: -9, push: 1, slash: true },
      { bob: -4, lean: 1, sway: -5, wA: -1.55, lift: -10, push: 3, slash: true },
      { bob: -2, lean: 2, sway: -5, wA: 0.15, lift: -3, push: 6, slash: true },
      { bob: 0, lean: 1, sway: -3, wA: 0.45, lift: 0, push: 4, slash: true },
      { bob: 0, lean: 0, sway: -1, wA: -0.75, lift: 0, push: 0, slash: false },
    ][f]
    return {
      action: 'skill',
      frameIdx: f,
      blink: false,
      bobY: seq.bob,
      leanX: seq.lean,
      legAX: -3,
      legALift: f === 2 ? 3 : 0,
      legBX: 3,
      legBLift: f === 2 ? 2 : 0,
      armASwing: -4,
      armBSwing: 4,
      sway: seq.sway,
      weaponAngle: weapon === 'bow' ? -0.08 : seq.wA,
      handLiftY: seq.lift,
      handPushX: seq.push,
      bowPull: weapon === 'bow' ? (f <= 2 ? 1 : 2) : 0,
      showSlash: seq.slash,
      slashPhase: f,
      deathStage: 0,
    }
  }

  if (normalized === 'hit') {
    const f = safeF % 3
    return {
      action: 'hit',
      frameIdx: f,
      blink: true,
      bobY: f === 0 ? 2 : 0,
      leanX: f <= 1 ? -3 : -1,
      legAX: -2,
      legALift: 0,
      legBX: 2,
      legBLift: f === 0 ? 2 : 0,
      armASwing: -3,
      armBSwing: -3,
      sway: 3,
      weaponAngle: -1.1,
      handLiftY: -2,
      handPushX: -2,
      bowPull: 0,
      showSlash: false,
      slashPhase: 0,
      deathStage: 0,
    }
  }

  if (normalized === 'death') {
    const f = Math.min(4, safeF)
    return {
      action: 'death',
      frameIdx: f,
      blink: true,
      bobY: [2, 5, 9, 12, 14][f],
      leanX: [-1, -2, -3, -4, -4][f],
      legAX: -3,
      legALift: 0,
      legBX: 3,
      legBLift: 0,
      armASwing: -2,
      armBSwing: 2,
      sway: 2,
      weaponAngle: 0.9 + f * 0.2,
      handLiftY: 3,
      handPushX: 0,
      bowPull: 0,
      showSlash: false,
      slashPhase: 0,
      deathStage: f,
    }
  }

  if (normalized === 'victory') {
    const f = safeF % 5
    const jump = [0, -3, -5, -2, 0][f]
    return {
      action: 'victory',
      frameIdx: f,
      blink: false,
      bobY: jump,
      leanX: 0,
      legAX: -2,
      legALift: f === 2 ? 3 : 0,
      legBX: 2,
      legBLift: f === 2 ? 3 : 0,
      armASwing: -4,
      armBSwing: -6,
      sway: -3,
      weaponAngle: -1.65,
      handLiftY: -9,
      handPushX: 0,
      bowPull: 0,
      showSlash: false,
      slashPhase: 0,
      deathStage: 0,
    }
  }

  // Idle (4F)
  const f = safeF % 4
  const breath = f === 1 ? 1 : 0
  return {
    action: 'idle',
    frameIdx: f,
    blink,
    bobY: breath,
    leanX: 0,
    legAX: 0,
    legALift: 0,
    legBX: 0,
    legBLift: 0,
    armASwing: 0,
    armBSwing: 0,
    sway: f === 2 ? -1 : f === 3 ? 1 : 0,
    weaponAngle: weapon === 'staff' ? -1.42 : weapon === 'bow' ? 0.08 : 0.45,
    handLiftY: 0,
    handPushX: 0,
    bowPull: 0,
    showSlash: false,
    slashPhase: 0,
    deathStage: 0,
  }
}

interface HeroPalette {
  skin: string
  skinHi: string
  skinDark: string
  hair: string
  hairHi: string
  hairDark: string
  body: string
  bodyHi: string
  bodyDark: string
  legs: string
  legsHi: string
  legsDark: string
  boot: string
  bootHi: string
  bootDark: string
  accent: string
  accentHi: string
  accentDark: string
  cape: string
  capeDark: string
  gold: string
  goldHi: string
  goldDark: string
  eye: string
}

const JOB_PALETTE_SPEC: Record<
  string,
  {
    hair: string
    body: string
    legs: string
    accent: string
    cape: string
    boot: string
    eye: string
  }
> = {
  // Exact visual match to user's 15-class reference art
  novice: {
    hair: '#2b201c',
    body: '#475569',
    legs: '#272c38',
    accent: '#dc2626',
    cape: '#b91c1c',
    boot: '#3f2e26',
    eye: '#261712',
  },
  swordsman: {
    hair: '#261d1a',
    body: '#cbd5e1',
    legs: '#475569',
    accent: '#f59e0b',
    cape: '#e2e8f0',
    boot: '#64748b',
    eye: '#1e1b24',
  },
  mage: {
    hair: '#281e1c',
    body: '#5b21b6',
    legs: '#2e1065',
    accent: '#f59e0b',
    cape: '#4c1d95',
    boot: '#4c1d95',
    eye: '#3b0764',
  },
  archer: {
    hair: '#2a1e18',
    body: '#166534',
    legs: '#4a3522',
    accent: '#d97706',
    cape: '#15803d',
    boot: '#5c371c',
    eye: '#14532d',
  },
  cleric: {
    hair: '#2a201b',
    body: '#f8fafc',
    legs: '#cbd5e1',
    accent: '#38bdf8',
    cape: '#e0f2fe',
    boot: '#64748b',
    eye: '#0369a1',
  },
  merchant: {
    hair: '#2c2019',
    body: '#b45309',
    legs: '#451a03',
    accent: '#fbbf24',
    cape: '#92400e',
    boot: '#78350f',
    eye: '#2e1a0c',
  },
  thief: {
    hair: '#221c1d',
    body: '#27272a',
    legs: '#18181b',
    accent: '#dc2626',
    cape: '#991b1b',
    boot: '#18181b',
    eye: '#7f1d1d',
  },
  kensei: {
    hair: '#211b1b',
    body: '#dc2626',
    legs: '#1e293b',
    accent: '#f8fafc',
    cape: '#b91c1c',
    boot: '#7f1d1d',
    eye: '#1e1b24',
  },
  iron_fist: {
    hair: '#281f1b',
    body: '#f59e0b',
    legs: '#1c1917',
    accent: '#ef4444',
    cape: '#dc2626',
    boot: '#78350f',
    eye: '#7c2d12',
  },
  wicked_necromancer: {
    hair: '#241e26',
    body: '#3b2454',
    legs: '#1c1629',
    accent: '#a855f7',
    cape: '#2e1065',
    boot: '#1e1b2e',
    eye: '#9333ea',
  },
  the_king: {
    hair: '#291e1a',
    body: '#b91c1c',
    legs: '#450a0a',
    accent: '#fbbf24',
    cape: '#991b1b',
    boot: '#7f1d1d',
    eye: '#451a03',
  },
  sinister: {
    hair: '#1f1b24',
    body: '#272030',
    legs: '#14111c',
    accent: '#a855f7',
    cape: '#1e162b',
    boot: '#18181b',
    eye: '#6b21a8',
  },
  templar: {
    hair: '#261f1d',
    body: '#1e40af',
    legs: '#1e293b',
    accent: '#fbbf24',
    cape: '#1d4ed8',
    boot: '#334155',
    eye: '#1e3a8a',
  },
  nekobaku: {
    hair: '#2c201b',
    body: '#f1f5f9',
    legs: '#5c3c24',
    accent: '#22c55e',
    cape: '#cbd5e1',
    boot: '#451a03',
    eye: '#15803d',
  },
  mamushi: {
    hair: '#201c24',
    body: '#2e1f3d',
    legs: '#18181b',
    accent: '#4ade80',
    cape: '#4c1d95',
    boot: '#1e1b2e',
    eye: '#16a34a',
  },
}

function buildPalette(colors: HumanColors, jobId: string, loadout?: FashionLoadoutInput | null): HeroPalette {
  const skin = colors.skin ?? '#f6cbb0'
  const spec = JOB_PALETTE_SPEC[jobId] ?? JOB_PALETTE_SPEC.novice
  const hairDef = loadout?.hair ? getFashionItemDef(loadout.hair) : null
  const costumeDef = loadout?.costume ? getFashionItemDef(loadout.costume) : null
  const pantsDef = loadout?.pants ? getFashionItemDef(loadout.pants) : null
  const shoesDef = loadout?.shoes ? getFashionItemDef(loadout.shoes) : null

  const hair = hairDef?.primaryColor ?? spec.hair
  const body = costumeDef?.primaryColor ?? spec.body
  const legs = pantsDef?.primaryColor ?? costumeDef?.paletteOverride?.legs ?? spec.legs
  const boot = shoesDef?.primaryColor ?? spec.boot
  const accent = costumeDef?.accentColor ?? spec.accent
  const cape = costumeDef ? costumeDef.secondaryColor : spec.cape

  return {
    skin,
    skinHi: shadePx(skin, 0.2),
    skinDark: shadePx(skin, -0.22),
    hair,
    hairHi: hairDef?.accentColor ?? shadePx(hair, 0.42),
    hairDark: hairDef?.secondaryColor ?? shadePx(hair, -0.35),
    body,
    bodyHi: shadePx(body, 0.24),
    bodyDark: costumeDef?.secondaryColor ?? shadePx(body, -0.3),
    legs,
    legsHi: shadePx(legs, 0.2),
    legsDark: pantsDef?.secondaryColor ?? shadePx(legs, -0.3),
    boot,
    bootHi: shoesDef?.accentColor ?? shadePx(boot, 0.26),
    bootDark: shoesDef?.secondaryColor ?? shadePx(boot, -0.32),
    accent,
    accentHi: shadePx(accent, 0.34),
    accentDark: shadePx(accent, -0.28),
    cape,
    capeDark: shadePx(cape, -0.34),
    gold: '#eab308',
    goldHi: '#fef08a',
    goldDark: '#92400e',
    eye: colors.eye ?? spec.eye,
  }
}

function getSkillThemeColors(jobId: string, weaponSkinId?: string | null): {
  c1: string
  c2: string
  c3: string
} {
  const skinDef = weaponSkinId ? getFashionItemDef(weaponSkinId) : null
  if (skinDef) {
    return {
      c1: skinDef.primaryColor,
      c2: skinDef.accentColor,
      c3: '#ffffff',
    }
  }
  switch (jobId) {
    case 'novice':
      return { c1: '#ef4444', c2: '#38bdf8', c3: '#ffffff' }
    case 'swordsman':
      return { c1: '#f59e0b', c2: '#60a5fa', c3: '#fef9c3' }
    case 'mage':
      return { c1: '#a855f7', c2: '#22d3ee', c3: '#fae8ff' }
    case 'archer':
      return { c1: '#22c55e', c2: '#bef264', c3: '#ecfccb' }
    case 'cleric':
      return { c1: '#fbbf24', c2: '#38bdf8', c3: '#fffbeb' }
    case 'merchant':
      return { c1: '#f59e0b', c2: '#fde047', c3: '#ffffff' }
    case 'thief':
      return { c1: '#f43f5e', c2: '#c084fc', c3: '#ffffff' }
    case 'kensei':
      return { c1: '#38bdf8', c2: '#fb7185', c3: '#ffffff' }
    case 'iron_fist':
      return { c1: '#f97316', c2: '#fde047', c3: '#ffffff' }
    case 'wicked_necromancer':
      return { c1: '#a855f7', c2: '#38bdf8', c3: '#f5d0fe' }
    case 'the_king':
      return { c1: '#fbbf24', c2: '#ef4444', c3: '#ffffff' }
    case 'sinister':
      return { c1: '#9333ea', c2: '#f43f5e', c3: '#f5d0fe' }
    case 'templar':
      return { c1: '#3b82f6', c2: '#fbbf24', c3: '#ffffff' }
    case 'nekobaku':
      return { c1: '#4ade80', c2: '#bef264', c3: '#ffffff' }
    case 'mamushi':
      return { c1: '#4ade80', c2: '#a855f7', c3: '#ecfccb' }
    default:
      return { c1: '#38bdf8', c2: '#fde047', c3: '#ffffff' }
  }
}

function drawAttackAndSkillVfx(
  vfx: PixelGrid,
  cx: number,
  torsoY: number,
  headY: number,
  footY: number,
  hx: number,
  hy: number,
  dir: Dir,
  jobId: string,
  weapon: WeaponType | null,
  pose: HeroPoseFrame,
  weaponSkinId?: string | null,
): void {
  const { c1, c2, c3 } = getSkillThemeColors(jobId, weaponSkinId)
  const sideView = dir === 'left' || dir === 'right'
  const isUp = dir === 'up'

  // 1) Basic Attack VFX (5F) in all 4 directions
  if (pose.action === 'attack' && pose.showSlash) {
    const ph = pose.slashPhase // 1, 2, 3
    if (weapon === 'bow' && jobId === 'archer') {
      if (sideView) {
        const ax = hx + (ph === 1 ? 8 : ph === 2 ? 15 : 21)
        vfx.line(hx + 3, hy, ax, hy, c1, 1)
        vfx.line(ax - 4, hy, ax, hy, c3, 2)
        vfx.px(ax - 3, hy - 2, c2)
        vfx.px(ax - 3, hy + 2, c2)
        vfx.sparkle4(ax + 1, hy, ph === 2 ? 3 : 2, c3, c1)
      } else {
        const ay = isUp ? headY - 6 - ph * 4 : footY - 8 + ph * 2
        vfx.line(cx, hy, cx, ay, c1, 2)
        vfx.sparkle4(cx, ay, 2, c3, c2)
      }
      return
    }

    if (weapon === 'staff' || jobId === 'mage' || jobId === 'cleric' || jobId === 'wicked_necromancer' || jobId === 'the_king' || jobId === 'nekobaku') {
      const burstX = sideView ? hx + 9 + ph * 4 : cx + (isUp ? 0 : 12)
      const burstY = sideView ? hy - 3 : isUp ? headY - 6 - ph * 2 : torsoY + 6 + ph * 2
      vfx.sparkle4(burstX, burstY, ph === 2 ? 4 : 3, c3, c1)
      vfx.arcRing(burstX, burstY, 4 + ph, 3 + Math.floor(ph / 2), c1, c2)
      if (ph <= 2) {
        vfx.arcRing(hx + 2, hy - 8, 4, 4, c2, c3)
      }
      return
    }

    // Crisp multi-layered crescent slash for melee classes (Wayfarer, Vanguard, Goldweaver, Nightveil, Shinkage, Titanfist, Dreadfang, Aegis, Venomblade)
    if (sideView) {
      const arcX = hx + 6
      const arcY = hy - 3
      if (ph === 1) {
        vfx.line(arcX - 4, arcY - 14, arcX + 6, arcY - 4, c2, 2)
        vfx.line(arcX + 6, arcY - 4, arcX + 9, arcY + 6, c3, 2)
        vfx.sparkle4(arcX + 7, arcY - 6, 2, c3, c1)
      } else if (ph === 2) {
        vfx.line(arcX - 2, arcY - 13, arcX + 9, arcY, c3, 2)
        vfx.line(arcX + 9, arcY, arcX + 3, arcY + 13, c1, 2)
        vfx.line(arcX + 5, arcY - 9, arcX + 12, arcY + 2, c2, 2)
        vfx.sparkle4(arcX + 11, arcY + 2, 3, c3, c1)
      } else {
        vfx.line(arcX + 4, arcY - 3, arcX + 1, arcY + 11, c1, 2)
        vfx.sparkle4(arcX + 5, arcY + 9, 2, c3, c2)
      }
    } else if (!isUp) {
      const sy = torsoY + 14
      if (ph === 1) {
        vfx.line(cx + 12, sy - 8, cx + 16, sy + 1, c2, 2)
        vfx.line(cx + 16, sy + 1, cx + 6, sy + 7, c3, 2)
      } else if (ph === 2) {
        vfx.line(cx + 15, sy - 3, cx, sy + 8, c3, 2)
        vfx.line(cx, sy + 8, cx - 15, sy + 2, c1, 2)
        vfx.line(cx + 10, sy + 3, cx - 9, sy + 9, c2, 2)
        vfx.sparkle4(cx - 12, sy + 3, 3, c3, c1)
      } else {
        vfx.line(cx - 6, sy + 6, cx - 15, sy - 2, c1, 2)
      }
    } else {
      const sy = headY - 6
      if (ph === 1 || ph === 2) {
        vfx.line(cx - 14, sy + 4, cx, sy - 5, c3, 2)
        vfx.line(cx, sy - 5, cx + 14, sy + 4, c1, 2)
        vfx.sparkle4(cx, sy - 6, 3, c3, c2)
      } else {
        vfx.line(cx + 6, sy, cx + 13, sy + 5, c2, 2)
      }
    }
    return
  }

  // 2) Signature Skill VFX (6F) — ALWAYS frames around/outside the face so hero eyes & features remain sharp!
  if (pose.action === 'skill') {
    const f = pose.frameIdx
    const ringRx = f <= 1 ? 14 : f <= 3 ? 20 : 17
    const ringRy = f <= 1 ? 4 : 6
    vfx.arcRing(cx, footY - 1, ringRx, ringRy, c1, c2)
    if (f >= 1 && f <= 4) {
      vfx.arcRing(cx, footY - 1, Math.max(8, ringRx - 6), Math.max(2, ringRy - 2), c2, c3)
      vfx.px(cx - ringRx, footY - 1, c3)
      vfx.px(cx + ringRx, footY - 1, c3)
      vfx.px(cx, footY - 1 + ringRy, c3)
    }

    const rise = f * 3
    vfx.px(cx - 18, footY - 8 - (rise % 24), c2)
    vfx.px(cx + 18, footY - 13 - ((rise + 7) % 24), c1)
    vfx.px(cx - 13, footY - 22 - ((rise + 11) % 20), c3)
    vfx.px(cx + 14, footY - 24 - ((rise + 5) % 20), c2)

    if (f < 1 || f > 4) return

    if (jobId === 'swordsman' || jobId === 'templar') {
      // Giant sky-breaker blade / sacred lance crest flanking to the right side + ground shockwave
      const bx = sideView ? cx + 18 : cx + 16
      const by = torsoY - 14 + Math.min(3, f) * 4
      vfx.line(bx, by - 13, bx, by + 13, c3, 2)
      vfx.line(bx - 2, by - 10, bx - 2, by + 10, c1, 2)
      vfx.line(bx - 6, by + 4, bx + 6, by + 4, c2, 2)
      if (f >= 2) {
        vfx.line(cx - 18, footY - 4, cx + 20, footY - 4, c2, 2)
        vfx.sparkle4(bx, by + 13, 4, c3, c2)
      }
    } else if (jobId === 'mage' || jobId === 'wicked_necromancer') {
      // Orbiting crystal shards / skull-flames around perimeter + crown star cleanly above head
      const orbR = f === 2 || f === 3 ? 23 : 20
      for (let i = 0; i < 4; i++) {
        const a = f * 0.65 + (i * Math.PI) / 2
        const ox = Math.round(cx + Math.cos(a) * orbR)
        const oy = Math.round(torsoY + 2 + Math.sin(a) * (orbR * 0.65))
        if (Math.abs(ox - cx) <= 9 && oy >= headY - 2 && oy <= headY + 16) continue
        vfx.rect(ox - 1, oy - 3, 3, 5, c1)
        vfx.px(ox, oy - 2, c3)
        vfx.px(ox, oy + 2, c2)
      }
      if (f === 2 || f === 3) {
        vfx.sparkle4(cx, Math.max(4, headY - 12), 3, c3, c2)
      }
    } else if (jobId === 'archer' || jobId === 'mamushi') {
      // Swirling wind/venom ribbons + triple gale arrows/fangs
      vfx.line(cx - 20, torsoY + 10, cx - 12, torsoY - 8, c2, 2)
      vfx.line(cx + 12, torsoY - 8, cx + 20, torsoY + 10, c1, 2)
      if (f >= 2) {
        for (const dy of [-7, 0, 7]) {
          const sx = sideView ? cx + 10 : cx + dy * 2
          const sy = sideView ? torsoY + dy : headY - 8
          const ex = sideView ? sx + 14 : sx + dy
          const ey = sideView ? sy + Math.round(dy * 0.35) : sy - 9
          vfx.line(sx, sy, ex, ey, c1, 2)
          vfx.px(ex, ey, c3)
        }
        if (sideView) vfx.sparkle4(cx + 24, torsoY, 3, c3, c1)
      }
    } else if (jobId === 'cleric' || jobId === 'the_king') {
      // Twin flanking golden sanctuary / imperial pillars + overhead crown star
      vfx.line(cx - 15, footY - 3, cx - 15, 6, c2, 2)
      vfx.line(cx + 15, footY - 3, cx + 15, 6, c2, 2)
      vfx.line(cx - 18, footY - 6, cx - 18, 14, c1, 1)
      vfx.line(cx + 18, footY - 6, cx + 18, 14, c1, 1)
      if (f === 2 || f === 3) {
        vfx.sparkle4(cx, Math.max(4, headY - 11), 3, c3, c1)
        vfx.sparkle4(cx - 19, torsoY - 5, 3, c3, c2)
        vfx.sparkle4(cx + 19, torsoY - 5, 3, c3, c2)
      }
    } else if (jobId === 'iron_fist') {
      // Erupting twin magma/fire shock pillars + flame ring
      vfx.line(cx - 16, footY - 3, cx - 13, torsoY - 10, c1, 2)
      vfx.line(cx + 16, footY - 3, cx + 13, torsoY - 10, c1, 2)
      vfx.sparkle4(cx - 14, torsoY - 12, 3, c3, c2)
      vfx.sparkle4(cx + 14, torsoY - 12, 3, c3, c2)
      vfx.line(cx - 20, footY - 5, cx + 20, footY - 5, c2, 2)
    } else if (jobId === 'kensei' || jobId === 'sinister' || jobId === 'thief') {
      // Twin diagonal iaijutsu / reaper X-slashes flanking hero cleanly outside head
      vfx.line(cx - 21, torsoY - 6, cx - 12, torsoY + 12, c1, 2)
      vfx.line(cx + 12, torsoY + 12, cx + 21, torsoY - 6, c3, 2)
      vfx.line(cx - 16, footY - 6, cx + 16, footY - 6, c2, 2)
      vfx.sparkle4(cx - 18, torsoY - 8, 3, c3, c1)
      vfx.sparkle4(cx + 18, torsoY - 8, 3, c3, c2)
    } else {
      // Wayfarer, Goldweaver, Pawchemist: Flanking ascending energy arcs + overhead star
      const waveY = torsoY + 8 - Math.min(5, f)
      vfx.line(cx - 20, waveY + 5, cx - 12, waveY - 7, c1, 2)
      vfx.line(cx + 12, waveY - 7, cx + 20, waveY + 5, c3, 2)
      vfx.line(cx - 13, footY - 7, cx + 13, footY - 7, c2, 2)
      vfx.sparkle4(cx, Math.max(4, headY - 11), f === 2 || f === 3 ? 3 : 2, c3, c2)
      vfx.sparkle4(cx - 18, torsoY + 2, 2, c2, c1)
      vfx.sparkle4(cx + 18, torsoY + 2, 2, c2, c1)
    }
  }
}

function drawOffHandClassGear(
  g: PixelGrid,
  vfx: PixelGrid,
  lx: number,
  ly: number,
  jobId: string,
  pose: HeroPoseFrame,
  sideView: boolean,
  isUp: boolean,
  weaponSkinId?: string | null,
): void {
  const skinDef = weaponSkinId ? getFashionItemDef(weaponSkinId) : null
  const glow = skinDef?.accentColor
  const glowDark = skinDef?.primaryColor

  // Vanguard & Aegis Knight Kite Shield
  if (jobId === 'swordsman' || jobId === 'templar') {
    const sx = sideView ? lx + 1 : lx - 4
    const sy = ly - 7
    const bodyCol = jobId === 'templar' ? '#1e3a8a' : '#334155'
    const hiCol = jobId === 'templar' ? '#3b82f6' : '#64748b'
    const rimCol = '#eab308'
    g.rect(sx, sy, 8, 11, rimCol)
    g.rect(sx + 1, sy + 1, 6, 9, bodyCol)
    g.rect(sx + 1, sy + 1, 3, 4, hiCol)
    g.rect(sx + 1, sy + 11, 6, 2, rimCol)
    g.rect(sx + 2, sy + 11, 4, 2, bodyCol)
    g.rect(sx + 3, sy + 13, 2, 1, rimCol)
    // Golden cross emblem
    g.line(sx + 4, sy + 2, sx + 4, sy + 9, '#fef08a', 1)
    g.line(sx + 2, sy + 5, sx + 6, sy + 5, '#fef08a', 1)
    return
  }

  // Nightveil Dual Obsidian Dagger (off-hand)
  if (jobId === 'thief') {
    const col = glowDark ?? '#64748b'
    const edge = glow ?? '#c084fc'
    g.line(lx, ly, lx - 6, ly + 6, col, 2)
    g.line(lx - 1, ly + 1, lx - 7, ly + 7, edge, 1)
    g.px(lx + 1, ly - 1, '#eab308')
    return
  }

  // Dreadfang Dual Demon Scythe (off-hand)
  if (jobId === 'sinister') {
    const blade = glowDark ?? '#9333ea'
    const edge = glow ?? '#f0abfc'
    const topX = lx - 5
    const topY = ly - 13
    g.line(lx + 1, ly + 8, topX, topY, '#27272a', 2)
    g.line(topX, topY, topX - 9, topY + 2, blade, 3)
    g.line(topX - 9, topY + 2, topX - 13, topY + 10, blade, 2)
    g.line(topX - 1, topY + 1, topX - 9, topY + 3, edge, 1)
    g.line(topX - 9, topY + 3, topX - 12, topY + 10, edge, 1)
    vfx.px(topX - 13, topY + 10, '#ffffff')
    vfx.px(topX - 9, topY + 1, '#f5d0fe')
    return
  }

  // Titanfist Blazing Flame Gauntlet (off-hand)
  if (jobId === 'iron_fist') {
    g.oval(lx, ly, 4, 4, '#b45309')
    g.rect(lx - 2, ly - 2, 5, 5, '#ea580c')
    g.px(lx, ly - 1, '#fef08a')
    const flicker = pose.frameIdx % 2
    vfx.oval(lx, ly - 4 - flicker, 3, 4, glowDark ?? '#f97316')
    vfx.oval(lx, ly - 3 - flicker, 2, 2, glow ?? '#fde047')
    vfx.px(lx - 1, ly - 8 - flicker, '#fde047')
    vfx.px(lx + 1, ly - 6 - flicker, '#ffffff')
    return
  }

  // Grimcaller Floating Violet Spirit-Flame Orb
  if (jobId === 'wicked_necromancer' && !isUp) {
    const ox = lx - (sideView ? 2 : 3)
    const oy = ly - 7 + (pose.frameIdx % 2 === 0 ? 0 : -1)
    vfx.oval(ox, oy, 4, 5, glowDark ?? '#9333ea')
    vfx.oval(ox, oy + 1, 3, 3, glow ?? '#e879f9')
    vfx.rect(ox - 1, oy, 2, 2, '#ffffff')
    vfx.px(ox, oy - 5, glow ?? '#d8b4fe')
    vfx.px(ox - 1, oy - 6, '#f5d0fe')
    return
  }

  // Pawchemist Glowing Neon-Green Alchemy Flask (prominent shoulder-level sphere)
  if (jobId === 'nekobaku' && !isUp) {
    const fx = lx - (sideView ? 1 : 3)
    const fy = ly - 5
    g.rect(fx - 1, fy - 6, 3, 2, '#92400e') // cork
    g.rect(fx - 1, fy - 4, 3, 2, '#cbd5e1') // glass neck
    g.oval(fx, fy, 4, 4, '#15803d')
    g.oval(fx, fy + 1, 3, 3, glow ?? '#4ade80')
    g.oval(fx, fy + 1, 2, 2, '#bef264')
    g.px(fx - 1, fy - 1, '#ffffff')
    vfx.px(fx - 2, fy - 5, glow ?? '#86efac')
    vfx.px(fx + 3, fy - 4, '#bbf7d0')
    return
  }

  // Arcanist Hip Spellbook
  if (jobId === 'mage' && !isUp) {
    g.plate(lx - 2, ly - 2, 5, 6, '#78350f', '#b45309', '#451a03')
    g.px(lx, ly + 1, '#c084fc')
  }
}

function drawPixelWeapon(
  g: PixelGrid,
  vfx: PixelGrid,
  hx: number,
  hy: number,
  weapon: WeaponType | null,
  weaponColor: string,
  pose: HeroPoseFrame,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  weaponSkinId?: string | null,
): void {
  if (!weapon) return

  const skinDef = weaponSkinId ? getFashionItemDef(weaponSkinId) : null
  const effColor = skinDef?.primaryColor ?? weaponColor
  const bladeHi = skinDef?.accentColor ?? shadePx(effColor, 0.48)
  const bladeDark = skinDef?.secondaryColor ?? shadePx(effColor, -0.32)
  const gold = '#eab308'
  const goldHi = '#fef08a'
  const goldDark = '#92400e'
  const wood = '#784421'

  // 1. Titanfist Main-Hand Blazing Gauntlet
  if (jobId === 'iron_fist') {
    g.oval(hx, hy, 4, 4, '#b45309')
    g.rect(hx - 2, hy - 2, 5, 5, '#ea580c')
    g.px(hx, hy - 1, '#fef08a')
    const flicker = pose.frameIdx % 2
    vfx.oval(hx, hy - 4 - flicker, 3, 4, skinDef ? effColor : '#f97316')
    vfx.oval(hx, hy - 3 - flicker, 2, 2, skinDef ? bladeHi : '#fde047')
    vfx.px(hx + 1, hy - 8 - flicker, skinDef ? bladeHi : '#fde047')
    vfx.px(hx, hy - 6 - flicker, '#ffffff')
    return
  }

  // 2. Dreadfang & Venomblade Curved Scythes (checked BEFORE bow because mamushi uses bow slot in data)
  if (jobId === 'sinister' || jobId === 'mamushi') {
    const isVenom = jobId === 'mamushi'
    const ang = sideView ? pose.weaponAngle : isUp ? -1.45 : pose.action === 'attack' || pose.action === 'skill' ? pose.weaponAngle : -0.92
    const cos = Math.cos(ang)
    const sin = Math.sin(ang)
    const pxp = -sin
    const pyp = cos
    const tx = Math.round(hx + cos * 17)
    const ty = Math.round(hy + sin * 17)
    g.line(hx - cos * 5, hy - sin * 5, tx, ty, '#27272a', 2)
    const bladeC = skinDef ? effColor : isVenom ? '#16a34a' : '#9333ea'
    const edgeC = skinDef ? bladeHi : isVenom ? '#bef264' : '#f0abfc'
    g.line(tx, ty, tx + pxp * 10 - cos * 2, ty + pyp * 10 - sin * 2, bladeC, 3)
    g.line(tx + pxp * 10 - cos * 2, ty + pyp * 10 - sin * 2, tx + pxp * 13 - cos * 8, ty + pyp * 13 - sin * 8, bladeC, 2)
    g.line(tx + pxp * 1, ty + pyp * 1, tx + pxp * 10 - cos * 1, ty + pyp * 10 - sin * 1, edgeC, 1)
    g.line(tx + pxp * 10 - cos * 1, ty + pyp * 10 - sin * 1, tx + pxp * 12 - cos * 7, ty + pyp * 12 - sin * 7, edgeC, 1)
    vfx.px(tx + pxp * 13 - cos * 8, ty + pyp * 13 - sin * 8, '#ffffff')
    vfx.px(tx + pxp * 9 - cos * 1, ty + pyp * 9 - sin * 1, edgeC)
    return
  }

  // 3. Pawchemist Emerald Reagent Vials / Catalyst Rig (checked BEFORE bow)
  if (jobId === 'nekobaku') {
    const vx = Math.round(hx)
    const vy = Math.round(hy)
    g.plate(vx - 2, vy - 2, 5, 4, '#92400e', '#d97706', '#451a03')
    g.rect(vx - 2, vy - 6, 2, 4, skinDef ? effColor : '#22c55e')
    g.rect(vx + 1, vy - 5, 2, 3, skinDef ? bladeHi : '#4ade80')
    g.px(vx - 2, vy - 6, '#ffffff')
    g.px(vx + 1, vy - 5, '#bef264')
    vfx.px(vx, vy - 8, skinDef ? bladeHi : '#86efac')
    return
  }

  // 4. Windstalker Curved Emerald-Gold Bow
  if (weapon === 'bow' || jobId === 'archer') {
    const bx = Math.round(hx)
    const by = Math.round(hy)
    const bowWood = skinDef ? effColor : '#65a30d'
    const bowHi = skinDef ? bladeHi : '#eab308'
    const bowDark = skinDef ? bladeDark : '#365314'
    if (sideView) {
      g.px(bx - 1, by - 10, goldHi)
      g.line(bx - 1, by - 9, bx + 3, by - 4, bowWood, 2)
      g.line(bx + 3, by - 4, bx + 3, by + 4, bowHi, 2)
      g.line(bx + 3, by + 4, bx - 1, by + 9, bowDark, 2)
      g.px(bx - 1, by + 10, goldHi)
      g.rect(bx + 2, by - 1, 2, 3, wood)

      const pullShift = pose.bowPull === 1 ? -5 : pose.bowPull === 2 ? 0 : -1
      g.line(bx - 1, by - 9, bx - 1 + pullShift, by, '#e2e8f0', 1)
      g.line(bx - 1 + pullShift, by, bx - 1, by + 9, '#e2e8f0', 1)

      if (pose.bowPull === 1) {
        g.line(bx - 1 + pullShift, by, bx + 11, by, '#f8fafc', 1)
        vfx.px(bx + 11, by, skinDef ? bladeHi : '#86efac')
        vfx.px(bx + 12, by, '#ffffff')
      }
      if (skinDef) {
        vfx.px(bx - 1, by - 11, bladeHi)
        vfx.px(bx + 4, by, '#ffffff')
      }
    } else if (!isUp) {
      g.line(bx - 2, by - 9, bx + 2, by - 3, bowWood, 2)
      g.line(bx + 2, by - 3, bx + 2, by + 3, bowHi, 2)
      g.line(bx + 2, by + 3, bx - 2, by + 9, bowDark, 2)
      g.px(bx - 2, by - 9, goldHi)
      g.px(bx - 2, by + 9, goldHi)
      g.line(bx - 2, by - 8, bx - 2, by + 8, '#e2e8f0', 1)
      if (skinDef) {
        vfx.px(bx - 2, by - 10, bladeHi)
        vfx.px(bx + 3, by, '#ffffff')
      }
    } else {
      g.line(bx - 1, by - 9, bx + 3, by, bowWood, 2)
      g.line(bx + 3, by, bx - 1, by + 9, bowDark, 2)
    }
    return
  }

  // 5. Vanguard & Goldweaver Heavy Gilded Warhammer
  if (jobId === 'swordsman' || jobId === 'merchant') {
    const ang = sideView ? pose.weaponAngle : isUp ? -1.4 : pose.action === 'attack' || pose.action === 'skill' ? pose.weaponAngle : 0.62
    const cos = Math.cos(ang)
    const sin = Math.sin(ang)
    const pxp = -sin
    const pyp = cos
    const tx = Math.round(hx + cos * 15)
    const ty = Math.round(hy + sin * 15)

    g.line(hx - cos * 3, hy - sin * 3, tx, ty, wood, 2)
    g.px(hx - cos * 3, hy - sin * 3, gold)
    const headCol = skinDef ? effColor : jobId === 'merchant' ? gold : '#94a3b8'
    const headHi = skinDef ? bladeHi : jobId === 'merchant' ? goldHi : '#f8fafc'
    const headDark = skinDef ? bladeDark : jobId === 'merchant' ? goldDark : '#475569'
    g.line(tx - pxp * 5, ty - pyp * 5, tx + pxp * 5, ty + pyp * 5, headDark, 3)
    g.line(tx - pxp * 4, ty - pyp * 4, tx + pxp * 4, ty + pyp * 4, headCol, 3)
    g.px(tx - pxp * 4, ty - pyp * 4, headHi)
    g.px(tx + pxp * 4, ty + pyp * 4, gold)
    if (skinDef) {
      vfx.px(tx + cos * 2, ty + sin * 2, bladeHi)
      vfx.px(tx - pxp * 5, ty - pyp * 5, '#ffffff')
    }
    return
  }

  // 5. Aegis Knight Tall Golden Halberd / Spear
  if (jobId === 'templar') {
    const ang = sideView ? pose.weaponAngle : isUp ? -1.48 : pose.action === 'attack' || pose.action === 'skill' ? pose.weaponAngle : -1.45
    const cos = Math.cos(ang)
    const sin = Math.sin(ang)
    const pxp = -sin
    const pyp = cos
    const bx = Math.round(hx - cos * 7)
    const by = Math.round(hy - sin * 7)
    const tx = Math.round(hx + cos * 17)
    const ty = Math.round(hy + sin * 17)
    g.line(bx, by, tx, ty, '#b45309', 2)
    g.px(bx, by, goldHi)
    // Ornate spearhead
    const tipCol = skinDef ? effColor : '#eab308'
    const tipHi = skinDef ? bladeHi : '#fef9c3'
    g.line(tx - cos * 3, ty - sin * 3, tx + cos * 6, ty + sin * 6, tipCol, 2)
    g.px(tx + pxp * 2, ty + pyp * 2, tipHi)
    g.px(tx - pxp * 2, ty - pyp * 2, tipHi)
    g.px(tx + cos * 6, ty + sin * 6, '#ffffff')
    if (skinDef) vfx.px(tx + cos * 7, ty + sin * 7, bladeHi)
    return
  }

  // 6. Staffs (Arcanist, Luminary, High Sovereign, Grimcaller, Pawchemist)
  if (weapon === 'staff' || jobId === 'mage' || jobId === 'cleric' || jobId === 'the_king') {
    const shaftCol = jobId === 'cleric' || jobId === 'the_king' ? goldDark : wood
    const shaftHi = jobId === 'cleric' || jobId === 'the_king' ? goldHi : '#b45309'
    const ang = sideView ? pose.weaponAngle : isUp ? -1.48 : pose.action === 'skill' ? -1.52 : -1.44
    const cos = Math.cos(ang)
    const sin = Math.sin(ang)
    const sx = Math.round(hx - cos * 6)
    const sy = Math.round(hy - sin * 6)
    const tx = Math.round(hx + cos * 15)
    const ty = Math.round(hy + sin * 15)

    g.line(sx, sy, tx, ty, shaftCol, 2)
    g.line(Math.round(hx), Math.round(hy), Math.round(hx + cos * 6), Math.round(hy + sin * 6), shaftHi, 1)
    g.px(sx, sy, gold)

    if (jobId === 'cleric' && !skinDef) {
      // Luminary Ornate Sun-Wheel Scepter
      g.oval(tx, ty, 4, 4, gold)
      g.oval(tx, ty, 2, 2, '#fef9c3')
      g.px(tx, ty - 5, goldHi)
      g.px(tx, ty + 5, goldHi)
      g.px(tx - 5, ty, goldHi)
      g.px(tx + 5, ty, goldHi)
      vfx.px(tx, ty - 6, '#ffffff')
    } else if (jobId === 'the_king' && !skinDef) {
      // High Sovereign Ruby Royal Scepter
      g.oval(tx, ty, 4, 4, gold)
      g.oval(tx, ty, 2, 2, '#dc2626')
      g.px(tx - 1, ty - 1, '#fecaca')
      g.px(tx, ty - 5, goldHi)
      g.px(tx - 4, ty - 3, goldHi)
      g.px(tx + 4, ty - 3, goldHi)
      vfx.px(tx, ty - 6, '#fef08a')
    } else {
      const orbCol = skinDef ? effColor : jobId === 'mage' ? '#9333ea' : effColor
      const orbHi = skinDef ? bladeHi : jobId === 'mage' ? '#e879f9' : bladeHi
      g.line(tx - 3, ty + 3, tx + 3, ty + 3, gold, 1)
      g.oval(tx, ty - 1, 3, 4, gold)
      g.oval(tx, ty - 1, 2, 3, orbCol)
      g.px(tx - 1, ty - 2, orbHi)
      g.px(tx, ty - 1, '#ffffff')
      if (jobId === 'mage' || skinDef) {
        vfx.px(tx + 3, ty - 4, orbHi)
        vfx.px(tx - 3, ty - 4, '#ffffff')
      }
    }
    return
  }

  // 7. Sword / Katana / Dagger / Ritual Blade (Wayfarer, Shinkage, Nightveil, Grimcaller, Pawchemist)
  const isKatana = jobId === 'kensei'
  const len = weapon === 'dagger' ? 11 : isKatana ? 21 : 17
  const thick = weapon === 'dagger' ? 1 : 2
  const ang = sideView
    ? pose.weaponAngle
    : isUp
      ? -1.35
      : pose.action === 'attack' || pose.action === 'skill'
        ? pose.weaponAngle
        : isKatana
          ? 0.38
          : 0.72
  const cos = Math.cos(ang)
  const sin = Math.sin(ang)
  const pxp = -sin
  const pyp = cos

  const bladeCol = weapon === 'stick' && !skinDef && jobId !== 'novice' ? '#a16207' : skinDef ? effColor : '#cbd5e1'
  const bHi = weapon === 'stick' && !skinDef && jobId !== 'novice' ? '#eab308' : skinDef ? bladeHi : '#ffffff'
  const bDark = weapon === 'stick' && !skinDef && jobId !== 'novice' ? '#713f12' : skinDef ? bladeDark : '#64748b'

  g.px(hx - cos * 3, hy - sin * 3, gold)
  g.line(hx - cos * 2, hy - sin * 2, hx + cos * 2, hy + sin * 2, wood, 1)
  if (weapon !== 'stick' || jobId === 'novice') {
    g.line(
      hx + cos * 2 - pxp * 3,
      hy + sin * 2 - pyp * 3,
      hx + cos * 2 + pxp * 3,
      hy + sin * 2 + pyp * 3,
      gold,
      1,
    )
  }
  const tipX = hx + cos * len
  const tipY = hy + sin * len
  g.line(hx + cos * 3, hy + sin * 3, tipX, tipY, bDark, thick)
  g.line(
    hx + cos * 4 + pxp * 0.6,
    hy + sin * 4 + pyp * 0.6,
    tipX - cos * 0.5 + pxp * 0.6,
    tipY - sin * 0.5 + pyp * 0.6,
    bladeCol,
    1,
  )
  g.px(tipX, tipY, bHi)
  if (skinDef) {
    vfx.px(tipX + cos, tipY + sin, bladeHi)
    vfx.px(hx + cos * (len * 0.6) - pxp * 2, hy + sin * (len * 0.6) - pyp * 2, '#ffffff')
  }
}

function drawAuraPixels(
  vfx: PixelGrid,
  auraId: string | null | undefined,
  cx: number,
  footY: number,
  frame: number,
  timeTick: number,
): void {
  if (!auraId) return
  const def = getFashionItemDef(auraId)
  if (!def) return
  const c1 = def.primaryColor
  const c2 = def.accentColor
  const phase = (Math.abs(frame) + timeTick) % 6

  vfx.arcRing(cx, footY - 1, 17, 5, c1, c2)
  vfx.arcRing(cx, footY - 1, 11, 3, c2)

  const motes = [
    { x: -17, y: -9 - (phase % 7), col: c1 },
    { x: 17, y: -13 - ((phase + 2) % 7), col: c2 },
    { x: -13, y: -27 - ((phase + 1) % 6), col: c2 },
    { x: 14, y: -33 - ((phase + 3) % 6), col: c1 },
    { x: 0, y: -52 - (phase % 4), col: c2 },
  ]
  for (const m of motes) {
    vfx.px(cx + m.x, footY + m.y, m.col)
    if (auraId === 'sunfire_aura' || auraId === 'aura_celestial_gold') {
      vfx.px(cx + m.x, footY + m.y - 1, '#ffffff')
    }
  }
}

function drawPixelWings(
  g: PixelGrid,
  vfx: PixelGrid,
  wingId: string | null | undefined,
  cx: number,
  torsoY: number,
  sideView: boolean,
  isUp: boolean,
  pose: HeroPoseFrame,
  timeTick: number,
): void {
  if (!wingId) return
  const def = getFashionItemDef(wingId)
  if (!def) return
  const c1 = def.primaryColor
  const c2 = def.secondaryColor
  const c3 = def.accentColor
  const flap = (pose.frameIdx + timeTick) % 3 === 1 ? -2 : (pose.frameIdx + timeTick) % 3 === 2 ? 2 : 0
  const isBat =
    wingId.includes('1fae0274') || wingId.includes('335ad49b') || wingId.includes('15fe84b6') || wingId.includes('9e601d3b')
  const isButterfly = wingId.includes('ea1b38fb') || wingId.includes('a7582c8d')
  const isHolo = wingId.includes('3dca4370') || wingId.includes('ead9dfe5') || wingId.includes('af7f9121')

  const drawWingSide = (sx: -1 | 1) => {
    const ax = sideView ? cx - 6 : cx + sx * 8
    const ay = torsoY + 4

    if (isBat) {
      g.line(ax, ay, ax + sx * 9, ay - 9 + flap, c2, 3)
      g.line(ax + sx * 9, ay - 9 + flap, ax + sx * 19, ay - 3 + flap, c1, 2)
      g.line(ax + sx * 3, ay + 3, ax + sx * 14, ay + 6 + flap, c1, 2)
      g.line(ax + sx * 2, ay + 6, ax + sx * 9, ay + 9 + flap, c2, 2)
      g.px(ax + sx * 9, ay - 10 + flap, c3)
      g.px(ax + sx * 19, ay - 4 + flap, c3)
    } else if (isButterfly) {
      g.oval(ax + sx * 8, ay - 5 + flap, 7, 5, c1)
      g.oval(ax + sx * 8, ay - 5 + flap, 4, 3, c3)
      g.oval(ax + sx * 6, ay + 4 + flap, 5, 4, c2)
      g.px(ax + sx * 10, ay - 7 + flap, '#ffffff')
    } else if (isHolo) {
      vfx.line(ax, ay, ax + sx * 17, ay - 11 + flap, c1, 2)
      vfx.line(ax + sx * 3, ay + 3, ax + sx * 19, ay - 2 + flap, c3, 2)
      vfx.line(ax + sx * 3, ay + 6, ax + sx * 14, ay + 6 + flap, c2, 2)
      vfx.px(ax + sx * 18, ay - 11 + flap, '#ffffff')
    } else {
      g.line(ax, ay, ax + sx * 10, ay - 10 + flap, c1, 3)
      g.line(ax + sx * 10, ay - 10 + flap, ax + sx * 20, ay - 4 + flap, c3, 2)
      g.line(ax + sx * 2, ay + 3, ax + sx * 17, ay + 2 + flap, c1, 3)
      g.line(ax + sx * 3, ay + 6, ax + sx * 13, ay + 8 + flap, c2, 2)
      g.px(ax + sx * 20, ay - 5 + flap, '#ffffff')
      if (wingId === 'wing_anim_inferno_phoenix' || wingId.includes('45947e7e')) {
        vfx.px(ax + sx * 21, ay - 5 + flap, c3)
        vfx.px(ax + sx * 17, ay + 5 + flap, c1)
      }
    }
  }

  if (sideView) {
    drawWingSide(-1)
  } else {
    drawWingSide(-1)
    drawWingSide(1)
  }
  if (isUp) {
    g.rect(cx - 3, torsoY + 3, 7, 4, c2)
    g.px(cx, torsoY + 4, c3)
  }
}

function drawBackFashion(
  g: PixelGrid,
  vfx: PixelGrid,
  backId: string | null | undefined,
  cx: number,
  torsoY: number,
  sideView: boolean,
  isUp: boolean,
  sway: number,
): void {
  if (!backId) return
  const def = getFashionItemDef(backId)
  if (!def) return

  if (backId === 'back_astral_ring') {
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2 + sway * 0.12
      const rx = Math.round(cx + Math.cos(ang) * (sideView ? 9 : 18))
      const ry = Math.round(torsoY + 3 + Math.sin(ang) * 15)
      vfx.rect(rx, ry, 2, 2, a % 2 === 0 ? def.primaryColor : def.accentColor)
    }
    return
  }

  if (backId === 'back_cherry_parasol') {
    const px = sideView ? cx - 9 : cx - 12
    const py = torsoY - 11
    g.line(px, py, cx + 6, torsoY + 14, '#78350f', 2)
    g.oval(px + 1, py - 2, 8, 4, def.primaryColor)
    g.oval(px + 1, py - 3, 6, 2, '#fbcfe8')
    g.px(px + 1, py - 6, def.accentColor)
    return
  }

  if (backId === 'back_explorer_pack') {
    if (sideView) {
      g.plate(cx - 11, torsoY + 1, 7, 12, def.primaryColor)
      g.rect(cx - 11, torsoY - 2, 7, 3, '#e7dec8')
      g.px(cx - 8, torsoY + 6, def.accentColor)
    } else if (isUp) {
      g.plate(cx - 6, torsoY + 1, 13, 13, def.primaryColor)
      g.rect(cx - 7, torsoY - 2, 15, 3, '#e7dec8')
      g.px(cx - 3, torsoY + 6, '#fbbf24')
      g.px(cx + 3, torsoY + 6, '#fbbf24')
    }
    return
  }

  const c1 = def.primaryColor
  const c2 = def.secondaryColor
  const trim = def.accentColor
  if (sideView) {
    g.line(cx - 4, torsoY + 2, cx - 13 + Math.round(sway * 0.6), torsoY + 21, c1, 3)
    g.line(cx - 6, torsoY + 3, cx - 14 + Math.round(sway * 0.6), torsoY + 22, c2, 2)
    g.px(cx - 14 + Math.round(sway * 0.6), torsoY + 22, trim)
  } else if (isUp) {
    g.plate(cx - 9, torsoY + 1, 19, 21, c1, shadePx(c1, 0.2), c2)
    g.rect(cx - 6, torsoY + 1, 13, 2, trim)
    g.rect(cx - 9, torsoY + 20, 19, 2, trim)
  } else {
    g.rect(cx - 11, torsoY + 3, 3, 19, c2)
    g.rect(cx + 9, torsoY + 3, 3, 19, c2)
  }
}

function drawLegsAndBoots(
  g: PixelGrid,
  cx: number,
  hipY: number,
  footY: number,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  pal: HeroPalette,
  pose: HeroPoseFrame,
  loadout?: FashionLoadoutInput | null,
): void {
  const pantsId = loadout?.pants
  const shoesId = loadout?.shoes
  const isHakama = pantsId === 'pants_celestial_hakama' || (!pantsId && jobId === 'kensei')
  const isKnightGreaves = pantsId === 'pants_knight_greaves' || (!pantsId && (jobId === 'swordsman' || jobId === 'templar' || jobId === 'novice'))
  const isShadowCargo = pantsId === 'pants_shadow_cargo' || (!pantsId && (jobId === 'thief' || jobId === 'iron_fist'))

  const drawBoot = (bx: number, by: number, dirSign: number) => {
    // 7px sculpted MMORPG greave/boot with cuff, knee-guard, and dark sole
    g.plate(bx - 2, by - 6, 6, 3, pal.bootHi, shadePx(pal.bootHi, 0.2), pal.boot)
    g.plate(bx - 2, by - 3, 6, 3, pal.boot, pal.bootHi, pal.bootDark)
    if (dirSign !== 0) {
      g.rect(bx + 3 * dirSign, by - 2, 2, 2, pal.boot)
    }
    g.rect(bx - 2, by, 6 + (dirSign !== 0 ? 2 : 0), 1, pal.bootDark)
    if (isKnightGreaves) {
      g.px(bx + 1, by - 5, '#eab308')
    }
    if (shoesId === 'shoes_winged_hermes') {
      g.px(bx - 3, by - 4, '#ffffff')
      g.px(bx - 3, by - 5, '#bae6fd')
    } else if (shoesId === 'shoes_royal_greaves') {
      g.px(bx + 1, by - 4, '#ffffff')
    }
  }

  if (sideView) {
    const stanceSpread = pose.action === 'walk' || pose.action === 'run' ? 0 : 2
    const backX = cx - stanceSpread + pose.legAX
    const backY = footY - pose.legALift
    const frontX = cx + stanceSpread + pose.legBX
    const frontY = footY - pose.legBLift

    g.line(cx - 1, hipY, backX, backY - 6, pal.legsDark, isHakama ? 4 : 3)
    drawBoot(backX - 1, backY, 1)

    g.line(cx + 1, hipY, frontX, frontY - 6, pal.legs, isHakama ? 4 : 3)
    const thighMidX = Math.round((cx + 1 + frontX) * 0.5)
    g.rect(thighMidX - 1, hipY + 2, 3, 3, pal.legsHi)
    if (isKnightGreaves) g.rect(thighMidX, hipY + 3, 2, 2, '#eab308')
    if (isShadowCargo) g.px(thighMidX, hipY + 3, '#ef4444')
    drawBoot(frontX - 1, frontY, 1)
    return
  }

  const lx = cx - 5
  const rx = cx + 3
  const ly = footY - pose.legALift
  const ry = footY - pose.legBLift
  const legW = isHakama ? 6 : 4

  g.plate(lx - (isHakama ? 1 : 0), hipY, legW, Math.max(3, ly - hipY - 5), pal.legsDark, pal.legs, pal.legsDark)
  g.plate(rx, hipY, legW, Math.max(3, ry - hipY - 5), pal.legsDark, pal.legs, pal.legsDark)

  if (!isUp) {
    if (isKnightGreaves) {
      g.rect(lx, hipY + 2, 3, 2, '#94a3b8')
      g.px(lx + 1, hipY + 2, '#fef08a')
      g.rect(rx + 1, hipY + 2, 3, 2, '#94a3b8')
      g.px(rx + 2, hipY + 2, '#fef08a')
    }
    if (isShadowCargo) {
      g.rect(lx, hipY + 3, 4, 1, '#ef4444')
      g.rect(rx, hipY + 3, 4, 1, '#ef4444')
    }
    if (isHakama) {
      g.rect(lx, ly - 7, 5, 1, '#f8fafc')
      g.rect(rx, ry - 7, 5, 1, '#f8fafc')
    }
  }

  drawBoot(lx, ly, 0)
  drawBoot(rx, ry, 0)
}

function drawTorsoAndArmor(
  g: PixelGrid,
  cx: number,
  torsoY: number,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  pal: HeroPalette,
  pose: HeroPoseFrame,
  loadout?: FashionLoadoutInput | null,
): void {
  const costumeId = loadout?.costume ?? null
  const hasCostume = Boolean(costumeId && getFashionItemDef(costumeId))

  if (hasCostume && costumeId) {
    const isRobe =
      costumeId === 'costume_starlight_mage' ||
      costumeId === 'costume_sakura_kimono' ||
      costumeId === 'costume_lantern_festival' ||
      costumeId === 'costume_aurora_event'
    const isArmored =
      costumeId === 'costume_royal_knight' ||
      costumeId === 'costume_paladin_plate' ||
      costumeId === 'costume_vip_gold_regalia' ||
      costumeId === 'costume_demon_lord'
    const isAcademy = costumeId === 'costume_academy_uniform'
    const isNeko = costumeId === 'costume_neko_suit'
    const isBunny = costumeId === 'costume_bunny_suit'
    const isSanta = costumeId === 'costume_santa_claus'

    if (sideView) {
      g.plate(cx - 6, torsoY, 13, 15, pal.body, pal.bodyHi, pal.bodyDark)
      g.rect(cx - 6, torsoY + 11, 13, 2, '#451a03')
      g.rect(cx + 2, torsoY + 11, 3, 2, '#fbbf24')
      if (isRobe) {
        g.plate(cx - 7, torsoY + 12, 15, 8, pal.bodyDark, pal.body, pal.bodyDark)
        g.rect(cx + 3, torsoY + 12, 3, 8, pal.accent)
      } else {
        g.rect(cx - 6, torsoY + 13, 13, 4, pal.bodyDark)
      }
      if (isArmored) {
        g.plate(cx - 3, torsoY - 1, 9, 5, pal.bodyHi, '#ffffff', pal.bodyDark)
        g.px(cx + 3, torsoY, pal.accent)
      }
      if (isNeko || isBunny) {
        const tailCol = isBunny ? '#f8fafc' : pal.body
        g.line(cx - 6, torsoY + 12, cx - 12, torsoY + (isNeko ? 6 : 10), tailCol, isBunny ? 3 : 2)
      }
      if (isSanta) {
        g.rect(cx - 6, torsoY, 13, 3, '#f8fafc')
        g.rect(cx - 6, torsoY + 14, 13, 3, '#f8fafc')
      }
      return
    }

    g.plate(cx - 8, torsoY, 17, 15, pal.body, pal.bodyHi, pal.bodyDark)
    if (!isUp) {
      if (isAcademy) {
        g.rect(cx - 3, torsoY, 7, 4, '#f8fafc')
        g.rect(cx, torsoY + 1, 1, 7, '#e11d48')
      } else if (isSanta) {
        g.rect(cx - 6, torsoY, 13, 3, '#f8fafc')
        g.rect(cx - 1, torsoY + 3, 3, 9, '#f8fafc')
      } else if (isNeko) {
        g.rect(cx - 1, torsoY + 3, 3, 2, '#fbbf24')
        g.px(cx, torsoY + 2, '#fef08a')
      } else if (isBunny) {
        g.rect(cx - 3, torsoY + 1, 7, 3, pal.accent)
      } else {
        g.rect(cx - 3, torsoY, 7, 3, pal.accent)
        g.rect(cx - 1, torsoY + 4, 3, 2, pal.accentHi)
      }
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, isRobe ? pal.accent : '#451a03')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#fbbf24')
    if (isArmored) {
      g.plate(cx - 11, torsoY, 5, 5, pal.bodyHi, '#ffffff', pal.bodyDark)
      g.plate(cx + 7, torsoY, 5, 5, pal.bodyHi, '#ffffff', pal.bodyDark)
      g.px(cx - 9, torsoY + 1, pal.accent)
      g.px(cx + 9, torsoY + 1, pal.accent)
    }
    if (isRobe) {
      g.plate(cx - 8, torsoY + 13, 17, 8, pal.bodyDark, pal.body, pal.bodyDark)
      g.rect(cx - 2, torsoY + 13, 5, 8, pal.accent)
    } else {
      g.rect(cx - 8, torsoY + 13, 17, 3, pal.bodyDark)
      if (isSanta) g.rect(cx - 8, torsoY + 15, 17, 2, '#f8fafc')
    }
    return
  }

  // ---- BESPOKE HIGH-DETAIL 72x72 ARMOR / ROBES FOR ALL 15 CLASSES ----
  if (sideView) {
    if (jobId === 'iron_fist') {
      // Titanfist: Muscular bare chest + diagonal strap + crimson martial sash + tail
      g.plate(cx - 6, torsoY, 12, 12, pal.skin, pal.skinHi, pal.skinDark)
      g.rect(cx + 1, torsoY + 3, 4, 3, pal.skinHi) // chest muscle
      g.px(cx + 2, torsoY + 7, pal.skinDark)
      g.line(cx - 4, torsoY, cx + 4, torsoY + 9, '#5c3419', 2)
      g.rect(cx - 6, torsoY + 11, 13, 3, '#dc2626')
      g.rect(cx + 1, torsoY + 11, 3, 3, '#fbbf24')
      g.line(cx - 6, torsoY + 13, cx - 10 + pose.sway, torsoY + 21, '#b91c1c', 2)
      return
    }

    // Standard side-view base torso
    g.plate(cx - 6, torsoY, 13, 15, pal.body, pal.bodyHi, pal.bodyDark)
    if (jobId === 'novice') {
      // Wayfarer: Crimson scarf + gunmetal steel breastplate + red sash
      g.rect(cx - 6, torsoY - 1, 13, 4, '#dc2626')
      g.rect(cx - 5, torsoY + 2, 9, 2, '#991b1b')
      g.plate(cx - 3, torsoY + 3, 8, 7, '#64748b', '#cbd5e1', '#334155')
      g.rect(cx - 6, torsoY + 11, 13, 2, '#78350f')
      g.rect(cx - 5, torsoY + 13, 11, 4, '#991b1b')
    } else if (jobId === 'swordsman') {
      // Vanguard: Wolf-fur shoulder mantle + silver/gold plate + white tabard
      g.plate(cx - 7, torsoY - 2, 14, 5, '#e2e8f0', '#ffffff', '#94a3b8')
      g.plate(cx - 2, torsoY + 2, 7, 7, '#94a3b8', '#ffffff', '#475569')
      g.rect(cx - 1, torsoY + 3, 5, 1, '#eab308')
      g.rect(cx - 6, torsoY + 10, 13, 2, '#78350f')
      g.rect(cx - 4, torsoY + 12, 10, 7, '#f8fafc')
      g.rect(cx + 1, torsoY + 12, 3, 7, '#eab308')
    } else if (jobId === 'mage') {
      // Arcanist: High upturned collar + violet/gold long split robe
      g.rect(cx - 7, torsoY - 3, 6, 4, '#312e81')
      g.rect(cx - 6, torsoY, 13, 3, '#eab308')
      g.plate(cx - 7, torsoY + 12, 15, 10, '#312e81', '#6d28d9', '#1e1b4b')
      g.rect(cx + 3, torsoY + 12, 3, 10, '#eab308')
    } else if (jobId === 'archer') {
      // Windstalker: Forest-emerald mantle + leaf-gold clasps + brown leather jerkin
      g.plate(cx - 6, torsoY, 12, 4, '#15803d', '#22c55e', '#14532d')
      g.plate(cx - 5, torsoY + 4, 10, 8, '#6b4423', '#925e32', '#452b16')
      g.rect(cx - 6, torsoY + 11, 12, 2, '#451a03')
      g.rect(cx - 5, torsoY + 13, 11, 5, '#166534')
    } else if (jobId === 'cleric') {
      // Luminary: Ivory/sky-blue cathedral vestments + golden filigree pauldrons
      g.plate(cx - 6, torsoY - 1, 12, 5, '#fbbf24', '#fef08a', '#b45309')
      g.plate(cx - 7, torsoY + 12, 15, 10, '#e0f2fe', '#ffffff', '#7dd3fc')
      g.rect(cx + 3, torsoY + 12, 3, 10, '#38bdf8')
    } else if (jobId === 'merchant') {
      // Goldweaver: Ornate bronze-gold coat + medallion pauldron
      g.oval(cx, torsoY + 3, 4, 4, '#eab308')
      g.oval(cx, torsoY + 3, 2, 2, '#fef08a')
      g.rect(cx - 6, torsoY + 11, 13, 2, '#451a03')
      g.plate(cx - 7, torsoY + 13, 14, 7, '#92400e', '#d97706', '#451a03')
    } else if (jobId === 'thief') {
      // Nightveil: Red ninja scarf + dark stealth armor + silver buckles
      g.rect(cx - 6, torsoY - 1, 13, 4, '#dc2626')
      g.rect(cx - 6, torsoY + 10, 13, 2, '#334155')
      g.px(cx + 3, torsoY + 10, '#cbd5e1')
    } else if (jobId === 'kensei') {
      // Shinkage: Red-white samurai haori + dark iron pauldron + red obi
      g.plate(cx - 6, torsoY, 12, 11, '#f8fafc', '#ffffff', '#cbd5e1')
      g.rect(cx - 2, torsoY + 1, 7, 8, '#dc2626')
      g.plate(cx - 4, torsoY, 6, 4, '#1e293b', '#475569', '#0f172a')
      g.rect(cx - 6, torsoY + 10, 13, 3, '#b91c1c')
      g.rect(cx - 6, torsoY + 13, 13, 6, '#991b1b')
    } else if (jobId === 'wicked_necromancer' || jobId === 'sinister') {
      // Grimcaller / Dreadfang: Jagged tattered coat + skull/silver pauldrons
      g.plate(cx - 5, torsoY, 9, 5, '#475569', '#cbd5e1', '#1e1b2e')
      g.rect(cx - 7, torsoY + 12, 14, 8, pal.bodyDark)
      for (let s = -6; s <= 4; s += 3) {
        g.rect(cx + s, torsoY + 20, 2, 3, pal.capeDark)
      }
      g.px(cx + 3, torsoY + 6, '#a855f7')
    } else if (jobId === 'the_king') {
      // High Sovereign: Crimson & gold imperial cloak + gilded chest
      g.rect(cx - 6, torsoY - 1, 13, 3, '#f8fafc')
      g.plate(cx - 3, torsoY + 2, 9, 7, '#eab308', '#fef08a', '#92400e')
      g.plate(cx - 7, torsoY + 12, 15, 10, '#991b1b', '#dc2626', '#450a0a')
      g.rect(cx + 3, torsoY + 12, 3, 10, '#fbbf24')
    } else if (jobId === 'templar') {
      // Aegis Knight: Navy-blue & gold dragon-crested plate
      g.plate(cx - 4, torsoY - 1, 9, 5, '#eab308', '#fef08a', '#92400e')
      g.rect(cx - 6, torsoY + 11, 13, 2, '#eab308')
      g.plate(cx - 6, torsoY + 13, 13, 7, '#1e3a8a', '#3b82f6', '#0f172a')
    } else if (jobId === 'nekobaku') {
      // Pawchemist: White lab coat open over brown vest + green vial strap
      g.plate(cx - 5, torsoY + 1, 10, 10, '#784421', '#a16207', '#451a03')
      g.line(cx - 4, torsoY + 1, cx + 4, torsoY + 9, '#451a03', 2)
      g.px(cx, torsoY + 5, '#4ade80')
      g.px(cx + 2, torsoY + 7, '#4ade80')
      g.plate(cx - 7, torsoY + 11, 12, 9, '#f1f5f9', '#ffffff', '#94a3b8')
    } else if (jobId === 'mamushi') {
      // Venomblade: Dark shinobi coat + glowing lime accents
      g.rect(cx - 6, torsoY + 2, 12, 2, '#4ade80')
      g.plate(cx - 7, torsoY + 12, 14, 8, '#2e1f3d', '#4c1d95', '#18181b')
      g.px(cx + 4, torsoY + 15, '#4ade80')
    }
    return
  }

  // ---- FRONT ('down') & BACK ('up') TORSO ----
  if (jobId === 'iron_fist') {
    // Titanfist: Muscular chest, abs, diagonal strap, flowing crimson waist sash
    g.plate(cx - 8, torsoY, 17, 12, pal.skin, pal.skinHi, pal.skinDark)
    if (!isUp) {
      g.rect(cx - 6, torsoY + 2, 5, 3, pal.skinHi)
      g.rect(cx + 2, torsoY + 2, 5, 3, pal.skinHi)
      g.rect(cx - 5, torsoY + 5, 11, 1, pal.skinDark)
      g.rect(cx - 2, torsoY + 6, 5, 4, pal.skinDark)
      g.rect(cx - 2, torsoY + 6, 2, 2, pal.skin)
      g.rect(cx + 1, torsoY + 6, 2, 2, pal.skin)
    }
    g.line(cx - 6, torsoY, cx + 6, torsoY + 10, '#5c3419', 2)
    g.rect(cx - 8, torsoY + 11, 17, 3, '#dc2626')
    g.rect(cx - 2, torsoY + 11, 5, 3, '#fbbf24')
    g.rect(cx - 2, torsoY + 14, 4, 8, '#b91c1c')
    return
  }

  // Shared base chassis for Front / Back
  g.plate(cx - 8, torsoY, 17, 14, pal.body, pal.bodyHi, pal.bodyDark)

  if (jobId === 'novice') {
    // Wayfarer: Flowing red scarf + dark gunmetal plate + crimson sash & gold rivets
    g.rect(cx - 8, torsoY - 1, 17, 4, '#dc2626')
    g.rect(cx - 6, torsoY + 2, 13, 2, '#991b1b')
    g.plate(cx - 6, torsoY + 4, 13, 7, '#64748b', '#cbd5e1', '#334155')
    g.plate(cx - 11, torsoY + 1, 5, 5, '#475569', '#94a3b8', '#1e293b')
    g.plate(cx + 7, torsoY + 1, 5, 5, '#475569', '#94a3b8', '#1e293b')
    if (!isUp) {
      g.px(cx - 5, torsoY + 5, '#dc2626')
      g.px(cx + 5, torsoY + 5, '#dc2626')
      g.px(cx, torsoY + 6, '#eab308')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#78350f')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#fbbf24')
    g.rect(cx - 7, torsoY + 13, 15, 4, '#991b1b')
  } else if (jobId === 'swordsman') {
    // Vanguard: Fluffy wolf-fur shoulder mantle + ornate silver/gold plate + white tabard
    g.plate(cx - 11, torsoY - 2, 23, 4, '#f1f5f9', '#ffffff', '#cbd5e1')
    g.plate(cx - 11, torsoY + 1, 5, 5, '#cbd5e1', '#ffffff', '#475569')
    g.plate(cx + 7, torsoY + 1, 5, 5, '#cbd5e1', '#ffffff', '#475569')
    g.px(cx - 9, torsoY + 2, '#eab308')
    g.px(cx + 9, torsoY + 2, '#eab308')
    if (!isUp) {
      g.rect(cx - 4, torsoY + 4, 9, 6, '#94a3b8')
      g.rect(cx - 2, torsoY + 5, 5, 2, '#eab308')
    }
    g.rect(cx - 8, torsoY + 10, 17, 2, '#78350f')
    g.rect(cx - 2, torsoY + 10, 5, 2, '#fbbf24')
    g.plate(cx - 4, torsoY + 12, 9, 8, '#f8fafc', '#ffffff', '#cbd5e1')
    g.rect(cx - 1, torsoY + 12, 3, 8, '#eab308')
  } else if (jobId === 'mage') {
    // Arcanist: High collar + royal violet & gold filigree long split robe
    g.rect(cx - 8, torsoY - 3, 17, 3, '#312e81')
    g.plate(cx - 11, torsoY, 23, 4, '#eab308', '#fef08a', '#92400e')
    if (!isUp) {
      g.rect(cx - 2, torsoY + 3, 5, 7, '#7c3aed')
      g.px(cx, torsoY + 4, '#e879f9')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#78350f')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#fbbf24')
    g.plate(cx - 9, torsoY + 13, 19, 9, '#312e81', '#5b21b6', '#1e1b4b')
    g.rect(cx - 2, torsoY + 13, 5, 9, '#7c3aed')
    g.rect(cx - 9, torsoY + 20, 19, 2, '#eab308')
  } else if (jobId === 'archer') {
    // Windstalker: Forest-green mantle + leather chest armor + gold buckles
    g.plate(cx - 10, torsoY - 1, 21, 4, '#15803d', '#22c55e', '#14532d')
    g.plate(cx - 6, torsoY + 3, 13, 8, '#6b4423', '#925e32', '#452b16')
    if (!isUp) {
      g.px(cx - 3, torsoY + 5, '#eab308')
      g.px(cx + 3, torsoY + 5, '#eab308')
      g.px(cx, torsoY + 7, '#22c55e')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#451a03')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#94a3b8')
    g.plate(cx - 8, torsoY + 13, 17, 5, '#166534', '#22c55e', '#14532d')
  } else if (jobId === 'cleric') {
    // Luminary: Ivory & sky-blue cathedral vestment + golden filigree pauldrons + flared bell sleeves
    g.plate(cx - 11, torsoY, 6, 5, '#eab308', '#fef08a', '#92400e')
    g.plate(cx + 6, torsoY, 6, 5, '#eab308', '#fef08a', '#92400e')
    g.plate(cx - 12, torsoY + 5, 4, 8, '#bae6fd', '#f8fafc', '#38bdf8')
    g.plate(cx + 9, torsoY + 5, 4, 8, '#bae6fd', '#f8fafc', '#38bdf8')
    g.rect(cx - 12, torsoY + 12, 4, 1, '#fbbf24')
    g.rect(cx + 9, torsoY + 12, 4, 1, '#fbbf24')
    g.rect(cx - 4, torsoY, 9, 13, '#38bdf8')
    if (!isUp) {
      g.rect(cx - 2, torsoY + 3, 5, 3, '#fbbf24')
      g.px(cx, torsoY + 2, '#fef9c3')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#0284c7')
    g.plate(cx - 9, torsoY + 13, 19, 9, '#f8fafc', '#ffffff', '#bae6fd')
    g.rect(cx - 3, torsoY + 13, 7, 9, '#38bdf8')
    g.rect(cx - 9, torsoY + 20, 19, 2, '#fbbf24')
  } else if (jobId === 'merchant') {
    // Goldweaver: Bronze-gold plate + round coin pauldrons + studded belt
    g.oval(cx - 10, torsoY + 2, 4, 4, '#eab308')
    g.oval(cx - 10, torsoY + 2, 2, 2, '#fef08a')
    g.oval(cx + 10, torsoY + 2, 4, 4, '#eab308')
    g.oval(cx + 10, torsoY + 2, 2, 2, '#fef08a')
    if (!isUp) {
      g.rect(cx - 4, torsoY + 2, 9, 8, '#1e293b')
      g.px(cx - 2, torsoY + 4, '#fbbf24')
      g.px(cx + 2, torsoY + 4, '#fbbf24')
      g.px(cx, torsoY + 7, '#fbbf24')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#451a03')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#fbbf24')
    g.plate(cx - 8, torsoY + 13, 17, 6, '#92400e', '#d97706', '#451a03')
  } else if (jobId === 'thief') {
    // Nightveil: Bright crimson ninja scarf + obsidian stealth vest + buckles
    g.rect(cx - 8, torsoY - 1, 17, 4, '#dc2626')
    g.rect(cx - 5, torsoY + 2, 11, 2, '#991b1b')
    g.plate(cx - 10, torsoY + 1, 4, 4, '#3f3f46', '#71717a', '#18181b')
    g.plate(cx + 7, torsoY + 1, 4, 4, '#3f3f46', '#71717a', '#18181b')
    if (!isUp) {
      g.px(cx - 3, torsoY + 6, '#94a3b8')
      g.px(cx + 3, torsoY + 6, '#94a3b8')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#334155')
    g.rect(cx - 2, torsoY + 11, 5, 2, '#e2e8f0')
    g.rect(cx - 8, torsoY + 13, 17, 4, '#18181b')
  } else if (jobId === 'kensei') {
    // Shinkage: White-crimson samurai haori + dark iron pauldrons + red obi
    g.plate(cx - 7, torsoY, 15, 11, '#f8fafc', '#ffffff', '#cbd5e1')
    if (!isUp) {
      g.line(cx - 5, torsoY, cx + 3, torsoY + 10, '#dc2626', 2)
      g.line(cx + 5, torsoY, cx - 3, torsoY + 10, '#dc2626', 2)
    }
    g.plate(cx - 11, torsoY, 5, 5, '#1e293b', '#64748b', '#0f172a')
    g.plate(cx + 7, torsoY, 5, 5, '#1e293b', '#64748b', '#0f172a')
    g.rect(cx - 8, torsoY + 10, 17, 3, '#b91c1c')
    g.rect(cx - 2, torsoY + 10, 5, 3, '#eab308')
    g.plate(cx - 8, torsoY + 13, 17, 6, '#991b1b', '#dc2626', '#450a0a')
  } else if (jobId === 'wicked_necromancer' || jobId === 'sinister') {
    // Grimcaller / Dreadfang: Jagged skeletal pauldrons + tattered obsidian/violet coat
    g.plate(cx - 11, torsoY - 1, 5, 5, '#475569', '#cbd5e1', '#1e1b2e')
    g.plate(cx + 7, torsoY - 1, 5, 5, '#475569', '#cbd5e1', '#1e1b2e')
    g.px(cx - 11, torsoY - 2, '#cbd5e1')
    g.px(cx + 11, torsoY - 2, '#cbd5e1')
    if (!isUp) {
      g.px(cx, torsoY + 4, '#a855f7')
      g.px(cx, torsoY + 7, '#a855f7')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#1e1b2e')
    g.plate(cx - 9, torsoY + 13, 19, 7, pal.bodyDark, pal.body, '#0f0c18')
    for (let sx = -8; sx <= 8; sx += 4) {
      g.rect(cx + sx, torsoY + 20, 2, 3, pal.capeDark)
    }
  } else if (jobId === 'the_king') {
    // High Sovereign: Crimson & gold imperial robe + white fur collar + gilded chestplate
    g.rect(cx - 9, torsoY - 1, 19, 3, '#f8fafc')
    g.plate(cx - 11, torsoY, 6, 5, '#eab308', '#fef08a', '#92400e')
    g.plate(cx + 6, torsoY, 6, 5, '#eab308', '#fef08a', '#92400e')
    if (!isUp) {
      g.plate(cx - 4, torsoY + 3, 9, 7, '#eab308', '#fef08a', '#92400e')
      g.px(cx, torsoY + 6, '#dc2626')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#fbbf24')
    g.plate(cx - 9, torsoY + 13, 19, 9, '#991b1b', '#dc2626', '#450a0a')
    g.rect(cx - 2, torsoY + 13, 5, 9, '#eab308')
  } else if (jobId === 'templar') {
    // Aegis Knight: Navy-blue & gold dragonscale plate + spiked gold pauldrons
    g.plate(cx - 11, torsoY - 1, 6, 5, '#eab308', '#fef08a', '#92400e')
    g.plate(cx + 6, torsoY - 1, 6, 5, '#eab308', '#fef08a', '#92400e')
    g.px(cx - 11, torsoY - 2, '#fef08a')
    g.px(cx + 11, torsoY - 2, '#fef08a')
    if (!isUp) {
      g.rect(cx - 3, torsoY + 3, 7, 7, '#eab308')
      g.rect(cx - 1, torsoY + 4, 3, 5, '#3b82f6')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#eab308')
    g.plate(cx - 7, torsoY + 13, 15, 7, '#1e3a8a', '#3b82f6', '#0f172a')
    g.rect(cx - 2, torsoY + 13, 5, 7, '#eab308')
  } else if (jobId === 'nekobaku') {
    // Pawchemist: White alchemist lab coat open over brown vest + green vial bandolier
    g.plate(cx - 5, torsoY + 1, 11, 10, '#784421', '#a16207', '#451a03')
    g.plate(cx - 9, torsoY, 4, 18, '#f1f5f9', '#ffffff', '#94a3b8')
    g.plate(cx + 6, torsoY, 4, 18, '#f1f5f9', '#ffffff', '#94a3b8')
    if (!isUp) {
      g.line(cx - 4, torsoY + 1, cx + 4, torsoY + 9, '#451a03', 2)
      g.px(cx - 1, torsoY + 4, '#4ade80')
      g.px(cx + 2, torsoY + 7, '#4ade80')
    }
    g.rect(cx - 6, torsoY + 11, 13, 2, '#451a03')
    g.rect(cx - 1, torsoY + 11, 3, 2, '#fbbf24')
  } else if (jobId === 'mamushi') {
    // Venomblade: Dark violet-obsidian shinobi armor + glowing toxic lime seams & floating poison chain
    g.plate(cx - 10, torsoY, 5, 5, '#4c1d95', '#a855f7', '#1e1b2e')
    g.plate(cx + 6, torsoY, 5, 5, '#4c1d95', '#a855f7', '#1e1b2e')
    if (!isUp) {
      g.px(cx - 4, torsoY + 4, '#4ade80')
      g.px(cx + 4, torsoY + 4, '#4ade80')
      g.px(cx, torsoY + 7, '#4ade80')
    }
    g.rect(cx - 8, torsoY + 11, 17, 2, '#16a34a')
    g.plate(cx - 9, torsoY + 13, 19, 8, '#2e1f3d', '#4c1d95', '#18181b')
    g.px(cx - 6, torsoY + 18, '#4ade80')
    g.px(cx + 6, torsoY + 18, '#4ade80')
  }
}

function drawClassFinishDetails(
  g: PixelGrid,
  cx: number,
  torsoY: number,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  pal: HeroPalette,
): void {
  if (isUp) {
    g.px(cx - 5, torsoY + 5, pal.bodyHi)
    g.px(cx + 5, torsoY + 5, pal.bodyDark)
    g.rect(cx - 1, torsoY + 9, 3, 2, pal.accentDark)
    return
  }

  if (sideView) {
    g.px(cx + 4, torsoY + 4, pal.bodyHi)
    g.px(cx + 3, torsoY + 6, pal.accentHi)
    g.px(cx + 2, torsoY + 8, pal.bodyDark)
    return
  }

  const y = torsoY + 5
  const accent = pal.accent
  const highlight = pal.accentHi
  const shadow = pal.accentDark

  switch (jobId) {
    case 'novice':
      g.px(cx, y - 1, highlight)
      g.rect(cx - 1, y, 3, 3, accent)
      g.px(cx, y + 1, highlight)
      break
    case 'swordsman':
      g.rect(cx - 1, y - 1, 3, 5, pal.gold)
      g.rect(cx, y, 1, 3, '#f8fafc')
      break
    case 'mage':
    case 'wicked_necromancer':
    case 'sinister':
      g.px(cx, y - 2, highlight)
      g.px(cx - 1, y - 1, accent)
      g.px(cx + 1, y - 1, accent)
      g.px(cx, y, highlight)
      g.px(cx - 1, y + 1, shadow)
      g.px(cx + 1, y + 1, shadow)
      break
    case 'archer':
      g.px(cx - 2, y, pal.bodyHi)
      g.px(cx - 1, y - 1, highlight)
      g.px(cx, y, accent)
      g.px(cx + 1, y + 1, highlight)
      g.px(cx + 2, y, pal.bodyDark)
      break
    case 'cleric':
    case 'the_king':
      g.rect(cx - 1, y - 2, 3, 5, pal.gold)
      g.rect(cx - 2, y - 1, 5, 3, pal.gold)
      g.px(cx, y, highlight)
      break
    case 'merchant':
      g.oval(cx, y, 2, 2, pal.gold)
      g.px(cx, y, highlight)
      break
    case 'thief':
      g.line(cx - 2, y - 2, cx + 2, y + 2, '#cbd5e1', 1)
      g.line(cx + 2, y - 2, cx - 2, y + 2, '#94a3b8', 1)
      g.px(cx, y, accent)
      break
    case 'kensei':
      g.line(cx - 3, y - 1, cx, y + 2, pal.gold, 1)
      g.line(cx + 3, y - 1, cx, y + 2, pal.gold, 1)
      g.px(cx, y - 2, highlight)
      break
    case 'iron_fist':
      g.line(cx - 2, y - 1, cx, y + 2, pal.skinHi, 1)
      g.line(cx + 2, y - 1, cx, y + 2, pal.skinHi, 1)
      g.px(cx, y, accent)
      break
    case 'templar':
      g.rect(cx - 2, y - 2, 5, 4, pal.gold)
      g.px(cx, y - 1, highlight)
      g.px(cx, y + 1, pal.body)
      break
    case 'nekobaku':
      g.rect(cx - 2, y - 1, 2, 4, '#22c55e')
      g.rect(cx + 1, y, 2, 3, '#4ade80')
      g.px(cx - 2, y - 2, pal.goldHi)
      g.px(cx + 1, y - 1, pal.goldHi)
      break
    case 'mamushi':
      g.px(cx, y - 2, highlight)
      g.px(cx - 1, y - 1, accent)
      g.px(cx + 1, y - 1, accent)
      g.px(cx, y, pal.goldHi)
      g.px(cx - 1, y + 1, shadow)
      g.px(cx + 1, y + 1, shadow)
      break
  }

  g.px(cx - 6, torsoY + 3, pal.bodyHi)
  g.px(cx + 6, torsoY + 3, pal.bodyDark)
}

function drawHeadAndFace(
  g: PixelGrid,
  cx: number,
  headY: number,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  pal: HeroPalette,
  pose: HeroPoseFrame,
): void {
  // Subtle neck shadow tucking into collar
  g.rect(cx - 2, headY + 17, 5, 2, pal.skinDark)

  const hasBeard =
    !isUp &&
    (jobId === 'swordsman' || jobId === 'mage' || jobId === 'archer' || jobId === 'wicked_necromancer')

  if (sideView) {
    // Sculpted 3/4 profile head (16x17)
    g.rect(cx - 6, headY, 13, 3, pal.skinHi)
    g.rect(cx - 7, headY + 3, 15, 10, pal.skin)
    g.rect(cx - 6, headY + 13, 13, 3, pal.skin)
    g.rect(cx - 4, headY + 16, 9, 1, pal.skinDark)
    g.rect(cx - 8, headY + 8, 2, 4, pal.skinDark) // ear

    // Brow + Expressive 3x3 eye with white catchlight
    g.rect(cx + 1, headY + 6, 5, 1, pal.hairDark)
    if (!pose.blink) {
      g.rect(cx + 3, headY + 7, 3, 3, INK)
      g.px(cx + 3, headY + 8, '#ffffff')
      g.px(cx + 4, headY + 9, pal.eye)
      g.px(cx + 5, headY + 9, shadePx(pal.eye, 0.25))
    } else {
      g.rect(cx + 3, headY + 9, 3, 1, INK)
    }
    // Cheek blush & mouth / beard
    g.px(cx + 1, headY + 11, '#f4978e')
    if (hasBeard) {
      g.rect(cx + 1, headY + 14, 6, 2, pal.hairDark)
      g.rect(cx - 1, headY + 13, 2, 2, pal.hairDark)
    } else {
      g.rect(cx + 4, headY + 14, 2, 1, pose.action === 'attack' || pose.action === 'skill' ? '#9a3412' : pal.skinDark)
    }
    return
  }

  // Front / Back sculpted anime-MMORPG head (19x17)
  g.rect(cx - 7, headY, 15, 3, pal.skinHi)
  g.rect(cx - 9, headY + 3, 19, 10, pal.skin)
  g.rect(cx - 7, headY + 13, 15, 3, pal.skin)
  g.rect(cx - 4, headY + 16, 9, 1, pal.skinDark)

  if (!isUp) {
    // Ears
    g.rect(cx - 10, headY + 8, 2, 3, pal.skin)
    g.px(cx - 10, headY + 11, pal.skinDark)
    g.rect(cx + 9, headY + 8, 2, 3, pal.skin)
    g.px(cx + 9, headY + 11, pal.skinDark)

    // Eyebrows
    const fierce = jobId === 'swordsman' || jobId === 'sinister' || pose.action === 'attack' || pose.action === 'skill'
    g.rect(cx - 6, headY + 6, 3, 1, pal.hairDark)
    if (fierce) g.px(cx - 3, headY + 7, pal.hairDark)
    g.rect(cx + 4, headY + 6, 3, 1, pal.hairDark)
    if (fierce) g.px(cx + 3, headY + 7, pal.hairDark)

    if (!pose.blink) {
      // Expressive 3x3 dark eyes with white glint
      g.rect(cx - 6, headY + 8, 3, 3, INK)
      g.px(cx - 6, headY + 8, '#ffffff')
      g.px(cx - 5, headY + 10, pal.eye)
      g.px(cx - 4, headY + 10, shadePx(pal.eye, 0.25))

      g.rect(cx + 4, headY + 8, 3, 3, INK)
      g.px(cx + 6, headY + 8, '#ffffff')
      g.px(cx + 4, headY + 10, pal.eye)
      g.px(cx + 5, headY + 10, shadePx(pal.eye, 0.25))

      if (jobId === 'wicked_necromancer') {
        g.px(cx + 5, headY + 7, '#c084fc')
      }
    } else {
      g.rect(cx - 6, headY + 10, 3, 1, INK)
      g.rect(cx + 4, headY + 10, 3, 1, INK)
    }

    // Cheek blush & mouth / beard
    g.rect(cx - 7, headY + 12, 2, 1, '#f4978e')
    g.rect(cx + 6, headY + 12, 2, 1, '#f4978e')
    if (hasBeard) {
      g.rect(cx - 5, headY + 14, 11, 2, pal.hairDark)
      g.rect(cx - 3, headY + 16, 7, 1, pal.hairDark)
      g.px(cx, headY + 14, '#d6a488')
    } else {
      g.rect(cx - 1, headY + 14, 3, 1, pose.action === 'attack' || pose.action === 'skill' ? '#9a3412' : pal.skinDark)
    }
  }
}

function drawHairAndHeadgear(
  g: PixelGrid,
  vfx: PixelGrid,
  cx: number,
  headY: number,
  sideView: boolean,
  isUp: boolean,
  jobId: string,
  pal: HeroPalette,
  pose: HeroPoseFrame,
  loadout?: FashionLoadoutInput | null,
): void {
  const fashionHairId = loadout?.hair ?? null
  const fashionHatId = loadout?.hat ?? null
  const hasFashionHair = Boolean(fashionHairId && getFashionItemDef(fashionHairId))
  const hasFashionHat = Boolean(fashionHatId && getFashionItemDef(fashionHatId))

  const isRangerHood = !hasFashionHat && !hasFashionHair && jobId === 'archer'
  const isLongHair = fashionHairId === 'hair_silver_lunar' || fashionHairId === 'hair_aurora_prism'
  const isTwinTail = fashionHairId === 'hair_celestial_twintail'
  const isTopknot = fashionHairId === 'hair_samurai_topknot' || (!hasFashionHair && jobId === 'kensei')
  const hairFlow = Math.round(pose.sway * 0.6)

  if (!isRangerHood) {
    if (isUp) {
      g.rect(cx - 9, headY - 3, 19, 17, pal.hair)
      g.rect(cx - 6, headY - 5, 13, 3, pal.hair)
      g.rect(cx - 6, headY - 2, 13, 2, pal.hairHi)
      g.rect(cx - 8, headY + 13, 17, 4, pal.hairDark)
      if (isLongHair) {
        g.rect(cx - 7 + hairFlow, headY + 16, 15, 7, pal.hair)
        g.rect(cx - 6 + hairFlow, headY + 21, 13, 3, pal.hairDark)
      } else if (isTwinTail) {
        g.rect(cx - 12, headY + 5, 4, 15, pal.hair)
        g.rect(cx + 9, headY + 5, 4, 15, pal.hair)
      } else if (isTopknot) {
        g.rect(cx - 2, headY - 10, 5, 6, pal.hair)
        g.rect(cx - 3, headY - 7, 7, 2, '#ef4444')
        g.line(cx - 1, headY - 9, cx - 7 + hairFlow, headY - 2, pal.hairDark, 3)
      }
    } else if (sideView) {
      // Sculpted anime tousled crown + jagged bangs + back spikes
      g.rect(cx - 7, headY - 3, 15, 6, pal.hair)
      g.rect(cx - 5, headY - 5, 11, 3, pal.hair)
      g.rect(cx - 3, headY - 3, 8, 2, pal.hairHi)
      g.rect(cx - 9, headY + 1, 5, 12, pal.hairDark)
      g.rect(cx - 5, headY + 2, 3, 9, pal.hair)
      g.rect(cx + 1, headY + 2, 8, 4, pal.hair)
      // Jagged anime spikes on crown & bangs
      g.px(cx - 9, headY - 2, pal.hairHi)
      g.px(cx - 4, headY - 6, pal.hairHi)
      g.px(cx + 2, headY - 6, pal.hair)
      g.px(cx + 7, headY - 3, pal.hairHi)
      g.px(cx + 8, headY + 5, pal.hairDark)
      if (isLongHair) {
        g.rect(cx - 11 + hairFlow, headY + 5, 5, 16, pal.hair)
        g.rect(cx - 9 + hairFlow, headY + 8, 2, 11, pal.hairHi)
      } else if (isTwinTail) {
        g.rect(cx - 11 + hairFlow, headY + 5, 4, 15, pal.hair)
        g.px(cx - 9 + hairFlow, headY + 5, '#fde68a')
      } else if (isTopknot) {
        g.rect(cx - 8, headY - 8, 4, 6, pal.hair)
        g.rect(cx - 8, headY - 5, 4, 2, '#ef4444')
        g.line(cx - 8, headY - 7, cx - 14 + hairFlow, headY + 1, pal.hairDark, 3)
      }
    } else {
      // Front tousled spiky anime hair + bangs framing eyes
      g.rect(cx - 9, headY - 3, 19, 6, pal.hair)
      g.rect(cx - 6, headY - 5, 13, 3, pal.hair)
      g.rect(cx - 5, headY - 3, 11, 2, pal.hairHi)
      g.rect(cx - 10, headY + 2, 3, 11, pal.hair)
      g.rect(cx + 8, headY + 2, 3, 11, pal.hair)
      g.px(cx - 10, headY + 12, pal.hairDark)
      g.px(cx + 10, headY + 12, pal.hairDark)
      // Layered spiky bangs
      g.rect(cx - 7, headY + 2, 15, 3, pal.hair)
      g.line(cx - 6, headY + 4, cx - 5, headY + 6, pal.hairDark, 1)
      g.line(cx - 1, headY + 4, cx, headY + 7, pal.hair, 2)
      g.line(cx + 5, headY + 4, cx + 6, headY + 6, pal.hairDark, 1)
      // Crown spikes
      g.line(cx - 8, headY - 3, cx - 10, headY - 5, pal.hairHi, 1)
      g.line(cx - 3, headY - 5, cx - 4, headY - 7, pal.hairHi, 1)
      g.line(cx + 1, headY - 5, cx + 2, headY - 8, pal.hair, 1)
      g.line(cx + 6, headY - 4, cx + 8, headY - 6, pal.hairHi, 1)

      if (isLongHair) {
        g.rect(cx - 10, headY + 6, 3, 16, pal.hairDark)
        g.rect(cx + 8, headY + 6, 3, 16, pal.hairDark)
      } else if (isTwinTail) {
        g.rect(cx - 12, headY + 4, 3, 16, pal.hair)
        g.rect(cx + 10, headY + 4, 3, 16, pal.hair)
        g.px(cx - 11, headY + 4, '#fde68a')
        g.px(cx + 11, headY + 4, '#fde68a')
      } else if (isTopknot) {
        g.rect(cx - 2, headY - 10, 5, 6, pal.hair)
        g.rect(cx - 3, headY - 7, 7, 2, '#ef4444')
        g.line(cx - 2, headY - 9, cx - 13 + hairFlow, headY - 1, pal.hairDark, 3)
        g.line(cx - 3, headY - 8, cx - 11 + hairFlow, headY - 2, pal.hairHi, 1)
      }
    }
  } else {
    // Windstalker Emerald Ranger Hood + Hair bangs
    g.plate(cx - 10, headY - 3, 21, 6, '#15803d', '#22c55e', '#14532d')
    g.rect(cx - 7, headY - 6, 15, 4, '#22c55e')
    if (isUp) {
      g.plate(cx - 10, headY, 21, 17, '#15803d', '#22c55e', '#14532d')
    } else if (sideView) {
      g.plate(cx - 10, headY, 8, 17, '#14532d', '#15803d', '#052e16')
      g.rect(cx - 2, headY + 2, 9, 3, pal.hair)
    } else {
      g.rect(cx - 10, headY + 2, 3, 15, '#14532d')
      g.rect(cx + 8, headY + 2, 3, 15, '#14532d')
      g.rect(cx - 7, headY + 2, 15, 3, pal.hair)
    }
  }

  // Class Signature Headgear (when no fashion hat overrides)
  if (!hasFashionHat) {
    if (jobId === 'the_king') {
      // High Sovereign Ornate Ruby-Studded Gold Crown
      g.plate(cx - 7, headY - 5, 15, 4, '#eab308', '#fef08a', '#92400e')
      g.rect(cx - 7, headY - 8, 2, 3, '#fbbf24')
      g.rect(cx - 1, headY - 9, 3, 4, '#fef08a')
      g.rect(cx + 6, headY - 8, 2, 3, '#fbbf24')
      g.px(cx, headY - 4, '#dc2626')
      g.px(cx - 5, headY - 4, '#dc2626')
      g.px(cx + 5, headY - 4, '#dc2626')
    } else if (jobId === 'nekobaku' && !isUp) {
      // Pawchemist Brass Steampunk Goggles on Forehead
      g.rect(cx - 7, headY - 2, 15, 2, '#78350f')
      g.plate(cx - 6, headY - 4, 5, 5, '#d97706', '#fef08a', '#78350f')
      g.plate(cx + 2, headY - 4, 5, 5, '#d97706', '#fef08a', '#78350f')
      g.rect(cx - 5, headY - 3, 3, 3, '#38bdf8')
      g.rect(cx + 3, headY - 3, 3, 3, '#38bdf8')
      g.px(cx - 5, headY - 3, '#ffffff')
      g.px(cx + 3, headY - 3, '#ffffff')
    } else if (jobId === 'cleric') {
      // Luminary Floating Golden Halo
      const floatY = headY - 8 + (pose.frameIdx % 2 === 0 ? 0 : -1)
      vfx.rect(cx - 6, floatY, 13, 2, '#f59e0b')
      vfx.rect(cx - 5, floatY - 1, 11, 1, '#fef08a')
      vfx.px(cx, floatY - 1, '#ffffff')
    }
  }

  // Fashion Hat Overlay
  if (hasFashionHat && fashionHatId) {
    const hatDef = getFashionItemDef(fashionHatId)!
    const h1 = hatDef.primaryColor
    const h2 = hatDef.secondaryColor
    const h3 = hatDef.accentColor

    switch (fashionHatId) {
      case 'hat_wizard_pointed': {
        g.rect(cx - 12, headY + 1, 25, 3, h2)
        g.rect(cx - 10, headY, 21, 2, h1)
        g.plate(cx - 7, headY - 5, 15, 5, h1, shadePx(h1, 0.25), h2)
        g.rect(cx - 5, headY - 8, 11, 3, h1)
        g.rect(cx - 3, headY - 11, 7, 3, h2)
        g.px(cx - 1, headY - 12, h1)
        g.rect(cx - 7, headY - 1, 15, 2, h3)
        if (!isUp) g.rect(cx - 1, headY - 1, 3, 2, '#ffffff')
        break
      }
      case 'hat_adventurer_beret':
      case 'hat_academy_cap': {
        g.rect(cx - 9, headY - 1, 19, 4, h2)
        g.plate(cx - 8, headY - 5, 17, 4, h1)
        g.rect(cx - 5, headY - 6, 11, 2, shadePx(h1, 0.2))
        g.rect(cx - 8, headY + 1, 17, 2, h3)
        if (fashionHatId === 'hat_adventurer_beret') {
          g.line(cx - 6, headY - 5, cx - 12, headY - 9, h3, 2)
        } else if (!isUp) {
          g.px(cx, headY, h3)
        }
        break
      }
      case 'aurora_cat_hood': {
        g.rect(cx - 9, headY - 1, 19, 4, h2)
        g.rect(cx - 8, headY - 3, 17, 3, h1)
        g.rect(cx - 9, headY - 8, 4, 5, h1)
        g.rect(cx + 6, headY - 8, 4, 5, h1)
        g.rect(cx - 8, headY - 6, 2, 2, '#fda4af')
        g.rect(cx + 7, headY - 6, 2, 2, '#fda4af')
        g.px(cx - 7, headY - 9, h3)
        g.px(cx + 7, headY - 9, h3)
        break
      }
      case 'hat_sakura_ribbon': {
        g.rect(cx - 8, headY - 6, 6, 4, h1)
        g.rect(cx + 3, headY - 6, 6, 4, h1)
        g.rect(cx - 2, headY - 5, 5, 3, h2)
        g.px(cx, headY - 4, h3)
        break
      }
      case 'hat_valkyrie_crown':
      case 'hat_prince_circlet': {
        g.rect(cx - 8, headY - 2, 17, 3, h2)
        g.rect(cx - 6, headY - 4, 13, 3, h1)
        g.rect(cx - 6, headY - 7, 2, 3, h1)
        g.rect(cx - 1, headY - 8, 3, 4, h1)
        g.rect(cx + 5, headY - 7, 2, 3, h1)
        g.px(cx, headY - 3, h3)
        if (fashionHatId === 'hat_valkyrie_crown') {
          g.line(cx - 9, headY - 2, cx - 14, headY - 8, h3, 2)
          g.line(cx + 9, headY - 2, cx + 14, headY - 8, h3, 2)
        }
        break
      }
      case 'hat_santa_cap': {
        g.rect(cx - 9, headY, 19, 3, '#f8fafc')
        g.rect(cx - 8, headY - 5, 15, 5, h1)
        g.rect(cx - 5, headY - 8, 9, 3, h1)
        g.rect(cx + 3, headY - 6, 4, 3, h2)
        g.rect(cx + 6, headY - 3, 3, 3, '#f8fafc')
        break
      }
      case 'hat_bunny_ears': {
        g.rect(cx - 8, headY - 2, 17, 3, h2)
        g.rect(cx - 6, headY - 11, 3, 9, h1)
        g.rect(cx + 4, headY - 11, 3, 9, h1)
        g.rect(cx - 5, headY - 9, 1, 5, h3)
        g.rect(cx + 5, headY - 9, 1, 5, h3)
        break
      }
      case 'hat_demon_horns': {
        g.line(cx - 6, headY, cx - 11, headY - 8, h1, 2)
        g.px(cx - 12, headY - 9, h3)
        g.line(cx + 6, headY, cx + 11, headY - 8, h1, 2)
        g.px(cx + 12, headY - 9, h3)
        break
      }
    }
  }

  // Fashion Accessory Overlay
  const accId = loadout?.accessory ?? null
  if (accId && getFashionItemDef(accId)) {
    const accDef = getFashionItemDef(accId)!
    if (accId === 'acc_crimson_scarf') {
      g.rect(cx - 8, headY + 16, 17, 3, accDef.primaryColor)
      g.rect(cx - 6, headY + 18, 4, 5, accDef.secondaryColor)
    } else if (accId === 'acc_scholar_glasses' && !isUp) {
      if (sideView) {
        g.rect(cx + 2, headY + 7, 5, 4, accDef.primaryColor)
        g.rect(cx + 3, headY + 8, 3, 2, '#bae6fd')
      } else {
        g.rect(cx - 7, headY + 7, 5, 4, accDef.primaryColor)
        g.rect(cx + 3, headY + 7, 5, 4, accDef.primaryColor)
        g.px(cx, headY + 8, accDef.primaryColor)
        g.rect(cx - 6, headY + 8, 3, 2, '#bae6fd')
        g.rect(cx + 4, headY + 8, 3, 2, '#bae6fd')
      }
    } else if (accId === 'acc_fox_mask') {
      const mx = sideView ? cx - 4 : cx + 6
      const my = headY - 2
      g.rect(mx - 3, my, 7, 6, '#f8fafc')
      g.px(mx - 3, my - 1, '#dc2626')
      g.px(mx + 3, my - 1, '#dc2626')
      g.px(mx, my + 3, '#dc2626')
    } else if (accId === 'acc_frost_earrings' && !isUp) {
      if (sideView) {
        g.rect(cx - 8, headY + 11, 2, 2, accDef.primaryColor)
      } else {
        g.rect(cx - 10, headY + 11, 2, 2, accDef.primaryColor)
        g.rect(cx + 9, headY + 11, 2, 2, accDef.primaryColor)
      }
    }
  }
}

export interface PixelHeroRenderResult {
  bodyGrid: PixelGrid
  vfxGrid: PixelGrid
  dir: Dir
  action: HeroPoseFrame['action']
  frame: number
  isBatch1Bespoke: boolean
}

export function buildHeroPixelFrame(opts: {
  colors: HumanColors
  dir: Dir
  frame: number
  weapon?: WeaponType | null
  weaponColor?: string
  attacking?: boolean
  actionOverride?: SpriteAction
  attackFrameOverride?: number
  fashion?: FashionLoadoutInput | null
  timeSec?: number
}): PixelHeroRenderResult {
  const {
    colors,
    dir,
    frame,
    weapon = null,
    weaponColor = '#ced4da',
    attacking = false,
    actionOverride,
    attackFrameOverride,
    fashion,
    timeSec = 0,
  } = opts

  const jobId = normalizeJobId(colors.jobId ?? 'novice')
  const pose = resolveHeroPoseFrame(actionOverride, frame, weapon, attacking, attackFrameOverride)
  const pal = buildPalette(colors, jobId, fashion)
  const g = new PixelGrid(PIXEL_HERO_GRID_SIZE, PIXEL_HERO_GRID_SIZE)
  const vfx = new PixelGrid(PIXEL_HERO_GRID_SIZE, PIXEL_HERO_GRID_SIZE)

  const sideView = dir === 'left' || dir === 'right'
  const isUp = dir === 'up'
  const timeTick = Math.floor(timeSec * 8)

  // High-detail 72x72 Heroic MMORPG Proportions:
  // Head (17px) + Torso (17px) + Articulated Legs/Greaves (13px)
  const cx = 36 + (sideView ? pose.leanX : 0)
  const footY = 66
  const hipY = 53 + pose.bobY
  const torsoY = 36 + pose.bobY
  const headY = 17 + pose.bobY + (pose.deathStage >= 3 ? 3 : 0)

  // 1. Aura FX behind/under hero
  drawAuraPixels(vfx, fashion?.aura, cx, footY, pose.frameIdx, timeTick)

  // 1b. Venomblade Swirling Acid-Lime Poison Chains
  if (jobId === 'mamushi') {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + timeTick * 0.25
      const chx = Math.round(cx + Math.cos(a) * (sideView ? 12 : 16))
      const chy = Math.round(torsoY + 12 + Math.sin(a) * 11)
      vfx.rect(chx, chy, 2, 2, i % 2 === 0 ? '#4ade80' : '#bef264')
    }
    vfx.line(cx - 15, torsoY + 16, cx - 9, torsoY + 21, '#22c55e', 1)
    vfx.line(cx + 15, torsoY + 14, cx + 10, torsoY + 20, '#22c55e', 1)
  }

  // 2. Back items & Wings behind torso (when facing down/side)
  if (!isUp) {
    drawBackFashion(g, vfx, fashion?.back, cx, torsoY, sideView, isUp, pose.sway)
    drawPixelWings(g, vfx, fashion?.wings, cx, torsoY, sideView, isUp, pose, timeTick)
  }

  // Class cape / cloak / quiver behind torso
  if (!fashion?.back && !fashion?.costume) {
    const hasCape =
      jobId === 'novice' ||
      jobId === 'swordsman' ||
      jobId === 'archer' ||
      jobId === 'the_king' ||
      jobId === 'sinister' ||
      jobId === 'wicked_necromancer' ||
      jobId === 'mamushi'
    if (hasCape) {
      if (sideView) {
        g.line(cx - 4, torsoY + 2, cx - 13 + Math.round(pose.sway * 0.6), torsoY + 21, pal.cape, 4)
        g.line(cx - 6, torsoY + 3, cx - 14 + Math.round(pose.sway * 0.6), torsoY + 23, pal.capeDark, 2)
      } else if (isUp) {
        g.plate(cx - 9, torsoY + 1, 19, 20, pal.cape, shadePx(pal.cape, 0.16), pal.capeDark)
      } else {
        const flare = jobId === 'the_king' || jobId === 'sinister' ? 2 : 0
        g.rect(cx - 10 - flare, torsoY + 3, 3 + flare, 19, pal.capeDark)
        g.rect(cx + 8, torsoY + 3, 3 + flare, 19, pal.capeDark)
        g.rect(cx - 9 - flare, torsoY + 18, 2 + flare, 4, pal.cape)
        g.rect(cx + 8, torsoY + 18, 2 + flare, 4, pal.cape)
        if (jobId === 'the_king') {
          g.px(cx - 11, torsoY + 20, '#fbbf24')
          g.px(cx + 11, torsoY + 20, '#fbbf24')
        }
      }
    }
    if (jobId === 'archer') {
      if (sideView) {
        g.line(cx - 6, torsoY - 2, cx - 11, torsoY + 9, '#78350f', 3)
        g.px(cx - 7, torsoY - 3, '#f8fafc')
        g.px(cx - 5, torsoY - 3, '#fde047')
        g.px(cx - 9, torsoY - 2, '#f8fafc')
      } else if (isUp) {
        g.line(cx + 5, torsoY - 3, cx - 3, torsoY + 11, '#78350f', 3)
        g.px(cx + 5, torsoY - 4, '#f8fafc')
        g.px(cx + 7, torsoY - 4, '#fde047')
      } else {
        g.rect(cx - 10, torsoY - 5, 3, 4, '#78350f')
        g.px(cx - 10, torsoY - 6, '#f8fafc')
        g.px(cx - 8, torsoY - 6, '#fde047')
      }
    }
  }

  // 3. Weapon behind when facing UP
  let weaponHandX = cx + 10
  let weaponHandY = torsoY + 8 + pose.handLiftY
  if (isUp && weapon) {
    drawPixelWeapon(
      g,
      vfx,
      weaponHandX,
      weaponHandY,
      weapon,
      weaponColor,
      pose,
      false,
      true,
      jobId,
      fashion?.weaponSkin,
    )
  }

  // 4. Legs & Sculpted Greaves/Boots
  drawLegsAndBoots(g, cx, hipY, footY, sideView, isUp, jobId, pal, pose, fashion)

  // 5. Back Arm (side view)
  if (sideView) {
    const isLocomotion = (pose.action === 'walk' || pose.action === 'run') && weapon !== 'bow' && jobId !== 'archer'
    const baX = isLocomotion
      ? cx + 1 + Math.round(pose.armASwing * 0.85)
      : cx + 5 + Math.round(pose.armASwing * 0.5)
    const baY = torsoY + 8
    g.line(cx + 1, torsoY + 3, baX, baY, pal.bodyDark, 3)
    g.rect(baX, baY, 3, 3, pal.skinDark)
    if (weapon === 'bow' || jobId === 'archer') {
      weaponHandX = baX + 4
      weaponHandY = baY - 3
      drawPixelWeapon(g, vfx, weaponHandX, weaponHandY, weapon, weaponColor, pose, true, false, jobId, fashion?.weaponSkin)
    }
  }

  // 6. Torso & Bespoke Class Armor / Costume
  drawTorsoAndArmor(g, cx, torsoY, sideView, isUp, jobId, pal, pose, fashion)
  drawClassFinishDetails(g, cx, torsoY, sideView, isUp, jobId, pal)

  // 7. Head, Face, Hair & Headgear
  drawHeadAndFace(g, cx, headY, sideView, isUp, jobId, pal, pose)
  drawHairAndHeadgear(g, vfx, cx, headY, sideView, isUp, jobId, pal, pose, fashion)

  // 8. Front Arm (bent elbow RPG pose) + Off-Hand Gear (Shield / Dual Dagger / Scythe / Orb / Flask) + Main Weapon
  if (sideView) {
    const faShX = cx - 2
    const faShY = torsoY + 3
    const faHandX = cx + 3 + pose.handPushX + Math.round(pose.armBSwing * 0.5)
    const faHandY = torsoY + 9 + pose.handLiftY
    const elbowX = Math.round((faShX + faHandX) * 0.5 - 2)
    const elbowY = Math.round((faShY + faHandY) * 0.5 + 2)
    const sleeveCol = jobId === 'iron_fist' ? pal.skin : pal.body
    const sleeveDark = jobId === 'iron_fist' ? pal.skinDark : pal.bodyDark
    g.line(faShX, faShY, elbowX, elbowY, sleeveCol, 3)
    g.line(elbowX, elbowY, faHandX, faHandY, sleeveDark, 3)
    g.rect(faHandX - 1, faHandY - 1, 2, 2, pal.accent)
    g.rect(faHandX, faHandY, 3, 3, pal.skin)

    drawOffHandClassGear(g, vfx, cx + 3, torsoY + 8, jobId, pose, true, false, fashion?.weaponSkin)

    if (weapon !== 'bow' && jobId !== 'archer') {
      weaponHandX = faHandX + 1
      weaponHandY = faHandY
      drawPixelWeapon(g, vfx, weaponHandX, weaponHandY, weapon, weaponColor, pose, true, false, jobId, fashion?.weaponSkin)
    }
  } else {
    const lHandX = cx - 11
    const lHandY = torsoY + 9 + Math.round(pose.armASwing * 0.4)
    const rHandX = cx + 11 + (pose.action === 'attack' ? 2 : 0)
    const rHandY = torsoY + 9 + Math.round(pose.armBSwing * 0.4) + pose.handLiftY
    const sleeveCol = jobId === 'iron_fist' ? pal.skin : pal.body
    const sleeveDark = jobId === 'iron_fist' ? pal.skinDark : pal.bodyDark

    // Bent Left Arm
    g.line(cx - 8, torsoY + 3, cx - 11, torsoY + 6, sleeveDark, 3)
    g.line(cx - 11, torsoY + 6, lHandX, lHandY, sleeveDark, 3)
    g.rect(lHandX, lHandY, 3, 3, pal.skinDark)

    // Bent Right Arm
    g.line(cx + 8, torsoY + 3, cx + 11, torsoY + 6, sleeveCol, 3)
    g.line(cx + 11, torsoY + 6, rHandX, rHandY, sleeveCol, 3)
    g.rect(rHandX, rHandY, 3, 3, pal.skin)

    if (!isUp) {
      drawOffHandClassGear(g, vfx, lHandX, lHandY, jobId, pose, false, false, fashion?.weaponSkin)
      if (weapon) {
        weaponHandX = rHandX + 1
        weaponHandY = rHandY
        drawPixelWeapon(g, vfx, weaponHandX, weaponHandY, weapon, weaponColor, pose, false, false, jobId, fashion?.weaponSkin)
      }
    }
  }

  // 9. Over-back wings & back accessories when facing UP
  if (isUp) {
    drawBackFashion(g, vfx, fashion?.back, cx, torsoY, sideView, isUp, pose.sway)
    drawPixelWings(g, vfx, fashion?.wings, cx, torsoY, sideView, isUp, pose, timeTick)
  }

  // 10. Rich 4-direction Attack & Skill VFX (non-face-blocking!)
  drawAttackAndSkillVfx(vfx, cx, torsoY, headY, footY, weaponHandX, weaponHandY, dir, jobId, weapon, pose, fashion?.weaponSkin)

  const finalBody = dir === 'left' ? g.mirrorHorizontally() : g
  const finalVfx = dir === 'left' ? vfx.mirrorHorizontally() : vfx

  return {
    bodyGrid: finalBody,
    vfxGrid: finalVfx,
    dir,
    action: pose.action,
    frame: pose.frameIdx,
    isBatch1Bespoke: BESPOKE_HERO_IDS.has(jobId),
  }
}

const MAX_PIXEL_HERO_CACHE = 480
const pixelHeroCanvasCache = new Map<string, HTMLCanvasElement>()

export function clearPixelHeroCache(): void {
  for (const c of pixelHeroCanvasCache.values()) {
    try {
      c.width = 0
      c.height = 0
    } catch {
      // ignore
    }
  }
  pixelHeroCanvasCache.clear()
}

export function renderPixelHeroCanvas(opts: {
  colors: HumanColors
  dir: Dir
  frame: number
  weapon?: WeaponType | null
  weaponColor?: string
  attacking?: boolean
  actionOverride?: SpriteAction
  attackFrameOverride?: number
  fashion?: FashionLoadoutInput | null
  timeSec?: number
}): HTMLCanvasElement {
  const jobId = normalizeJobId(opts.colors.jobId ?? 'novice')
  const pose = resolveHeroPoseFrame(
    opts.actionOverride,
    opts.frame,
    opts.weapon ?? null,
    opts.attacking,
    opts.attackFrameOverride,
  )
  const fashionSig = opts.fashion
    ? [
        opts.fashion.hat ?? '',
        opts.fashion.hair ?? '',
        opts.fashion.costume ?? '',
        opts.fashion.pants ?? '',
        opts.fashion.shoes ?? '',
        opts.fashion.wings ?? '',
        opts.fashion.back ?? '',
        opts.fashion.accessory ?? '',
        opts.fashion.aura ?? '',
        opts.fashion.weaponSkin ?? '',
      ].join(',')
    : ''
  const animTick =
    opts.fashion?.aura || opts.fashion?.wings || jobId === 'mamushi' ? Math.floor((opts.timeSec ?? 0) * 8) % 6 : 0

  const key = `pxh4|${jobId}|${opts.colors.body}|${opts.colors.hair}|${opts.dir}|${pose.action}|${pose.blink ? 'blink' : pose.frameIdx}|${opts.weapon ?? 'none'}|${opts.weaponColor ?? ''}|${fashionSig}|${animTick}`
  const hit = pixelHeroCanvasCache.get(key)
  if (hit && hit.width > 0 && hit.height > 0) {
    pixelHeroCanvasCache.delete(key)
    pixelHeroCanvasCache.set(key, hit)
    return hit
  }

  const built = buildHeroPixelFrame(opts)
  const canvas = document.createElement('canvas')
  canvas.width = PIXEL_HERO_CANVAS_SIZE
  canvas.height = PIXEL_HERO_CANVAS_SIZE
  canvas.dataset.hdScale = String(PIXEL_HERO_SCALE)
  canvas.dataset.pixelHero = '1'
  canvas.dataset.batch1 = built.isBatch1Bespoke ? '1' : '0'

  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  const bg = built.bodyGrid
  const vg = built.vfxGrid

  // 1) Crisp 1px dark-plum ink outline around entire character/armor/weapon silhouette
  ctx.fillStyle = INK
  for (let y = 0; y < bg.h; y++) {
    for (let x = 0; x < bg.w; x++) {
      if (bg.get(x, y)) continue
      if (bg.get(x - 1, y) || bg.get(x + 1, y) || bg.get(x, y - 1) || bg.get(x, y + 1)) {
        ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
      }
    }
  }

  // 2) Crisp 4-tone shaded pixel body/armor/cloak/weapon colors
  for (let y = 0; y < bg.h; y++) {
    for (let x = 0; x < bg.w; x++) {
      const col = bg.pixels[y][x]
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
    }
  }

  // 3) Subtle internal seam ink at chin-collar boundary for extra crisp pop
  ctx.fillStyle = SEAM
  for (let y = 18; y < 38; y++) {
    for (let x = 22; x < 50; x++) {
      const cur = bg.get(x, y)
      const above = bg.get(x, y - 1)
      if (cur && above && cur !== above && above === '#f6cbb0' && cur !== '#f4978e') {
        ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, 1)
      }
    }
  }

  // 4) Un-outlined luminous VFX / aura / halo / flame / slash / skill pixels
  for (let y = 0; y < vg.h; y++) {
    for (let x = 0; x < vg.w; x++) {
      const col = vg.pixels[y][x]
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
    }
  }

  pixelHeroCanvasCache.set(key, canvas)
  while (pixelHeroCanvasCache.size > MAX_PIXEL_HERO_CACHE) {
    const oldestKey = pixelHeroCanvasCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = pixelHeroCanvasCache.get(oldestKey)
    pixelHeroCanvasCache.delete(oldestKey)
    if (oldest) {
      try {
        oldest.width = 0
        oldest.height = 0
      } catch {
        // ignore
      }
    }
  }

  return canvas
}

export function renderFashionOverlayCanvas(opts: {
  dir: Dir
  action?: SpriteAction
  frame: number
  fashion: FashionLoadoutInput | null | undefined
  phase: 'behind' | 'overBack'
  part?: 'aura' | 'backAndWings' | 'all'
  timeSec?: number
}): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !opts.fashion) return null
  const { dir, action, frame, fashion, phase, part = 'all', timeSec = 0 } = opts
  const wantAura = phase === 'behind' && (part === 'all' || part === 'aura')
  const wantBackWings = part === 'all' || part === 'backAndWings'
  const hasRelevant =
    phase === 'behind'
      ? Boolean((wantAura && fashion.aura) || (wantBackWings && dir !== 'up' && (fashion.wings || fashion.back)))
      : Boolean(wantBackWings && dir === 'up' && (fashion.wings || fashion.back))
  if (!hasRelevant) return null

  const pose = resolveHeroPoseFrame(action, frame, 'sword', action === 'attack', frame)
  const animTick = fashion.aura || fashion.wings ? Math.floor(timeSec * 8) % 6 : 0
  const key = `fashov|${phase}|${part}|${dir}|${pose.action}|${pose.frameIdx}|${wantAura ? (fashion.aura ?? '') : ''}|${wantBackWings ? (fashion.wings ?? '') : ''}|${wantBackWings ? (fashion.back ?? '') : ''}|${animTick}`
  const hit = pixelHeroCanvasCache.get(key)
  if (hit && hit.width > 0 && hit.height > 0) {
    pixelHeroCanvasCache.delete(key)
    pixelHeroCanvasCache.set(key, hit)
    return hit
  }

  const g = new PixelGrid(PIXEL_HERO_GRID_SIZE, PIXEL_HERO_GRID_SIZE)
  const vfx = new PixelGrid(PIXEL_HERO_GRID_SIZE, PIXEL_HERO_GRID_SIZE)
  const sideView = dir === 'left' || dir === 'right'
  const isUp = dir === 'up'
  const cx = 36 + (sideView ? pose.leanX : 0)
  const footY = 66
  const torsoY = 36 + pose.bobY

  if (phase === 'behind') {
    if (wantAura) {
      drawAuraPixels(vfx, fashion.aura, cx, footY, pose.frameIdx, Math.floor(timeSec * 8))
    }
    if (wantBackWings && !isUp) {
      drawBackFashion(g, vfx, fashion.back, cx, torsoY, sideView, isUp, pose.sway)
      drawPixelWings(g, vfx, fashion.wings, cx, torsoY, sideView, isUp, pose, Math.floor(timeSec * 8))
    }
  } else if (wantBackWings && isUp) {
    drawBackFashion(g, vfx, fashion.back, cx, torsoY, sideView, isUp, pose.sway)
    drawPixelWings(g, vfx, fashion.wings, cx, torsoY, sideView, isUp, pose, Math.floor(timeSec * 8))
  }

  const finalBody = dir === 'left' ? g.mirrorHorizontally() : g
  const finalVfx = dir === 'left' ? vfx.mirrorHorizontally() : vfx

  const canvas = document.createElement('canvas')
  canvas.width = PIXEL_HERO_CANVAS_SIZE
  canvas.height = PIXEL_HERO_CANVAS_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false

  ctx.fillStyle = INK
  for (let y = 0; y < finalBody.h; y++) {
    for (let x = 0; x < finalBody.w; x++) {
      if (finalBody.get(x, y)) continue
      if (
        finalBody.get(x - 1, y) ||
        finalBody.get(x + 1, y) ||
        finalBody.get(x, y - 1) ||
        finalBody.get(x, y + 1)
      ) {
        ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
      }
    }
  }
  for (let y = 0; y < finalBody.h; y++) {
    for (let x = 0; x < finalBody.w; x++) {
      const col = finalBody.pixels[y][x]
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
    }
  }
  for (let y = 0; y < finalVfx.h; y++) {
    for (let x = 0; x < finalVfx.w; x++) {
      const col = finalVfx.pixels[y][x]
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x * PIXEL_HERO_SCALE, y * PIXEL_HERO_SCALE, PIXEL_HERO_SCALE, PIXEL_HERO_SCALE)
    }
  }

  pixelHeroCanvasCache.set(key, canvas)
  while (pixelHeroCanvasCache.size > MAX_PIXEL_HERO_CACHE) {
    const oldestKey = pixelHeroCanvasCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = pixelHeroCanvasCache.get(oldestKey)
    pixelHeroCanvasCache.delete(oldestKey)
    if (oldest) {
      try {
        oldest.width = 0
        oldest.height = 0
      } catch {
        // ignore
      }
    }
  }
  return canvas
}

