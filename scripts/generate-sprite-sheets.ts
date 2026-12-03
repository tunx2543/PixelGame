import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { COMBAT_PETS } from '../lib/game/systems'
import { getJobModelSpec, getPetModelSpec, type PetModelSpec } from '../lib/game/models-2d'
import { JOB_CLASS_META, JOBS, type JobId } from '../lib/game/data'
import {
  BESPOKE_HERO_IDS,
  PIXEL_HERO_GRID_SIZE,
  buildHeroPixelFrame,
} from '../lib/game/pixel-hero-renderer'
import { jobHumanColors, type Dir, type SpriteAction } from '../lib/game/sprites'
import {
  HERO_ANIMATION_DEFS,
  PET_FOOT_PAD_FRAC,
  WAYFARER_HD_SHEET_SPEC,
} from '../lib/game/sprite-sheets'

/* ==================== Minimal Fast PNG Encoder ==================== */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const len = data.length
  const out = Buffer.allocUnsafe(12 + len)
  out.writeUInt32BE(len, 0)
  out.write(type, 4, 4, 'ascii')
  Buffer.from(data.buffer, data.byteOffset, data.byteLength).copy(out, 8)
  const crc = crc32(out.subarray(4, 8 + len))
  out.writeUInt32BE(crc, 8 + len)
  return out
}

function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4
  const raw = Buffer.allocUnsafe((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1)
    raw[rowStart] = 1 // Sub filter for great pixel/sprite compression
    const srcOff = y * stride
    for (let x = 0; x < stride; x++) {
      const cur = rgba[srcOff + x]
      const left = x >= 4 ? rgba[srcOff + x - 4] : 0
      raw[rowStart + 1 + x] = (cur - left) & 0xff
    }
  }
  const ihdr = Buffer.allocUnsafe(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const idat = zlib.deflateSync(raw, { level: 6 })
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function writePngFile(filePath: string, width: number, height: number, rgba: Uint8Array): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, encodePng(width, height, rgba))
}

/* ==================== Color & Math Helpers ==================== */

type RGBA = [number, number, number, number]

function parseColor(color: string): RGBA {
  if (color.startsWith('rgba(') || color.startsWith('rgb(')) {
    const parts = color
      .slice(color.indexOf('(') + 1, color.lastIndexOf(')'))
      .split(',')
      .map((s) => Number(s.trim()))
    const r = Math.max(0, Math.min(255, Math.round(parts[0] ?? 0)))
    const g = Math.max(0, Math.min(255, Math.round(parts[1] ?? 0)))
    const b = Math.max(0, Math.min(255, Math.round(parts[2] ?? 0)))
    const a = parts.length >= 4 ? Math.max(0, Math.min(255, Math.round((parts[3] ?? 1) * 255))) : 255
    return [r, g, b, a]
  }
  const clean = color.startsWith('#') ? color.slice(1) : color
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
    255,
  ]
}

function shadeCol(hex: string, amt: number): string {
  const [r, g, b] = parseColor(hex)
  const f = (c: number) =>
    Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)))
  return `#${[f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

type PaintStop = { offset: number; rgba: RGBA }
type PaintStyle =
  | { kind: 'solid'; rgba: RGBA }
  | { kind: 'linear'; x0: number; y0: number; x1: number; y1: number; stops: PaintStop[] }
  | { kind: 'radial'; x0: number; y0: number; r0: number; x1: number; y1: number; r1: number; stops: PaintStop[] }

function sampleStops(stops: PaintStop[], tRaw: number): RGBA {
  const t = Math.max(0, Math.min(1, tRaw))
  if (stops.length === 0) return [0, 0, 0, 0]
  if (t <= stops[0].offset) return stops[0].rgba
  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1]
    const cur = stops[i]
    if (t <= cur.offset) {
      const span = Math.max(1e-6, cur.offset - prev.offset)
      const u = (t - prev.offset) / span
      return [
        Math.round(prev.rgba[0] + (cur.rgba[0] - prev.rgba[0]) * u),
        Math.round(prev.rgba[1] + (cur.rgba[1] - prev.rgba[1]) * u),
        Math.round(prev.rgba[2] + (cur.rgba[2] - prev.rgba[2]) * u),
        Math.round(prev.rgba[3] + (cur.rgba[3] - prev.rgba[3]) * u),
      ]
    }
  }
  return stops[stops.length - 1].rgba
}

/* ==================== 2D Vector Rasterizer ==================== */

interface Mat2D {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

interface SubPath {
  pts: Array<{ x: number; y: number }>
  closed: boolean
}

class PaintGrad {
  stops: PaintStop[] = []
  constructor(
    private readonly cfg:
      | { kind: 'linear'; x0: number; y0: number; x1: number; y1: number }
      | { kind: 'radial'; x0: number; y0: number; r0: number; x1: number; y1: number; r1: number },
  ) {}
  addColorStop(offset: number, color: string): void {
    this.stops.push({ offset, rgba: parseColor(color) })
    this.stops.sort((a, b) => a.offset - b.offset)
  }
  toPaintStyle(m: Mat2D): PaintStyle {
    const tx = (x: number, y: number) => m.a * x + m.c * y + m.e
    const ty = (x: number, y: number) => m.b * x + m.d * y + m.f
    if (this.cfg.kind === 'linear') {
      return {
        kind: 'linear',
        x0: tx(this.cfg.x0, this.cfg.y0),
        y0: ty(this.cfg.x0, this.cfg.y0),
        x1: tx(this.cfg.x1, this.cfg.y1),
        y1: ty(this.cfg.x1, this.cfg.y1),
        stops: this.stops,
      }
    }
    const sx = Math.hypot(m.a, m.b)
    return {
      kind: 'radial',
      x0: tx(this.cfg.x0, this.cfg.y0),
      y0: ty(this.cfg.x0, this.cfg.y0),
      r0: this.cfg.r0 * sx,
      x1: tx(this.cfg.x1, this.cfg.y1),
      y1: ty(this.cfg.x1, this.cfg.y1),
      r1: this.cfg.r1 * sx,
      stops: this.stops,
    }
  }
}

class VectorRasterizer {
  readonly data: Uint8Array
  fillStyle: string | PaintGrad = '#000000'
  strokeStyle: string | PaintGrad = '#000000'
  lineWidth = 1
  globalAlpha = 1

  private mat: Mat2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }
  private stack: Array<{
    mat: Mat2D
    fillStyle: string | PaintGrad
    strokeStyle: string | PaintGrad
    lineWidth: number
    globalAlpha: number
  }> = []
  private subpaths: SubPath[] = []
  private cur: SubPath | null = null

  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8Array(width * height * 4)
  }

  save(): void {
    this.stack.push({
      mat: { ...this.mat },
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      globalAlpha: this.globalAlpha,
    })
  }

  restore(): void {
    const st = this.stack.pop()
    if (!st) return
    this.mat = st.mat
    this.fillStyle = st.fillStyle
    this.strokeStyle = st.strokeStyle
    this.lineWidth = st.lineWidth
    this.globalAlpha = st.globalAlpha
  }

  translate(x: number, y: number): void {
    const m = this.mat
    this.mat = {
      a: m.a,
      b: m.b,
      c: m.c,
      d: m.d,
      e: m.a * x + m.c * y + m.e,
      f: m.b * x + m.d * y + m.f,
    }
  }

  scale(sx: number, sy: number): void {
    const m = this.mat
    this.mat = {
      a: m.a * sx,
      b: m.b * sx,
      c: m.c * sy,
      d: m.d * sy,
      e: m.e,
      f: m.f,
    }
  }

  rotate(rad: number): void {
    const cos = Math.cos(rad)
    const sin = Math.sin(rad)
    const m = this.mat
    this.mat = {
      a: m.a * cos + m.c * sin,
      b: m.b * cos + m.d * sin,
      c: m.c * cos - m.a * sin,
      d: m.d * cos - m.b * sin,
      e: m.e,
      f: m.f,
    }
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number): PaintGrad {
    return new PaintGrad({ kind: 'linear', x0, y0, x1, y1 })
  }

  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): PaintGrad {
    return new PaintGrad({ kind: 'radial', x0, y0, r0, x1, y1, r1 })
  }

  private xf(x: number, y: number): { x: number; y: number } {
    const m = this.mat
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f }
  }

  beginPath(): void {
    this.subpaths = []
    this.cur = null
  }

  moveTo(x: number, y: number): void {
    const p = this.xf(x, y)
    this.cur = { pts: [p], closed: false }
    this.subpaths.push(this.cur)
  }

  lineTo(x: number, y: number): void {
    const p = this.xf(x, y)
    if (!this.cur) {
      this.cur = { pts: [p], closed: false }
      this.subpaths.push(this.cur)
    } else {
      this.cur.pts.push(p)
    }
  }

  closePath(): void {
    if (this.cur) this.cur.closed = true
  }

  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    const cp = this.xf(cpx, cpy)
    const end = this.xf(x, y)
    const start = this.cur?.pts[this.cur.pts.length - 1] ?? cp
    const steps = 14
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const mt = 1 - t
      this.cur?.pts.push({
        x: mt * mt * start.x + 2 * mt * t * cp.x + t * t * end.x,
        y: mt * mt * start.y + 2 * mt * t * cp.y + t * t * end.y,
      })
    }
  }

  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void {
    const p1 = this.xf(cp1x, cp1y)
    const p2 = this.xf(cp2x, cp2y)
    const end = this.xf(x, y)
    const p0 = this.cur?.pts[this.cur.pts.length - 1] ?? p1
    const steps = 16
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const mt = 1 - t
      this.cur?.pts.push({
        x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * end.x,
        y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * end.y,
      })
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, startAng: number, endAng: number): void {
    const segs = Math.max(18, Math.ceil(Math.abs(endAng - startAng) * 10))
    const cosR = Math.cos(rot)
    const sinR = Math.sin(rot)
    for (let i = 0; i <= segs; i++) {
      const a = startAng + (endAng - startAng) * (i / segs)
      const lx = Math.cos(a) * rx
      const ly = Math.sin(a) * ry
      const px = cx + lx * cosR - ly * sinR
      const py = cy + lx * sinR + ly * cosR
      if (i === 0) this.moveTo(px, py)
      else this.lineTo(px, py)
    }
    if (Math.abs(endAng - startAng) >= Math.PI * 1.99) {
      this.closePath()
    }
  }

  arc(cx: number, cy: number, r: number, startAng: number, endAng: number): void {
    this.ellipse(cx, cy, r, r, 0, startAng, endAng)
  }

  roundRect(x: number, y: number, w: number, h: number, rRaw: number): void {
    const r = Math.max(0, Math.min(rRaw, w / 2, h / 2))
    this.moveTo(x + r, y)
    this.lineTo(x + w - r, y)
    this.quadraticCurveTo(x + w, y, x + w, y + r)
    this.lineTo(x + w, y + h - r)
    this.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    this.lineTo(x + r, y + h)
    this.quadraticCurveTo(x, y + h, x, y + h - r)
    this.lineTo(x, y + r)
    this.quadraticCurveTo(x, y, x + r, y)
    this.closePath()
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.beginPath()
    this.moveTo(x, y)
    this.lineTo(x + w, y)
    this.lineTo(x + w, y + h)
    this.lineTo(x, y + h)
    this.closePath()
    this.fill()
  }

  private resolvePaint(style: string | PaintGrad): PaintStyle {
    if (typeof style === 'string') {
      return { kind: 'solid', rgba: parseColor(style) }
    }
    return style.toPaintStyle(this.mat)
  }

  private samplePaint(paint: PaintStyle, px: number, py: number): RGBA {
    if (paint.kind === 'solid') return paint.rgba
    if (paint.kind === 'linear') {
      const dx = paint.x1 - paint.x0
      const dy = paint.y1 - paint.y0
      const len2 = dx * dx + dy * dy
      const t = len2 < 1e-6 ? 0 : ((px - paint.x0) * dx + (py - paint.y0) * dy) / len2
      return sampleStops(paint.stops, t)
    }
    const dist = Math.hypot(px - paint.x1, py - paint.y1)
    const span = Math.max(1e-6, paint.r1 - paint.r0)
    return sampleStops(paint.stops, (dist - paint.r0) / span)
  }

  private blendPixel(ix: number, iy: number, rgba: RGBA, cov: number): void {
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return
    const srcA = (rgba[3] / 255) * this.globalAlpha * cov
    if (srcA <= 0.002) return
    const idx = (iy * this.width + ix) * 4
    const dstR = this.data[idx]
    const dstG = this.data[idx + 1]
    const dstB = this.data[idx + 2]
    const dstA = this.data[idx + 3] / 255
    const outA = srcA + dstA * (1 - srcA)
    if (outA <= 1e-5) return
    this.data[idx] = Math.round((rgba[0] * srcA + dstR * dstA * (1 - srcA)) / outA)
    this.data[idx + 1] = Math.round((rgba[1] * srcA + dstG * dstA * (1 - srcA)) / outA)
    this.data[idx + 2] = Math.round((rgba[2] * srcA + dstB * dstA * (1 - srcA)) / outA)
    this.data[idx + 3] = Math.round(outA * 255)
  }

  fill(): void {
    if (this.subpaths.length === 0) return
    const paint = this.resolvePaint(this.fillStyle)
    let minX = this.width
    let minY = this.height
    let maxX = -1
    let maxY = -1
    for (const sp of this.subpaths) {
      for (const p of sp.pts) {
        if (p.x < minX) minX = p.x
        if (p.y < minY) minY = p.y
        if (p.x > maxX) maxX = p.x
        if (p.y > maxY) maxY = p.y
      }
    }
    const x0 = Math.max(0, Math.floor(minX))
    const y0 = Math.max(0, Math.floor(minY))
    const x1 = Math.min(this.width - 1, Math.ceil(maxX))
    const y1 = Math.min(this.height - 1, Math.ceil(maxY))
    if (x0 > x1 || y0 > y1) return

    const sampleOffsets = [0.25, 0.75]
    for (let iy = y0; iy <= y1; iy++) {
      for (let ix = x0; ix <= x1; ix++) {
        let hits = 0
        for (const oy of sampleOffsets) {
          for (const ox of sampleOffsets) {
            if (pointInSubpaths(ix + ox, iy + oy, this.subpaths)) hits += 1
          }
        }
        if (hits > 0) {
          this.blendPixel(ix, iy, this.samplePaint(paint, ix + 0.5, iy + 0.5), hits / 4)
        }
      }
    }
  }

  stroke(): void {
    if (this.subpaths.length === 0) return
    const paint = this.resolvePaint(this.strokeStyle)
    const scaleAvg = (Math.hypot(this.mat.a, this.mat.b) + Math.hypot(this.mat.c, this.mat.d)) * 0.5
    const halfW = Math.max(0.45, (this.lineWidth * scaleAvg) * 0.5)
    const segs: Array<{ x0: number; y0: number; x1: number; y1: number }> = []
    let minX = this.width
    let minY = this.height
    let maxX = -1
    let maxY = -1
    for (const sp of this.subpaths) {
      if (sp.pts.length < 2) continue
      const limit = sp.closed ? sp.pts.length : sp.pts.length - 1
      for (let i = 0; i < limit; i++) {
        const p0 = sp.pts[i]
        const p1 = sp.pts[(i + 1) % sp.pts.length]
        segs.push({ x0: p0.x, y0: p0.y, x1: p1.x, y1: p1.y })
        minX = Math.min(minX, p0.x, p1.x)
        minY = Math.min(minY, p0.y, p1.y)
        maxX = Math.max(maxX, p0.x, p1.x)
        maxY = Math.max(maxY, p0.y, p1.y)
      }
    }
    if (segs.length === 0) return

    const pad = Math.ceil(halfW + 1.5)
    const bx0 = Math.max(0, Math.floor(minX - pad))
    const by0 = Math.max(0, Math.floor(minY - pad))
    const bx1 = Math.min(this.width - 1, Math.ceil(maxX + pad))
    const by1 = Math.min(this.height - 1, Math.ceil(maxY + pad))

    for (let iy = by0; iy <= by1; iy++) {
      for (let ix = bx0; ix <= bx1; ix++) {
        const px = ix + 0.5
        const py = iy + 0.5
        let bestDist = Infinity
        for (const s of segs) {
          const dx = s.x1 - s.x0
          const dy = s.y1 - s.y0
          const len2 = dx * dx + dy * dy
          const t = len2 < 1e-8 ? 0 : Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / len2))
          const d = Math.hypot(px - (s.x0 + t * dx), py - (s.y0 + t * dy))
          if (d < bestDist) bestDist = d
        }
        const cov = Math.max(0, Math.min(1, halfW + 0.5 - bestDist))
        if (cov > 0.01) {
          this.blendPixel(ix, iy, this.samplePaint(paint, px, py), cov)
        }
      }
    }
  }
}

function pointInSubpaths(x: number, y: number, subpaths: SubPath[]): boolean {
  let inside = false
  for (const sp of subpaths) {
    const pts = sp.pts
    if (pts.length < 3) continue
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x
      const yi = pts[i].y
      const xj = pts[j].x
      const yj = pts[j].y
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi
      if (intersect) inside = !inside
    }
  }
  return inside
}

/* ==================== HD Pet Renderer (136x136 Cell) ==================== */

const HD_INK = '#291713'

function drawAnimeEye(
  ctx: VectorRasterizer,
  ex: number,
  ey: number,
  rx: number,
  ry: number,
  irisColor: string,
  blink: boolean,
  isAngry = false,
) {
  if (blink) {
    ctx.strokeStyle = HD_INK
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(ex, ey + 1, rx * 1.05, 0.15, Math.PI - 0.15)
    ctx.stroke()
    return
  }
  ctx.fillStyle = '#fff9f5'
  ctx.beginPath()
  ctx.ellipse(ex, ey, rx * 1.12, ry * 1.06, 0, 0, Math.PI * 2)
  ctx.fill()

  const ig = ctx.createLinearGradient(ex, ey - ry, ex, ey + ry)
  ig.addColorStop(0, HD_INK)
  ig.addColorStop(0.55, shadeCol(irisColor, -0.15))
  ig.addColorStop(1, shadeCol(irisColor, 0.35))
  ctx.fillStyle = ig
  ctx.beginPath()
  ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = HD_INK
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.ellipse(ex, ey - 0.6, rx * 1.08, ry * 0.92, 0, Math.PI * 1.08, Math.PI * 1.92)
  ctx.stroke()

  if (isAngry) {
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(ex - rx * 1.2, ey - ry * 1.25)
    ctx.lineTo(ex + rx * 1.1, ey - ry * 0.95)
    ctx.stroke()
  }

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(ex - rx * 0.34, ey - ry * 0.36, rx * 0.38, ry * 0.34, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(ex + rx * 0.34, ey + ry * 0.38, rx * 0.18, 0, Math.PI * 2)
  ctx.fill()
}

function drawPhaoSpiritBase(
  ctx: VectorRasterizer,
  cx: number,
  footY: number,
  accent: string,
  action: SpriteAction,
  f: number,
) {
  const pulse = action === 'attack' ? 1.15 : 0.92 + Math.sin((f / 6) * Math.PI * 2) * 0.08
  ctx.save()
  ctx.strokeStyle = accent
  ctx.fillStyle = accent
  ctx.globalAlpha = action === 'attack' ? 0.55 : 0.34
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.ellipse(cx, footY + 3, 28 * pulse, 9 * pulse, 0, 0, Math.PI * 2)
  ctx.stroke()

  ctx.globalAlpha = action === 'attack' ? 0.35 : 0.16
  ctx.beginPath()
  ctx.ellipse(cx, footY + 3, 21 * pulse, 6.2 * pulse, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.globalAlpha = 0.85
  for (let i = 0; i < 3; i++) {
    const a = (f / 6) * Math.PI * 2 + (i * Math.PI * 2) / 3
    const ox = cx + Math.cos(a) * 32 * pulse
    const oy = footY + Math.sin(a) * 9 * pulse
    ctx.beginPath()
    ctx.arc(ox, oy, action === 'attack' ? 3 : 2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawPetWings(
  ctx: VectorRasterizer,
  cx: number,
  cy: number,
  span: number,
  wingColor: string,
  tipColor: string,
  flapDeg: number,
  feathered: boolean,
  isSide: boolean,
  isUp: boolean,
) {
  const sides = isSide ? [-1] : [-1, 1]
  for (const sx of sides) {
    ctx.save()
    const anchorX = isSide ? cx - 8 : cx + sx * 12
    const anchorY = cy - 4
    ctx.translate(anchorX, anchorY)
    const ang = isSide ? -0.35 + flapDeg * 0.035 : sx * (-0.28 + flapDeg * 0.038)
    ctx.rotate(ang)

    const wg = ctx.createLinearGradient(0, -14, sx * span, 10)
    wg.addColorStop(0, shadeCol(wingColor, 0.25))
    wg.addColorStop(0.65, wingColor)
    wg.addColorStop(1, tipColor)
    ctx.fillStyle = wg
    ctx.strokeStyle = HD_INK
    ctx.lineWidth = 2.2

    ctx.beginPath()
    if (feathered) {
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(sx * span * 0.45, -18, sx * span, -8)
      ctx.quadraticCurveTo(sx * span * 0.9, 2, sx * span * 0.65, 6)
      ctx.quadraticCurveTo(sx * span * 0.42, 11, sx * span * 0.28, 9)
      ctx.quadraticCurveTo(sx * span * 0.14, 12, 0, 7)
      ctx.closePath()
    } else {
      ctx.moveTo(0, 2)
      ctx.lineTo(sx * span * 0.55, -17)
      ctx.lineTo(sx * span, -9)
      ctx.quadraticCurveTo(sx * span * 0.72, 2, sx * span * 0.55, 8)
      ctx.quadraticCurveTo(sx * span * 0.28, 4, 0, 9)
      ctx.closePath()
    }
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = shadeCol(tipColor, 0.35)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(sx * 3, 1)
    ctx.lineTo(sx * span * 0.72, -6)
    ctx.stroke()
    if (isUp) {
      ctx.beginPath()
      ctx.moveTo(sx * 2, 4)
      ctx.lineTo(sx * span * 0.5, 3)
      ctx.stroke()
    }
    ctx.restore()
  }
}

function drawPetAttackVfx(
  ctx: VectorRasterizer,
  cx: number,
  cy: number,
  atkF: number,
  accent: string,
  primary: string,
  kind: 'claw' | 'fire' | 'ice' | 'water' | 'holy' | 'spear' | 'rune' | 'comet' | 'rainbow' | 'stone',
  isSide: boolean,
  isUp: boolean,
) {
  if (atkF === 0) return
  const reachX = isSide ? cx + 34 : cx
  const reachY = isUp ? cy - 30 : cy + (isSide ? -4 : 18)
  const alpha = atkF === 1 ? 0.65 : atkF === 2 ? 0.95 : 0.4
  ctx.save()
  ctx.globalAlpha = alpha

  if (kind === 'claw') {
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3.2
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath()
      ctx.arc(reachX + i * 5, reachY, 15, -0.8, 0.9)
      ctx.stroke()
    }
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath()
      ctx.arc(reachX + i * 5, reachY, 16.5, -0.7, 0.8)
      ctx.stroke()
    }
  } else if (kind === 'fire' || kind === 'comet') {
    const burst = atkF === 2 ? 17 : 11
    const fg = ctx.createRadialGradient(reachX, reachY, 2, reachX, reachY, burst)
    fg.addColorStop(0, '#ffffff')
    fg.addColorStop(0.45, accent)
    fg.addColorStop(1, primary)
    ctx.fillStyle = fg
    ctx.beginPath()
    ctx.arc(reachX, reachY, burst, 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + atkF * 0.5
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.arc(reachX + Math.cos(a) * (burst + 4), reachY + Math.sin(a) * (burst + 4), 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (kind === 'water' || kind === 'ice') {
    ctx.strokeStyle = accent
    ctx.fillStyle = '#ffffff'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.arc(reachX, reachY, atkF === 2 ? 16 : 10, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + atkF * 0.4
      const sx = reachX + Math.cos(a) * 18
      const sy = reachY + Math.sin(a) * 18
      ctx.beginPath()
      ctx.moveTo(sx, sy - 4)
      ctx.lineTo(sx + 3.5, sy)
      ctx.lineTo(sx, sy + 4)
      ctx.lineTo(sx - 3.5, sy)
      ctx.closePath()
      ctx.fill()
    }
  } else if (kind === 'holy' || kind === 'rainbow') {
    ctx.strokeStyle = kind === 'rainbow' ? '#f472b6' : accent
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(reachX, reachY, atkF === 2 ? 18 : 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(reachX - 16, reachY)
    ctx.lineTo(reachX + 16, reachY)
    ctx.moveTo(reachX, reachY - 16)
    ctx.lineTo(reachX, reachY + 16)
    ctx.stroke()
  } else if (kind === 'spear') {
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(reachX - 12, reachY + 2)
    ctx.lineTo(reachX + 22, reachY - 4)
    ctx.stroke()
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(reachX - 8, reachY - 4)
    ctx.lineTo(reachX + 24, reachY - 6)
    ctx.stroke()
  } else {
    ctx.strokeStyle = accent
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(reachX, reachY + 4, atkF === 2 ? 22 : 14, atkF === 2 ? 9 : 6, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function drawPetFrameInto(
  ctx: VectorRasterizer,
  spec: PetModelSpec,
  dir: Dir,
  action: SpriteAction,
  f: number,
  W = 136,
  H = 136,
): void {
  const cx = W / 2
  const footY = H - Math.round(H * PET_FOOT_PAD_FRAC)
  const isSide = dir === 'left' || dir === 'right'
  const isUp = dir === 'up'
  const isAtk = action === 'attack' || action === 'skill'
  const isWalk = action === 'walk' || action === 'run' || action === 'follow'
  const isRun = action === 'run'
  const atkF = isAtk ? f % 4 : 0
  const walkPhase = (f % 6) / 6

  const idleFloat = Math.sin((f / 4) * Math.PI * 2) * (spec.floating ? 4.5 : 2)
  const walkHop = isWalk
    ? -Math.abs(Math.sin(walkPhase * Math.PI * 2)) * (spec.floating ? 6 : isRun ? 10 : 8)
    : 0
  const atkLungeX = isAtk ? (atkF === 0 ? -4 : atkF === 1 ? 10 : atkF === 2 ? 12 : 3) : 0
  const atkLungeY = isAtk ? (atkF === 0 ? 4 : atkF === 1 ? -7 : atkF === 2 ? -5 : 0) : 0
  const stride = isWalk ? Math.sin(walkPhase * Math.PI * 2) * (isRun ? 11 : 8) : isAtk && atkF === 2 ? 7 : 0
  const wingFlap = isWalk
    ? Math.sin(walkPhase * Math.PI * 2) * (isRun ? 16 : 13)
    : isAtk
      ? [14, -14, -18, 4][atkF]
      : Math.sin((f / 4) * Math.PI * 2) * 5
  const tailWag = isWalk ? Math.sin(walkPhase * Math.PI * 2) * 7 : Math.sin((f / 4) * Math.PI * 2) * 4

  const c1 = spec.colors.primary
  const c2 = spec.colors.secondary
  const acc = spec.colors.accent
  const hi = shadeCol(c1, 0.34)
  const dark = shadeCol(c1, -0.28)
  const angry = isAtk && (atkF === 1 || atkF === 2)

  ctx.save()
  if (dir === 'left') {
    ctx.translate(W, 0)
    ctx.scale(-1, 1)
  }

  if (spec.category === 'phao') {
    drawPhaoSpiritBase(ctx, cx, footY + 2, acc, action, f)
  }

  const drawCx = cx + (isSide ? atkLungeX : 0)
  const drawBaseY = footY + (spec.floating ? -12 : 0) + idleFloat + walkHop + (isUp ? -atkLungeX * 0.7 : atkLungeY)

  ctx.strokeStyle = HD_INK
  ctx.lineWidth = 2.4

  const arch = spec.archetype

  if (
    arch === 'phao_lotus' ||
    arch === 'phao_gold_naga' ||
    arch === 'phao_celestial' ||
    arch === 'phao_phantom'
  ) {
    const lidLift = isAtk ? [2, 12, 16, 6][atkF] : isWalk ? 2 : 0
    const cy = drawBaseY - 28
    ctx.fillStyle = shadeCol(c2, -0.15)
    ctx.beginPath()
    ctx.ellipse(drawCx, cy + 20, 17, 6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (lidLift > 4) {
      const og = ctx.createRadialGradient(drawCx, cy - 6, 2, drawCx, cy - 6, 20)
      og.addColorStop(0, '#ffffff')
      og.addColorStop(0.55, acc)
      og.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = og
      ctx.beginPath()
      ctx.arc(drawCx, cy - 6, 19, 0, Math.PI * 2)
      ctx.fill()
    }

    const bodyGrad = ctx.createLinearGradient(drawCx, cy - 12, drawCx, cy + 19)
    bodyGrad.addColorStop(0, hi)
    bodyGrad.addColorStop(1, c2)
    ctx.fillStyle = bodyGrad
    ctx.beginPath()
    ctx.ellipse(drawCx, cy + 4, 22, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = acc
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(drawCx, cy + 4, 21, 5, 0, 0, Math.PI)
    ctx.stroke()
    ctx.strokeStyle = HD_INK

    const lidGrad = ctx.createLinearGradient(drawCx, cy - 32 - lidLift, drawCx, cy - 8 - lidLift)
    lidGrad.addColorStop(0, acc)
    lidGrad.addColorStop(1, c1)
    ctx.fillStyle = lidGrad
    ctx.beginPath()
    ctx.moveTo(drawCx - 16, cy - 8 - lidLift)
    ctx.quadraticCurveTo(drawCx - 6, cy - 22 - lidLift, drawCx, cy - 34 - lidLift)
    ctx.quadraticCurveTo(drawCx + 6, cy - 22 - lidLift, drawCx + 16, cy - 8 - lidLift)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    for (let i = 0; i < 2; i++) {
      const oa = (f / 4) * Math.PI * 2 + i * Math.PI
      const ox = drawCx + Math.cos(oa) * 28
      const oy = cy + Math.sin(oa) * 8
      ctx.fillStyle = acc
      ctx.beginPath()
      ctx.arc(ox, oy, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
    return
  }

  if (arch === 'phao_water_slime' || arch === 'buddy_slime') {
    const sq = isWalk ? Math.sin(walkPhase * Math.PI * 2) * 0.14 : isAtk && atkF === 0 ? -0.18 : 0
    const rx = 25 * (1 - sq)
    const ry = 21 * (1 + sq)
    const cy = drawBaseY - ry + 2

    const sg = ctx.createLinearGradient(drawCx, cy - ry - 8, drawCx, cy + ry)
    sg.addColorStop(0, acc)
    sg.addColorStop(1, c2)
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.moveTo(drawCx, cy - ry - 8)
    ctx.bezierCurveTo(drawCx + rx * 0.85, cy - ry * 0.5, drawCx + rx, cy + ry * 0.7, drawCx, cy + ry)
    ctx.bezierCurveTo(drawCx - rx, cy + ry * 0.7, drawCx - rx * 0.85, cy - ry * 0.5, drawCx, cy - ry - 8)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 0.75
    ctx.beginPath()
    ctx.ellipse(drawCx - 8, cy - 6, 5, 3, -0.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(drawCx + 14, cy - ry - 6 - (f % 3) * 2, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    if (!isUp) {
      const exOff = isSide ? 7 : 0
      drawAnimeEye(ctx, drawCx - 7 + exOff, cy + 2, 3.5, 4.4, '#0f172a', false, angry)
      if (!isSide) drawAnimeEye(ctx, drawCx + 7, cy + 2, 3.5, 4.4, '#0f172a', false, angry)
      ctx.strokeStyle = HD_INK
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(drawCx + exOff, cy + 7, 3.5, 0.1, Math.PI - 0.1)
      ctx.stroke()
    }
    if (isAtk) drawPetAttackVfx(ctx, drawCx, cy, atkF, acc, c1, 'water', isSide, isUp)
    ctx.restore()
    return
  }

  if (arch === 'phao_sapphire_wisp' || arch === 'moonlight_firefly') {
    const cy = drawBaseY - 26
    const fg = ctx.createRadialGradient(drawCx, cy, 4, drawCx, cy, 32)
    fg.addColorStop(0, '#ffffff')
    fg.addColorStop(0.45, c1)
    fg.addColorStop(1, 'rgba(29,78,216,0)')
    ctx.fillStyle = fg
    ctx.beginPath()
    ctx.arc(drawCx, cy, 32, 0, Math.PI * 2)
    ctx.fill()

    const wg = ctx.createLinearGradient(drawCx, cy - 32, drawCx, cy + 16)
    wg.addColorStop(0, acc)
    wg.addColorStop(1, c2)
    ctx.fillStyle = wg
    ctx.beginPath()
    ctx.moveTo(drawCx, cy - 32 - (f % 2) * 3)
    ctx.quadraticCurveTo(drawCx + 22, cy - 8, drawCx + 15, cy + 14)
    ctx.quadraticCurveTo(drawCx, cy + 22, drawCx - 15, cy + 14)
    ctx.quadraticCurveTo(drawCx - 22, cy - 8, drawCx, cy - 32 - (f % 2) * 3)
    ctx.fill()
    ctx.stroke()

    if (arch === 'moonlight_firefly') {
      drawPetWings(ctx, drawCx, cy, 24, acc, '#ffffff', wingFlap, true, isSide, isUp)
    }

    if (!isUp) {
      const exOff = isSide ? 6 : 0
      drawAnimeEye(ctx, drawCx - 6 + exOff, cy + 2, 3.5, 4.4, '#1e3a8a', false, angry)
      if (!isSide) drawAnimeEye(ctx, drawCx + 6, cy + 2, 3.5, 4.4, '#1e3a8a', false, angry)
    }
    if (isAtk) drawPetAttackVfx(ctx, drawCx, cy, atkF, acc, c1, 'comet', isSide, isUp)
    ctx.restore()
    return
  }

  if (
    arch === 'phao_dawn_rooster' ||
    arch === 'phao_sky_eagle' ||
    arch === 'phao_frost_penguin' ||
    arch === 'phao_solar_phoenix' ||
    arch === 'phao_celestial_owl' ||
    arch === 'crystal_owl'
  ) {
    const isPenguin = arch === 'phao_frost_penguin'
    const isChicken = arch === 'phao_dawn_rooster'
    const isPhoenix = arch === 'phao_solar_phoenix'
    const isOwl = arch === 'phao_celestial_owl' || arch === 'crystal_owl'
    const isEagle = arch === 'phao_sky_eagle'
    const cy = drawBaseY - 24

    ctx.fillStyle = isPhoenix ? acc : c2
    ctx.beginPath()
    ctx.ellipse(isSide ? drawCx - 18 : drawCx, cy + 10, isPhoenix ? 14 : 9, 6, -0.35 + tailWag * 0.03, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (!isPenguin) {
      drawPetWings(
        ctx,
        drawCx,
        cy - 2,
        isPhoenix || isOwl || isEagle ? 30 : 20,
        isEagle ? '#f8fafc' : c1,
        isPhoenix ? '#dc2626' : acc,
        wingFlap,
        true,
        isSide,
        isUp,
      )
    }

    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 3
    for (const [fx, st] of [
      [drawCx - 6, stride],
      [drawCx + 6, -stride],
    ] as const) {
      ctx.beginPath()
      ctx.moveTo(fx, cy + 14)
      ctx.lineTo(fx + st * 0.45, drawBaseY + 2)
      ctx.stroke()
    }
    ctx.strokeStyle = HD_INK
    ctx.lineWidth = 2.4

    const bg = ctx.createLinearGradient(drawCx, cy - 22, drawCx, cy + 18)
    bg.addColorStop(0, hi)
    bg.addColorStop(1, c2)
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.ellipse(drawCx, cy + 2, 18, 17, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (isPenguin || isEagle || isOwl) {
      ctx.fillStyle = '#f8fafc'
      ctx.beginPath()
      ctx.ellipse(drawCx + (isSide ? 5 : 0), cy + 5, 11, 11, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    const hx = drawCx + (isSide ? 6 : 0)
    const hy = cy - 12
    ctx.fillStyle = isEagle || isOwl ? '#f8fafc' : hi
    ctx.beginPath()
    ctx.arc(hx, hy, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (isPenguin) {
      ctx.fillStyle = acc
      ctx.beginPath()
      ctx.roundRect(drawCx - 14, cy - 4, 28, 7, 3)
      ctx.fill()
      ctx.stroke()
    } else if (isChicken) {
      ctx.fillStyle = '#ef4444'
      ctx.beginPath()
      ctx.arc(hx - 2, hy - 15, 4.5, 0, Math.PI * 2)
      ctx.arc(hx + 3, hy - 14, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else if (isPhoenix || isOwl) {
      ctx.fillStyle = acc
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(hx + sx * 4, hy - 10)
        ctx.lineTo(hx + sx * 13, hy - 22)
        ctx.lineTo(hx + sx * 10, hy - 6)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    }

    if (isPenguin) {
      ctx.fillStyle = c2
      for (const sx of isSide ? [-1] : [-1, 1]) {
        ctx.beginPath()
        ctx.ellipse(drawCx + sx * 18, cy + 2 + wingFlap * 0.3, 6, 11, sx * 0.3, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    }

    if (!isUp) {
      ctx.fillStyle = '#fbbf24'
      ctx.beginPath()
      const bx = isSide ? hx + 12 : hx
      ctx.moveTo(bx - 4, hy + 1)
      ctx.lineTo(bx + (isSide ? 9 : 0), hy + 5)
      ctx.lineTo(bx + 4, hy + 1)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      drawAnimeEye(ctx, hx - (isSide ? -3 : 6), hy - 2, 3.4, 4.2, isPhoenix ? '#ef4444' : '#0f172a', false, angry)
      if (!isSide) drawAnimeEye(ctx, hx + 6, hy - 2, 3.4, 4.2, isPhoenix ? '#ef4444' : '#0f172a', false, angry)
    }

    if (isAtk) {
      drawPetAttackVfx(
        ctx,
        drawCx,
        cy,
        atkF,
        acc,
        c1,
        isPhoenix ? 'fire' : isPenguin ? 'ice' : isOwl ? 'holy' : 'claw',
        isSide,
        isUp,
      )
    }
    ctx.restore()
    return
  }

  if (arch === 'phao_stone_tortoise') {
    const cy = drawBaseY - 18
    ctx.fillStyle = shadeCol(c1, -0.15)
    for (const [lx, st] of [
      [drawCx - 16, stride],
      [drawCx + 14, -stride],
      [drawCx - 6, -stride * 0.7],
      [drawCx + 6, stride * 0.7],
    ] as const) {
      ctx.beginPath()
      ctx.roundRect(lx - 4 + st * 0.35, cy + 8, 8, 12, 3)
      ctx.fill()
      ctx.stroke()
    }
    const tg = ctx.createLinearGradient(drawCx, cy - 18, drawCx, cy + 12)
    tg.addColorStop(0, '#a8a29e')
    tg.addColorStop(1, c2)
    ctx.fillStyle = tg
    ctx.beginPath()
    ctx.ellipse(drawCx - (isSide ? 4 : 0), cy, 24, 16, 0, Math.PI, Math.PI * 2)
    ctx.lineTo(drawCx + 24 - (isSide ? 4 : 0), cy + 7)
    ctx.lineTo(drawCx - 24 - (isSide ? 4 : 0), cy + 7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = acc
    for (const sx of [-10, 0, 10]) {
      ctx.beginPath()
      ctx.moveTo(drawCx + sx, cy - 17)
      ctx.lineTo(drawCx + sx + 4, cy - 10)
      ctx.lineTo(drawCx + sx - 4, cy - 10)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }

    if (!isUp) {
      const hx = isSide ? drawCx + 22 : drawCx
      const hy = isSide ? cy + 2 : cy + 6
      ctx.fillStyle = hi
      ctx.beginPath()
      ctx.arc(hx, hy, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      drawAnimeEye(ctx, hx + (isSide ? 3 : -4), hy - 2, 3, 3.6, '#14532d', false, angry)
      if (!isSide) drawAnimeEye(ctx, hx + 4, hy - 2, 3, 3.6, '#14532d', false, angry)
    }
    if (isAtk) drawPetAttackVfx(ctx, drawCx, cy, atkF, acc, c1, 'stone', isSide, isUp)
    ctx.restore()
    return
  }

  if (
    arch === 'phao_spear_goblin' ||
    arch === 'phao_acorn_squirrel' ||
    arch === 'phao_rune_golem' ||
    arch === 'phao_golden_seraph' ||
    arch === 'gem_raccoon'
  ) {
    const isGoblin = arch === 'phao_spear_goblin'
    const isSquirrel = arch === 'phao_acorn_squirrel'
    const isRaccoon = arch === 'gem_raccoon'
    const isGolem = arch === 'phao_rune_golem'
    const isSeraph = arch === 'phao_golden_seraph'
    const cy = drawBaseY - 26

    if (isSeraph) {
      drawPetWings(ctx, drawCx, cy - 6, 30, '#ffffff', acc, wingFlap, true, isSide, isUp)
    }
    if (isSquirrel || isRaccoon) {
      const tailG = ctx.createLinearGradient(drawCx - 16, cy - 18, drawCx - 16, cy + 12)
      tailG.addColorStop(0, hi)
      tailG.addColorStop(1, c2)
      ctx.fillStyle = tailG
      ctx.beginPath()
      ctx.ellipse(drawCx - (isSide ? 18 : 14), cy - 4 + tailWag * 0.4, 12, 18, -0.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    ctx.fillStyle = c2
    for (const [lx, st] of [
      [drawCx - 7, stride],
      [drawCx + 7, -stride],
    ] as const) {
      ctx.beginPath()
      ctx.roundRect(lx - 4 + st * 0.4, cy + 12, 8, 13, 3)
      ctx.fill()
      ctx.stroke()
    }

    const tG = ctx.createLinearGradient(drawCx, cy - 8, drawCx, cy + 16)
    tG.addColorStop(0, hi)
    tG.addColorStop(1, c2)
    ctx.fillStyle = isGolem ? '#e7e5e4' : isSeraph ? '#ffffff' : tG
    ctx.beginPath()
    ctx.roundRect(drawCx - (isGolem ? 17 : 12), cy - 6, isGolem ? 34 : 24, 21, 7)
    ctx.fill()
    ctx.stroke()

    if (isGolem) {
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.roundRect(drawCx - 12, cy - 3, 24, 9, 4)
      ctx.fill()
      ctx.fillStyle = acc
      ctx.beginPath()
      ctx.arc(drawCx, cy + 2, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }

    const hx = drawCx + (isSide ? 2 : 0)
    const hy = cy - 18
    ctx.fillStyle = isSeraph ? '#ffe6d5' : isGolem ? '#e7e5e4' : hi
    ctx.beginPath()
    ctx.arc(hx, hy, isGolem ? 11 : 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    if (isGoblin) {
      ctx.fillStyle = c1
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(hx + sx * 10, hy - 2)
        ctx.lineTo(hx + sx * 24, hy - 10)
        ctx.lineTo(hx + sx * 11, hy + 5)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    } else if (isSquirrel || isRaccoon) {
      ctx.fillStyle = c1
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.ellipse(hx + sx * 9, hy - 13, 4.5, 7, sx * 0.25, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }
    } else if (isSeraph) {
      ctx.fillStyle = '#fef3c7'
      ctx.beginPath()
      ctx.arc(hx, hy - 4, 15, Math.PI, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(hx, hy - 22, 12, 4, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = HD_INK
      ctx.lineWidth = 2.4
    }

    if (isGoblin) {
      const spearBoost = isAtk ? [-6, 12, 18, 4][atkF] : 0
      ctx.save()
      ctx.translate(drawCx + 14 + spearBoost * 0.6, cy + 2)
      ctx.rotate(isSide ? 0.15 : -0.35)
      ctx.strokeStyle = '#78350f'
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.moveTo(0, 16)
      ctx.lineTo(0, -28)
      ctx.stroke()
      ctx.fillStyle = acc
      ctx.beginPath()
      ctx.moveTo(0, -37)
      ctx.lineTo(5, -26)
      ctx.lineTo(-5, -26)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    } else if (isSquirrel) {
      ctx.fillStyle = '#92400e'
      ctx.beginPath()
      ctx.ellipse(drawCx + 11, cy + 4, 5.5, 7, 0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else if (isRaccoon) {
      ctx.fillStyle = acc
      ctx.beginPath()
      ctx.moveTo(drawCx + 11, cy)
      ctx.lineTo(drawCx + 16, cy + 4)
      ctx.lineTo(drawCx + 11, cy + 8)
      ctx.lineTo(drawCx + 6, cy + 4)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }

    if (!isUp) {
      const exOff = isSide ? 4 : 0
      drawAnimeEye(
        ctx,
        hx - 5 + exOff,
        hy + 1,
        3.2,
        4.1,
        isGolem ? '#38bdf8' : isSeraph ? '#f59e0b' : '#1e1b4b',
        false,
        angry,
      )
      if (!isSide) {
        drawAnimeEye(ctx, hx + 5, hy + 1, 3.2, 4.1, isGolem ? '#38bdf8' : isSeraph ? '#f59e0b' : '#1e1b4b', false, angry)
      }
    }

    if (isAtk) {
      drawPetAttackVfx(
        ctx,
        drawCx,
        cy,
        atkF,
        acc,
        c1,
        isGoblin ? 'spear' : isGolem ? 'rune' : isSeraph ? 'holy' : 'stone',
        isSide,
        isUp,
      )
    }
    ctx.restore()
    return
  }

  // Quadrupeds / Beasts / Dragons / Foxes / Cats / Wolves / Unicorn / Stag / Lion / Hound
  const isDragon =
    arch === 'phao_crimson_dragon' ||
    arch === 'phao_obsidian_dragon' ||
    arch === 'phao_astral_dragon' ||
    arch === 'aurora_cloud_dragon'
  const isFox = arch === 'phao_ember_ninetail' || arch === 'phao_sacred_kitsune' || arch === 'flame_fox'
  const isBunny = arch === 'phao_ribbon_bunny'
  const isUnicorn = arch === 'phao_prism_unicorn'
  const isStag = arch === 'phao_frost_stag'
  const isCat = arch === 'phao_husky_kitten' || arch === 'phao_abyss_neko' || arch === 'phao_seraph_cat'
  const isSeraphCat = arch === 'phao_seraph_cat'
  const isLion = arch === 'phao_armored_lion'
  const isWingedWolf = arch === 'phao_glacial_wolf' || arch === 'phao_violet_hound'
  const hasWings = isDragon || isUnicorn || isSeraphCat || isLion || isWingedWolf

  const cy = drawBaseY - 22

  if (isFox) {
    const fanCount = arch === 'flame_fox' ? 3 : 5
    for (let t = 0; t < fanCount; t++) {
      const ang = -0.9 + (t / (fanCount - 1)) * 1.1 + tailWag * 0.03
      ctx.save()
      ctx.translate(drawCx - (isSide ? 16 : 0), cy + 6)
      ctx.rotate(ang)
      const tailG = ctx.createLinearGradient(0, -24, 0, 0)
      tailG.addColorStop(0, acc)
      tailG.addColorStop(1, c1)
      ctx.fillStyle = tailG
      ctx.beginPath()
      ctx.ellipse(-6, -15, 6, 15, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  } else {
    ctx.fillStyle = isUnicorn ? '#c084fc' : c2
    ctx.beginPath()
    if (isBunny) {
      ctx.arc(drawCx - (isSide ? 16 : 0), cy + 8, 6, 0, Math.PI * 2)
    } else if (isDragon) {
      ctx.moveTo(drawCx - (isSide ? 12 : 0), cy + 8)
      ctx.quadraticCurveTo(drawCx - 28, cy + 4 + tailWag, drawCx - 30, cy - 8 + tailWag)
      ctx.lineTo(drawCx - 24, cy + 12)
      ctx.closePath()
    } else {
      ctx.ellipse(drawCx - (isSide ? 18 : 10), cy + 2 + tailWag * 0.5, 6, 12, -0.65, 0, Math.PI * 2)
    }
    ctx.fill()
    ctx.stroke()
  }

  if (hasWings) {
    drawPetWings(
      ctx,
      drawCx,
      cy - 4,
      isDragon || isSeraphCat ? 31 : 25,
      isUnicorn ? '#ffffff' : isLion ? '#fef08a' : c2,
      acc,
      wingFlap,
      !isDragon && arch !== 'phao_violet_hound',
      isSide,
      isUp,
    )
  }

  ctx.fillStyle = dark
  const pawPositions: Array<[number, number]> = isSide
    ? [
        [drawCx - 12, -stride],
        [drawCx + 12, stride],
      ]
    : [
        [drawCx - 11, stride],
        [drawCx + 11, -stride],
      ]
  for (const [lx, st] of pawPositions) {
    ctx.beginPath()
    ctx.roundRect(lx - 4 + st * 0.45, cy + 9, 8, 14, 3)
    ctx.fill()
    ctx.stroke()
  }

  const bodyG = ctx.createLinearGradient(drawCx, cy - 10, drawCx, cy + 16)
  bodyG.addColorStop(0, hi)
  bodyG.addColorStop(1, c1)
  ctx.fillStyle = bodyG
  ctx.beginPath()
  ctx.ellipse(drawCx, cy + 3, isSide ? 20 : 16, 13, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  if (arch === 'phao_husky_kitten' || arch === 'phao_shiba_scarf' || arch === 'phao_ribbon_bunny' || isLion) {
    ctx.fillStyle = isLion ? '#fde047' : acc
    ctx.beginPath()
    ctx.roundRect(drawCx + (isSide ? 3 : -11), cy - 6, isSide ? 14 : 22, 6, 3)
    ctx.fill()
    ctx.stroke()
  }

  const hx = drawCx + (isSide ? 12 : 0)
  const hy = cy - 13
  const headG = ctx.createLinearGradient(hx, hy - 14, hx, hy + 14)
  headG.addColorStop(0, hi)
  headG.addColorStop(1, c1)
  ctx.fillStyle = headG
  ctx.beginPath()
  ctx.ellipse(hx, hy, 15, 13, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  if (isStag) {
    ctx.strokeStyle = acc
    ctx.lineWidth = 3
    for (const sx of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(hx + sx * 5, hy - 10)
      ctx.lineTo(hx + sx * 13, hy - 26)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(hx + sx * 9, hy - 18)
      ctx.lineTo(hx + sx * 17, hy - 21)
      ctx.stroke()
    }
    ctx.strokeStyle = HD_INK
    ctx.lineWidth = 2.4
  } else if (isUnicorn) {
    ctx.fillStyle = '#fde047'
    ctx.beginPath()
    ctx.moveTo(hx - 2, hy - 10)
    ctx.lineTo(hx + (isSide ? 6 : 0), hy - 25)
    ctx.lineTo(hx + 3, hy - 10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (isBunny) {
    ctx.fillStyle = hi
    for (const sx of isSide ? [-0.3, 0.5] : [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(hx + sx * 7, hy - 19, 4.5, 11, sx * 0.12, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  } else if (isDragon) {
    ctx.fillStyle = acc
    for (const sx of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(hx + sx * 5, hy - 10)
      ctx.lineTo(hx + sx * 13, hy - 23)
      ctx.lineTo(hx + sx * 11, hy - 7)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = c2
    for (const sx of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(hx + sx * 4, hy - 9)
      ctx.lineTo(hx + sx * 12, hy - 22)
      ctx.lineTo(hx + sx * 13, hy - 6)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
  }

  if (isSeraphCat) {
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.ellipse(hx, hy - 22, 11, 3.8, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = HD_INK
    ctx.lineWidth = 2.4
  }

  if (arch === 'phao_abyss_neko' || arch === 'phao_violet_hound' || arch === 'phao_ember_ninetail') {
    ctx.fillStyle = acc
    ctx.globalAlpha = 0.65
    for (let i = 0; i < 3; i++) {
      const a = (f / 4) * Math.PI * 2 + i * 2.1
      ctx.beginPath()
      ctx.arc(drawCx + Math.cos(a) * 24, cy - 6 + Math.sin(a) * 14, 3.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  if (!isUp) {
    const eyeIris =
      arch === 'phao_obsidian_dragon' || arch === 'phao_violet_hound'
        ? '#f43f5e'
        : arch === 'phao_abyss_neko' || arch === 'phao_crimson_dragon'
          ? '#fbbf24'
          : arch === 'phao_astral_dragon' || arch === 'phao_glacial_wolf' || arch === 'phao_frost_stag'
            ? '#38bdf8'
            : '#1e1b4b'
    const exOff = isSide ? 4 : 0
    drawAnimeEye(ctx, hx - 5 + exOff, hy + 1, 3.3, 4.1, eyeIris, false, angry)
    if (!isSide) drawAnimeEye(ctx, hx + 5, hy + 1, 3.3, 4.1, eyeIris, false, angry)
    if (isCat) {
      ctx.strokeStyle = HD_INK
      ctx.lineWidth = 1.6
      for (const sx of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(hx + sx * 9 + exOff, hy + 4)
        ctx.lineTo(hx + sx * 16 + exOff, hy + 2)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(hx + sx * 9 + exOff, hy + 7)
        ctx.lineTo(hx + sx * 16 + exOff, hy + 8)
        ctx.stroke()
      }
    }
  }

  if (isAtk) {
    const vfxKind = isDragon
      ? arch === 'phao_astral_dragon'
        ? 'comet'
        : 'fire'
      : isUnicorn
        ? 'rainbow'
        : isStag || arch === 'phao_glacial_wolf'
          ? 'ice'
          : isSeraphCat
            ? 'holy'
            : isFox
              ? arch === 'phao_sacred_kitsune'
                ? 'holy'
                : 'fire'
              : 'claw'
    drawPetAttackVfx(ctx, drawCx, cy, atkF, acc, c1, vfxKind, isSide, isUp)
  }

  ctx.restore()
}

function blitRegion(
  dst: Uint8Array,
  dstW: number,
  dstX: number,
  dstY: number,
  src: Uint8Array,
  srcW: number,
  srcH: number,
): void {
  for (let y = 0; y < srcH; y++) {
    const outOff = ((dstY + y) * dstW + dstX) * 4
    const inOff = y * srcW * 4
    dst.set(src.subarray(inOff, inOff + srcW * 4), outOff)
  }
}

function generatePetAssets(): number {
  const root = path.resolve(process.cwd(), 'public/assets/hd/pets')
  const CELL = 136
  const COLS = 6
  const ROWS = 15
  const rowPlan: Array<{ action: SpriteAction; dir: Dir; frames: number }> = [
    { action: 'idle', dir: 'down', frames: 4 },
    { action: 'idle', dir: 'right', frames: 4 },
    { action: 'idle', dir: 'up', frames: 4 },
    { action: 'walk', dir: 'down', frames: 6 },
    { action: 'walk', dir: 'right', frames: 6 },
    { action: 'walk', dir: 'up', frames: 6 },
    { action: 'run', dir: 'down', frames: 6 },
    { action: 'run', dir: 'right', frames: 6 },
    { action: 'run', dir: 'up', frames: 6 },
    { action: 'follow', dir: 'down', frames: 6 },
    { action: 'follow', dir: 'right', frames: 6 },
    { action: 'follow', dir: 'up', frames: 6 },
    { action: 'attack', dir: 'down', frames: 4 },
    { action: 'attack', dir: 'right', frames: 4 },
    { action: 'attack', dir: 'up', frames: 4 },
  ]

  for (const pet of COMBAT_PETS) {
    const spec = getPetModelSpec(pet.id)
    const sheetRgba = new Uint8Array(COLS * CELL * ROWS * CELL * 4)

    for (let r = 0; r < rowPlan.length; r++) {
      const { action, dir, frames } = rowPlan[r]
      for (let f = 0; f < frames; f++) {
        const cell = new VectorRasterizer(CELL, CELL)
        drawPetFrameInto(cell, spec, dir, action, f, CELL, CELL)
        blitRegion(sheetRgba, COLS * CELL, f * CELL, r * CELL, cell.data, CELL, CELL)
      }
    }

    const petDir = path.join(root, pet.id)
    writePngFile(path.join(petDir, 'sheet.png'), COLS * CELL, ROWS * CELL, sheetRgba)

    // Crisp zoomed portrait (136x136) framed on the pet's face/upper torso
    const portrait = new VectorRasterizer(CELL, CELL)
    const bgGrad = portrait.createRadialGradient(CELL / 2, CELL / 2, 6, CELL / 2, CELL / 2, CELL * 0.48)
    bgGrad.addColorStop(0, pet.colors.accent)
    bgGrad.addColorStop(0.55, pet.colors.secondary)
    bgGrad.addColorStop(1, 'rgba(22, 15, 32, 0)')
    portrait.globalAlpha = 0.28
    portrait.fillStyle = bgGrad
    portrait.fillRect(0, 0, CELL, CELL)
    portrait.globalAlpha = 1

    portrait.save()
    const zoom = 1.45
    portrait.translate(CELL * 0.5, CELL * 0.62)
    portrait.scale(zoom, zoom)
    portrait.translate(-CELL * 0.5, -(CELL - Math.round(CELL * PET_FOOT_PAD_FRAC) - 24))
    drawPetFrameInto(portrait, spec, 'down', 'idle', 0, CELL, CELL)
    portrait.restore()

    writePngFile(path.join(petDir, 'portrait.png'), CELL, CELL, portrait.data)
  }

  return COMBAT_PETS.length
}

/* ==================== Pixel Hero Frame -> RGBA Blitter ==================== */

const HERO_INK_RGBA = parseColor('#160f20')
const HERO_SEAM_RGBA = parseColor('#271a38')
const SKIN_HEX = '#f6cbb0'

function drawHeroPixelFrameToRgba(
  out: Uint8Array,
  outW: number,
  outH: number,
  offsetX: number,
  offsetY: number,
  pixelScale: number,
  opts: {
    jobId: JobId
    dir: Dir
    action: SpriteAction
    frame: number
  },
): void {
  const job = JOBS[opts.jobId]
  const model = getJobModelSpec(opts.jobId)
  const colors = jobHumanColors(opts.jobId, job.colors, false)
  const built = buildHeroPixelFrame({
    colors,
    dir: opts.dir,
    frame: opts.frame,
    weapon: model.weapon,
    weaponColor: job.colors.accent,
    attacking: opts.action === 'attack',
    actionOverride: opts.action,
    timeSec: opts.frame / 8,
  })
  const bg = built.bodyGrid
  const vg = built.vfxGrid

  const fillBlock = (gx: number, gy: number, rgba: RGBA, halfH = false) => {
    const px0 = Math.round(offsetX + gx * pixelScale)
    const py0 = Math.round(offsetY + gy * pixelScale)
    const py1 = halfH ? Math.max(py0 + 1, Math.round(offsetY + (gy + 0.5) * pixelScale)) : Math.round(offsetY + (gy + 1) * pixelScale)
    const px1 = Math.round(offsetX + (gx + 1) * pixelScale)
    for (let y = py0; y < py1; y++) {
      if (y < 0 || y >= outH) continue
      for (let x = px0; x < px1; x++) {
        if (x < 0 || x >= outW) continue
        const idx = (y * outW + x) * 4
        out[idx] = rgba[0]
        out[idx + 1] = rgba[1]
        out[idx + 2] = rgba[2]
        out[idx + 3] = rgba[3]
      }
    }
  }

  // 1) Crisp 1px dark-plum ink outline around body/armor/weapon silhouette
  for (let y = 0; y < bg.h; y++) {
    for (let x = 0; x < bg.w; x++) {
      if (bg.get(x, y)) continue
      if (bg.get(x - 1, y) || bg.get(x + 1, y) || bg.get(x, y - 1) || bg.get(x, y + 1)) {
        fillBlock(x, y, HERO_INK_RGBA)
      }
    }
  }

  // 2) Crisp 4-tone shaded pixel body colors
  for (let y = 0; y < bg.h; y++) {
    for (let x = 0; x < bg.w; x++) {
      const col = bg.pixels[y][x]
      if (!col) continue
      fillBlock(x, y, parseColor(col))
    }
  }

  // 3) Chin-collar seam line
  for (let y = 18; y < 38; y++) {
    for (let x = 22; x < 50; x++) {
      const cur = bg.get(x, y)
      const above = bg.get(x, y - 1)
      if (cur && above && cur !== above && above === SKIN_HEX && cur !== '#f4978e') {
        fillBlock(x, y, HERO_SEAM_RGBA, true)
      }
    }
  }

  // 4) Luminous VFX overlay
  for (let y = 0; y < vg.h; y++) {
    for (let x = 0; x < vg.w; x++) {
      const col = vg.pixels[y][x]
      if (!col) continue
      fillBlock(x, y, parseColor(col))
    }
  }
}

function generateWayfarerHdAssets(): void {
  const { frameWidth: FW, frameHeight: FH, cols: COLS, rows: ROWS } = WAYFARER_HD_SHEET_SPEC
  const sheetW = FW * COLS // 1024
  const sheetH = FH * ROWS // 2816
  const sheetRgba = new Uint8Array(sheetW * sheetH * 4)

  // Scale 72x72 grid cleanly by 3 -> 216x216 centered X=(256-216)/2=20, feet (y=67) anchored at 256-18=238 -> offsetY=37
  const SCALE = 3
  const OFF_X = 20
  const OFF_Y = 37

  const rowPlan: Array<{ action: SpriteAction; dir: Dir; frames: number[] }> = [
    { action: 'idle', dir: 'down', frames: [0, 1, 2, 3] },
    { action: 'walk', dir: 'down', frames: [0, 1, 3, 4] },
    { action: 'idle', dir: 'right', frames: [0, 1, 2, 3] },
    { action: 'walk', dir: 'right', frames: [0, 1, 3, 4] },
    { action: 'idle', dir: 'up', frames: [0, 1, 2, 3] },
    { action: 'walk', dir: 'up', frames: [0, 1, 3, 4] },
    { action: 'attack', dir: 'right', frames: [0, 1, 2, 3] },
    { action: 'attack', dir: 'down', frames: [0, 1, 2, 3] },
    { action: 'skill', dir: 'down', frames: [0, 1, 3, 4] },
    { action: 'attack', dir: 'up', frames: [0, 1, 2, 3] },
    { action: 'victory', dir: 'down', frames: [0, 1, 2, 3] },
  ]

  for (let row = 0; row < rowPlan.length; row++) {
    const spec = rowPlan[row]
    for (let col = 0; col < spec.frames.length; col++) {
      const cell = new Uint8Array(FW * FH * 4)
      drawHeroPixelFrameToRgba(cell, FW, FH, OFF_X, OFF_Y, SCALE, {
        jobId: 'novice',
        dir: spec.dir,
        action: spec.action,
        frame: spec.frames[col],
      })
      blitRegion(sheetRgba, sheetW, col * FW, row * FH, cell, FW, FH)
    }
  }

  const outDir = path.resolve(process.cwd(), 'public/assets/heroes/wayfarer')
  writePngFile(path.join(outDir, 'sheet.png'), sheetW, sheetH, sheetRgba)

  // Generate 256x256 portrait bust PNG
  const portrait = new VectorRasterizer(FW, FH)
  const bg = portrait.createRadialGradient(FW / 2, FH * 0.45, 16, FW / 2, FH / 2, FW * 0.5)
  bg.addColorStop(0, JOBS.novice.colors.accent)
  bg.addColorStop(0.65, JOBS.novice.colors.body)
  bg.addColorStop(1, 'rgba(22, 15, 32, 0)')
  portrait.globalAlpha = 0.3
  portrait.fillStyle = bg
  portrait.fillRect(0, 0, FW, FH)
  portrait.globalAlpha = 1

  drawHeroPixelFrameToRgba(portrait.data, FW, FH, -52, -46, 5, {
    jobId: 'novice',
    dir: 'down',
    action: 'idle',
    frame: 0,
  })
  writePngFile(path.join(outDir, 'portrait.png'), FW, FH, portrait.data)
}

function generateAll15HeroSheetsAndManifest(): number {
  const dirs: Dir[] = ['down', 'up', 'left', 'right']
  const frameSize = PIXEL_HERO_GRID_SIZE * 2 // 144x144 (exact match to ClassSpriteSheetExporter)
  const cols = Math.max(...HERO_ANIMATION_DEFS.map((a) => a.frames)) // 6
  const rows = HERO_ANIMATION_DEFS.length * dirs.length // 32
  const sheetW = cols * frameSize // 864
  const sheetH = rows * frameSize // 4608

  const baseDir = path.resolve(process.cwd(), 'public/assets/characters/pixel-quest-15')
  const sheetsDir = path.join(baseDir, 'sheets')
  const portraitsDir = path.join(baseDir, 'portraits')

  const heroes = Object.values(JOB_CLASS_META)
  for (const hero of heroes) {
    const sheetRgba = new Uint8Array(sheetW * sheetH * 4)
    HERO_ANIMATION_DEFS.forEach((anim, animIdx) => {
      dirs.forEach((dir, dirIdx) => {
        const row = animIdx * dirs.length + dirIdx
        for (let f = 0; f < anim.frames; f++) {
          const cell = new Uint8Array(frameSize * frameSize * 4)
          drawHeroPixelFrameToRgba(cell, frameSize, frameSize, 0, 0, 2, {
            jobId: hero.id,
            dir,
            action: anim.name as SpriteAction,
            frame: f,
          })
          blitRegion(sheetRgba, sheetW, f * frameSize, row * frameSize, cell, frameSize, frameSize)
        }
      })
    })
    writePngFile(path.join(sheetsDir, `${hero.slug}-sheet.png`), sheetW, sheetH, sheetRgba)

    const portRgba = new Uint8Array(frameSize * frameSize * 4)
    drawHeroPixelFrameToRgba(portRgba, frameSize, frameSize, -36, -24, 3, {
      jobId: hero.id,
      dir: 'down',
      action: 'idle',
      frame: 0,
    })
    writePngFile(path.join(portraitsDir, `${hero.slug}-portrait.png`), frameSize, frameSize, portRgba)
  }

  const manifest = {
    title: 'Pixel Quest — 15 Class Sprite Sheet & Runtime Registry',
    version: 2,
    selectorRoute: '/class-selector',
    spriteSheetsRoute: '/sprite-sheets',
    rendering: 'Bundled PNG Sprite Sheets + SpriteModelCanvas + JOB_MODEL_SPECS',
    sheetFormat: {
      frameWidth: frameSize,
      frameHeight: frameSize,
      cols,
      rows,
      directions: ['down', 'up', 'left', 'right'],
      animations: HERO_ANIMATION_DEFS.map((a) => ({ name: a.name, frames: a.frames, fps: a.fps })),
    },
    classes: heroes.map((hero, idx) => ({
      order: idx + 1,
      name: hero.primaryName,
      id: hero.id,
      slug: hero.slug,
      thai: hero.thaiRoleLabel,
      bespokeHeroPixelArt: BESPOKE_HERO_IDS.has(hero.id),
      modelSpecPresent: true,
      sourceSpriteSheetCommitted: true,
      sheetPath: `/assets/characters/pixel-quest-15/sheets/${hero.slug}-sheet.png`,
      portraitPath: `/assets/characters/pixel-quest-15/portraits/${hero.slug}-portrait.png`,
      ...(hero.id === 'novice'
        ? {
            hdSheetPath: WAYFARER_HD_SHEET_SPEC.sheetPath,
            hdPortraitPath: WAYFARER_HD_SHEET_SPEC.portraitPath,
          }
        : {}),
    })),
  }
  fs.writeFileSync(path.join(baseDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  return heroes.length
}

function main(): void {
  const petCount = generatePetAssets()
  generateWayfarerHdAssets()
  const heroCount = generateAll15HeroSheetsAndManifest()
  console.log(`Generated ${petCount} pet sheets/portraits, Wayfarer HD sheet/portrait, and ${heroCount} hero class sheets/portraits.`)
}

main()
