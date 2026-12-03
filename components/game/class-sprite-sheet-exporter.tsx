'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, Check, LoaderCircle, PackageOpen, Sparkles } from 'lucide-react'
import { JOB_CLASS_META, JOBS, type JobId } from '@/lib/game/data'
import { getJobModelSpec } from '@/lib/game/models-2d'
import { jobHumanColors, type Dir, type SpriteAction } from '@/lib/game/sprites'
import { PIXEL_HERO_CANVAS_SIZE, renderPixelHeroCanvas } from '@/lib/game/pixel-hero-renderer'

const HEROES = Object.values(JOB_CLASS_META)
const DIRECTIONS: Dir[] = ['down', 'up', 'left', 'right']
const ANIMATIONS: Array<{ name: SpriteAction; label: string; fallback: number }> = [
  { name: 'idle', label: 'Idle', fallback: 4 },
  { name: 'walk', label: 'Walk', fallback: 6 },
  { name: 'run', label: 'Run', fallback: 6 },
  { name: 'attack', label: 'Attack', fallback: 5 },
  { name: 'skill', label: 'Skill', fallback: 6 },
  { name: 'hit', label: 'Hit', fallback: 3 },
  { name: 'death', label: 'Death', fallback: 5 },
  { name: 'victory', label: 'Victory', fallback: 5 },
]
const DIRECTION_LABELS: Record<Dir, string> = { down: 'Front', up: 'Back', left: 'Left', right: 'Right' }
const FRAME_SIZE = PIXEL_HERO_CANVAS_SIZE
const SHEET_COLUMNS = Math.max(...ANIMATIONS.map((animation) => animation.fallback))

type ZipEntry = { name: string; data: Uint8Array }

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function createZip(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const name = encoder.encode(entry.name)
    const checksum = crc32(entry.data)
    const localHeader = new Uint8Array(30 + name.length)
    const localView = new DataView(localHeader.buffer)
    localView.setUint32(0, 0x04034b50, true)
    localView.setUint16(4, 20, true)
    localView.setUint16(6, 0x0800, true)
    localView.setUint16(8, 0, true)
    localView.setUint32(14, checksum, true)
    localView.setUint32(18, entry.data.length, true)
    localView.setUint32(22, entry.data.length, true)
    localView.setUint16(26, name.length, true)
    localHeader.set(name, 30)
    localParts.push(localHeader, entry.data)

    const centralHeader = new Uint8Array(46 + name.length)
    const centralView = new DataView(centralHeader.buffer)
    centralView.setUint32(0, 0x02014b50, true)
    centralView.setUint16(4, 20, true)
    centralView.setUint16(6, 20, true)
    centralView.setUint16(8, 0x0800, true)
    centralView.setUint16(10, 0, true)
    centralView.setUint32(16, checksum, true)
    centralView.setUint32(20, entry.data.length, true)
    centralView.setUint32(24, entry.data.length, true)
    centralView.setUint16(28, name.length, true)
    centralView.setUint32(42, offset, true)
    centralHeader.set(name, 46)
    centralParts.push(centralHeader)
    offset += localHeader.length + entry.data.length
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0)
  const end = new Uint8Array(22)
  const endView = new DataView(end.buffer)
  endView.setUint32(0, 0x06054b50, true)
  endView.setUint16(8, entries.length, true)
  endView.setUint16(10, entries.length, true)
  endView.setUint32(12, centralSize, true)
  endView.setUint32(16, offset, true)
  return new Blob([...localParts, ...centralParts, end], { type: 'application/zip' })
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png')
  })
}

function sheetCanvas(jobId: JobId): HTMLCanvasElement {
  const model = getJobModelSpec(jobId)
  const canvas = document.createElement('canvas')
  const rows = ANIMATIONS.length * DIRECTIONS.length
  canvas.width = SHEET_COLUMNS * FRAME_SIZE
  canvas.height = rows * FRAME_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is unavailable in this browser')
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, canvas.width, canvas.height)

  const job = JOBS[jobId]
  const colors = jobHumanColors(jobId, job.colors, false)
  ANIMATIONS.forEach((animation, animationIndex) => {
    const count = (model.animationFrames as Record<string, number | undefined>)[animation.name] ?? animation.fallback
    DIRECTIONS.forEach((direction, directionIndex) => {
      const row = animationIndex * DIRECTIONS.length + directionIndex
      for (let frame = 0; frame < count; frame++) {
        const rendered = renderPixelHeroCanvas({
          colors,
          dir: direction,
          frame,
          weapon: model.weapon,
          weaponColor: job.colors.accent,
          actionOverride: animation.name,
          timeSec: frame / 8,
        })
        context.drawImage(rendered, frame * FRAME_SIZE, row * FRAME_SIZE)
      }
    })
  })
  return canvas
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ClassSpriteSheetExporter() {
  const [selectedId, setSelectedId] = useState<JobId>('novice')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')
  const previewRef = useRef<HTMLCanvasElement>(null)
  const selected = useMemo(() => HEROES.find((hero) => hero.id === selectedId) ?? HEROES[0], [selectedId])

  useEffect(() => {
    const target = previewRef.current
    if (!target) return
    const preview = sheetCanvas(selectedId)
    const context = target.getContext('2d')
    if (!context) return
    target.width = 4 * FRAME_SIZE
    target.height = 4 * FRAME_SIZE
    context.imageSmoothingEnabled = false
    context.clearRect(0, 0, target.width, target.height)
    context.drawImage(preview, 0, 0, target.width, target.height, 0, 0, target.width, target.height)
    preview.width = 0
    preview.height = 0
  }, [selectedId])

  async function buildEntry(hero: (typeof HEROES)[number]): Promise<ZipEntry> {
    const sheet = sheetCanvas(hero.id)
    const blob = await canvasBlob(sheet)
    sheet.width = 0
    sheet.height = 0
    return { name: `${hero.slug}-sprite-sheet.png`, data: new Uint8Array(await blob.arrayBuffer()) }
  }

  async function downloadSelected() {
    setBusy(true)
    setMessage('')
    try {
      const entry = await buildEntry(selected)
      downloadBlob(new Blob([entry.data], { type: 'image/png' }), entry.name)
      setMessage(`${selected.primaryName} sprite sheet exported.`)
    } catch {
      setMessage('Export failed. Please try again in a supported browser.')
    } finally {
      setBusy(false)
    }
  }

  async function downloadAll() {
    setBusy(true)
    setMessage('')
    const entries: ZipEntry[] = []
    try {
      for (let index = 0; index < HEROES.length; index++) {
        const hero = HEROES[index]
        setProgress(`${index + 1} / ${HEROES.length} · ${hero.primaryName}`)
        entries.push(await buildEntry(hero))
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0))
      }
      const readme = new TextEncoder().encode(
        'Pixel Quest class sprite sheets\n\nEach transparent PNG is arranged as 8 animation groups x 4 direction rows.\nDirection order per animation: Front, Back, Left, Right.\nFrame size: 144 x 144 pixels.\nUnused cells at the end of shorter animations are transparent.\n'
      )
      entries.push({ name: 'README.txt', data: readme })
      downloadBlob(createZip(entries), 'pixel-quest-class-sprite-sheets.zip')
      setMessage('All 15 class sprite sheets are ready in the ZIP download.')
    } catch {
      setMessage('Export failed. Please try again in a supported browser.')
    } finally {
      setBusy(false)
      setProgress('')
    }
  }

  return (
    <main className="min-h-dvh overflow-x-hidden bg-[#100d18] text-[#f7f2ff]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(115,56,165,0.24),transparent_58%),radial-gradient(ellipse_at_0%_80%,rgba(30,91,122,0.12),transparent_40%)]" />
      <div className="relative mx-auto flex max-w-[1180px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-300/15 bg-[#1a1425]/90 p-5 shadow-[0_12px_50px_rgba(0,0,0,0.25)] sm:p-7">
          <div>
            <p className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.25em] text-violet-300"><Sparkles aria-hidden size={15} /> Pixel Quest · Sprite Workshop</p>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">อาชีพทั้ง 15 <span className="text-amber-300">ในแผ่นเดียว</span></h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-violet-100/60">สไปรต์ชีต PNG พื้นหลังโปร่งใส สร้างจากตัวละครและแอนิเมชันจริงในเกม พร้อมดาวน์โหลดแยกอาชีพหรือรวมเป็น ZIP</p>
          </div>
          <Link href="/class-selector" className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-white/75 transition hover:border-violet-300/40 hover:text-white"><ArrowLeft aria-hidden size={15} /> ดูอาชีพ</Link>
        </header>

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_350px]" aria-label="ตัวอย่างและดาวน์โหลดสไปรต์ชีต">
          <div className="rounded-2xl border border-white/10 bg-[#1a1522]/95 p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-300/75">กำลังเลือกดู</p><h2 className="mt-1 text-2xl font-black" style={{ color: JOBS[selectedId].colors.accent }}>{selected.primaryName}</h2><p className="mt-1 text-xs text-white/55">{selected.thaiRoleLabel} · {getJobModelSpec(selectedId).name}</p></div>
              <button type="button" onClick={downloadSelected} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-4 py-3 text-sm font-black text-[#201507] transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"><ArrowDownToLine aria-hidden size={17} /> ดาวน์โหลด PNG</button>
            </div>
            <div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-[linear-gradient(45deg,#211b2b_25%,transparent_25%),linear-gradient(-45deg,#211b2b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#211b2b_75%),linear-gradient(-45deg,transparent_75%,#211b2b_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0px] p-4 sm:p-6">
              <canvas ref={previewRef} aria-label={`ตัวอย่างเฟรม Idle ด้านหน้าของ ${selected.primaryName}`} className="mx-auto block h-auto w-full max-w-[576px] image-rendering-pixelated" />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[10px] font-medium text-white/45"><span>144 × 144 px / เฟรม</span><span>8 แอนิเมชัน</span><span>4 ทิศทาง</span><span>พื้นหลังโปร่งใส</span></div>
          </div>

          <aside className="flex flex-col gap-4">
            <div className="rounded-2xl border border-amber-300/20 bg-gradient-to-br from-amber-300/10 to-violet-400/5 p-5">
              <PackageOpen aria-hidden size={20} className="text-amber-200" />
              <h2 className="mt-3 text-lg font-black">รวมทุกอาชีพ</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/55">ส่งออกเป็น ZIP มี PNG แยกครบ 15 อาชีพ พร้อมไฟล์บอกลำดับเฟรมและทิศทาง</p>
              <button type="button" onClick={downloadAll} disabled={busy} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200/30 bg-amber-300/10 px-4 py-3 text-sm font-black text-amber-100 transition hover:bg-amber-300/20 disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? <LoaderCircle aria-hidden size={17} className="animate-spin" /> : <ArrowDownToLine aria-hidden size={17} />}
                {busy ? `กำลังสร้าง ${progress}` : 'ดาวน์โหลดทั้ง 15 อาชีพ'}
              </button>
              {message && <p role="status" aria-live="polite" className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-emerald-200"><Check aria-hidden size={14} className="mt-0.5 shrink-0" />{message}</p>}
              <p className="mt-3 text-[10px] leading-relaxed text-white/35">อาจใช้เวลาสักครู่ขณะวาดเฟรมทั้งหมด การสร้างทำในเบราว์เซอร์โดยตรง</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#1a1522]/95 p-4">
              <h2 className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">เลือกอาชีพ · {HEROES.length} คลาส</h2>
              <div className="grid grid-cols-2 gap-2">
                {HEROES.map((hero, index) => {
                  const active = selectedId === hero.id
                  return <button key={hero.id} type="button" onClick={() => { setSelectedId(hero.id); setMessage('') }} aria-pressed={active} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${active ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/8 bg-black/15 hover:border-white/20'}`}>
                    <span className="font-mono text-[9px] text-white/35">{String(index + 1).padStart(2, '0')}</span><span className="truncate text-[10px] font-bold" style={{ color: active ? JOBS[hero.id].colors.accent : undefined }}>{hero.primaryName}</span>
                  </button>
                })}
              </div>
            </div>
          </aside>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#1a1522]/80 p-4 sm:p-5" aria-labelledby="sheet-layout-heading">
          <h2 id="sheet-layout-heading" className="text-sm font-black">รูปแบบสไปรต์ชีต</h2>
          <p className="mt-1 text-xs leading-relaxed text-white/55">แต่ละไฟล์จัดเรียงเป็น 32 แถว: 8 แอนิเมชัน × 4 ทิศทาง แต่ละแถวมีเฟรมสูงสุด 6 ช่อง และช่องที่เหลือจะโปร่งใสตามจำนวนเฟรมจริงของอาชีพนั้น</p>
          <div className="mt-3 flex flex-wrap gap-2">{ANIMATIONS.map((animation, index) => <span key={animation.name} className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-white/60"><span className="mr-1 font-mono text-violet-300/70">{String(index + 1).padStart(2, '0')}</span>{animation.label}</span>)}</div>
          <p className="mt-3 text-[10px] text-white/35">ลำดับทิศทางในแต่ละกลุ่ม: {DIRECTIONS.map((direction) => DIRECTION_LABELS[direction]).join(' · ')}</p>
        </section>
      </div>
    </main>
  )
}
