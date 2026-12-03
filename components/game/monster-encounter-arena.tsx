'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  Coins,
  Droplets,
  Flame,
  Hammer,
  Heart,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { auth } from '@/lib/firebase/client'
import { listUserCharacters } from '@/lib/firebase/characters'
import { pollPublicWorldEvents } from '@/lib/firebase/gm-events'
import { AccountPanel } from './account-panel'
import { ItemIcon } from './item-icon'
import { ITEMS, JOBS, MAX_LEVEL, MAX_PLUS, enhanceCost, enhanceRate, expToNext, normalizeJobId, type SkillDef } from '@/lib/game/data'
import { getSkillIconPath, getSkillVfxSpec } from '@/lib/game/vfx-specs'
import {
  SAVE_KEY,
  applyFestivalOverrideUpdate,
  applyServerRatesUpdate,
  getActiveCharacterSlot,
  getActiveFestivalOverride,
  getActiveServerRates,
  getStats,
  setActiveCharacterSlot,
  setGameAccountIdentity,
  type SaveData,
} from '@/lib/game/engine'
import { sanitizeExtV2 } from '@/lib/game/extended-systems'
import { computeFestivalMultipliers, recordFestivalProgressInState } from '@/lib/game/festival-events'
import { recordDailyMissionProgress } from '@/lib/game/daily-missions'
import {
  calculateEnemyAttack,
  calculatePlayerAttack,
  createDefaultEncounterSave,
  encounterSaveStorageKey,
  enhanceEquippedWeapon,
  equipWeaponFromInventory,
  getWeaponUpgradeBreakdown,
  persistEncounterSave,
  recoverFromDefeat,
  rollEncounterForLevel,
  settleEncounterVictory,
  useRecoveryPotion,
  type CombatDamageBreakdown,
  type EncounterEnemy,
  type EncounterRarity,
  type EncounterVictoryResult,
} from '@/lib/game/encounter'
import {
  triggerAttackSound,
  triggerCritSound,
  triggerDefeatSound,
  triggerEnhanceSound,
  triggerHitSound,
  triggerLevelUpSound,
  triggerPetAttackSound,
  triggerSkillSound,
  triggerVictorySound,
} from '@/lib/game/combat-audio'
import { getActivePetBonuses } from '@/lib/game/systems'
import { formatNum } from './format'
import { EncounterStageCanvas, type StagePopup } from './encounter-stage-canvas'
import {
  createFloatingPopup,
  pruneExpiredPopups,
  type FloatingPopupKind,
} from '@/lib/game/floating-damage'
import { evaluateAttackShake, type ScreenShakeEvent } from '@/lib/game/screen-shake'
import { pickNewerSave } from '@/lib/game/save-sync'
import {
  ELEMENT_META,
  STATUS_META,
  evaluateGuardAction,
  getMonsterElement,
  rollStatusInfliction,
  type StatusEffectType,
} from '@/lib/game/rpg-systems'
import { syncBgmContext } from '@/lib/game/bgm'
import { isSfxMuted, setSfxMuted, subscribeSfx } from '@/lib/game/sfx'
import { BgmQuickControl } from './bgm-quick-control'

type ArenaPhase = 'LOADING' | 'READY' | 'FIGHTING' | 'VICTORY' | 'DEFEAT'

interface CombatLogEntry {
  id: number
  text: string
  tone: 'hero' | 'crit' | 'enemy' | 'loot' | 'system'
}

const RARITY_LABELS: Record<EncounterRarity, { title: string; className: string }> = {
  normal: { title: 'มอนสเตอร์ทั่วไป', className: 'text-foreground/85' },
  elite: { title: 'มอนสเตอร์ระดับอีลีท', className: 'text-[#c77dff]' },
  boss: { title: 'บอสซุ่มโจมตี', className: 'text-[#ff7b7f]' },
}

const BIOME_LABELS: Record<EncounterEnemy['biome'], string> = {
  meadow: 'ทุ่งหญ้าเริ่มต้น',
  forest: 'ป่าทึบ',
  cave: 'ถ้ำผลึก',
  volcano: 'ภูเขาไฟอเวจี',
}

function MeterBar({
  label,
  value,
  max,
  colorClass,
  textClassName,
}: {
  label: string
  value: number
  max: number
  colorClass: string
  textClassName: string
}) {
  const safeMax = Math.max(1, max)
  const clamped = Math.max(0, Math.min(safeMax, value))
  const pct = Math.round((clamped / safeMax) * 100)
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className={`font-semibold ${textClassName}`}>{label}</span>
        <span className="tabular-nums text-foreground/90">
          {formatNum(clamped)} / {formatNum(safeMax)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={clamped}
        className="h-2.5 w-full overflow-hidden border border-[#0e0f1a] bg-muted/80"
      >
        <div className={`h-full transition-[width] duration-150 ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function MonsterEncounterArena() {
  const [phase, setPhase] = useState<ArenaPhase>('LOADING')
  const [user, setUser] = useState<User | null>(null)
  const [slotId, setSlotId] = useState<string>('slot_1')
  const [save, setSave] = useState<SaveData | null>(null)
  const [enemy, setEnemy] = useState<EncounterEnemy | null>(null)
  const [muted, setMuted] = useState(false)
  const [syncNotice, setSyncNotice] = useState<string>('กำลังซิงค์ข้อมูลตัวละคร...')

  const [attackCd, setAttackCd] = useState(0)
  const [skillCds, setSkillCds] = useState<Record<string, number>>({})
  const [enemyAttackProgress, setEnemyAttackProgress] = useState(0)
  const [guardCd, setGuardCd] = useState(0)
  const [enemyStatuses, setEnemyStatuses] = useState<Partial<Record<StatusEffectType, number>>>({})
  const [playerShieldSec, setPlayerShieldSec] = useState(0)

  const [lastBreakdown, setLastBreakdown] = useState<CombatDamageBreakdown | null>(null)
  const [victoryResult, setVictoryResult] = useState<EncounterVictoryResult | null>(null)
  const [streak, setStreak] = useState(0)
  const [logs, setLogs] = useState<CombatLogEntry[]>([])
  const [enhanceNotice, setEnhanceNotice] = useState<{ outcome: 'success' | 'fail' | 'down' | 'destroyed' | 'error'; text: string } | null>(null)
  const [encounterProtectScrollId, setEncounterProtectScrollId] = useState<string | null>(null)

  const [playerAttackPulse, setPlayerAttackPulse] = useState(0)
  const [playerSkillColor, setPlayerSkillColor] = useState<string | null>(null)
  const [playerSkillId, setPlayerSkillId] = useState<string | null>(null)
  const [playerHitPulse, setPlayerHitPulse] = useState(0)
  const [enemyAttackPulse, setEnemyAttackPulse] = useState(0)
  const [enemyHitPulse, setEnemyHitPulse] = useState(0)
  const [petAttackPulse, setPetAttackPulse] = useState(0)
  const [popups, setPopups] = useState<StagePopup[]>([])
  const [shakeEvent, setShakeEvent] = useState<ScreenShakeEvent | null>(null)

  const saveRef = useRef<SaveData | null>(null)
  const enemyRef = useRef<EncounterEnemy | null>(null)
  const phaseRef = useRef<ArenaPhase>('LOADING')
  const userRef = useRef<User | null>(null)
  const slotRef = useRef<string>('slot_1')
  const mutedRef = useRef<boolean>(false)
  const attackCdRef = useRef<number>(0)
  const skillCdsRef = useRef<Record<string, number>>({})
  const guardCdRef = useRef<number>(0)
  const enemyProgressRef = useRef<number>(0)
  const enemyTimerResetReqRef = useRef<boolean>(false)
  const enemyStatusesRef = useRef<Partial<Record<StatusEffectType, number>>>({})
  const playerShieldRef = useRef<number>(0)
  const logSeqRef = useRef(0)
  const popupSeqRef = useRef(0)
  const shakeSeqRef = useRef(0)

  saveRef.current = save
  enemyRef.current = enemy
  phaseRef.current = phase
  userRef.current = user
  slotRef.current = slotId
  mutedRef.current = muted

  const appendLog = useCallback((text: string, tone: CombatLogEntry['tone'] = 'system') => {
    const id = ++logSeqRef.current
    setLogs((prev) => [{ id, text, tone }, ...prev].slice(0, 12))
  }, [])

  const popupTimersRef = useRef<number[]>([])

  useEffect(() => {
    setMuted(isSfxMuted())
    return subscribeSfx(() => setMuted(isSfxMuted()))
  }, [])

  useEffect(() => {
    if (phase === 'LOADING' || !enemy) return
    syncBgmContext({
      screen: 'encounter',
      mapId: enemy.biome,
      bossActive: enemy.rarity === 'boss' && (phase === 'READY' || phase === 'FIGHTING'),
      inCombat: phase === 'FIGHTING',
    })
  }, [enemy, phase])

  useEffect(() => {
    return () => {
      for (const timer of popupTimersRef.current) {
        window.clearTimeout(timer)
      }
      popupTimersRef.current = []
    }
  }, [])

  const pushPopup = useCallback(
    (
      target: 'player' | 'enemy',
      amount: number,
      kind: FloatingPopupKind,
      color: string,
      options?: { badge?: string; prefix?: string; suffix?: string },
    ) => {
      const id = ++popupSeqRef.current
      const now = performance.now()
      let createdDuration = 950
      setPopups((prev) => {
        const active = pruneExpiredPopups(prev, now)
        const nextPopup = createFloatingPopup({
          id,
          target,
          kind,
          amount,
          color,
          now,
          activePopups: active,
          badge: options?.badge,
          prefix: options?.prefix,
          suffix: options?.suffix,
        })
        createdDuration = nextPopup.durationMs
        return [...active, nextPopup]
      })
      const timer = window.setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id))
      }, createdDuration + 60)
      popupTimersRef.current.push(timer)
    },
    [],
  )

  const syncSaveToStorageAndCloud = useCallback(async (nextSave: SaveData, activeUser: User | null, activeSlot: string) => {
    const cloudUid = activeUser && activeUser.emailVerified ? activeUser.uid : null
    try {
      await persistEncounterSave(nextSave, activeSlot, cloudUid)
      setSyncNotice(cloudUid ? `ซิงค์เซฟตัวละคร (${activeSlot}) กับคลาวด์แล้ว` : 'บันทึกความคืบหน้าลงเครื่องแล้ว')
    } catch {
      setSyncNotice('บันทึกในเครื่องแล้ว (รอซิงค์คลาวด์)')
    }
  }, [])

  // Sync active server EXP / Drop multiplier rates for standalone /encounter route
  useEffect(() => {
    let active = true
    void pollPublicWorldEvents(0).then((res) => {
      if (active && res) {
        applyServerRatesUpdate(res.serverRates, { silent: true })
        applyFestivalOverrideUpdate(res.festivalOverride, { silent: true })
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Load active character save (Firebase Firestore slot or Guest localStorage)
  useEffect(() => {
    let active = true
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return
      const cloudUid = nextUser && nextUser.emailVerified ? nextUser.uid : null
      setUser(nextUser)
      const preferredSlot = getActiveCharacterSlot() || 'slot_1'
      let resolvedSave: SaveData | null = null
      let resolvedSlot = preferredSlot

      if (cloudUid) {
        setGameAccountIdentity(cloudUid)
        let cloudSave: SaveData | null = null
        let cloudReadFailed = false
        try {
          const chars = await listUserCharacters(cloudUid)
          const match = chars.find((c) => c.id === preferredSlot) ?? chars[0]
          if (match) {
            resolvedSlot = match.id
            setActiveCharacterSlot(match.id)
            cloudSave = match.saveData
          }
        } catch {
          cloudReadFailed = true
        }
        let localSave: SaveData | null = null
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem(encounterSaveStorageKey(cloudUid, resolvedSlot))
            if (raw) localSave = JSON.parse(raw) as SaveData
          } catch {
            // Ignore malformed JSON
          }
        }
        const resolved = pickNewerSave(cloudSave, localSave)
        resolvedSave = resolved.save
        if (cloudReadFailed) {
          if (!resolvedSave) {
            if (active) {
              setSyncNotice('โหลดเซฟจากคลาวด์ไม่สำเร็จ กรุณาลองใหม่ — ยังไม่ได้สร้างเซฟใหม่')
              setPhase('LOADING')
            }
            return
          }
          // A local copy may be shown while offline, but never push it over cloud
          // until a successful server read confirms which copy is newer.
          if (active) setSyncNotice('กำลังใช้เซฟในเครื่องชั่วคราว — ยังไม่ได้ซิงค์กับคลาวด์')
        } else if (resolved.localIsNewer && resolved.save) {
          void persistEncounterSave(resolved.save, resolvedSlot, cloudUid).catch(() => undefined)
        }
      } else {
        setGameAccountIdentity(null)
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem(SAVE_KEY)
            if (raw) resolvedSave = JSON.parse(raw) as SaveData
          } catch {
            // Ignore malformed JSON
          }
        }
      }

      if (!resolvedSave || resolvedSave.version !== 1) {
        resolvedSave = createDefaultEncounterSave(nextUser?.displayName || 'นักผจญภัย')
        try {
          await persistEncounterSave(resolvedSave, resolvedSlot, cloudUid)
        } catch {
          // Keep initialized default save in local memory even if cloud sync fails.
        }
      }

      const stats = getStats(resolvedSave)
      if (resolvedSave.hp <= 0) resolvedSave = { ...resolvedSave, hp: stats.maxHp }

      if (!active) return
      setSlotId(resolvedSlot)
      setSave(resolvedSave)
      const initialEnemy = rollEncounterForLevel(resolvedSave.level)
      setEnemy(initialEnemy)
      setPhase('READY')
      setSyncNotice(
        nextUser
          ? `เชื่อมต่อเซฟ ${resolvedSave.name} (${resolvedSlot}) แล้ว`
          : `โหมดผู้เล่นทั่วไป: ${resolvedSave.name}`,
      )
      appendLog(
        `พบ ${initialEnemy.def.name} Lv.${initialEnemy.effectiveLevel} (${RARITY_LABELS[initialEnemy.rarity].title})`,
        'system',
      )
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [appendLog])

  const spawnNextEncounter = useCallback(
    (forcedRarity?: EncounterRarity) => {
      const currentSave = saveRef.current
      if (!currentSave) return
      const nextEnemy = rollEncounterForLevel(currentSave.level, forcedRarity ? { forcedRarity } : undefined)
      setEnemy(nextEnemy)
      setVictoryResult(null)
      setLastBreakdown(null)
      setShakeEvent(null)
      attackCdRef.current = 0
      skillCdsRef.current = {}
      guardCdRef.current = 0
      enemyProgressRef.current = 0
      enemyStatusesRef.current = {}
      playerShieldRef.current = 0
      setAttackCd(0)
      setSkillCds({})
      setGuardCd(0)
      setEnemyStatuses({})
      setPlayerShieldSec(0)
      setEnemyAttackProgress(0)
      setPhase('READY')
      appendLog(
        `สุ่มพบ ${nextEnemy.def.name} Lv.${nextEnemy.effectiveLevel} (${RARITY_LABELS[nextEnemy.rarity].title})`,
        nextEnemy.rarity === 'normal' ? 'system' : 'crit',
      )
    },
    [appendLog],
  )

  const handleVictory = useCallback(
    (currentSave: SaveData, defeatedEnemy: EncounterEnemy) => {
      if (phaseRef.current === 'VICTORY') return
      phaseRef.current = 'VICTORY'
      const festOverride = typeof window !== 'undefined' ? getActiveFestivalOverride() : null
      const festMul = computeFestivalMultipliers(Date.now(), festOverride)
      const baseRates = getActiveServerRates()
      const outcome = settleEncounterVictory(currentSave, defeatedEnemy, {
        expMultiplier: (baseRates?.expMultiplier ?? 1) * festMul.expMul,
        dropMultiplier: (baseRates?.dropMultiplier ?? 1) * festMul.dropMul,
      })
      const bonusGold = Math.max(0, Math.round(outcome.goldEarned * (festMul.goldMul - 1)))
      if (bonusGold > 0) {
        outcome.nextSave.gold += bonusGold
        outcome.goldEarned += bonusGold
      }
      const extV2 = sanitizeExtV2(outcome.nextSave.extV2)
      const tokenGain = defeatedEnemy.rarity === 'boss' ? 4 : defeatedEnemy.rarity === 'elite' ? 2 : 1
      extV2.festival = recordFestivalProgressInState(
        extV2.festival,
        {
          kills: 1,
          bossKills: defeatedEnemy.rarity !== 'normal' ? 1 : 0,
          tokensEarned: tokenGain,
        },
        Date.now(),
        festOverride,
      ).next
      outcome.nextSave.extV2 = extV2
      saveRef.current = outcome.nextSave
      setSave(outcome.nextSave)
      setVictoryResult(outcome)
      setStreak((s) => s + 1)
      setPhase('VICTORY')
      recordDailyMissionProgress({
        kills: 1,
        bossKills: defeatedEnemy.rarity !== 'normal' ? 1 : 0,
        goldEarned: outcome.goldEarned,
        itemsLooted: outcome.drops.length,
      })

      if (outcome.leveledUpTo > outcome.leveledUpFrom) {
        triggerLevelUpSound({ muted: mutedRef.current, source: 'encounter', detail: { level: outcome.leveledUpTo } })
        appendLog(
          `เลเวลอัป! เลื่อนระดับเป็น Lv.${outcome.leveledUpTo} (HP/MP ฟื้นฟูเต็มหลอด)`,
          'crit',
        )
      } else {
        triggerVictorySound({ muted: mutedRef.current, source: 'encounter', detail: { enemyId: defeatedEnemy.def.id } })
      }

      const dropSummary =
        outcome.drops.length > 0
          ? ` | ดรอป: ${outcome.drops.map((d) => `${d.name} x${d.qty}`).join(', ')}`
          : ''
      appendLog(
        `ปราบ ${defeatedEnemy.def.name} สำเร็จ! +${formatNum(outcome.goldEarned)} G, +${formatNum(outcome.expEarned)} EXP${dropSummary}`,
        'loot',
      )

      void syncSaveToStorageAndCloud(outcome.nextSave, userRef.current, slotRef.current)
    },
    [appendLog, syncSaveToStorageAndCloud],
  )

  const executeHeroAttack = useCallback(
    (skill?: SkillDef) => {
      const currentSave = saveRef.current
      const currentEnemy = enemyRef.current
      const currentPhase = phaseRef.current
      if (!currentSave || !currentEnemy || (currentPhase !== 'READY' && currentPhase !== 'FIGHTING')) return

      if (skill) {
        if ((skillCdsRef.current[skill.id] ?? 0) > 0) return
        if (currentSave.mp < skill.mp) {
          appendLog('MP ไม่เพียงพอสำหรับสกิลนี้', 'system')
          return
        }
      } else if (attackCdRef.current > 0) {
        return
      }

      if (currentPhase === 'READY') {
        phaseRef.current = 'FIGHTING'
        setPhase('FIGHTING')
      }

      const nextSave: SaveData = structuredClone(currentSave)
      const job = JOBS[normalizeJobId(nextSave.jobId)]

      if (skill) {
        nextSave.mp -= skill.mp
        const nextSkills = { ...skillCdsRef.current, [skill.id]: skill.cooldown }
        skillCdsRef.current = nextSkills
        setSkillCds(nextSkills)
        const nextAttackCd = Math.max(attackCdRef.current, 0.2)
        attackCdRef.current = nextAttackCd
        setAttackCd(nextAttackCd)
        recordDailyMissionProgress({ skillsUsed: 1 })
      } else {
        attackCdRef.current = job.attackSpeed
        setAttackCd(job.attackSpeed)
      }

      // Handle Heal skill directly
      if (skill && skill.kind === 'heal') {
        const stats = getStats(nextSave)
        const skillLv = nextSave.skillLevels?.[skill.id] ?? 1
        const healRatio = skill.mult * (1 + (skillLv - 1) * 0.08)
        const recovered = Math.max(10, Math.round(stats.maxHp * healRatio))
        nextSave.hp = Math.min(stats.maxHp, nextSave.hp + recovered)
        saveRef.current = nextSave
        setSave(nextSave)
        setPlayerAttackPulse(performance.now())
        setPlayerSkillColor(skill.color)
        setPlayerSkillId(skill.id)
        triggerSkillSound({ muted: mutedRef.current, source: 'encounter', detail: { skillId: skill.id, kind: 'heal' } })
        pushPopup('player', recovered, 'heal', '#4fc3a1', { prefix: '+', suffix: ' HP' })
        appendLog(`${skill.name} ฟื้นฟู ${formatNum(recovered)} HP`, 'hero')
        return
      }

      const skillLv = skill ? nextSave.skillLevels?.[skill.id] ?? 1 : 1
      const mult = skill
        ? skill.mult * (skill.hits ?? 1) * (1 + (skillLv - 1) * 0.08)
        : 1

      const breakdown = calculatePlayerAttack(
        nextSave,
        currentEnemy,
        mult,
        skill ? skill.name : 'โจมตีปกติ',
        skill?.id ?? null,
      )

      setSave(nextSave)
      setLastBreakdown(breakdown)
      setPlayerAttackPulse(performance.now())
      setPlayerSkillColor(skill ? skill.color : null)
      setPlayerSkillId(skill ? skill.id : null)

      if (breakdown.isMiss || breakdown.damage <= 0) {
        triggerAttackSound({
          muted: mutedRef.current,
          source: 'encounter',
          detail: { actor: 'player', isSkill: Boolean(skill), skillId: skill?.id },
        })
        pushPopup(
          'enemy',
          0,
          breakdown.isMiss ? 'miss' : 'block',
          breakdown.isMiss ? '#cbd5e1' : '#60a5fa',
          { badge: 'ต่างเวล!' },
        )
        appendLog(
          breakdown.isMiss
            ? `${breakdown.label} พลาดเป้า! (ศัตรู Lv.${currentEnemy.effectiveLevel} สูงกว่ามาก)`
            : `${breakdown.label} ถูกต้านทาน! (พลังโจมตีไม่พอเจาะเกราะ Lv.${currentEnemy.effectiveLevel})`,
          'system',
        )
        saveRef.current = nextSave
        return
      }

      const inflicted = rollStatusInfliction(skill?.id ?? null, nextSave.rpgExt?.equippedRunes)
      if (inflicted === 'shield') {
        playerShieldRef.current = 4.0
        setPlayerShieldSec(4.0)
        appendLog('เปิดใช้งานเกราะศักดิ์สิทธิ์ ดูดซับดาเมจ 35% (4 วิ)', 'hero')
      } else if (inflicted) {
        const dur = inflicted === 'stun' ? 2.0 : 4.5
        const nextSt = { ...enemyStatusesRef.current, [inflicted]: dur }
        enemyStatusesRef.current = nextSt
        setEnemyStatuses(nextSt)
        if (inflicted === 'stun') enemyTimerResetReqRef.current = true
        appendLog(`ศัตรูติดสถานะ ${STATUS_META[inflicted].label}!`, 'crit')
      }

      setEnemyHitPulse(performance.now())

      if (breakdown.isCrit) {
        triggerAttackSound({
          muted: mutedRef.current,
          source: 'encounter',
          playSynthFallback: false,
          detail: { actor: 'player', isSkill: Boolean(skill), skillId: skill?.id },
        })
        triggerCritSound({
          muted: mutedRef.current,
          source: 'encounter',
          detail: { target: 'enemy', damage: breakdown.damage, skillId: skill?.id },
        })
        triggerHitSound({
          muted: mutedRef.current,
          source: 'encounter',
          playSynthFallback: false,
          detail: { target: 'enemy', damage: breakdown.damage, isCrit: true },
        })
      } else if (skill) {
        triggerAttackSound({
          muted: mutedRef.current,
          source: 'encounter',
          playSynthFallback: false,
          detail: { actor: 'player', isSkill: true, skillId: skill.id },
        })
        triggerSkillSound({
          muted: mutedRef.current,
          source: 'encounter',
          detail: { skillId: skill.id, damage: breakdown.damage },
        })
        triggerHitSound({
          muted: mutedRef.current,
          source: 'encounter',
          playSynthFallback: false,
          detail: { target: 'enemy', damage: breakdown.damage, isCrit: false },
        })
      } else {
        triggerAttackSound({
          muted: mutedRef.current,
          source: 'encounter',
          detail: { actor: 'player', isSkill: false },
        })
        triggerHitSound({
          muted: mutedRef.current,
          source: 'encounter',
          playSynthFallback: false,
          detail: { target: 'enemy', damage: breakdown.damage, isCrit: false },
        })
      }

      pushPopup(
        'enemy',
        breakdown.damage,
        breakdown.isCrit ? 'crit' : 'damage',
        breakdown.isCrit ? '#ffd60a' : '#ffffff',
        breakdown.isCrit ? { badge: 'CRIT!' } : undefined,
      )

      const shakeDecision = evaluateAttackShake({
        damage: breakdown.damage,
        enemyMaxHp: currentEnemy.maxHp,
        isCrit: breakdown.isCrit,
        skillMultiplier: mult,
      })
      if (shakeDecision.shouldShake && shakeDecision.reason !== 'none') {
        setShakeEvent({
          id: ++shakeSeqRef.current,
          intensity: shakeDecision.intensity,
          durationMs: shakeDecision.durationMs,
          isCrit: breakdown.isCrit,
          reason: shakeDecision.reason,
          startedAt: performance.now(),
        })
      }

      const elemTag =
        breakdown.elementalEffectiveness === 'super'
          ? ' [แพ้ธาตุ!]'
          : breakdown.elementalEffectiveness === 'resist'
            ? ' [ต้านธาตุ]'
            : ''
      appendLog(
        `${breakdown.label} ทำความเสียหาย ${formatNum(breakdown.damage)}${breakdown.isCrit ? ' (คริติคอล!)' : ''}${elemTag}`,
        breakdown.isCrit ? 'crit' : 'hero',
      )

      const nextHp = Math.max(0, currentEnemy.hp - breakdown.damage)
      const updatedEnemy = { ...currentEnemy, hp: nextHp }
      enemyRef.current = updatedEnemy
      saveRef.current = nextSave
      setEnemy(updatedEnemy)

      if (nextHp <= 0) {
        handleVictory(nextSave, updatedEnemy)
      }
    },
    [appendLog, handleVictory, pushPopup],
  )

  const handleGuardAction = useCallback(() => {
    const currentSave = saveRef.current
    const currentEnemy = enemyRef.current
    if (!currentSave || !currentEnemy || (phaseRef.current !== 'FIGHTING' && phaseRef.current !== 'READY')) return
    const telegraph = enemyProgressRef.current >= 0.5
    const evalRes = evaluateGuardAction(telegraph, enemyProgressRef.current, guardCdRef.current)
    if (evalRes.outcome === 'cooldown') return

    guardCdRef.current = 3.2
    setGuardCd(3.2)

    if (evalRes.outcome === 'perfect_counter') {
      enemyTimerResetReqRef.current = true
      enemyProgressRef.current = 0
      setEnemyAttackProgress(0)
      const counterBreakdown = calculatePlayerAttack(currentSave, currentEnemy, evalRes.counterMultiplier, 'โต้กลับ Parry!')
      if (counterBreakdown.isMiss || counterBreakdown.damage <= 0) {
        pushPopup('enemy', 0, 'miss', '#cbd5e1', { badge: 'ต่างเวล!' })
        appendLog(`ปัดป้องได้ แต่โต้กลับพลาดเป้า! (ศัตรู Lv.${currentEnemy.effectiveLevel} สูงกว่ามาก)`, 'system')
        return
      }
      pushPopup('enemy', counterBreakdown.damage, 'crit', '#38bdf8', { badge: 'PARRY!' })
      appendLog(`PERFECT PARRY! ปัดป้องสมบูรณ์และสวนกลับ ${formatNum(counterBreakdown.damage)} ดาเมจ!`, 'crit')
      triggerCritSound({ muted: mutedRef.current, source: 'encounter', detail: { parry: true } })
      setPlayerAttackPulse(performance.now())
      setEnemyHitPulse(performance.now())
      const nextHp = Math.max(0, currentEnemy.hp - counterBreakdown.damage)
      const updatedEnemy = { ...currentEnemy, hp: nextHp }
      enemyRef.current = updatedEnemy
      setEnemy(updatedEnemy)
      if (nextHp <= 0) handleVictory(currentSave, updatedEnemy)
    } else {
      playerShieldRef.current = 2.4
      setPlayerShieldSec(2.4)
      pushPopup('player', 0, 'heal', '#60a5fa', { badge: 'GUARD' })
      appendLog(evalRes.label, 'hero')
    }
  }, [appendLog, handleVictory, pushPopup])

  const handleUsePotion = useCallback(
    (kind: 'hp' | 'mp') => {
      const currentSave = saveRef.current
      if (!currentSave || phaseRef.current === 'VICTORY' || phaseRef.current === 'DEFEAT') return
      const res = useRecoveryPotion(currentSave, kind)
      if (res.error) {
        appendLog(res.error, 'system')
        return
      }
      setSave(res.nextSave)
      triggerSkillSound({ muted: mutedRef.current, source: 'encounter', detail: { potion: kind } })
      pushPopup(
        'player',
        res.restored,
        'heal',
        kind === 'hp' ? '#4fc3a1' : '#7fb0ff',
        { prefix: '+', suffix: ` ${kind.toUpperCase()}` },
      )
      appendLog(`ใช้ ${res.itemName} ฟื้นฟู ${formatNum(res.restored)} ${kind.toUpperCase()}`, 'hero')
      void syncSaveToStorageAndCloud(res.nextSave, userRef.current, slotRef.current)
    },
    [appendLog, pushPopup, syncSaveToStorageAndCloud],
  )

  const handleFlee = useCallback(() => {
    if (phaseRef.current !== 'FIGHTING') return
    setStreak(0)
    appendLog('ถอนตัวจากการต่อสู้ และสุ่มพบศัตรูใหม่', 'system')
    spawnNextEncounter()
  }, [appendLog, spawnNextEncounter])

  const handleRetryAfterDefeat = useCallback(() => {
    const currentSave = saveRef.current
    if (!currentSave) return
    const recovered = recoverFromDefeat(currentSave)
    setSave(recovered)
    setStreak(0)
    void syncSaveToStorageAndCloud(recovered, userRef.current, slotRef.current)
    const freshEnemy = rollEncounterForLevel(recovered.level)
    setEnemy(freshEnemy)
    setVictoryResult(null)
    setEnemyAttackProgress(0)
    attackCdRef.current = 0
    skillCdsRef.current = {}
    setAttackCd(0)
    setSkillCds({})
    setPhase('READY')
    appendLog(`ฟื้นฟู HP/MP 50% และเริ่มท้าทาย ${freshEnemy.def.name} Lv.${freshEnemy.effectiveLevel}`, 'system')
  }, [appendLog, syncSaveToStorageAndCloud])

  const handleEquipWeapon = useCallback(
    (itemUid: string) => {
      const currentSave = saveRef.current
      if (!currentSave) return
      const res = equipWeaponFromInventory(currentSave, itemUid)
      if (res.error) {
        setEnhanceNotice({ outcome: 'error', text: res.error })
        return
      }
      setSave(res.nextSave)
      const equippedWeaponId = res.nextSave.equipment.weapon?.itemId
      setEnhanceNotice({
        outcome: 'success',
        text: `สวมใส่ ${equippedWeaponId ? (ITEMS[equippedWeaponId]?.name ?? 'อาวุธ') : 'อาวุธ'} แล้ว`,
      })
      void syncSaveToStorageAndCloud(res.nextSave, userRef.current, slotRef.current)
    },
    [syncSaveToStorageAndCloud],
  )

  const handleEnhanceWeapon = useCallback(() => {
    const currentSave = saveRef.current
    if (!currentSave) return
    const selectedProtect =
      encounterProtectScrollId &&
      currentSave.inventory.some((i) => i.itemId === encounterProtectScrollId && i.qty > 0)
        ? encounterProtectScrollId
        : null
    const res = enhanceEquippedWeapon(currentSave, { protectScrollId: selectedProtect })
    setEnhanceNotice({ outcome: res.outcome, text: res.message })
    if (res.outcome === 'error') return
    setSave(res.nextSave)
    if (
      selectedProtect &&
      !res.nextSave.inventory.some((i) => i.itemId === selectedProtect && i.qty > 0)
    ) {
      setEncounterProtectScrollId(null)
    }
    recordDailyMissionProgress({ enhances: 1 })
    triggerEnhanceSound(res.outcome === 'success', { muted: mutedRef.current, source: 'encounter' })
    appendLog(res.message, res.outcome === 'success' ? 'crit' : 'system')
    void syncSaveToStorageAndCloud(res.nextSave, userRef.current, slotRef.current)
  }, [appendLog, encounterProtectScrollId, syncSaveToStorageAndCloud])

  // Real-time Action Combat loop (cooldowns, enemy counter-attacks, passive MP regen)
  useEffect(() => {
    if (phase !== 'FIGHTING' && phase !== 'READY') return

    let last = performance.now()
    let enemyTimer = 0
    let petTimer = 0
    let regenAccum = 0
    let dotAccum = 0

    const interval = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now

      if (attackCdRef.current > 0) {
        const nextCd = Math.max(0, attackCdRef.current - dt)
        attackCdRef.current = nextCd
        setAttackCd(nextCd)
      }
      if (guardCdRef.current > 0) {
        const nextGuard = Math.max(0, guardCdRef.current - dt)
        guardCdRef.current = nextGuard
        setGuardCd(nextGuard)
      }
      if (playerShieldRef.current > 0) {
        const nextSh = Math.max(0, playerShieldRef.current - dt)
        playerShieldRef.current = nextSh
        setPlayerShieldSec(nextSh)
      }
      if (Object.keys(skillCdsRef.current).length > 0) {
        let changed = false
        const nextSkills: Record<string, number> = {}
        for (const [k, v] of Object.entries(skillCdsRef.current)) {
          if (v > 0) {
            const rem = Math.max(0, v - dt)
            if (rem > 0) nextSkills[k] = rem
            changed = true
          }
        }
        if (changed) {
          skillCdsRef.current = nextSkills
          setSkillCds(nextSkills)
        }
      }

      if (phaseRef.current !== 'FIGHTING') return

      const currentEnemy = enemyRef.current
      const currentSave = saveRef.current
      if (!currentEnemy || !currentSave || currentEnemy.hp <= 0) return

      let workingEnemy = currentEnemy
      let workingSave = currentSave

      // Tick status effects on enemy
      const curStatuses = { ...enemyStatusesRef.current }
      let statusChanged = false
      for (const sKey of ['burn', 'freeze', 'stun', 'poison'] as StatusEffectType[]) {
        const rem = curStatuses[sKey]
        if (rem && rem > 0) {
          const nextRem = Math.max(0, rem - dt)
          if (nextRem > 0) curStatuses[sKey] = nextRem
          else delete curStatuses[sKey]
          statusChanged = true
        }
      }
      if (statusChanged) {
        enemyStatusesRef.current = curStatuses
        setEnemyStatuses(curStatuses)
      }

      dotAccum += dt
      if (dotAccum >= 1.0) {
        dotAccum -= 1.0
        let dotDmg = 0
        if (curStatuses.burn) dotDmg += Math.max(5, Math.round(workingEnemy.maxHp * 0.035))
        if (curStatuses.poison) dotDmg += Math.max(6, Math.round(workingEnemy.maxHp * 0.04))
        if (dotDmg > 0) {
          const nextHpDot = Math.max(0, workingEnemy.hp - dotDmg)
          workingEnemy = { ...workingEnemy, hp: nextHpDot }
          enemyRef.current = workingEnemy
          setEnemy(workingEnemy)
          pushPopup('enemy', dotDmg, 'damage', curStatuses.burn ? '#fb923c' : '#4ade80', { badge: curStatuses.burn ? 'BURN' : 'POISON' })
          if (nextHpDot <= 0) {
            handleVictory(workingSave, workingEnemy)
            return
          }
        }
      }

      // Gentle passive MP regen during combat
      regenAccum += dt
      if (regenAccum >= 1.5) {
        regenAccum -= 1.5
        const st = getStats(workingSave)
        if (workingSave.mp < st.maxMp) {
          workingSave = { ...workingSave, mp: Math.min(st.maxMp, workingSave.mp + 2) }
          saveRef.current = workingSave
          setSave(workingSave)
        }
      }

      // Active combat pet auto-assist
      const activePet = getActivePetBonuses(
        workingSave.petState,
        workingSave.equippedGemCompanion,
        workingSave.ownedGemItems,
      )
      if (activePet) {
        petTimer += dt
        if (petTimer >= activePet.attackInterval) {
          petTimer -= activePet.attackInterval
          const rawPet = (activePet.companionAtk * activePet.companionAtk) / Math.max(1, activePet.companionAtk + workingEnemy.defStat * 0.5)
          const petDmg = Math.max(3, Math.round(rawPet * (0.94 + Math.random() * 0.12)))
          const nextEnemyHp = Math.max(0, workingEnemy.hp - petDmg)
          workingEnemy = { ...workingEnemy, hp: nextEnemyHp }
          enemyRef.current = workingEnemy
          setEnemy(workingEnemy)
          setPetAttackPulse(performance.now())
          setEnemyHitPulse(performance.now())
          triggerPetAttackSound({ muted: mutedRef.current, source: 'encounter', detail: { petId: activePet.def.id, damage: petDmg } })
          triggerHitSound({ muted: mutedRef.current, source: 'encounter', playSynthFallback: false, detail: { actor: 'pet', target: 'enemy', damage: petDmg } })
          pushPopup('enemy', petDmg, 'pet', activePet.def.colors.accent, { badge: 'PET' })
          appendLog(`${activePet.def.name} ช่วยโจมตี ${formatNum(petDmg)} ดาเมจ`, 'hero')
          if (nextEnemyHp <= 0) {
            handleVictory(workingSave, workingEnemy)
            return
          }
        }
      }

      if (enemyTimerResetReqRef.current) {
        enemyTimer = 0
        enemyTimerResetReqRef.current = false
      }
      if (!curStatuses.stun) {
        const freezeFactor = curStatuses.freeze ? 0.68 : 1
        enemyTimer += dt * freezeFactor
      }
      const progress = Math.min(1, enemyTimer / workingEnemy.attackInterval)
      enemyProgressRef.current = progress
      setEnemyAttackProgress(progress)

      if (enemyTimer >= workingEnemy.attackInterval) {
        enemyTimer -= workingEnemy.attackInterval
        enemyProgressRef.current = 0
        setEnemyAttackProgress(0)
        const rawIncoming = calculateEnemyAttack(workingEnemy, workingSave)
        const shieldMitigated = playerShieldRef.current > 0 ? Math.max(1, Math.round(rawIncoming * 0.35)) : rawIncoming
        setEnemyAttackPulse(performance.now())
        setPlayerHitPulse(performance.now())
        triggerAttackSound({ muted: mutedRef.current, source: 'encounter', playSynthFallback: false, detail: { actor: 'enemy' } })
        triggerHitSound({ muted: mutedRef.current, source: 'encounter', detail: { actor: 'enemy', target: 'player', damage: shieldMitigated } })
        pushPopup('player', shieldMitigated, 'incoming', playerShieldRef.current > 0 ? '#60a5fa' : '#ff4d4d', {
          prefix: '-',
          badge: playerShieldRef.current > 0 ? 'GUARDED' : undefined,
        })
        appendLog(
          `${workingEnemy.def.name} โจมตีสวนกลับ ${formatNum(shieldMitigated)} ความเสียหาย${playerShieldRef.current > 0 ? ' (ลดทอนโดยโล่)' : ''}`,
          'enemy',
        )

        const nextHp = Math.max(0, workingSave.hp - shieldMitigated)
        const updated = { ...workingSave, hp: nextHp }
        saveRef.current = updated
        setSave(updated)
        if (nextHp <= 0) {
          phaseRef.current = 'DEFEAT'
          setPhase('DEFEAT')
          setStreak(0)
          triggerDefeatSound({ muted: mutedRef.current, source: 'encounter', playSynthFallback: false })
          appendLog('คุณพ่ายแพ้ในการปะทะ! กด "ฟื้นฟูและสู้ต่อ" เพื่อกลับมาท้าทายใหม่', 'enemy')
          void syncSaveToStorageAndCloud(updated, userRef.current, slotRef.current)
        }
      }
    }, 50)

    return () => window.clearInterval(interval)
  }, [appendLog, handleVictory, phase, pushPopup, syncSaveToStorageAndCloud])

  // Keyboard shortcuts for snappy action combat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const key = e.key.toLowerCase()
      if (e.code === 'Space') {
        e.preventDefault()
        if (phaseRef.current === 'VICTORY') {
          spawnNextEncounter()
        } else if (phaseRef.current === 'READY' || phaseRef.current === 'FIGHTING') {
          executeHeroAttack()
        }
        return
      }
      if (e.key === 'Shift') {
        e.preventDefault()
        handleGuardAction()
        return
      }
      if (key === '1' || key === '2' || key === '3' || key === '4') {
        const s = saveRef.current
        if (!s) return
        const job = JOBS[normalizeJobId(s.jobId)]
        const skill = job.skills[Number(key) - 1]
        if (skill) executeHeroAttack(skill)
      } else if (key === 'q') {
        handleUsePotion('hp')
      } else if (key === 'r') {
        handleUsePotion('mp')
      } else if (e.key === 'Escape') {
        handleFlee()
      } else if (e.key === 'Enter' && phaseRef.current === 'VICTORY') {
        spawnNextEncounter()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [executeHeroAttack, handleFlee, handleGuardAction, handleUsePotion, spawnNextEncounter])

  const weaponInfo = useMemo(() => (save ? getWeaponUpgradeBreakdown(save) : null), [save])
  const heroStats = useMemo(() => (save ? getStats(save) : null), [save])

  const ownedWeapons = useMemo(() => {
    if (!save) return []
    const job = JOBS[normalizeJobId(save.jobId)]
    return save.inventory.filter((item) => {
      const def = ITEMS[item.itemId]
      return (
        def?.kind === 'weapon' &&
        (def.reqLevel ?? 1) <= save.level &&
        (!def.weaponType || job.weaponTypes.includes(def.weaponType))
      )
    })
  }, [save])

  const enhanceStones = useMemo(() => {
    if (!save) return 0
    return save.inventory
      .filter((i) => i.itemId === 'enhance_stone')
      .reduce((sum, i) => sum + i.qty, 0)
  }, [save])

  const protectScroll1Qty = useMemo(() => {
    if (!save) return 0
    return save.inventory
      .filter((i) => i.itemId === 'enhance_protect_scroll_1')
      .reduce((sum, i) => sum + i.qty, 0)
  }, [save])

  const protectScroll2Qty = useMemo(() => {
    if (!save) return 0
    return save.inventory
      .filter((i) => i.itemId === 'enhance_protect_scroll_2')
      .reduce((sum, i) => sum + i.qty, 0)
  }, [save])

  if (phase === 'LOADING' || !save || !heroStats || !weaponInfo) {
    return (
      <main className="flex min-h-dvh w-full items-center justify-center bg-background p-6">
        <div className="pixel-panel px-6 py-5 text-center">
          <p className="text-sm font-semibold text-primary">กำลังโหลดข้อมูลตัวละครและสนามต่อสู้...</p>
        </div>
      </main>
    )
  }

  const job = weaponInfo.job
  const expNeed = expToNext(save.level)
  const rarityMeta = enemy ? RARITY_LABELS[enemy.rarity] : RARITY_LABELS.normal
  const nextEnhanceCost = weaponInfo.weaponDef
    ? enhanceCost(weaponInfo.weaponPlus, weaponInfo.weaponDef.tier ?? 1)
    : null
  const nextEnhanceRate = enhanceRate(weaponInfo.weaponPlus)
  const activeEncounterProtect =
    (encounterProtectScrollId === 'enhance_protect_scroll_1' && protectScroll1Qty > 0) ||
    (encounterProtectScrollId === 'enhance_protect_scroll_2' && protectScroll2Qty > 0)
      ? encounterProtectScrollId
      : null

  return (
    <main className="h-dvh w-full overflow-y-auto bg-background text-foreground">
      {/* 3-Zone Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-b-2 border-border px-4 py-3 md:flex-nowrap md:gap-8 md:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight text-primary hover:brightness-110"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Pixel Quest
        </Link>

        <nav aria-label="นำทางหลัก" className="hidden items-center gap-6 text-xs font-medium text-muted-foreground md:flex">
          <Link href="/" className="shrink-0 whitespace-nowrap transition-colors hover:text-foreground">
            โลกผจญภัย
          </Link>
          <Link href="/inventory" className="shrink-0 whitespace-nowrap text-primary transition-colors hover:brightness-110">
            คลังไอเทม
          </Link>
          <Link href="/tower" className="shrink-0 whitespace-nowrap transition-colors hover:text-foreground">
            หอคอยไต่ชั้น
          </Link>
          <Link href="/class-selector" className="shrink-0 whitespace-nowrap transition-colors hover:text-foreground">
            สายอาชีพ
          </Link>
          <Link href="/character-status" className="shrink-0 whitespace-nowrap transition-colors hover:text-foreground">
            สถานะตัวละคร
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <AccountPanel compact />
          <BgmQuickControl
            variant="arena"
            context={{
              screen: 'encounter',
              mapId: enemy?.biome ?? 'meadow',
              bossActive: Boolean(enemy?.rarity === 'boss' && (phase === 'READY' || phase === 'FIGHTING')),
              inCombat: phase === 'FIGHTING',
            }}
          />
          <button
            type="button"
            onClick={() => setSfxMuted(!muted)}
            aria-label={muted ? 'เปิดเสียงเอฟเฟกต์' : 'ปิดเสียงเอฟเฟกต์'}
            className="pixel-btn flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap bg-secondary px-2.5 py-2 text-xs text-foreground hover:brightness-110 sm:px-3"
          >
            {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
            <span className="hidden sm:inline">{muted ? 'ปิด SFX' : 'SFX'}</span>
          </button>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-4 p-4 md:grid-cols-[1.55fr_1fr] md:p-6">
        {/* Primary Arena Column */}
        <section aria-label="สนามต่อสู้มอนสเตอร์" className="flex flex-col gap-4">
          {/* Encounter Header & Unboxed Metadata */}
          <div className="pixel-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
              <div>
                <h1 className="text-lg font-bold text-foreground">สนามประลองล่ามอนสเตอร์</h1>
                <p className="text-xs text-muted-foreground">
                  {syncNotice} · ชนะต่อเนื่อง <span className="font-bold text-primary tabular-nums">{streak}</span> รอบ
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => spawnNextEncounter()}
                  disabled={phase === 'FIGHTING'}
                  className="pixel-btn flex min-h-10 items-center gap-1.5 whitespace-nowrap bg-secondary px-3 py-2 text-xs font-semibold text-foreground hover:brightness-110 disabled:opacity-45"
                >
                  <RefreshCw className="size-3.5" aria-hidden />
                  สุ่มมอนสเตอร์ใหม่
                </button>
                <button
                  type="button"
                  onClick={() => spawnNextEncounter('boss')}
                  disabled={phase === 'FIGHTING'}
                  className="pixel-btn flex min-h-10 items-center gap-1.5 whitespace-nowrap bg-destructive/20 px-3 py-2 text-xs font-semibold text-[#ff8b8e] hover:bg-destructive/30 disabled:opacity-45"
                >
                  <Flame className="size-3.5" aria-hidden />
                  ท้าทายบอส
                </button>
              </div>
            </div>

            {/* Hero vs Enemy Vital Meters */}
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 border border-border/60 bg-background/50 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold text-foreground">{save.name}</span>
                  <span className="shrink-0 text-xs text-primary tabular-nums">
                    Lv.{save.level} · {job.name}
                  </span>
                </div>
                <MeterBar label="HP" value={save.hp} max={heroStats.maxHp} colorClass="bg-hp" textClassName="text-[#ff8b8e]" />
                <MeterBar label="MP" value={save.mp} max={heroStats.maxMp} colorClass="bg-mp" textClassName="text-[#7fb0ff]" />
                <MeterBar
                  label="EXP"
                  value={save.level >= MAX_LEVEL ? expNeed : save.exp}
                  max={expNeed}
                  colorClass="bg-exp"
                  textClassName="text-[#dca8ff]"
                />
              </div>

              {enemy && (
                <div className="space-y-2 border border-border/60 bg-background/50 p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-bold text-foreground">{enemy.def.name}</span>
                      <span
                        className="shrink-0 border border-border/60 px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          color: ELEMENT_META[getMonsterElement(enemy.def.id)].color,
                          background: ELEMENT_META[getMonsterElement(enemy.def.id)].bg,
                        }}
                      >
                        {ELEMENT_META[getMonsterElement(enemy.def.id)].label}
                      </span>
                    </div>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${rarityMeta.className}`}>
                      Lv.{enemy.effectiveLevel} · {rarityMeta.title}
                    </span>
                  </div>
                  <MeterBar label="HP มอนสเตอร์" value={enemy.hp} max={enemy.maxHp} colorClass="bg-destructive" textClassName="text-[#ff8b8e]" />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className={enemyAttackProgress >= 0.5 ? 'font-bold text-amber-300' : ''}>
                        {enemyAttackProgress >= 0.5 ? '⚠ ศัตรูง้างตี! กด Shift โต้กลับ!' : 'เกจโจมตีศัตรู'}
                      </span>
                      <span className="tabular-nums">
                        ATK {formatNum(enemy.atk)} · DEF {formatNum(enemy.defStat)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden border border-[#0e0f1a] bg-muted/80">
                      <div
                        className={`h-full transition-[width] duration-75 ${enemyAttackProgress >= 0.5 ? 'bg-rose-400' : 'bg-amber-400'}`}
                        style={{ width: `${Math.round(enemyAttackProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                  {(Object.keys(enemyStatuses).length > 0 || playerShieldSec > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                      {(Object.entries(enemyStatuses) as Array<[StatusEffectType, number]>).map(([k, sec]) => (
                        <span key={k} className="border border-border/60 bg-background/80 px-1.5 py-0.5" style={{ color: STATUS_META[k].color }}>
                          {STATUS_META[k].label} {sec.toFixed(1)}s
                        </span>
                      ))}
                      {playerShieldSec > 0 && (
                        <span className="border border-sky-400/50 bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                          โล่ป้องกัน {playerShieldSec.toFixed(1)}s
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    พื้นที่: {BIOME_LABELS[enemy.biome]} · รางวัล {formatNum(enemy.goldRange[0])}–{formatNum(enemy.goldRange[1])} G · {formatNum(enemy.expReward)} EXP
                  </p>
                </div>
              )}
            </div>

            {/* Battle Stage Canvas + Outcome Overlay */}
            <div className="relative mt-3">
              <EncounterStageCanvas
                save={save}
                enemy={enemy}
                phase={phase}
                playerAttackPulse={playerAttackPulse}
                playerSkillColor={playerSkillColor}
                playerSkillId={playerSkillId}
                playerHitPulse={playerHitPulse}
                enemyAttackPulse={enemyAttackPulse}
                enemyHitPulse={enemyHitPulse}
                petAttackPulse={petAttackPulse}
                popups={popups}
                shakeEvent={shakeEvent}
              />

              <AnimatePresence>
                {phase === 'VICTORY' && victoryResult && enemy && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, delay: 0.42 }}
                    className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0e0f1a]/90 p-4 text-center"
                  >
                    <p className="text-xs font-semibold text-accent">
                      ชนะการต่อสู้ · บันทึกรางวัลเข้าเซฟตัวละครแล้ว
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-primary">
                      ปราบ {enemy.def.name} สำเร็จ!
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-sm font-semibold tabular-nums">
                      <span className="flex items-center gap-1 text-gold">
                        <Coins className="size-4" aria-hidden />+{formatNum(victoryResult.goldEarned)} G
                      </span>
                      <span className="flex items-center gap-1 text-[#dca8ff]">
                        <Sparkles className="size-4" aria-hidden />+{formatNum(victoryResult.expEarned)} EXP
                      </span>
                      {victoryResult.leveledUpTo > victoryResult.leveledUpFrom && (
                        <span className="text-[#ffd60a]">
                          เลเวลอัป! Lv.{victoryResult.leveledUpFrom} → Lv.{victoryResult.leveledUpTo}
                        </span>
                      )}
                    </div>
                    {victoryResult.drops.length > 0 && (
                      <p className="mt-2 text-xs text-foreground/90">
                        ไอเทมที่ได้รับ:{' '}
                        {victoryResult.drops.map((d) => `${d.name} x${d.qty}`).join(' · ')}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => spawnNextEncounter()}
                        className="pixel-btn min-h-11 bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                      >
                        ลุยมอนสเตอร์ตัวถัดไป (กด Enter)
                      </button>
                      <Link
                        href="/inventory"
                        className="pixel-btn min-h-11 bg-accent px-4 py-2 text-xs font-bold text-accent-foreground hover:brightness-110"
                      >
                        เปิดคลังไอเทม & สวมใส่
                      </Link>
                      <Link
                        href="/"
                        className="pixel-btn min-h-11 bg-secondary px-4 py-2 text-xs font-semibold text-foreground hover:brightness-110"
                      >
                        กลับเข้าสู่โลกเกม
                      </Link>
                    </div>
                  </motion.div>
                )}

                {phase === 'DEFEAT' && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="absolute inset-0 flex flex-col items-center justify-center bg-[#0e0f1a]/90 p-4 text-center"
                  >
                    <h2 className="text-xl font-bold text-[#ff7b7f]">ตัวละครหมดสติ</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      ฟื้นฟู HP/MP 50% เพื่อเริ่มการปะทะรอบใหม่ได้ทันที
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleRetryAfterDefeat}
                        className="pixel-btn min-h-11 bg-accent px-4 py-2 text-xs font-bold text-accent-foreground hover:brightness-110"
                      >
                        ฟื้นฟูและสู้ต่อ
                      </button>
                      <Link
                        href="/"
                        className="pixel-btn min-h-11 bg-secondary px-4 py-2 text-xs font-semibold text-foreground hover:brightness-110"
                      >
                        กลับเข้าสู่โลกเกม
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Action Combat Controls */}
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <button
                type="button"
                onClick={() => executeHeroAttack()}
                disabled={attackCd > 0 || phase === 'VICTORY' || phase === 'DEFEAT'}
                className="pixel-btn flex min-h-11 items-center justify-center gap-1.5 bg-primary px-2.5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50"
              >
                <Swords className="size-3.5 shrink-0" aria-hidden />
                <span className="whitespace-nowrap">
                  โจมตี (Space) {attackCd > 0 ? `${attackCd.toFixed(1)}s` : ''}
                </span>
              </button>

              {job.skills.slice(0, 4).map((skill, idx) => {
                const cd = skillCds[skill.id] ?? 0
                const noMp = save.mp < skill.mp
                const vfx = getSkillVfxSpec(skill.id, skill.color, skill.kind, job.weaponTypes[0])
                return (
                  <button
                    key={skill.id}
                    type="button"
                    title={`${skill.name} · ${skill.effectSummary ?? vfx.effectLabel} (${skill.mp} MP · CD ${skill.cooldown}s)`}
                    onClick={() => executeHeroAttack(skill)}
                    disabled={cd > 0 || noMp || phase === 'VICTORY' || phase === 'DEFEAT'}
                    className="pixel-btn flex min-h-11 items-center justify-start gap-1.5 bg-secondary px-2 py-1.5 text-left text-xs text-foreground hover:brightness-110 disabled:opacity-45"
                    style={{ borderColor: vfx.primaryColor }}
                  >
                    <img
                      src={getSkillIconPath(skill.id)}
                      alt=""
                      width={20}
                      height={20}
                      className="size-5 shrink-0 rounded-[3px] border border-border/80 bg-[#0e0f1a]"
                    />
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-[11px] font-semibold" style={{ color: vfx.primaryColor }}>
                        [{idx + 1}] {skill.name}
                      </span>
                      <span className="block truncate text-[10px] text-muted-foreground tabular-nums">
                        {cd > 0 ? `CD ${cd.toFixed(1)}s` : `${skill.mp} MP · ${skill.mult > 0 ? `${skill.mult}x` : 'ฮีล/บัฟ'}`}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Recovery, Guard/Parry & Retreat Row */}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleGuardAction}
                  disabled={guardCd > 0 || phase === 'VICTORY' || phase === 'DEFEAT'}
                  className={`pixel-btn flex min-h-10 items-center gap-1.5 px-3 py-1.5 text-xs font-bold disabled:opacity-45 ${
                    enemyAttackProgress >= 0.5
                      ? 'bg-sky-500 text-slate-950 animate-pulse'
                      : 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                  }`}
                >
                  <Shield className="size-3.5" aria-hidden />
                  {guardCd > 0 ? `เกราะ ${guardCd.toFixed(1)}s` : enemyAttackProgress >= 0.5 ? 'Parry โต้กลับ! (Shift)' : 'ป้องกัน (Shift)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleUsePotion('hp')}
                  disabled={phase === 'VICTORY' || phase === 'DEFEAT'}
                  className="pixel-btn flex min-h-10 items-center gap-1.5 bg-destructive/20 px-3 py-1.5 text-xs text-[#ff8b8e] hover:bg-destructive/30 disabled:opacity-45"
                >
                  <Heart className="size-3.5" aria-hidden />
                  ยา HP (Q)
                </button>
                <button
                  type="button"
                  onClick={() => handleUsePotion('mp')}
                  disabled={phase === 'VICTORY' || phase === 'DEFEAT'}
                  className="pixel-btn flex min-h-10 items-center gap-1.5 bg-[#4c8bf5]/20 px-3 py-1.5 text-xs text-[#8cb8ff] hover:bg-[#4c8bf5]/30 disabled:opacity-45"
                >
                  <Droplets className="size-3.5" aria-hidden />
                  ยา MP (R)
                </button>
              </div>

              <button
                type="button"
                onClick={handleFlee}
                disabled={phase !== 'FIGHTING'}
                className="pixel-btn min-h-10 bg-secondary px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                หนี / เปลี่ยนศัตรู (Esc)
              </button>
            </div>
          </div>

          {/* Combat Log */}
          <div className="pixel-panel p-4">
            <h2 className="text-sm font-bold text-foreground">บันทึกการต่อสู้</h2>
            <ul className="mt-2 space-y-1 text-xs">
              {logs.length === 0 ? (
                <li className="text-muted-foreground">กดปุ่มโจมตีหรือ Spacebar เพื่อเริ่มการต่อสู้</li>
              ) : (
                logs.map((entry) => (
                  <li
                    key={entry.id}
                    className={
                      entry.tone === 'crit'
                        ? 'font-semibold text-[#ffd60a]'
                        : entry.tone === 'hero'
                          ? 'text-foreground'
                          : entry.tone === 'enemy'
                            ? 'text-[#ff8b8e]'
                            : entry.tone === 'loot'
                              ? 'font-semibold text-accent'
                              : 'text-muted-foreground'
                    }
                  >
                    {entry.text}
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>

        {/* Stats, Weapon Upgrade Impact & Loadout Column */}
        <aside aria-label="พลังอาวุธและอุปกรณ์" className="flex flex-col gap-4">
          {/* Combat Stat & Weapon Upgrade Breakdown */}
          <div className="pixel-panel p-4">
            <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-primary">
                <Shield className="size-4" aria-hidden />
                พลังโจมตีและโบนัสอาวุธ
              </h2>
              <span className="text-xs font-bold text-gold tabular-nums">
                {formatNum(save.gold)} G
              </span>
            </div>

            <div className="mt-3 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">อาวุธที่สวมใส่</span>
                <span className="font-bold text-foreground">
                  {weaponInfo.weaponDef ? weaponInfo.weaponDef.name : 'มือเปล่า'}
                  {weaponInfo.weaponPlus > 0 ? ` +${weaponInfo.weaponPlus}` : ''}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">พลังโจมตีพื้นฐานตัวละคร</span>
                <span>{formatNum(weaponInfo.baseCharacterAtk)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">พลังอาวุธพื้นฐาน</span>
                <span>+{formatNum(weaponInfo.weaponBaseAtk)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">โบนัสตีบวก (+{weaponInfo.weaponPlus})</span>
                <span className="font-semibold text-accent">
                  +{formatNum(weaponInfo.weaponUpgradeBonus)} ATK · +{(weaponInfo.weaponPlus * 0.5).toFixed(1)}% คริ
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-border/60 pt-2">
                <span className="font-semibold text-foreground">พลังโจมตีรวม (×{weaponInfo.job.atkMul} อาชีพ)</span>
                <span className="text-sm font-bold text-primary">{formatNum(weaponInfo.totalAtk)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">พลังป้องกัน / โอกาสคริติคอล</span>
                <span>
                  {formatNum(heroStats.def)} DEF · {Math.round(weaponInfo.critChance * 100)}%
                </span>
              </div>
            </div>

            {lastBreakdown && (
              <div className="mt-3 border border-border/70 bg-background/60 p-2.5 text-xs tabular-nums">
                <p className="font-semibold text-foreground">
                  การโจมตีล่าสุด: {lastBreakdown.label}
                </p>
                <p className="mt-1 text-muted-foreground">
                  พลังรวม {formatNum(lastBreakdown.totalAtk)} × {lastBreakdown.skillMultiplier.toFixed(1)}x ปะทะป้องกัน {formatNum(lastBreakdown.enemyDef)}
                  {lastBreakdown.isCrit ? ` × ${lastBreakdown.critMultiplier.toFixed(2)} คริติคอล` : ''} ={' '}
                  <span className="font-bold text-primary">{formatNum(lastBreakdown.damage)} ดาเมจ</span>
                </p>
              </div>
            )}

            {/* Real Blacksmith Weapon Enhancement */}
            {weaponInfo.weaponItem && nextEnhanceCost && (
              <div className="mt-3 border-t border-border/70 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">ตีบวกอาวุธทันที</span>
                  <span className="text-muted-foreground tabular-nums">
                    หินตีบวก: {formatNum(enhanceStones)} ก้อน
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                  {weaponInfo.weaponPlus >= MAX_PLUS
                    ? 'อาวุธตีบวกถึงระดับสูงสุดแล้ว'
                    : `อัปเกรดเป็น +${weaponInfo.weaponPlus + 1} · อัตราสำเร็จ ${Math.round(nextEnhanceRate * 100)}% · ใช้ ${formatNum(nextEnhanceCost.gold)} G และหิน ${nextEnhanceCost.stones} ก้อน`}
                </p>

                {weaponInfo.weaponPlus < MAX_PLUS && nextEnhanceRate < 1 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300">
                        <ShieldCheck className="size-3" aria-hidden /> ใบกันแตก:
                      </span>
                      <button
                        type="button"
                        disabled={protectScroll1Qty <= 0}
                        onClick={() =>
                          setEncounterProtectScrollId(
                            activeEncounterProtect === 'enhance_protect_scroll_1'
                              ? null
                              : 'enhance_protect_scroll_1',
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-40 ${
                          activeEncounterProtect === 'enhance_protect_scroll_1'
                            ? 'border-cyan-300 bg-cyan-500/20 text-cyan-200'
                            : 'border-border bg-secondary/70 text-slate-200'
                        }`}
                      >
                        ใบกันแตก ({protectScroll1Qty})
                      </button>
                      <button
                        type="button"
                        disabled={protectScroll2Qty <= 0}
                        onClick={() =>
                          setEncounterProtectScrollId(
                            activeEncounterProtect === 'enhance_protect_scroll_2'
                              ? null
                              : 'enhance_protect_scroll_2',
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-40 ${
                          activeEncounterProtect === 'enhance_protect_scroll_2'
                            ? 'border-cyan-300 bg-cyan-500/20 text-cyan-200'
                            : 'border-border bg-secondary/70 text-slate-200'
                        }`}
                      >
                        ใบกันแตกชั้นดี ({protectScroll2Qty})
                      </button>
                    </div>
                    {!activeEncounterProtect ? (
                      <p className="text-[10.5px] font-semibold text-destructive">
                        คำเตือน: หากตีบวกล้มเหลว ({Math.round((1 - nextEnhanceRate) * 100)}%) อาวุธจะแตกหายถาวร (เลือกใช้ใบกันแตกเพื่อป้องกัน)
                      </p>
                    ) : (
                      <p className="text-[10.5px] text-cyan-300">
                        เปิดใช้ใบกันแตกแล้ว — หากล้มเหลวอาวุธจะไม่แตกหาย
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleEnhanceWeapon}
                  disabled={weaponInfo.weaponPlus >= MAX_PLUS}
                  className="pixel-btn mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 bg-accent/20 px-3 py-2 text-xs font-bold text-accent hover:bg-accent/30 disabled:opacity-45"
                >
                  <Hammer className="size-3.5" aria-hidden />
                  ตีบวกอาวุธ (+{weaponInfo.weaponPlus} → +{Math.min(MAX_PLUS, weaponInfo.weaponPlus + 1)})
                </button>
              </div>
            )}
            {enhanceNotice && (
              <p
                role="status"
                className={`mt-2 border px-2.5 py-1.5 text-xs font-semibold ${
                  enhanceNotice.outcome === 'destroyed' || enhanceNotice.outcome === 'error' || enhanceNotice.outcome === 'down'
                    ? 'border-destructive bg-destructive/15 text-destructive'
                    : enhanceNotice.outcome === 'success'
                      ? 'border-accent/60 bg-accent/15 text-accent'
                      : 'border-primary/40 bg-background/70 text-primary'
                }`}
              >
                {enhanceNotice.text}
              </p>
            )}
          </div>

          {/* Owned Weapons Switcher */}
          <div className="pixel-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground">สลับอาวุธในกระเป๋า ({ownedWeapons.length})</h2>
              <Link href="/inventory" className="text-xs font-semibold text-primary hover:underline">
                จัดการอุปกรณ์ทั้งหมด
              </Link>
            </div>
            {ownedWeapons.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">
                ยังไม่มีอาวุธสำรองที่อาชีพนี้ใช้ได้ในกระเป๋า
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {ownedWeapons.map((item) => {
                  const def = ITEMS[item.itemId]
                  if (!def) return null
                  return (
                    <div
                      key={item.uid}
                      title={`${def.name} — ${def.description}`}
                      className="flex items-center justify-between gap-2 border border-border/60 bg-background/50 px-2.5 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <ItemIcon itemId={item.itemId} size={28} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">
                            {def.name}
                            {item.plus > 0 ? ` +${item.plus}` : ''}
                          </p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            ATK +{formatNum(def.atk ?? 0)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleEquipWeapon(item.uid)}
                        className="pixel-btn shrink-0 bg-secondary px-2.5 py-1.5 text-xs font-semibold text-foreground hover:brightness-110"
                      >
                        สวมใส่
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  )
}