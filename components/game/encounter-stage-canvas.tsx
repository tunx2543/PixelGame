'use client'

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ITEMS, JOBS, normalizeJobId, type WeaponType } from '@/lib/game/data'
import type { SaveData } from '@/lib/game/engine'
import type { EncounterBiome, EncounterEnemy } from '@/lib/game/encounter'
import type { FloatingDamagePopup } from '@/lib/game/floating-damage'
import { registerCombatAudioHandler } from '@/lib/game/combat-audio'
import { computeShakeFrame, type ScreenShakeEvent } from '@/lib/game/screen-shake'
import { getCatalogMonsterFrameCount } from '@/lib/game/catalog-sprites'
import { getMonsterModelSpec } from '@/lib/game/models-2d'
import {
  drawResolvedDrawable,
  jobHumanColors,
  petSprite,
  resolveHumanDrawable,
  resolveMonsterDrawable,
  type SpriteAction,
} from '@/lib/game/sprites'
import {
  drawHeroDrawableWithFashion,
  resolveFashionLoadoutFromSave,
} from '@/lib/game/fashion-renderer'
import { preloadHeroSheet } from '@/lib/game/sprite-sheets'
import { sanitizeExtV2 } from '@/lib/game/extended-systems'
import { sanitizePremiumState } from '@/lib/game/premium/wallet'
import { getActivePetBonuses } from '@/lib/game/systems'
import { getCombatVfxDurationMs } from '@/lib/game/combat-vfx-system'
import { drawRebirthAura, drawStageSkillEffect } from '@/lib/game/vfx-canvas'
import {
  drawAdditiveGlow,
  drawFeatheredShockwave,
  drawOpticalFlare,
  drawTaperedCrescentSlash,
  drawVelocitySpark,
  mixWithWhite,
  rgba,
} from '@/lib/game/vfx-textures'

export type StagePopup = FloatingDamagePopup

interface EncounterStageCanvasProps {
  save: SaveData
  enemy: EncounterEnemy | null
  phase: 'LOADING' | 'READY' | 'FIGHTING' | 'VICTORY' | 'DEFEAT'
  playerAttackPulse: number
  playerSkillColor: string | null
  playerSkillId?: string | null
  playerHitPulse: number
  enemyAttackPulse: number
  enemyHitPulse: number
  petAttackPulse?: number
  popups: StagePopup[]
  shakeEvent?: ScreenShakeEvent | null
}

const BIOME_PALETTE: Record<
  EncounterBiome,
  { skyTop: string; skyBottom: string; horizon: string; ground: string; stripe: string; particle: string }
> = {
  meadow: {
    skyTop: '#16283c',
    skyBottom: '#2b4d63',
    horizon: '#2d5a27',
    ground: '#4c8a3f',
    stripe: '#3f7634',
    particle: '#fff3b0',
  },
  forest: {
    skyTop: '#0d1b18',
    skyBottom: '#163229',
    horizon: '#10291a',
    ground: '#25572f',
    stripe: '#1d4425',
    particle: '#80ed99',
  },
  cave: {
    skyTop: '#0a0b16',
    skyBottom: '#181a30',
    horizon: '#22223b',
    ground: '#3b3d52',
    stripe: '#2f3144',
    particle: '#72efdd',
  },
  volcano: {
    skyTop: '#16080a',
    skyBottom: '#2f1111',
    horizon: '#4a1812',
    ground: '#3b2a2a',
    stripe: '#2c1f1f',
    particle: '#ff7b39',
  },
}

function drawSlashEffect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  weaponType: WeaponType,
  progress: number,
  color: string,
) {
  const alpha = Math.max(0, 1 - progress)
  if (alpha <= 0.01) return
  ctx.save()
  if (weaponType === 'staff') {
    const r = 14 + progress * 26
    drawFeatheredShockwave(ctx, x, y, r, r * 0.72, color, '#ffffff', alpha * 0.85, 2.2)
    drawAdditiveGlow(ctx, x, y, 18 * alpha + 6, color, '#ffffff', alpha * 0.55)
    for (let i = 0; i < 6; i++) {
      const a = progress * 3.2 + (i * Math.PI) / 3
      const sx = x + Math.cos(a) * r
      const sy = y + Math.sin(a) * r * 0.72
      drawVelocitySpark(ctx, sx, sy, a + Math.PI * 0.5, 9, 1.4, color, '#ffffff', alpha * 0.85)
    }
  } else if (weaponType === 'bow') {
    const startX = x - 78 + progress * 78
    drawVelocitySpark(ctx, startX, y, 0, 28, 2.4, color, '#ffffff', alpha)
    drawOpticalFlare(ctx, startX + 4, y, 7 * (1 - progress * 0.4), color, '#ffffff', alpha * 0.9, progress * 1.4)
  } else {
    const r = 24 + progress * 9
    const startA = -1.05 + progress * 0.45
    const endA = 1.05 + progress * 0.45
    drawTaperedCrescentSlash(ctx, x - 10, y, r, 8, startA, endA, color, mixWithWhite(color, 0.7), alpha, 1, 0.88)

    const tipX = x - 10 + Math.cos(endA - 0.14) * r
    const tipY = y + Math.sin(endA - 0.14) * r * 0.88
    drawOpticalFlare(ctx, tipX, tipY, 7 * alpha + 2, color, '#ffffff', alpha * 0.9, progress * 2)
  }
  ctx.restore()
}

export function EncounterStageCanvas({
  save,
  enemy,
  phase,
  playerAttackPulse,
  playerSkillColor,
  playerSkillId = null,
  playerHitPulse,
  enemyAttackPulse,
  enemyHitPulse,
  petAttackPulse = 0,
  popups,
  shakeEvent = null,
}: EncounterStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stageWrapperRef = useRef<HTMLDivElement | null>(null)
  const lastShakingStateRef = useRef(false)
  const outcomePhaseRef = useRef<{ phase: string; startedAt: number }>({ phase, startedAt: 0 })
  const latestRef = useRef({
    save,
    enemy,
    phase,
    playerAttackPulse,
    playerSkillColor,
    playerSkillId,
    playerHitPulse,
    enemyAttackPulse,
    enemyHitPulse,
    petAttackPulse,
    popups,
    shakeEvent,
  })
  latestRef.current = {
    save,
    enemy,
    phase,
    playerAttackPulse,
    playerSkillColor,
    playerSkillId,
    playerHitPulse,
    enemyAttackPulse,
    enemyHitPulse,
    petAttackPulse,
    popups,
    shakeEvent,
  }

  useEffect(() => {
    outcomePhaseRef.current = {
      phase,
      startedAt: typeof performance !== 'undefined' ? performance.now() : 0,
    }
  }, [phase])

  useEffect(() => {
    const stageEl = stageWrapperRef.current
    if (!stageEl) return
    if (!shakeEvent) {
      if (lastShakingStateRef.current) {
        lastShakingStateRef.current = false
        stageEl.style.transform = ''
        stageEl.dataset.shaking = 'false'
      }
      return
    }
    const shake = computeShakeFrame(shakeEvent, Math.max(performance.now(), shakeEvent.startedAt))
    if (shake.active) {
      stageEl.style.transform = `translate3d(${shake.dx}px, ${shake.dy}px, 0) rotate(${shake.rotDeg}deg)`
      lastShakingStateRef.current = true
      stageEl.dataset.shaking = 'true'
    }
  }, [shakeEvent])

  useEffect(() => {
    const recent: string[] = []
    return registerCombatAudioHandler((event) => {
      const stageEl = stageWrapperRef.current
      if (!stageEl) return
      recent.push(event.cue)
      if (recent.length > 8) recent.shift()
      stageEl.dataset.lastAudioCue = event.cue
      stageEl.dataset.audioCues = recent.join(',')
    })
  }, [])

  useEffect(() => {
    preloadHeroSheet(normalizeJobId(save.jobId))
  }, [save.jobId])

  useEffect(() => {
    let rafId = 0
    const start = performance.now()

    const draw = (now: number) => {
      const frameNow = performance.now()
      const canvas = canvasRef.current
      const {
        save: s,
        enemy: mon,
        phase: ph,
        playerAttackPulse: pAtk,
        playerSkillColor: pSkillCol,
        playerSkillId: pSkillId,
        playerHitPulse: pHit,
        enemyAttackPulse: eAtk,
        enemyHitPulse: eHit,
        petAttackPulse: petAtk,
        shakeEvent: activeShake,
      } = latestRef.current

      const shake = computeShakeFrame(activeShake, frameNow)
      const stageEl = stageWrapperRef.current
      if (stageEl) {
        if (shake.active) {
          stageEl.style.transform = `translate3d(${shake.dx}px, ${shake.dy}px, 0) rotate(${shake.rotDeg}deg)`
          if (!lastShakingStateRef.current) {
            lastShakingStateRef.current = true
            stageEl.dataset.shaking = 'true'
          }
        } else if (lastShakingStateRef.current) {
          lastShakingStateRef.current = false
          stageEl.style.transform = ''
          stageEl.dataset.shaking = 'false'
        }
      }

      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const w = canvas.width
          const h = canvas.height
          const t = (now - start) / 1000
          const biome: EncounterBiome = mon?.biome ?? 'meadow'
          const pal = BIOME_PALETTE[biome]

          ctx.save()
          if (shake.active) {
            ctx.translate(shake.dx * 0.55, shake.dy * 0.55)
          }

          ctx.imageSmoothingEnabled = true
          ctx.imageSmoothingQuality = 'high'

          // Sky gradient
          const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62)
          grad.addColorStop(0, pal.skyTop)
          grad.addColorStop(1, pal.skyBottom)
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, w, h)

          // Distant pixel hills / silhouettes
          ctx.fillStyle = pal.horizon
          for (let x = 0; x < w; x += 28) {
            const hillH = 14 + Math.round(Math.sin(x * 0.05) * 8)
            ctx.fillRect(x, Math.round(h * 0.56 - hillH), 30, hillH + 8)
          }

          // Arena ground plane
          const groundY = Math.round(h * 0.58)
          ctx.fillStyle = pal.ground
          ctx.fillRect(0, groundY, w, h - groundY)
          ctx.fillStyle = pal.stripe
          for (let row = groundY + 8; row < h; row += 14) {
            ctx.fillRect(0, row, w, 3)
          }

          // Ambient biome motes (soft additive bokeh wisps)
          for (let i = 0; i < 10; i++) {
            const mx = ((i * 53 + t * (12 + (i % 3) * 4)) % (w + 16)) - 8
            const my = 22 + ((i * 31) % (groundY - 20)) + Math.sin(t * 2 + i) * 6
            const moteAlpha = 0.24 + Math.sin(t * 3 + i) * 0.16
            drawAdditiveGlow(ctx, mx, my, 4.5 + (i % 3) * 1.6, pal.particle, '#ffffff', moteAlpha)
          }

          const floorY = Math.round(h * 0.78)
          const heroX = Math.round(w * 0.25)
          const enemyX = Math.round(w * 0.73)

          // --- Hero Sprite ---
          const job = JOBS[normalizeJobId(s.jobId)]
          const equippedWeapon = s.equipment.weapon ? ITEMS[s.equipment.weapon.itemId] : null
          const weaponType: WeaponType = equippedWeapon?.weaponType ?? job.weaponTypes[0] ?? 'stick'
          const weaponColor = equippedWeapon?.color ?? job.colors.accent

          const pAtkAge = (now - pAtk) / 360
          const isPlayerAttacking = pAtk > 0 && pAtkAge >= 0 && pAtkAge < 1
          const pHitAge = (now - pHit) / 220
          const isPlayerHurt = pHit > 0 && pHitAge >= 0 && pHitAge < 1

          const heroStepIn = isPlayerAttacking && pAtkAge < 0.25
          const heroStrike = isPlayerAttacking && pAtkAge >= 0.25
          const heroLunge = isPlayerAttacking ? Math.sin(pAtkAge * Math.PI) * 34 : 0
          const heroShake = isPlayerHurt ? Math.sin(pHitAge * 26) * 5 : 0
          const outcomeElapsed = Math.max(0, (now - outcomePhaseRef.current.startedAt) / 1000)
          const isDefeated = ph === 'DEFEAT'
          const isVictorious = ph === 'VICTORY' && !isPlayerAttacking && !isPlayerHurt
          const heroAction: SpriteAction = isDefeated
            ? 'death'
            : isPlayerHurt && !heroStrike
              ? 'hit'
              : heroStrike
                ? 'attack'
                : heroStepIn
                  ? 'walk'
                  : isVictorious
                    ? 'victory'
                    : 'idle'
          const heroAttackFrame = heroStrike ? Math.min(4, Math.floor(((pAtkAge - 0.25) / 0.75) * 5)) : 0
          const heroFrame = isDefeated
            ? Math.min(4, Math.floor(outcomeElapsed * 6))
            : heroAction === 'hit'
              ? Math.min(2, Math.floor(pHitAge * 3))
              : heroStrike
                ? heroAttackFrame
                : heroStepIn
                  ? Math.floor(pAtkAge * 24) % 6
                  : isVictorious
                    ? Math.floor(outcomeElapsed * 6) % 5
                    : Math.sin(t * 1.4) > 0.96
                      ? -1
                      : Math.floor(t * (ph === 'FIGHTING' ? 3.2 : 2.2)) % 4
          const extV2 = sanitizeExtV2(s.extV2)
          const prem = sanitizePremiumState(s.premium, {
            characterId: 'slot_1',
            diamonds: s.diamonds ?? 0,
            ownedGemItems: s.ownedGemItems,
            equippedGemFashion: s.equippedGemFashion,
            unlockedCosmetics: extV2.unlockedCosmetics,
            equippedWing: extV2.equippedWing,
            equippedWeaponSkin: extV2.equippedWeaponSkin,
          })
          const stageLoadout = resolveFashionLoadoutFromSave({
            premium: prem,
            equippedGemFashion: s.equippedGemFashion,
            extV2,
          })
          const styledJobColors = jobHumanColors(job.id, job.colors, false)
          const heroDrawable = resolveHumanDrawable(
            styledJobColors,
            'right',
            heroFrame,
            weaponType,
            weaponColor,
            heroStrike,
            heroAction,
            heroAttackFrame,
            stageLoadout,
            t,
          )
          const isGmEpic = Boolean(heroDrawable.gmReady)
          const heroHd = heroDrawable.hdScale
          const heroTargetHeight = heroDrawable.sheetSpec?.worldHeight
            ? Math.round(82 * (heroDrawable.sheetSpec.worldHeight / 33))
            : isGmEpic
              ? 112
              : 82
          const heroScale = isGmEpic
            ? Math.max(1.5, Math.min(3.0, heroTargetHeight / Math.max(1, heroDrawable.height)))
            : heroTargetHeight / Math.max(1, heroDrawable.height)
          const hw = heroDrawable.width * heroScale
          const hh = heroDrawable.height * heroScale
          const heroFootOffset =
            heroDrawable.sheetSpec?.footPadFrac !== undefined
              ? heroDrawable.sheetSpec.footPadFrac * hh
              : isGmEpic
                ? 9 * heroScale
                : 2 * heroScale * heroHd

          // Hero shadow
          ctx.fillStyle = 'rgba(0,0,0,0.36)'
          ctx.beginPath()
          ctx.ellipse(heroX + heroLunge, floorY + 2, 22, 7, 0, 0, Math.PI * 2)
          ctx.fill()

          if ((s.rebirthCount ?? 0) > 0 && ph !== 'DEFEAT') {
            drawRebirthAura(ctx, {
              x: heroX + heroLunge + heroShake,
              y: floorY,
              timeSec: t,
              rebirthCount: s.rebirthCount ?? 0,
              radiusX: 28,
              spriteHeight: hh,
              alphaScale: isPlayerHurt ? 0.65 : 1,
              layer: 'back',
            })
          }

          ctx.save()
          if (ph === 'DEFEAT') ctx.globalAlpha = 0.45
          else if (isPlayerHurt) ctx.globalAlpha = 0.65
          ctx.translate(heroX + heroLunge + heroShake, floorY)
          drawHeroDrawableWithFashion({
            ctx,
            jobId: job.id,
            drawable: heroDrawable,
            loadout: stageLoadout,
            dir: 'right',
            action: heroAction,
            frame: heroFrame,
            dx: Math.round(-hw / 2),
            dy: Math.round(-hh + heroFootOffset),
            dw: hw,
            dh: hh,
            timeSec: t,
            drawBase: () =>
              drawResolvedDrawable(ctx, heroDrawable, Math.round(-hw / 2), Math.round(-hh + heroFootOffset), hw, hh),
          })
          ctx.restore()

          if ((s.rebirthCount ?? 0) > 0 && ph !== 'DEFEAT') {
            drawRebirthAura(ctx, {
              x: heroX + heroLunge + heroShake,
              y: floorY,
              timeSec: t,
              rebirthCount: s.rebirthCount ?? 0,
              radiusX: 28,
              spriteHeight: hh,
              alphaScale: isPlayerHurt ? 0.65 : 1,
              layer: 'front',
            })
          }

          // --- Active Combat Pet Sprite (2D Pet / ผอบ Model) ---
          const activePet = getActivePetBonuses(s.petState, s.equippedGemCompanion, s.ownedGemItems)
          const petX = heroX - 54 + Math.sin(t * 2.5) * 4
          const petY = floorY - 12 + Math.sin(t * 4) * 4
          if (activePet) {
            const petBoltAge = (now - petAtk) / 260
            const petIsAttacking = petAtk > 0 && petBoltAge >= 0 && petBoltAge < 1.3
            const petAction: SpriteAction = petIsAttacking ? 'attack' : ph === 'FIGHTING' ? 'follow' : 'idle'
            const petAtkFrame = petIsAttacking ? Math.min(3, Math.floor((petBoltAge / 1.3) * 4)) : 0
            const petFrame = petIsAttacking ? petAtkFrame : Math.floor(t * 3.2) % 6
            const pImg = petSprite(
              activePet.petId,
              'right',
              petAction,
              petFrame,
              petAtkFrame,
              activePet.level,
              activePet.stars,
            )
            const pHd = pImg.dataset?.hdScale ? Number(pImg.dataset.hdScale) : 1
            const pScale = 1.9 / Math.max(1, pHd)
            const pw = Math.round(pImg.width * pScale)
            const phPx = Math.round(pImg.height * pScale)

            ctx.fillStyle = 'rgba(0,0,0,0.28)'
            ctx.beginPath()
            ctx.ellipse(petX, floorY + 1, 14, 4.5, 0, 0, Math.PI * 2)
            ctx.fill()

            if (pImg.width > 0 && pImg.height > 0) {
              ctx.drawImage(pImg, Math.round(petX - pw / 2), Math.round(petY - phPx + 6), pw, phPx)
            }

            if (petAtk > 0 && petBoltAge >= 0 && petBoltAge < 1 && mon) {
              const targetX = enemyX
              const targetY = floorY - 36
              const bx = petX + (targetX - petX) * petBoltAge
              const by = petY + (targetY - petY) * petBoltAge - Math.sin(petBoltAge * Math.PI) * 10
              const angle = Math.atan2(targetY - petY, targetX - petX)
              const boltColor = activePet.def.colors.accent
              drawVelocitySpark(ctx, bx, by, angle, 28, 3.2, boltColor, '#ffffff', 0.92)
              drawAdditiveGlow(ctx, bx, by, 14, boltColor, '#ffffff', 0.85)
              drawOpticalFlare(ctx, bx, by, 9, boltColor, '#ffffff', 0.95, petBoltAge * 4)
            }
          }

          // --- Monster Sprite ---
          if (mon) {
            const eAtkAge = (now - eAtk) / 360
            const isEnemyAttacking = eAtk > 0 && eAtkAge >= 0 && eAtkAge < 1
            const eHitAge = (now - eHit) / 220
            const isEnemyHurt = eHit > 0 && eHitAge >= 0 && eHitAge < 1
            const isDead = mon.hp <= 0 || ph === 'VICTORY'

            const mSpec = getMonsterModelSpec(mon.def.id, mon.def.sprite, mon.def.color)
            const flying = mSpec.flying
            const mHover = flying ? Math.sin(t * 4.2) * 5.5 - (mon.def.boss ? 8 : 10) : 0
            const mLunge = isEnemyAttacking ? -Math.sin(eAtkAge * Math.PI) * 36 : 0
            const mShake = isEnemyHurt ? Math.sin(eHitAge * 28) * 6 : 0
            const mStepIn = isEnemyAttacking && eAtkAge < 0.25
            const mStrike = isEnemyAttacking && eAtkAge >= 0.25
            const mAction: SpriteAction = mStrike ? 'attack' : mStepIn ? 'walk' : ph === 'FIGHTING' && flying ? 'walk' : 'idle'
            const atkCount = getCatalogMonsterFrameCount(mon.def.id, 'attack', 'left')
            const walkCount = getCatalogMonsterFrameCount(mon.def.id, 'walk', 'left')
            const idleCount = getCatalogMonsterFrameCount(mon.def.id, 'idle', 'left')
            const mAtkFrame = mStrike ? Math.min(atkCount - 1, Math.floor(((eAtkAge - 0.25) / 0.75) * atkCount)) : 0
            const mFrame = mStrike
              ? mAtkFrame
              : mStepIn
                ? Math.floor(eAtkAge * 24) % walkCount
                : flying
                  ? Math.floor(t * 7.5) % walkCount
                  : Math.floor(t * 5.0) % idleCount
            const mDrawable = resolveMonsterDrawable(
              mon.def.sprite,
              mon.def.color,
              mFrame,
              mStrike,
              mAction,
              'left',
              mAtkFrame,
              mon.def.id,
            )

            const targetHeight = mon.rarity === 'boss' || mon.def.boss ? 94 : mon.rarity === 'elite' ? 82 : 74
            const baseMonsterScale = targetHeight / Math.max(1, mDrawable.height)
            const mw = mDrawable.width * baseMonsterScale
            const mh = mDrawable.height * baseMonsterScale

            // Shadow
            ctx.fillStyle = 'rgba(0,0,0,0.38)'
            ctx.beginPath()
            ctx.ellipse(enemyX + mLunge, floorY + 2, mw * 0.36, 8, 0, 0, Math.PI * 2)
            ctx.fill()

            // Rarity aura (modern feathered ground seal)
            if (!isDead && (mon.rarity !== 'normal' || mon.def.boss)) {
              const auraCol = mon.rarity === 'boss' || mon.def.boss ? (mSpec.auraColor || '#f5c441') : '#c77dff'
              const auraPulse = 0.48 + Math.sin(t * 5) * 0.2
              drawFeatheredShockwave(ctx, enemyX + mLunge, floorY + 1, mw * 0.48, 11.5, auraCol, '#ffffff', auraPulse, 1.8)
            }

            ctx.save()
            if (isDead) {
              ctx.globalAlpha = 0.22
            } else if (mon.def.sprite === 'ghost') {
              ctx.globalAlpha = 0.8
            }
            ctx.translate(enemyX + mLunge + mShake, floorY + mHover)
            if (isDead) {
              ctx.rotate(0.45)
              ctx.scale(1.15, 0.45)
            }
            const mHd = mDrawable.hdScale
            const mFootOffset =
              mDrawable.sheetSpec?.footPadFrac !== undefined
                ? mDrawable.sheetSpec.footPadFrac * mh
                : 2 * baseMonsterScale * mHd
            drawResolvedDrawable(ctx, mDrawable, Math.round(-mw / 2), Math.round(-mh + mFootOffset), mw, mh)

            if (isEnemyHurt && !isDead) {
              ctx.globalAlpha = 0.55
              ctx.fillStyle = '#ffffff'
              ctx.beginPath()
              ctx.ellipse(0, -mh / 2, mw * 0.34, mh * 0.34, 0, 0, Math.PI * 2)
              ctx.fill()
            }
            ctx.restore()

            const vfxDurationMs = getCombatVfxDurationMs(job.id, pSkillId ?? null)
            const pVfxAge = (now - pAtk) / Math.max(260, vfxDurationMs)
            const isPlayerVfxActive = pAtk > 0 && pVfxAge >= 0 && pVfxAge < 1
            if (isPlayerVfxActive) {
              drawStageSkillEffect(ctx, {
                jobId: job.id,
                heroX: heroX + heroLunge,
                heroY: floorY,
                enemyX: enemyX - 10,
                enemyY: floorY - mh * 0.45,
                floorY,
                skillId: pSkillId ?? null,
                weaponType,
                progress: pVfxAge,
                color: pSkillCol || weaponColor || '#ffd60a',
              })
            }
            if (isEnemyAttacking) {
              const enemyFxType: WeaponType =
                mon.def.sprite === 'demon' || mon.def.sprite === 'ghost'
                  ? 'staff'
                  : mon.def.sprite === 'abyss_knight' || mon.def.sprite === 'gale_sentinel'
                    ? 'sword'
                    : 'dagger'
              const enemyFxColor = mSpec.accentColor || '#ff6b6b'
              drawSlashEffect(ctx, heroX + 12, floorY - hh * 0.45, enemyFxType, eAtkAge, enemyFxColor)
            }
          }

          // Impact particle burst & flash for critical hits / high-damage strikes
          if (shake.active && activeShake) {
            const burstAge = Math.min(
              1,
              Math.max(0, (frameNow - activeShake.startedAt) / Math.max(1, activeShake.durationMs)),
            )
            const burstOriginX = enemyX - 6
            const burstOriginY = floorY - 38
            const burstAlpha = Math.max(0, 1 - burstAge)
            const burstColor = activeShake.isCrit ? '#ffd60a' : '#ff9f1c'
            const sparkCount = activeShake.isCrit ? 14 : 10
            const shockR = 10 + burstAge * (activeShake.isCrit ? 42 : 30) * (0.85 + activeShake.intensity * 0.4)

            drawFeatheredShockwave(
              ctx,
              burstOriginX,
              burstOriginY,
              shockR,
              shockR * 0.78,
              burstColor,
              '#ffffff',
              burstAlpha * 0.85,
              activeShake.isCrit ? 3.2 : 2.2,
            )
            drawOpticalFlare(
              ctx,
              burstOriginX,
              burstOriginY,
              (activeShake.isCrit ? 22 : 14) * (1 - burstAge * 0.45),
              burstColor,
              '#ffffff',
              burstAlpha * 0.95,
              burstAge * 1.8,
            )

            for (let i = 0; i < sparkCount; i++) {
              const angle = (i / sparkCount) * Math.PI * 2 + (activeShake.id % 5) * 0.4
              const dist = (10 + (i % 3) * 9) * burstAge * (0.85 + activeShake.intensity * 0.65)
              const px = burstOriginX + Math.cos(angle) * dist
              const py = burstOriginY + Math.sin(angle) * dist * 0.78
              const sColor = i % 2 === 0 ? burstColor : rgba('#ffffff', 0.95)
              drawVelocitySpark(
                ctx,
                px,
                py,
                angle,
                (activeShake.isCrit ? 15 : 10) * (1 - burstAge * 0.35),
                activeShake.isCrit && i % 3 === 0 ? 2.4 : 1.7,
                sColor,
                '#ffffff',
                burstAlpha,
              )
            }

            if (shake.flashAlpha > 0) {
              ctx.save()
              ctx.globalAlpha = shake.flashAlpha
              ctx.fillStyle = activeShake.isCrit ? '#ffd60a' : '#ffffff'
              ctx.fillRect(-16, -16, w + 32, h + 32)
              ctx.restore()
            }
          }

          ctx.restore()
        }
      }
      rafId = requestAnimationFrame(draw)
    }

    rafId = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(rafId)
  }, [])

  return (
    <div
      ref={stageWrapperRef}
      data-testid="arena-stage"
      data-shaking="false"
      data-shake-count={shakeEvent?.id ?? 0}
      data-shake-reason={shakeEvent?.reason ?? 'none'}
      className="relative w-full overflow-hidden border-2 border-[#0e0f1a] bg-[#0e0f1a] will-change-transform"
    >
      <canvas
        ref={canvasRef}
        width={560}
        height={230}
        aria-label="เวทีต่อสู้ Pixel Quest"
        className="block h-48 w-full object-cover sm:h-56"
      />

      {/* Crisp floating damage & combat text overlay */}
      <div
        aria-live="off"
        className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none"
      >
        <AnimatePresence>
          {popups.map((pop) => {
            const isEnemyTarget = pop.target === 'enemy'
            const durationSec = pop.durationMs / 1000
            const riseY = pop.crit ? -58 : -46
            return (
              <motion.div
                key={pop.id}
                data-testid="arena-floating-damage"
                data-target={pop.target}
                data-kind={pop.kind}
                data-amount={pop.amount}
                initial={{
                  opacity: 0,
                  x: pop.offsetX,
                  y: pop.offsetY + 10,
                  scale: pop.crit ? 0.55 : 0.75,
                }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  x: [
                    pop.offsetX,
                    pop.offsetX + pop.arcX * 0.45,
                    pop.offsetX + pop.arcX * 0.8,
                    pop.offsetX + pop.arcX,
                  ],
                  y: [
                    pop.offsetY + 8,
                    pop.offsetY + riseY * 0.45,
                    pop.offsetY + riseY * 0.82,
                    pop.offsetY + riseY,
                  ],
                  scale: pop.crit ? [0.6, 1.38, 1.06, 0.96] : [0.78, 1.2, 1.0, 0.94],
                }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: durationSec,
                  times: [0, 0.16, 0.68, 1],
                  ease: 'easeOut',
                }}
                style={{
                  left: isEnemyTarget ? '73%' : '25%',
                  top: isEnemyTarget ? '42%' : '45%',
                  color: pop.color,
                  textShadow:
                    `-2px -2px 0 ${pop.outlineColor || '#0e0f1a'}, 2px -2px 0 ${pop.outlineColor || '#0e0f1a'}, -2px 2px 0 ${pop.outlineColor || '#0e0f1a'}, 2px 2px 0 ${pop.outlineColor || '#0e0f1a'}, 0 -2px 0 ${pop.outlineColor || '#0e0f1a'}, 0 2px 0 ${pop.outlineColor || '#0e0f1a'}, -2px 0 0 ${pop.outlineColor || '#0e0f1a'}, 2px 0 0 ${pop.outlineColor || '#0e0f1a'}, 0 4px 0 rgba(0,0,0,0.7)`,
                }}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center whitespace-nowrap font-bold leading-none"
              >
                {pop.badge && (
                  <span
                    className={`mb-1 rounded-sm px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase shadow sm:text-[10px] ${
                      pop.soulCrit
                        ? 'border border-cyan-300 bg-cyan-950/95 text-cyan-200'
                        : pop.crit
                          ? 'border border-amber-300 bg-amber-950/95 text-amber-200'
                          : pop.kind === 'skill'
                            ? 'border border-orange-400/80 bg-orange-950/90 text-orange-200'
                            : 'border border-slate-500/70 bg-slate-950/90 text-slate-200'
                    }`}
                  >
                    {pop.badge}
                  </span>
                )}
                <span
                  className={
                    pop.soulCrit
                      ? 'text-3xl font-black tracking-tight tabular-nums sm:text-4xl'
                      : pop.crit
                        ? 'text-2xl font-black tracking-tight tabular-nums sm:text-3xl'
                        : pop.kind === 'pet'
                          ? 'text-base tabular-nums sm:text-lg'
                          : 'text-lg font-extrabold tabular-nums sm:text-2xl'
                  }
                >
                  {pop.text}
                </span>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
