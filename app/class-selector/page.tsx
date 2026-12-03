'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, Play, RotateCw, Sparkles } from 'lucide-react'
import { CharacterStatus } from '@/components/game/character-status'
import { SkillVfxPreview } from '@/components/game/skill-vfx-preview'
import { SpriteModelCanvas, type PreviewAction } from '@/components/game/sprite-model-canvas'
import { calculateClassBaseStats } from '@/components/game/character-class-selector'
import { JOBS } from '@/lib/game/data'
import { MODEL_DIRS, type ModelDir } from '@/lib/game/models-2d'
import { getBasicAttackVfxSpec, getSkillVfxSpec } from '@/lib/game/vfx-specs'

const PIXEL_QUEST_CLASSES = [
  { id: 'novice', name: 'Wayfarer', image: 'wayfarer', thai: 'ผู้ฝึกหัด', color: '#fb7185', role: 'นักผจญภัยมือใหม่' },
  { id: 'swordsman', name: 'Vanguard', image: 'vanguard', thai: 'นักดาบ', color: '#60a5fa', role: 'นักรบแนวหน้า' },
  { id: 'mage', name: 'Arcanist', image: 'arcanist', thai: 'นักเวท', color: '#c084fc', role: 'จอมเวทอาร์เคน' },
  { id: 'archer', name: 'Windstalker', image: 'windstalker', thai: 'นักธนู', color: '#4ade80', role: 'นักแม่นธนูแห่งสายลม' },
  { id: 'cleric', name: 'Luminary', image: 'luminary', thai: 'นักบวช', color: '#facc15', role: 'นักบวชแห่งแสง' },
  { id: 'merchant', name: 'Goldweaver', image: 'goldweaver', thai: 'พ่อค้า', color: '#fbbf24', role: 'พ่อค้าผู้มั่งคั่ง' },
  { id: 'thief', name: 'Nightveil', image: 'nightveil', thai: 'โจร', color: '#c084fc', role: 'นักรบเงาว่องไว' },
  { id: 'kensei', name: 'Shinkage', image: 'shinkage', thai: 'ปรมาจารย์ดาบเงา', color: '#fb7185', role: 'ปรมาจารย์ดาบ' },
  { id: 'iron_fist', name: 'Titanfist', image: 'titanfist', thai: 'จอมหมัดทลายปฐพี', color: '#fb923c', role: 'นักสู้หมัดเหล็ก' },
  { id: 'wicked_necromancer', name: 'Grimcaller', image: 'grimcaller', thai: 'จอมเวทคำสาปอเวจี', color: '#a78bfa', role: 'จอมเวทอเวจี' },
  { id: 'the_king', name: 'High Sovereign', image: 'high-sovereign', thai: 'จอมราชันย์แห่งความมั่งคั่ง', color: '#fbbf24', role: 'ราชันผู้ทรงอำนาจ' },
  { id: 'sinister', name: 'Dreadfang', image: 'dreadfang', thai: 'เพชฌฆาตเงาโลหิต', color: '#f43f5e', role: 'เพชฌฆาตเงา' },
  { id: 'templar', name: 'Aegis Knight', image: 'aegis-knight', thai: 'อัศวินโล่ศักดิ์สิทธิ์', color: '#60a5fa', role: 'อัศวินผู้พิทักษ์' },
  { id: 'nekobaku', name: 'Pawchemist', image: 'pawchemist', thai: 'นักเล่นแร่ระเบิดหูแมว', color: '#86efac', role: 'นักปรุงยาและนักเล่นแร่แปรธาตุ' },
  { id: 'mamushi', name: 'Venomblade', image: 'venomblade', thai: 'นินจาเขี้ยวพิษ', color: '#a3e635', role: 'นินจาดาบพิษ' },
] as const

const DIRECTIONS: Record<ModelDir, string> = { down: 'ด้านหน้า', right: 'ด้านขวา', up: 'ด้านหลัง', left: 'ด้านซ้าย' }

export default function ClassSelectorPage() {
  const [selectedClass, setSelectedClass] = useState<string>('novice')
  const [level, setLevel] = useState(1)
  const [action, setAction] = useState<PreviewAction>('auto')
  const [direction, setDirection] = useState<ModelDir>('down')
  const [artStyle, setArtStyle] = useState<'pixel' | 'concept'>('pixel')
  const [spotlightView, setSpotlightView] = useState<'art' | 'animation' | 'vfx'>('art')
  const [selectedSkillId, setSelectedSkillId] = useState<string>('basic')
  const [vfxNonce, setVfxNonce] = useState(0)
  const role = useMemo(
    () => PIXEL_QUEST_CLASSES.find((item) => item.id === selectedClass) ?? PIXEL_QUEST_CLASSES[0],
    [selectedClass],
  )
  const stats = calculateClassBaseStats(selectedClass, level)
  const job = JOBS[selectedClass]
  const jobSkills = useMemo(() => job?.skills ?? [], [job])
  const activeSkill = useMemo(() => {
    if (selectedSkillId === 'basic') return null
    return jobSkills.find((skill) => skill.id === selectedSkillId) ?? jobSkills[0] ?? null
  }, [jobSkills, selectedSkillId])
  const activeVfxSpec = useMemo(() => {
    if (!activeSkill) return getBasicAttackVfxSpec(selectedClass)
    return getSkillVfxSpec(activeSkill.id, role.color, activeSkill.kind, job?.weaponTypes[0])
  }, [activeSkill, job, role.color, selectedClass])

  const handleSelectClass = (classId: string) => {
    setSelectedClass(classId)
    setSelectedSkillId('basic')
    setVfxNonce((v) => v + 1)
  }

  return (
    <main className="min-h-dvh overflow-x-hidden bg-[#100d18] text-[#f7f2ff]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(115,56,165,0.24),transparent_58%),radial-gradient(ellipse_at_0%_80%,rgba(30,91,122,0.12),transparent_40%)]" />
      <div className="relative mx-auto max-w-[1440px] px-3 py-5 sm:px-6 lg:px-8">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-300/15 bg-[#1a1425]/90 px-4 py-4 shadow-[0_12px_50px_rgba(0,0,0,0.25)] sm:px-6">
          <div>
            <p className="mb-1 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.28em] text-violet-300"><Sparkles className="size-3.5" aria-hidden /> Pixel Quest · Hero Codex</p>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">เลือกเส้นทาง<span className="text-amber-300">แห่งตำนาน</span></h1>
            <p className="mt-1 text-xs text-violet-100/55 sm:text-sm">15 อาชีพ · ภาพ Pixel art, โมเดล 2D เคลื่อนไหว และเอฟเฟคสกิล 2D ทันสมัย</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/models" className="inline-flex items-center gap-2 rounded-lg border border-violet-300/30 bg-violet-400/15 px-3 py-2 text-xs font-bold text-violet-100 transition hover:border-violet-300/60 hover:bg-violet-400/25">
              <Sparkles className="size-3.5" aria-hidden /> คลังโมเดล 2D &amp; ทดสอบเดิน
            </Link>
            <Link href="/sprite-sheets" className="inline-flex items-center gap-2 rounded-lg border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-xs font-bold text-amber-100 transition hover:border-amber-300/50 hover:bg-amber-300/15">
              <ArrowDownToLine className="size-3.5" aria-hidden /> ดาวน์โหลดสไปรต์ชีต
            </Link>
            <Link href="/" className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-white/75 transition hover:border-violet-300/40 hover:text-white">
              <ArrowLeft className="size-3.5" aria-hidden /> กลับหน้าเกม
            </Link>
          </div>
        </header>

        <section aria-label="เลือกอาชีพตัวละคร">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-violet-200/70">Hero gallery · 15 classes</p>
              <p className="mt-1 text-xs text-white/45">สลับดูงานพิกเซลอาร์ตกับภาพคอนเซปต์ต้นฉบับได้</p>
            </div>
            <div className="inline-flex rounded-lg border border-white/10 bg-[#17121e] p-1" role="group" aria-label="รูปแบบภาพตัวละคร">
              <button type="button" aria-pressed={artStyle === 'pixel'} onClick={() => setArtStyle('pixel')} className={`rounded-md px-3 py-1.5 text-[10px] font-black transition ${artStyle === 'pixel' ? 'bg-amber-300 text-[#211506]' : 'text-white/55 hover:text-white'}`}>Pixel art</button>
              <button type="button" aria-pressed={artStyle === 'concept'} onClick={() => setArtStyle('concept')} className={`rounded-md px-3 py-1.5 text-[10px] font-black transition ${artStyle === 'concept' ? 'bg-violet-300 text-[#211506]' : 'text-white/55 hover:text-white'}`}>Concept art</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {PIXEL_QUEST_CLASSES.map((item, index) => {
              const selected = selectedClass === item.id
              return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectClass(item.id)}
                aria-pressed={selected}
                className={`group relative isolate min-w-0 overflow-hidden rounded-xl border text-left transition duration-200 hover:-translate-y-1 hover:shadow-[0_12px_34px_rgba(0,0,0,0.38)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${selected ? 'border-amber-300/90 shadow-[0_0_24px_rgba(251,191,36,0.2)]' : 'border-white/10 hover:border-white/30'}`}
              >
                <div className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_48%,rgba(119,83,156,0.2),transparent_70%),linear-gradient(145deg,#292130,#17121e)]">
                  {artStyle === 'pixel' ? (
                    <SpriteModelCanvas
                      mode="job"
                      id={item.id}
                      action={selected ? action : 'idle'}
                      dir={selected ? direction : 'down'}
                      size={140}
                      label={`${item.name} — โมเดล 2D ปัจจุบัน`}
                    />
                  ) : (
                    <img src={`/characters/${item.image}.png`} alt={`${item.name} — ${item.role}`} loading={index > 4 ? 'lazy' : 'eager'} className="h-full w-full object-contain object-center p-1 transition duration-500 group-hover:scale-[1.04]" />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120d19]/95 via-transparent to-transparent" />
                  <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-black/45 px-2 py-1 font-mono text-[10px] font-bold text-white/80 backdrop-blur">{String(index + 1).padStart(2, '0')}</span>
                  {selected && <span className="absolute right-2.5 top-2.5 rounded-md bg-amber-300 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[#211506]">Selected</span>}
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
                    <div className="min-w-0"><p className="truncate text-sm font-black leading-tight text-white drop-shadow sm:text-base">{item.name}</p><p className="mt-1 truncate text-[10px] text-white/65">{item.thai}</p></div>
                    <span className="mb-0.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color, boxShadow: `0 0 12px ${item.color}` }} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 bg-[#1c1725] px-3 py-2.5">
                  <span className="truncate text-[10px] text-white/50">{item.role}</span>
                  <span className="shrink-0 font-mono text-[9px] text-white/35">{job && item.id === selectedClass ? `T${job.tier}` : `#${String(index + 1).padStart(2, '0')}`}</span>
                </div>
              </button>
            )
          })}
          </div>
        </section>

        <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.8fr)]">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#1a1522]/95 shadow-[0_16px_48px_rgba(0,0,0,0.25)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-300/75">Class spotlight</p><h2 className="mt-0.5 text-lg font-black" style={{ color: role.color }}>{role.name} <span className="text-sm font-medium text-white/60">· {role.thai}</span></h2></div>
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/20 p-1 text-xs">
                <button type="button" aria-label="ลดเลเวล 5" className="rounded px-2 py-1 text-white/70 hover:bg-white/10" onClick={() => setLevel((v) => Math.max(1, v - 5))}>−5</button>
                <span className="min-w-14 text-center font-mono font-bold text-amber-200">Lv.{level}</span>
                <button type="button" aria-label="เพิ่มเลเวล 5" className="rounded px-2 py-1 text-white/70 hover:bg-white/10" onClick={() => setLevel((v) => Math.min(99, v + 5))}>+5</button>
              </div>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-[minmax(220px,0.85fr)_minmax(0,1fr)] sm:p-5">
              <div className="relative flex min-h-[280px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(ellipse_at_50%_60%,rgba(131,84,177,0.18),transparent_68%),linear-gradient(145deg,#211a2b,#13111a)]">
                <div className="absolute inset-x-8 bottom-8 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                {spotlightView === 'art' ? (
                  artStyle === 'concept' ? (
                    <img
                      src={`/characters/${role.image}.png`}
                      alt={`ภาพคอนเซปต์อาร์ตเต็มตัวของ ${role.name}`}
                      className="relative z-10 h-[260px] max-w-full object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.35)]"
                    />
                  ) : (
                    <SpriteModelCanvas mode="job" id={selectedClass} action="idle" dir={direction} size={220} label={`โมเดล 2D ปัจจุบันของ ${role.name} (${DIRECTIONS[direction]})`} />
                  )
                ) : spotlightView === 'animation' ? (
                  <SpriteModelCanvas mode="job" id={selectedClass} action={action} dir={direction} size={220} label={`${role.name} ${DIRECTIONS[direction]} sprite`} />
                ) : (
                  <div className="relative z-10 flex w-full flex-col items-center gap-2 px-3 py-4">
                    <SkillVfxPreview
                      jobId={selectedClass}
                      skillId={activeSkill ? activeSkill.id : null}
                      rebirthCount={1}
                      playNonce={vfxNonce}
                      width={340}
                      height={196}
                      className="w-full max-w-[340px] rounded-lg border border-white/10 bg-[#090710]/90"
                      label={`ตัวอย่างเอฟเฟค ${role.name} - ${activeSkill ? activeSkill.name : 'Basic Attack'}`}
                    />
                    <p className="text-center text-[11px] font-medium text-white/70">{activeVfxSpec.effectLabel}</p>
                  </div>
                )}
                <span className="absolute bottom-2 left-3 font-mono text-[9px] uppercase tracking-widest text-white/35">
                  {spotlightView === 'art' ? (artStyle === 'concept' ? 'Concept art' : 'Active pixel model') : spotlightView === 'animation' ? 'Animated pixel model' : 'Modern 2D combat VFX'}
                </span>
              </div>
              <div className="flex flex-col justify-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{role.role}</p>
                <p className="mt-2 text-sm leading-relaxed text-white/75">{job?.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="รูปแบบภาพตัวละครที่เลือก">
                  <button type="button" onClick={() => setSpotlightView('art')} aria-pressed={spotlightView === 'art'} className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${spotlightView === 'art' ? 'border-amber-300/50 bg-amber-300/15 text-amber-100' : 'border-white/10 bg-white/5 text-white/55 hover:text-white'}`}>Pixel model</button>
                  <button type="button" onClick={() => setSpotlightView('animation')} aria-pressed={spotlightView === 'animation'} className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${spotlightView === 'animation' ? 'border-violet-300/50 bg-violet-400/20 text-violet-100' : 'border-white/10 bg-white/5 text-white/55 hover:text-white'}`}>Animation</button>
                  <button type="button" onClick={() => { setSpotlightView('vfx'); setVfxNonce((v) => v + 1) }} aria-pressed={spotlightView === 'vfx'} className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${spotlightView === 'vfx' ? 'border-cyan-300/50 bg-cyan-400/20 text-cyan-100' : 'border-white/10 bg-white/5 text-white/55 hover:text-white'}`}>Skill VFX 2D</button>
                </div>
                {spotlightView === 'animation' && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(['auto', 'idle', 'walk', 'attack'] as PreviewAction[]).map((value) => <button key={value} type="button" onClick={() => setAction(value)} aria-pressed={action === value} className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${action === value ? 'border-violet-300/50 bg-violet-400/20 text-violet-100' : 'border-white/10 bg-white/5 text-white/55 hover:text-white'}`}>{value === 'auto' ? 'วนแอนิเมชัน' : value.toUpperCase()}</button>)}
                    <button type="button" aria-label={`เปลี่ยนทิศทาง ปัจจุบัน ${DIRECTIONS[direction]}`} onClick={() => setDirection(MODEL_DIRS[(MODEL_DIRS.indexOf(direction) + 1) % MODEL_DIRS.length])} className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-white/65 hover:text-white"><RotateCw className="size-3" aria-hidden />{DIRECTIONS[direction]}</button>
                  </div>
                )}
                {spotlightView === 'vfx' && (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="เลือกสกิลแสดงเอฟเฟค">
                      <button
                        type="button"
                        onClick={() => { setSelectedSkillId('basic'); setVfxNonce((v) => v + 1) }}
                        aria-pressed={selectedSkillId === 'basic'}
                        className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${selectedSkillId === 'basic' ? 'border-cyan-300/50 bg-cyan-400/20 text-cyan-100' : 'border-white/10 bg-white/5 text-white/60 hover:text-white'}`}
                      >
                        ตีธรรมดา
                      </button>
                      {jobSkills.map((skill) => {
                        const active = activeSkill?.id === skill.id
                        return (
                          <button
                            key={skill.id}
                            type="button"
                            onClick={() => { setSelectedSkillId(skill.id); setVfxNonce((v) => v + 1) }}
                            aria-pressed={active}
                            className={`rounded-md border px-2.5 py-1.5 text-[10px] font-bold transition ${active ? 'border-cyan-300/50 bg-cyan-400/20 text-cyan-100' : 'border-white/10 bg-white/5 text-white/60 hover:text-white'}`}
                          >
                            {skill.name}
                          </button>
                        )
                      })}
                      <button
                        type="button"
                        onClick={() => setVfxNonce((v) => v + 1)}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-300/35 bg-amber-400/15 px-2.5 py-1.5 text-[10px] font-bold text-amber-100 hover:bg-amber-400/25"
                      >
                        <Play className="size-3" aria-hidden /> เล่นซ้ำ
                      </button>
                    </div>
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {[['HP', stats.maxHp, '#fb7185'], ['MP', stats.maxMp, '#60a5fa'], ['ATK', stats.atk, '#fbbf24'], ['DEF', stats.def, '#4ade80']].map(([label, value, color]) => <div key={label} className="rounded-lg border border-white/8 bg-black/20 px-3 py-2"><p className="text-[9px] font-bold tracking-widest" style={{ color: String(color) }}>{label}</p><p className="mt-0.5 font-mono text-sm font-black tabular-nums">{value}</p></div>)}
                </div>
              </div>
            </div>
          </div>
          <CharacterStatus key={`${selectedClass}-${level}`} initialState={{ name: 'นักผจญภัย Pixel Quest', jobName: `${role.name} (${role.thai})`, level, hp: stats.maxHp, maxHp: stats.maxHp, mp: stats.maxMp, maxMp: stats.maxMp, exp: 420, maxExp: 1000 }} />
        </section>
        <footer className="mt-4 text-center text-[10px] text-white/30">ข้อมูลอาชีพและค่าสถานะอ้างอิงจากระบบตัวละครในโปรเจกต์ · เลือกคลาสเพื่อดูรายละเอียดและแอนิเมชัน</footer>
      </div>
    </main>
  )
}
