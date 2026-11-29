'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowLeft, RotateCw } from 'lucide-react'
import { CharacterStatus } from '@/components/game/character-status'
import { SpriteModelCanvas, type PreviewAction } from '@/components/game/sprite-model-canvas'
import { calculateClassBaseStats } from '@/components/game/character-class-selector'
import { MODEL_DIRS, type ModelDir } from '@/lib/game/models-2d'

const PIXEL_QUEST_CLASSES = [
  { id: 'novice', name: 'Wayfarer', thai: 'ผู้เดินทาง', color: '#dc2626' },
  { id: 'swordsman', name: 'Vanguard', thai: 'นักรบแนวหน้า', color: '#3b82f6' },
  { id: 'mage', name: 'Arcanist', thai: 'นักเวท', color: '#9333ea' },
  { id: 'archer', name: 'Windstalker', thai: 'นักล่าสายลม', color: '#16a34a' },
  { id: 'cleric', name: 'Luminary', thai: 'นักบวชแสง', color: '#eab308' },
  { id: 'merchant', name: 'Goldweaver', thai: 'พ่อค้า', color: '#d97706' },
  { id: 'thief', name: 'Nightveil', thai: 'นักลอบเร้น', color: '#7c3aed' },
  { id: 'kensei', name: 'Shinkage', thai: 'เคนเซย์', color: '#dc2626' },
  { id: 'iron_fist', name: 'Titanfist', thai: 'หมัดเหล็ก', color: '#ea580c' },
  { id: 'wicked_necromancer', name: 'Grimcaller', thai: 'เนโครแมนเซอร์', color: '#6d28d9' },
  { id: 'the_king', name: 'High Sovereign', thai: 'ราชัน', color: '#ca8a04' },
  { id: 'sinister', name: 'Dreadfang', thai: 'นักฆ่าเงา', color: '#be123c' },
  { id: 'templar', name: 'Aegis Knight', thai: 'อัศวินพิทักษ์', color: '#2563eb' },
  { id: 'nekobaku', name: 'Pawchemist', thai: 'นักปรุงยา', color: '#16a34a' },
  { id: 'mamushi', name: 'Venomblade', thai: 'นักดาบพิษ', color: '#65a30d' },
] as const

export default function ClassSelectorPage() {
  const [selectedClass, setSelectedClass] = useState<string>('novice')
  const [level, setLevel] = useState(1)
  const [action, setAction] = useState<PreviewAction>('auto')
  const [direction, setDirection] = useState<ModelDir>('down')
  const role = useMemo(
    () => PIXEL_QUEST_CLASSES.find((item) => item.id === selectedClass) ?? PIXEL_QUEST_CLASSES[0],
    [selectedClass],
  )
  const stats = calculateClassBaseStats(selectedClass, level)

  return (
    <main className="min-h-dvh w-full overflow-y-auto bg-background p-3 text-foreground md:p-5">
      <div className="mx-auto max-w-6xl">
        <header className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black text-primary">PIXEL QUEST — 15 CLASSES</h1>
            <p className="text-xs text-muted-foreground">เลือกอาชีพเพื่อดูโมเดล 2D, ทิศทาง และแอนิเมชันจากระบบตัวละครเดิม</p>
          </div>
          <Link href="/" className="pixel-btn flex shrink-0 items-center gap-1.5 bg-secondary px-3 py-2 text-xs">
            <ArrowLeft className="size-3.5" aria-hidden /> กลับหน้าเกม
          </Link>
        </header>

        <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
          {PIXEL_QUEST_CLASSES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedClass(item.id)}
              aria-pressed={selectedClass === item.id}
              className={`pixel-btn flex min-w-0 flex-col items-center border-2 p-2 transition-all ${selectedClass === item.id ? 'border-primary bg-primary/15 ring-2 ring-primary/40' : 'border-border bg-card hover:border-primary/60'}`}
            >
              <span className="mb-1 text-[10px] font-bold text-muted-foreground">{String(index + 1).padStart(2, '0')}</span>
              <SpriteModelCanvas mode="job" id={item.id} action="idle" dir="down" size={76} label={item.name} />
              <span className="mt-1 text-center text-xs font-black" style={{ color: item.color }}>{item.name}</span>
              <span className="text-[10px] text-muted-foreground">{item.thai}</span>
            </button>
          ))}
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="pixel-panel p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
              <div>
                <h2 className="font-black text-primary">{role.name}</h2>
                <p className="text-xs text-muted-foreground">{role.thai} · Lv.{level}</p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button type="button" className="pixel-btn bg-secondary px-2 py-1" onClick={() => setLevel((v) => Math.max(1, v - 5))}>-5</button>
                <span className="min-w-12 text-center font-bold tabular-nums">Lv.{level}</span>
                <button type="button" className="pixel-btn bg-secondary px-2 py-1" onClick={() => setLevel((v) => Math.min(99, v + 5))}>+5</button>
              </div>
            </div>
            <div className="mt-3 flex flex-col items-center gap-3 rounded border border-border bg-[#0b1024] p-3 sm:flex-row">
              <div className="grid size-40 shrink-0 place-items-center">
                <SpriteModelCanvas mode="job" id={selectedClass} action={action} dir={direction} size={144} label={`โมเดล ${role.name}`} />
              </div>
              <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {(['auto', 'idle', 'walk', 'attack'] as PreviewAction[]).map((value) => (
                  <button key={value} type="button" onClick={() => setAction(value)} aria-pressed={action === value} className={`pixel-btn px-2 py-1 text-[11px] ${action === value ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>{value === 'auto' ? 'วนอัตโนมัติ' : value.toUpperCase()}</button>
                ))}
                <button type="button" onClick={() => setDirection(MODEL_DIRS[(MODEL_DIRS.indexOf(direction) + 1) % MODEL_DIRS.length])} className="pixel-btn flex items-center gap-1 bg-secondary px-2 py-1 text-[11px]">
                  <RotateCw className="size-3" aria-hidden /> {({ down: 'หน้า', right: 'ขวา', up: 'หลัง', left: 'ซ้าย' } as const)[direction]}
                </button>
              </div>
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">พรีวิวใช้ระบบ SpriteModelCanvas และ Job Model ของโปรเจกต์เดิม โดยไม่เขียนทับระบบแอนิเมชันหรืออุปกรณ์สวมใส่</p>
          </div>
          <CharacterStatus
            key={`${selectedClass}-${level}`}
            initialState={{
              name: 'นักผจญภัย Pixel Quest',
              jobName: `${role.name} (${role.thai})`,
              level,
              hp: stats.maxHp,
              maxHp: stats.maxHp,
              mp: stats.maxMp,
              maxMp: stats.maxMp,
              exp: 420,
              maxExp: 1000,
            }}
          />
        </section>
      </div>
    </main>
  )
}
