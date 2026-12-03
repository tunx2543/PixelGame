import { normalizeJobId, normalizeSkillId, type JobId } from './data'
import {
  drawAdditiveGlow,
  drawFeatheredShockwave,
  drawHexShieldDome,
  drawModernMagicSeal,
  drawOpticalFlare,
  drawSpectralAfterimage,
  drawTaperedCrescentSlash,
  drawVelocitySpark,
  drawVolumetricBeam,
  mixWithWhite,
  rgba,
} from './vfx-textures'

export type CombatVfxTier = 'basic' | 'special' | 'ultimate'

export type CombatVfxPhase =
  | 'preparation'
  | 'casting'
  | 'attack'
  | 'impact'
  | 'explosion'
  | 'fadeout'

export type CombatParticleShape =
  | 'spark'
  | 'petal'
  | 'coin'
  | 'bubble'
  | 'shard'
  | 'ember'
  | 'feather'
  | 'spirit'
  | 'droplet'
  | 'ring_mote'

export interface ClassPalette {
  primary: string
  secondary: string
  tertiary: string
  dark: string
  glow: string
}

export interface TierVfxSpec {
  tier: CombatVfxTier
  name: string
  pattern: string
  durationSec: number
  label: string
  particleShape: CombatParticleShape
}

export interface ClassCombatVfxProfile {
  jobId: JobId
  displayName: string
  palette: ClassPalette
  basic: TierVfxSpec
  special: TierVfxSpec
  ultimate: TierVfxSpec
}

export const MAX_COMBAT_PARTICLES = 180

export const CLASS_COMBAT_VFX_PROFILES: Record<JobId, ClassCombatVfxProfile> = {
  novice: {
    jobId: 'novice',
    displayName: 'Wayfarer',
    palette: {
      primary: '#e2e8f0',
      secondary: '#38bdf8',
      tertiary: '#ffffff',
      dark: '#1e3a5f',
      glow: '#7dd3fc',
    },
    basic: {
      tier: 'basic',
      name: 'Traveler Slash',
      pattern: 'wayfarer_basic_slash',
      durationSec: 0.34,
      label: 'ฟันอาวุธพื้นฐานพร้อมประกายแสงสีเงินฟ้า',
      particleShape: 'spark',
    },
    special: {
      tier: 'special',
      name: 'Adventurer Strike',
      pattern: 'wayfarer_adventurer_strike',
      durationSec: 0.78,
      label: 'ปล่อยคลื่นพลังนักผจญภัยสีเงิน-ฟ้าพุ่งปะทะ',
      particleShape: 'spark',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Rising Courage',
      pattern: 'wayfarer_rising_courage',
      durationSec: 1.85,
      label: 'ปลดปล่อยคลื่นพลังกล้าหาญรอบตัวพร้อมวงแสงสีเงินขาว',
      particleShape: 'ring_mote',
    },
  },
  swordsman: {
    jobId: 'swordsman',
    displayName: 'Vanguard',
    palette: {
      primary: '#cbd5e1',
      secondary: '#38bdf8',
      tertiary: '#2563eb',
      dark: '#172554',
      glow: '#60a5fa',
    },
    basic: {
      tier: 'basic',
      name: 'Sword Slash',
      pattern: 'vanguard_sword_slash',
      durationSec: 0.38,
      label: 'ฟันดาบโค้งสีเงินน้ำเงินคมชัด',
      particleShape: 'spark',
    },
    special: {
      tier: 'special',
      name: 'Whirlwind Blade',
      pattern: 'vanguard_whirlwind_blade',
      durationSec: 0.88,
      label: 'หมุนตัวฟันพายุดาบสีน้ำเงิน-เงินเป็นวงกว้าง',
      particleShape: 'shard',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Heaven Splitter',
      pattern: 'vanguard_heaven_splitter',
      durationSec: 2.05,
      label: 'อัญเชิญดาบยักษ์แห่งฟากฟ้าฟันลงพื้นเกิดคลื่นกระแทก',
      particleShape: 'shard',
    },
  },
  mage: {
    jobId: 'mage',
    displayName: 'Arcanist',
    palette: {
      primary: '#a855f7',
      secondary: '#3b82f6',
      tertiary: '#22d3ee',
      dark: '#2e1065',
      glow: '#c084fc',
    },
    basic: {
      tier: 'basic',
      name: 'Arcane Bolt',
      pattern: 'arcanist_arcane_bolt',
      durationSec: 0.42,
      label: 'ยิงลูกพลังเวทอาร์เคนสีม่วงฟ้าพร้อมหางประกาย',
      particleShape: 'ring_mote',
    },
    special: {
      tier: 'special',
      name: 'Crystal Burst',
      pattern: 'arcanist_crystal_burst',
      durationSec: 0.94,
      label: 'เรียกคริสตัลเวทม่วง-ฟ้าปะทุระเบิดรอบเป้าหมาย',
      particleShape: 'shard',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Astral Tempest',
      pattern: 'arcanist_astral_tempest',
      durationSec: 2.2,
      label: 'เปิดมหาพายุวงเวทดาราจักรม่วง-ครามหมุนวนถล่มพื้นที่',
      particleShape: 'shard',
    },
  },
  archer: {
    jobId: 'archer',
    displayName: 'Windstalker',
    palette: {
      primary: '#10b981',
      secondary: '#86efac',
      tertiary: '#ecfccb',
      dark: '#064e3b',
      glow: '#34d399',
    },
    basic: {
      tier: 'basic',
      name: 'Gale Arrow',
      pattern: 'windstalker_arrow_shot',
      durationSec: 0.36,
      label: 'ยิงศรสายลมมรกตพร้อมเส้นแสงตามวิถี',
      particleShape: 'feather',
    },
    special: {
      tier: 'special',
      name: 'Multi Arrow',
      pattern: 'windstalker_multi_arrow',
      durationSec: 0.86,
      label: 'ยิงธนูสายลมหลายดอกต่อเนื่องเจาะทะลุ',
      particleShape: 'feather',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Celestial Rain',
      pattern: 'windstalker_celestial_rain',
      durationSec: 2.1,
      label: 'เปิดวงเวทสายลมเหนือฟ้าเรียกฝนธนูมรกตโปรยกระหน่ำ',
      particleShape: 'feather',
    },
  },
  cleric: {
    jobId: 'cleric',
    displayName: 'Luminary',
    palette: {
      primary: '#ffffff',
      secondary: '#f59e0b',
      tertiary: '#fde047',
      dark: '#78350f',
      glow: '#fef08a',
    },
    basic: {
      tier: 'basic',
      name: 'Holy Light',
      pattern: 'luminary_holy_light',
      durationSec: 0.4,
      label: 'ปล่อยแสงศักดิ์สิทธิ์สีขาว-ทองกระทบเป้าหมาย',
      particleShape: 'feather',
    },
    special: {
      tier: 'special',
      name: 'Sacred Heal',
      pattern: 'luminary_sacred_heal',
      durationSec: 0.95,
      label: 'กางวงเวทแสงทองศักดิ์สิทธิ์เยียวยาและชำระล้าง',
      particleShape: 'ring_mote',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Divine Judgment',
      pattern: 'luminary_divine_judgment',
      durationSec: 2.25,
      label: 'เรียกเสาแสงมหาพิพากษาจากสวรรค์สาดส่องลงพื้น',
      particleShape: 'feather',
    },
  },
  merchant: {
    jobId: 'merchant',
    displayName: 'Goldweaver',
    palette: {
      primary: '#fbbf24',
      secondary: '#fef08a',
      tertiary: '#f97316',
      dark: '#7c2d12',
      glow: '#fcd34d',
    },
    basic: {
      tier: 'basic',
      name: 'Coin Strike',
      pattern: 'goldweaver_coin_strike',
      durationSec: 0.36,
      label: 'โจมตีด้วยเหรียญทองกระแทกประกายสีทองส้ม',
      particleShape: 'coin',
    },
    special: {
      tier: 'special',
      name: 'Golden Explosion',
      pattern: 'goldweaver_golden_explosion',
      durationSec: 0.9,
      label: 'ระเบิดเหรียญทองคำกระจายรอบทิศ',
      particleShape: 'coin',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Treasure Storm',
      pattern: 'goldweaver_treasure_storm',
      durationSec: 2.2,
      label: 'พายุเหรียญทองคำและหีบสมบัติระเบิดพลังมั่งคั่ง',
      particleShape: 'coin',
    },
  },
  thief: {
    jobId: 'thief',
    displayName: 'Nightveil',
    palette: {
      primary: '#a855f7',
      secondary: '#581c87',
      tertiary: '#e9d5ff',
      dark: '#18181b',
      glow: '#9333ea',
    },
    basic: {
      tier: 'basic',
      name: 'Shadow Dagger',
      pattern: 'nightveil_shadow_dagger',
      durationSec: 0.3,
      label: 'ตวัดมีดเงาสีดำ-ม่วงฉับไวทิ้งรอยเงา',
      particleShape: 'spirit',
    },
    special: {
      tier: 'special',
      name: 'Phantom Dash',
      pattern: 'nightveil_phantom_dash',
      durationSec: 0.8,
      label: 'พุ่งทะลุเป้าหมายทิ้งร่างเงาซ้อนสีม่วงเข้ม',
      particleShape: 'spirit',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Shadow Execution',
      pattern: 'nightveil_shadow_execution',
      durationSec: 2.0,
      label: 'แยกร่างเงาสี่ทิศพุ่งสะบั้นสังหารพร้อมกัน',
      particleShape: 'spirit',
    },
  },
  kensei: {
    jobId: 'kensei',
    displayName: 'Shinkage',
    palette: {
      primary: '#ef4444',
      secondary: '#ffffff',
      tertiary: '#f9a8d4',
      dark: '#450a0a',
      glow: '#f43f5e',
    },
    basic: {
      tier: 'basic',
      name: 'Katana Slash',
      pattern: 'shinkage_katana_slash',
      durationSec: 0.31,
      label: 'ฟันคาตานะสีแดง-ขาวรวดเร็วเฉียบคม',
      particleShape: 'petal',
    },
    special: {
      tier: 'special',
      name: 'Cross Blade',
      pattern: 'shinkage_cross_blade',
      durationSec: 0.84,
      label: 'ฟันไขว้รูปตัว X สีแดงขาวพร้อมกลีบแสงชมพูอ่อน',
      particleShape: 'petal',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Thousand Petals',
      pattern: 'shinkage_thousand_petals',
      durationSec: 2.3,
      label: 'ระดมฟันคาตานะนับไม่ถ้วนกลางพายุกลีบดอกไม้เรืองแสง',
      particleShape: 'petal',
    },
  },
  iron_fist: {
    jobId: 'iron_fist',
    displayName: 'Titanfist',
    palette: {
      primary: '#f97316',
      secondary: '#dc2626',
      tertiary: '#fbbf24',
      dark: '#451a03',
      glow: '#fb923c',
    },
    basic: {
      tier: 'basic',
      name: 'Heavy Punch',
      pattern: 'titanfist_heavy_punch',
      durationSec: 0.36,
      label: 'ต่อยหนักอัดคลื่นกระแทกส้มแดงและสะเก็ดไฟ',
      particleShape: 'ember',
    },
    special: {
      tier: 'special',
      name: 'Meteor Fist',
      pattern: 'titanfist_meteor_fist',
      durationSec: 0.92,
      label: 'หมัดเพลิงขนาดใหญ่พุ่งซัดกระแทกเป้าหมาย',
      particleShape: 'ember',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Earthbreaker',
      pattern: 'titanfist_earthbreaker',
      durationSec: 2.15,
      label: 'กระโดดทุบพื้นจนแผ่นดินแตกร้าวลาวาสีส้มทอง',
      particleShape: 'ember',
    },
  },
  wicked_necromancer: {
    jobId: 'wicked_necromancer',
    displayName: 'Grimcaller',
    palette: {
      primary: '#9333ea',
      secondary: '#1e3a8a',
      tertiary: '#d8b4fe',
      dark: '#0f0b1a',
      glow: '#a855f7',
    },
    basic: {
      tier: 'basic',
      name: 'Dark Soul',
      pattern: 'grimcaller_dark_soul',
      durationSec: 0.44,
      label: 'ยิงลูกพลังวิญญาณม่วงดำจากคัมภีร์มนตร์ดำ',
      particleShape: 'spirit',
    },
    special: {
      tier: 'special',
      name: 'Soul Prison',
      pattern: 'grimcaller_soul_prison',
      durationSec: 0.98,
      label: 'วงเวทคำสาปขังวิญญาณพร้อมเงาแมวดำต้องสาป',
      particleShape: 'spirit',
    },
    ultimate: {
      tier: 'ultimate',
      name: "Reaper's Domain",
      pattern: 'grimcaller_reapers_domain',
      durationSec: 2.35,
      label: 'อัญเชิญวิญญาณมืดและเงาปีศาจโจมตีรอบอาณาเขตอเวจี',
      particleShape: 'spirit',
    },
  },
  the_king: {
    jobId: 'the_king',
    displayName: 'High Sovereign',
    palette: {
      primary: '#fbbf24',
      secondary: '#ffffff',
      tertiary: '#dc2626',
      dark: '#450a0a',
      glow: '#fde047',
    },
    basic: {
      tier: 'basic',
      name: 'Royal Slash',
      pattern: 'sovereign_royal_slash',
      durationSec: 0.4,
      label: 'ฟันดาบราชันย์สีทอง-ขาว-แดงสง่างาม',
      particleShape: 'spark',
    },
    special: {
      tier: 'special',
      name: "King's Authority",
      pattern: 'sovereign_kings_authority',
      durationSec: 0.94,
      label: 'แผ่คลื่นพลังอำนาจราชวงศ์ทองคำรอบกาย',
      particleShape: 'ring_mote',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Imperial Judgment',
      pattern: 'sovereign_imperial_judgment',
      durationSec: 2.4,
      label: 'อัญเชิญดาบราชันย์ขนาดยักษ์ฟันพิพากษาจากฟากฟ้า',
      particleShape: 'spark',
    },
  },
  sinister: {
    jobId: 'sinister',
    displayName: 'Dreadfang',
    palette: {
      primary: '#dc2626',
      secondary: '#9f1239',
      tertiary: '#fda4af',
      dark: '#09090b',
      glow: '#ef4444',
    },
    basic: {
      tier: 'basic',
      name: 'Demon Claw',
      pattern: 'dreadfang_demon_claw',
      durationSec: 0.32,
      label: 'ฟาดกรงเล็บปีศาจสีดำ-แดงเฉือนเป้าหมาย',
      particleShape: 'ember',
    },
    special: {
      tier: 'special',
      name: 'Abyss Burst',
      pattern: 'dreadfang_abyss_burst',
      durationSec: 0.9,
      label: 'ระเบิดพลังอสูรสีแดงทมิฬกระจายออกรอบจุดปะทะ',
      particleShape: 'shard',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Infernal Awakening',
      pattern: 'dreadfang_infernal_awakening',
      durationSec: 2.2,
      label: 'ปลดปล่อยออร่าปีศาจชั่วขณะและระเบิดเพลิงทมิฬโลหิต',
      particleShape: 'ember',
    },
  },
  templar: {
    jobId: 'templar',
    displayName: 'Aegis Knight',
    palette: {
      primary: '#ffffff',
      secondary: '#cbd5e1',
      tertiary: '#fbbf24',
      dark: '#1e293b',
      glow: '#fde047',
    },
    basic: {
      tier: 'basic',
      name: 'Holy Shield Strike',
      pattern: 'aegis_shield_strike',
      durationSec: 0.38,
      label: 'กระแทกโล่แสงศักดิ์สิทธิ์สีขาว-เงิน-ทอง',
      particleShape: 'spark',
    },
    special: {
      tier: 'special',
      name: 'Sacred Barrier',
      pattern: 'aegis_sacred_barrier',
      durationSec: 0.96,
      label: 'สร้างโดมโล่แสงหกเหลี่ยมปกป้องและสะท้อนศัตรู',
      particleShape: 'ring_mote',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Aegis Dominion',
      pattern: 'aegis_dominion',
      durationSec: 2.25,
      label: 'กางวงแหวนปราการศักดิ์สิทธิ์ขนาดใหญ่กระแทกศัตรูรอบทิศ',
      particleShape: 'ring_mote',
    },
  },
  nekobaku: {
    jobId: 'nekobaku',
    displayName: 'Pawchemist',
    palette: {
      primary: '#f472b6',
      secondary: '#38bdf8',
      tertiary: '#a855f7',
      dark: '#3b0764',
      glow: '#f9a8d4',
    },
    basic: {
      tier: 'basic',
      name: 'Potion Shot',
      pattern: 'pawchemist_potion_shot',
      durationSec: 0.38,
      label: 'ยิงพลังงานขวดยาเรืองแสงชมพู-ฟ้า',
      particleShape: 'bubble',
    },
    special: {
      tier: 'special',
      name: 'Alchemy Bomb',
      pattern: 'pawchemist_alchemy_bomb',
      durationSec: 0.94,
      label: 'ปาขวดยาเคมีหลากสีระเบิดฟองปะทุ',
      particleShape: 'bubble',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Mad Alchemist',
      pattern: 'pawchemist_mad_alchemist',
      durationSec: 2.25,
      label: 'กระหน่ำขวดยาระเบิดลูกโซ่หลากสีสันทั่วสนามรบ',
      particleShape: 'bubble',
    },
  },
  mamushi: {
    jobId: 'mamushi',
    displayName: 'Venomblade',
    palette: {
      primary: '#22c55e',
      secondary: '#9333ea',
      tertiary: '#bef264',
      dark: '#09090b',
      glow: '#4ade80',
    },
    basic: {
      tier: 'basic',
      name: 'Venom Strike',
      pattern: 'venomblade_venom_strike',
      durationSec: 0.32,
      label: 'ฟันมีดพิษสีเขียว-ม่วงพร้อมหยดพิษกระเซ็น',
      particleShape: 'droplet',
    },
    special: {
      tier: 'special',
      name: 'Serpent Fang',
      pattern: 'venomblade_serpent_fang',
      durationSec: 0.9,
      label: 'พุ่งโจมตีด้วยคมเขี้ยวอสรพิษพิษสีมรกต',
      particleShape: 'droplet',
    },
    ultimate: {
      tier: 'ultimate',
      name: 'Toxic Dominion',
      pattern: 'venomblade_toxic_dominion',
      durationSec: 2.25,
      label: 'แผ่บ่อหมอกพิษและเรียกอสรพิษเงายักษ์พุ่งขย้ำ',
      particleShape: 'droplet',
    },
  },
}

export const SKILL_COMBAT_TIER_MAP: Record<string, CombatVfxTier> = {
  // novice
  power: 'special',
  'first-aid': 'special',
  'wayfarer-rush': 'special',
  'wayfarer-crescent': 'ultimate',
  // swordsman
  bash: 'special',
  whirl: 'special',
  'vanguard-pierce': 'special',
  'vanguard-breaker': 'ultimate',
  // mage
  firebolt: 'special',
  'arcane-ward': 'special',
  meteor: 'special',
  'astral-nova': 'ultimate',
  // archer
  double: 'special',
  rain: 'ultimate',
  'wind-snipe': 'special',
  'gale-volley': 'special',
  // cleric
  'grace-heal': 'special',
  'holy-bolt': 'special',
  'radiant-cross': 'special',
  sanctuary: 'ultimate',
  // merchant
  'gold-strike': 'special',
  'cart-strike': 'special',
  'golden-barrier': 'special',
  'prosperity-rain': 'ultimate',
  // thief
  dblatk: 'special',
  backstab: 'special',
  'shadow-mark': 'special',
  'veil-execution': 'ultimate',
  // kensei
  'kensei-flash': 'special',
  iaijutsu: 'special',
  'spirit-thrust': 'special',
  bladestorm: 'ultimate',
  // iron_fist
  'flash-smash': 'special',
  'quake-hammer': 'ultimate',
  'iron-will': 'special',
  'titan-combo': 'special',
  // wicked_necromancer
  'black-cat-hex': 'special',
  'lower-resist': 'special',
  'soul-shroud': 'special',
  'abyss-requiem': 'ultimate',
  // the_king
  'dividend-yield': 'special',
  'candle-storm': 'special',
  'stop-loss': 'special',
  'sovereign-decree': 'ultimate',
  // sinister
  'sinister-cross': 'special',
  'reaper-ambush': 'special',
  'demon-spike': 'special',
  'crimson-eclipse': 'ultimate',
  // templar
  'holy-strike': 'special',
  'aegis-sanctuary': 'special',
  'templar-bastion': 'special',
  'aegis-judgment': 'ultimate',
  // nekobaku
  'fizz-flask': 'special',
  'tar-flask': 'special',
  'neko-barrage': 'ultimate',
  'catnip-tonic': 'special',
  // mamushi
  'viper-fang': 'special',
  'bouncing-shuriken': 'special',
  'venom-overload': 'special',
  'shadow-serpent': 'ultimate',
}

export function getClassCombatVfxProfile(jobId: string): ClassCombatVfxProfile {
  const canonical = normalizeJobId(jobId)
  return CLASS_COMBAT_VFX_PROFILES[canonical] ?? CLASS_COMBAT_VFX_PROFILES.novice
}

export function resolveSkillCombatTier(skillId?: string | null): CombatVfxTier {
  if (!skillId) return 'basic'
  const canonical = normalizeSkillId(skillId)
  return SKILL_COMBAT_TIER_MAP[canonical] ?? SKILL_COMBAT_TIER_MAP[skillId] ?? 'special'
}

export function getCombatVfxDurationMs(jobId: string, skillId?: string | null): number {
  const profile = getClassCombatVfxProfile(jobId)
  const tier = resolveSkillCombatTier(skillId)
  const sec = profile[tier].durationSec
  return Math.round(sec * 1000)
}

export interface EvaluatedVfxPhase {
  phase: CombatVfxPhase
  progress: number
  prepK: number
  castK: number
  attackK: number
  impactK: number
  explosionK: number
  fadeAlpha: number
}

/**
 * Evaluates 6 sequential combat VFX stages across normalized progress [0..1]:
 * Preparation (0..0.14) -> Casting (0.14..0.28) -> Projectile/Attack (0.28..0.56)
 * -> Impact (0.56..0.72) -> Explosion (0.72..0.88) -> Fade Out (0.88..1.0)
 */
export function evaluateCombatVfxPhase(progress: number): EvaluatedVfxPhase {
  const k = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const clamp = (a: number, b: number) => Math.max(0, Math.min(1, (k - a) / Math.max(0.0001, b - a)))

  let phase: CombatVfxPhase = 'fadeout'
  if (k < 0.14) phase = 'preparation'
  else if (k < 0.28) phase = 'casting'
  else if (k < 0.56) phase = 'attack'
  else if (k < 0.72) phase = 'impact'
  else if (k < 0.88) phase = 'explosion'

  return {
    phase,
    progress: k,
    prepK: clamp(0, 0.18),
    castK: clamp(0.1, 0.34),
    attackK: clamp(0.22, 0.62),
    impactK: clamp(0.45, 0.76),
    explosionK: clamp(0.62, 0.94),
    fadeAlpha: k <= 0.78 ? 1 : k >= 1 ? 0 : Math.max(0, 1 - (k - 0.78) / 0.22),
  }
}

export interface CombatParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  maxLife: number
  color: string
  secondaryColor: string
  shape: CombatParticleShape
  rotation: number
  vRot: number
  gravity: number
}

/**
 * Bounded combat VFX particle pool preventing memory growth or frame drops during AoE bursts.
 */
export class CombatVfxParticlePool {
  readonly maxParticles: number
  private particles: CombatParticle[] = []

  constructor(maxParticles = MAX_COMBAT_PARTICLES) {
    this.maxParticles = Math.max(16, maxParticles)
  }

  count(): number {
    return this.particles.length
  }

  getParticles(): readonly CombatParticle[] {
    return this.particles
  }

  clear(): void {
    this.particles = []
  }

  spawn(p: CombatParticle): void {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift()
    }
    this.particles.push(p)
  }

  spawnClassBurst(opts: {
    jobId: string
    tier: CombatVfxTier
    x: number
    y: number
    radius?: number
    count?: number
  }): number {
    const profile = getClassCombatVfxProfile(opts.jobId)
    const spec = profile[opts.tier]
    const defaultCount = opts.tier === 'ultimate' ? 22 : opts.tier === 'special' ? 12 : 6
    const n = Math.max(1, Math.min(28, opts.count ?? defaultCount))
    const spread = Math.max(12, opts.radius ?? (opts.tier === 'ultimate' ? 54 : 26))

    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + ((i * 1.618) % 1) * 0.45
      const speed = spread * (0.9 + ((i * 7) % 5) * 0.28)
      const isDropping = spec.particleShape === 'coin' || spec.particleShape === 'droplet'
      const isRising =
        spec.particleShape === 'bubble' ||
        spec.particleShape === 'spirit' ||
        spec.particleShape === 'ember'
      const maxLife =
        opts.tier === 'ultimate'
          ? 0.55 + (i % 4) * 0.14
          : opts.tier === 'special'
            ? 0.42 + (i % 3) * 0.1
            : 0.28 + (i % 3) * 0.06

      this.spawn({
        x: opts.x + Math.cos(ang) * 4,
        y: opts.y + Math.sin(ang) * 2,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed * 0.68 + (isRising ? -24 : isDropping ? -18 : 0),
        size: opts.tier === 'ultimate' ? 2.6 + (i % 3) * 0.8 : 1.9 + (i % 2) * 0.7,
        life: maxLife,
        maxLife,
        color: i % 3 === 0 ? profile.palette.tertiary : i % 2 === 0 ? profile.palette.primary : profile.palette.secondary,
        secondaryColor: profile.palette.tertiary,
        shape: spec.particleShape,
        rotation: ang,
        vRot: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4)),
        gravity: isDropping ? 78 : isRising ? -26 : 16,
      })
    }
    return n
  }

  update(dt: number): void {
    if (dt <= 0) return
    const alive: CombatParticle[] = []
    for (const pt of this.particles) {
      const nextLife = pt.life - dt
      if (nextLife <= 0) continue
      pt.life = nextLife
      pt.vy += pt.gravity * dt
      pt.x += pt.vx * dt
      pt.y += pt.vy * dt
      pt.vx *= Math.max(0.75, 1 - 1.8 * dt)
      pt.rotation += pt.vRot * dt
      alive.push(pt)
    }
    this.particles = alive
  }
}

export const globalCombatParticlePool = new CombatVfxParticlePool(MAX_COMBAT_PARTICLES)

// ── Shared Modern 2D Additive & Gradient VFX Helpers ───────────────────────────

function drawGlowingOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  outerColor: string,
  coreColor: string,
  alpha: number,
) {
  if (alpha <= 0.01 || r <= 0.3) return
  drawAdditiveGlow(ctx, x, y, r, outerColor, coreColor, alpha, true)
}

function drawFourPointFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  coreColor: string,
  alpha: number,
  rot = 0,
) {
  if (alpha <= 0.01 || r <= 0.4) return
  drawOpticalFlare(ctx, x, y, r * 1.35, color, coreColor, alpha, rot, true)
}

// drawTaperedCrescentSlash is imported from ./vfx-textures

function drawPolygonSigil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  sides: number,
  rot: number,
  stroke: string,
  lw: number,
  alpha: number,
) {
  if (alpha <= 0.01) return
  drawModernMagicSeal(ctx, x, y, rx, ry, stroke, mixWithWhite(stroke, 0.55), sides, 0, rot, alpha)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha * 0.55
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.beginPath()
  for (let i = 0; i <= sides; i++) {
    const a = rot + (i * Math.PI * 2) / sides
    const px = x + Math.cos(a) * rx
    const py = y + Math.sin(a) * ry
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

function drawFacetedCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  pal: ClassPalette,
  alpha: number,
) {
  if (alpha <= 0.01) return
  drawAdditiveGlow(ctx, x, y, Math.max(w, h) * 1.45, pal.glow, pal.tertiary, alpha * 0.42, true)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha = alpha

  const bodyGrad = ctx.createLinearGradient(-w, -h, w, h)
  bodyGrad.addColorStop(0, mixWithWhite(pal.tertiary, 0.45))
  bodyGrad.addColorStop(0.45, pal.primary)
  bodyGrad.addColorStop(1, pal.secondary)
  ctx.fillStyle = bodyGrad
  ctx.beginPath()
  ctx.moveTo(0, -h)
  ctx.lineTo(w, -h * 0.15)
  ctx.lineTo(w * 0.65, h * 0.8)
  ctx.lineTo(0, h)
  ctx.lineTo(-w * 0.65, h * 0.8)
  ctx.lineTo(-w, -h * 0.15)
  ctx.closePath()
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = rgba(pal.tertiary, 0.65)
  ctx.beginPath()
  ctx.moveTo(0, -h * 0.92)
  ctx.lineTo(w * 0.35, -h * 0.12)
  ctx.lineTo(0, h * 0.55)
  ctx.lineTo(-w * 0.72, -h * 0.12)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.88)'
  ctx.lineWidth = Math.max(0.7, w * 0.11)
  ctx.stroke()
  ctx.restore()
}

function drawGoldCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spinAngle: number,
  primary: string,
  highlight: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  const scaleX = Math.max(0.28, Math.abs(Math.cos(spinAngle)))
  drawAdditiveGlow(ctx, x, y, r * 2.1, primary, highlight, alpha * 0.4, true)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scaleX, 1)
  ctx.globalAlpha = alpha

  const rimGrad = ctx.createLinearGradient(-r, -r, r, r)
  rimGrad.addColorStop(0, '#fef08a')
  rimGrad.addColorStop(0.5, primary)
  rimGrad.addColorStop(1, '#92400e')
  ctx.fillStyle = rimGrad
  ctx.beginPath()
  ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2)
  ctx.fill()

  const faceGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r)
  faceGrad.addColorStop(0, '#ffffff')
  faceGrad.addColorStop(0.4, highlight)
  faceGrad.addColorStop(1, primary)
  ctx.fillStyle = faceGrad
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.75)'
  ctx.lineWidth = Math.max(0.6, r * 0.18)
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function drawSakuraPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string,
  coreColor: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha * 0.92
  const grad = ctx.createRadialGradient(0, -size * 0.25, 0, 0, 0, size * 1.1)
  grad.addColorStop(0, coreColor)
  grad.addColorStop(0.55, color)
  grad.addColorStop(1, rgba(color, 0.15))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(0, -size)
  ctx.bezierCurveTo(size * 0.92, -size * 0.3, size * 0.85, size * 0.7, 0, size * 0.92)
  ctx.bezierCurveTo(-size * 0.85, size * 0.7, -size * 0.92, -size * 0.3, 0, -size)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawEnergySword(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  length: number,
  width: number,
  angle: number,
  bladeColor: string,
  coreColor: string,
  hiltColor: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.translate(tipX, tipY)
  ctx.rotate(angle)
  ctx.globalCompositeOperation = 'lighter'

  // Outer energy plasma aura around sword blade
  drawAdditiveGlow(ctx, 0, -length * 0.45, length * 0.56, bladeColor, coreColor, alpha * 0.42, true)

  // Outer translucent energy blade bevel
  const bladeGrad = ctx.createLinearGradient(-width * 0.7, -length * 0.5, width * 0.7, -length * 0.5)
  bladeGrad.addColorStop(0, rgba(bladeColor, 0.45))
  bladeGrad.addColorStop(0.3, bladeColor)
  bladeGrad.addColorStop(0.5, '#ffffff')
  bladeGrad.addColorStop(0.7, bladeColor)
  bladeGrad.addColorStop(1, rgba(bladeColor, 0.45))

  ctx.globalAlpha = alpha * 0.94
  ctx.fillStyle = bladeGrad
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(width * 0.62, -length * 0.17)
  ctx.lineTo(width * 0.48, -length * 0.83)
  ctx.lineTo(-width * 0.48, -length * 0.83)
  ctx.lineTo(-width * 0.62, -length * 0.17)
  ctx.closePath()
  ctx.fill()

  // Crisp luminous white-hot fuller & edge rim
  ctx.fillStyle = coreColor
  ctx.beginPath()
  ctx.moveTo(0, -length * 0.03)
  ctx.lineTo(width * 0.2, -length * 0.19)
  ctx.lineTo(width * 0.15, -length * 0.8)
  ctx.lineTo(-width * 0.15, -length * 0.8)
  ctx.lineTo(-width * 0.2, -length * 0.19)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = Math.max(1, width * 0.12)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(width * 0.62, -length * 0.17)
  ctx.moveTo(0, 0)
  ctx.lineTo(-width * 0.62, -length * 0.17)
  ctx.stroke()

  // Ornate crystalline crossguard & pommel
  ctx.globalCompositeOperation = 'source-over'
  const hiltGrad = ctx.createLinearGradient(-width * 1.2, -length * 0.85, width * 1.2, -length * 0.85)
  hiltGrad.addColorStop(0, hiltColor)
  hiltGrad.addColorStop(0.5, mixWithWhite(hiltColor, 0.6))
  hiltGrad.addColorStop(1, hiltColor)
  ctx.fillStyle = hiltGrad
  ctx.beginPath()
  ctx.moveTo(-width * 1.25, -length * 0.84)
  ctx.lineTo(0, -length * 0.76)
  ctx.lineTo(width * 1.25, -length * 0.84)
  ctx.lineTo(width * 0.92, -length * 0.91)
  ctx.lineTo(-width * 0.92, -length * 0.91)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-width * 0.14, -length * 0.91)
  ctx.lineTo(width * 0.14, -length * 0.91)
  ctx.lineTo(width * 0.1, -length * 1.03)
  ctx.lineTo(0, -length * 1.09)
  ctx.lineTo(-width * 0.1, -length * 1.03)
  ctx.closePath()
  ctx.fill()

  // Optical flare at guard jewel and sword tip
  drawOpticalFlare(ctx, 0, -length * 0.83, width * 1.35, hiltColor, '#ffffff', alpha * 0.9, 0, true)
  drawOpticalFlare(ctx, 0, 0, width * 1.1, bladeColor, '#ffffff', alpha * 0.8, 0.4, true)
  ctx.restore()
}

function drawAlchemicalFlask(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  liquidColor: string,
  glowColor: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  drawAdditiveGlow(ctx, x, y, r * 2.4, glowColor, '#ffffff', alpha * 0.62, true)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha = alpha

  const orbGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.1, r * 0.12, 0, r * 0.15, r * 1.05)
  orbGrad.addColorStop(0, '#ffffff')
  orbGrad.addColorStop(0.35, mixWithWhite(liquidColor, 0.35))
  orbGrad.addColorStop(0.85, liquidColor)
  orbGrad.addColorStop(1, glowColor)
  ctx.fillStyle = orbGrad
  ctx.beginPath()
  ctx.arc(0, r * 0.18, r, 0, Math.PI * 2)
  ctx.fill()

  // Glass rim highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'
  ctx.lineWidth = Math.max(0.7, r * 0.14)
  ctx.beginPath()
  ctx.arc(0, r * 0.18, r * 0.82, -Math.PI * 0.85, -Math.PI * 0.25)
  ctx.stroke()

  // Sleek neck & cork
  ctx.fillStyle = 'rgba(224,242,254,0.88)'
  ctx.beginPath()
  ctx.roundRect(-r * 0.26, -r * 1.15, r * 0.52, r * 0.48, r * 0.14)
  ctx.fill()
  ctx.fillStyle = '#f59e0b'
  ctx.beginPath()
  ctx.roundRect(-r * 0.32, -r * 1.38, r * 0.64, r * 0.26, r * 0.1)
  ctx.fill()
  ctx.restore()
}

function drawShadowCloneSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flipX: number,
  primary: string,
  secondary: string,
  alpha: number,
) {
  drawSpectralAfterimage(ctx, x, y, scale, flipX, primary, secondary, alpha)
}

// ── 10 Modular VFX Layer Functions ──────────────────────────────────────────

export interface ModularLayerContext {
  profile: ClassCombatVfxProfile
  tier: CombatVfxTier
  phaseInfo: EvaluatedVfxPhase
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  floorY: number
  scale: number
  alpha: number
  disableGlow?: boolean
}

/** Layer 1: AttackFlash — optical preparation flare & contracting focus ring */
export function drawAttackFlashLayer(ctx: CanvasRenderingContext2D, m: ModularLayerContext) {
  const { profile, phaseInfo, sourceX, sourceY, scale, alpha } = m
  if (phaseInfo.prepK <= 0 || phaseInfo.attackK >= 0.78) return
  const pulse = Math.sin(Math.min(1, phaseInfo.prepK) * Math.PI)
  const r = (m.tier === 'ultimate' ? 18 : m.tier === 'special' ? 12.5 : 8.5) * scale * (0.55 + pulse * 0.6)
  const a = alpha * pulse * (1 - phaseInfo.attackK * 0.65)

  drawAdditiveGlow(ctx, sourceX, sourceY, r * 1.65, profile.palette.glow, '#ffffff', a * 0.68, true)
  drawOpticalFlare(ctx, sourceX, sourceY, r * 1.25, profile.palette.primary, profile.palette.tertiary, a, phaseInfo.progress * 3.8, true)

  if (m.tier !== 'basic') {
    const focusR = Math.max(2, r * (1.25 - phaseInfo.prepK * 0.8))
    drawFeatheredShockwave(ctx, sourceX, sourceY, focusR, focusR, profile.palette.primary, '#ffffff', a * 0.65, 1.3 * scale)
  }
}

/** Layer 2: WeaponTrail — directional sweeping gradient crescent arcs & kinetic speed lines */
export function drawWeaponTrailLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  opts?: { x?: number; y?: number; radius?: number; angleOffset?: number; count?: number },
) {
  const { profile, phaseInfo, targetX, targetY, scale, alpha } = m
  const trailK = m.tier === 'basic' ? Math.min(1, phaseInfo.progress * 1.35) : phaseInfo.attackK
  if (trailK <= 0.02 || phaseInfo.fadeAlpha <= 0.02) return
  const cx = opts?.x ?? targetX - 4 * scale
  const cy = opts?.y ?? targetY
  const baseR = (opts?.radius ?? (m.tier === 'ultimate' ? 25 : 17)) * scale
  const count = opts?.count ?? (m.tier === 'basic' ? 1 : 2)
  for (let i = 0; i < count; i++) {
    const startA = -1.2 + trailK * 0.6 + (opts?.angleOffset ?? 0) + i * 0.68
    const endA = 1.1 + trailK * 0.6 + (opts?.angleOffset ?? 0) + i * 0.68
    drawTaperedCrescentSlash(
      ctx,
      cx,
      cy,
      baseR * (1 + i * 0.22 + trailK * 0.18),
      (4.6 - i * 1.05) * scale,
      startA,
      endA,
      i === 0 ? profile.palette.primary : profile.palette.secondary,
      profile.palette.tertiary,
      alpha * phaseInfo.fadeAlpha * (1 - i * 0.22),
    )
    // Velocity spark riding the leading edge of the slash arc
    const tipX = cx + Math.cos(endA) * baseR * (1 + i * 0.22 + trailK * 0.18)
    const tipY = cy + Math.sin(endA) * baseR * (1 + i * 0.22 + trailK * 0.18) * 0.85
    drawVelocitySpark(ctx, tipX, tipY, endA + Math.PI / 2, 11 * scale, 1.4 * scale, profile.palette.primary, '#ffffff', alpha * phaseInfo.fadeAlpha * 0.85)
  }
}

/** Layer 3: Projectile — glowing modern projectile with tapered gradient ribbon wake */
export function drawProjectileLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  flightFrac?: number,
) {
  const { profile, phaseInfo, sourceX, sourceY, targetX, targetY, scale, alpha } = m
  const k = flightFrac ?? Math.min(1, phaseInfo.attackK * 1.35)
  if (k <= 0 || k >= 1.02) return
  const dx = targetX - sourceX
  const dy = targetY - sourceY
  const angle = Math.atan2(dy, dx)
  const px = sourceX + dx * k
  const py = sourceY + dy * k - (profile.jobId === 'nekobaku' ? Math.sin(k * Math.PI) * 18 * scale : 0)
  const a = alpha * phaseInfo.fadeAlpha

  if (profile.jobId === 'archer') {
    // Sleek emerald gale arrow with glowing wind-cone slipstream
    drawAdditiveGlow(ctx, px, py, 10 * scale, profile.palette.glow, '#ffffff', a * 0.5, true)
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(angle)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = a

    const tailGrad = ctx.createLinearGradient(-26 * scale, 0, 8 * scale, 0)
    tailGrad.addColorStop(0, rgba(profile.palette.primary, 0))
    tailGrad.addColorStop(0.55, profile.palette.secondary)
    tailGrad.addColorStop(1, '#ffffff')
    ctx.strokeStyle = tailGrad
    ctx.lineWidth = 2.6 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-26 * scale, 0)
    ctx.lineTo(8 * scale, 0)
    ctx.stroke()

    // Wind slipstream curves
    ctx.strokeStyle = rgba(profile.palette.secondary, 0.65)
    ctx.lineWidth = 1.2 * scale
    ctx.beginPath()
    ctx.moveTo(8 * scale, 0)
    ctx.quadraticCurveTo(-4 * scale, -6 * scale, -18 * scale, -7 * scale)
    ctx.moveTo(8 * scale, 0)
    ctx.quadraticCurveTo(-4 * scale, 6 * scale, -18 * scale, 7 * scale)
    ctx.stroke()

    // Luminous arrowhead
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(13 * scale, 0)
    ctx.lineTo(3 * scale, -3.5 * scale)
    ctx.lineTo(5.5 * scale, 0)
    ctx.lineTo(3 * scale, 3.5 * scale)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  } else if (profile.jobId === 'nekobaku') {
    drawVelocitySpark(ctx, px - Math.cos(angle) * 8 * scale, py - Math.sin(angle) * 8 * scale, angle, 18 * scale, 2.2 * scale, profile.palette.secondary, '#ffffff', a * 0.65)
    drawAlchemicalFlask(ctx, px, py, 4.8 * scale, k * 11, profile.palette.primary, profile.palette.secondary, a)
  } else if (profile.jobId === 'merchant') {
    drawVelocitySpark(ctx, px - Math.cos(angle) * 7 * scale, py - Math.sin(angle) * 7 * scale, angle, 20 * scale, 2.1 * scale, profile.palette.primary, '#fef08a', a * 0.72)
    drawGoldCoin(ctx, px, py, 4.6 * scale, k * 14, profile.palette.primary, profile.palette.secondary, a)
  } else if (profile.jobId === 'wicked_necromancer') {
    for (let t = 3; t >= 1; t--) {
      const f = Math.max(0, k - t * 0.065)
      const wx = sourceX + dx * f
      const wy = sourceY + dy * f + Math.sin(f * 14 + t) * 2.5 * scale
      drawAdditiveGlow(ctx, wx, wy, (9 - t * 1.8) * scale, profile.palette.primary, profile.palette.tertiary, a * (0.6 - t * 0.14), true)
    }
    drawAdditiveGlow(ctx, px, py, 12 * scale, profile.palette.primary, '#ffffff', a * 0.92, true)
    drawOpticalFlare(ctx, px, py, 7.5 * scale, profile.palette.tertiary, '#ffffff', a * 0.8, k * 6, true)
  } else {
    // Modern Luminous Energy Bolt with tapered plasma comet ribbon
    const tailLen = 26 * scale
    const tx = px - Math.cos(angle) * tailLen
    const ty = py - Math.sin(angle) * tailLen
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = a
    const grad = ctx.createLinearGradient(tx, ty, px, py)
    grad.addColorStop(0, rgba(profile.palette.secondary, 0))
    grad.addColorStop(0.55, rgba(profile.palette.primary, 0.85))
    grad.addColorStop(1, '#ffffff')
    ctx.strokeStyle = grad
    ctx.lineWidth = 4.2 * scale
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(tx, ty)
    ctx.lineTo(px, py)
    ctx.stroke()
    ctx.restore()

    drawAdditiveGlow(ctx, px, py, 10.5 * scale, profile.palette.primary, '#ffffff', a * 0.95, true)
    drawOpticalFlare(ctx, px, py, 7.5 * scale, profile.palette.secondary, '#ffffff', a * 0.88, angle, true)
  }
}

/** Layer 4: MagicCircle — high-DPI 2.5D projected isometric arcane seals with additive bloom */
export function drawMagicCircleLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  opts?: { x?: number; y?: number; radius?: number; sides?: number; innerSides?: number },
) {
  const { profile, phaseInfo, targetX, floorY, scale, alpha } = m
  const appear = Math.min(1, phaseInfo.castK * 1.45)
  if (appear <= 0.01) return
  const cx = opts?.x ?? targetX
  const cy = opts?.y ?? floorY
  const rx = (opts?.radius ?? (m.tier === 'ultimate' ? 32 : 21)) * scale * (0.58 + appear * 0.42)
  const ry = rx * 0.38
  const spin = phaseInfo.progress * 2.6
  const a = alpha * phaseInfo.fadeAlpha * appear

  drawModernMagicSeal(
    ctx,
    cx,
    cy,
    rx,
    ry,
    profile.palette.primary,
    profile.palette.tertiary,
    opts?.sides ?? 6,
    opts?.innerSides ?? (m.tier === 'ultimate' ? 4 : 0),
    spin,
    a * 0.95,
  )
  // Soft counter-rotating inner pulse ring
  drawFeatheredShockwave(
    ctx,
    cx,
    cy,
    rx * 0.62,
    ry * 0.62,
    profile.palette.secondary,
    '#ffffff',
    a * 0.48,
    1.2 * scale,
  )
}

/** Layer 5: Impact — crisp optical lens cross-flare, radial kinetic speed rays, and feathered shock rings */
export function drawImpactLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  opts?: { x?: number; y?: number; radius?: number },
) {
  const { profile, phaseInfo, targetX, targetY, scale, alpha } = m
  const imp = m.tier === 'basic' ? Math.min(1, phaseInfo.progress * 1.8) : phaseInfo.impactK
  if (imp <= 0.02) return
  const cx = opts?.x ?? targetX
  const cy = opts?.y ?? targetY
  const r = (opts?.radius ?? (m.tier === 'ultimate' ? 28 : 17)) * scale
  const pop = Math.sin(Math.min(1, imp) * Math.PI)
  const a = alpha * phaseInfo.fadeAlpha * (0.45 + pop * 0.55)

  drawAdditiveGlow(ctx, cx, cy, r * (0.65 + imp * 0.65), profile.palette.glow, '#ffffff', a * 0.85, true)
  drawOpticalFlare(ctx, cx, cy, r * (0.6 + pop * 0.85), profile.palette.primary, '#ffffff', a, imp * 1.15, true)
  drawFeatheredShockwave(
    ctx,
    cx,
    cy,
    r * (0.35 + imp * 0.85),
    r * (0.35 + imp * 0.85),
    profile.palette.secondary,
    '#ffffff',
    a * 0.9,
    Math.max(1.2, (2.2 - imp * 1.1) * scale),
  )

  // Radial kinetic speed-line sparks
  const streakCount = m.tier === 'ultimate' ? 8 : 5
  for (let i = 0; i < streakCount; i++) {
    const ang = (i * Math.PI * 2) / streakCount + imp * 0.6
    const dist = r * (0.28 + imp * 0.72)
    drawVelocitySpark(
      ctx,
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      ang,
      r * (0.45 + pop * 0.3),
      1.3 * scale,
      i % 2 === 0 ? profile.palette.primary : profile.palette.secondary,
      '#ffffff',
      a * 0.8,
    )
  }
}

/** Layer 6: Explosion — expanding layered additive plasma dome, dual shockwaves & speed bursts */
export function drawExplosionLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  opts?: { x?: number; y?: number; radius?: number },
) {
  const { profile, phaseInfo, targetX, targetY, scale, alpha } = m
  const exp = phaseInfo.explosionK
  if (exp <= 0.01) return
  const cx = opts?.x ?? targetX
  const cy = opts?.y ?? targetY
  const maxR = (opts?.radius ?? (m.tier === 'ultimate' ? 38 : 25)) * scale
  const a = alpha * Math.max(0, 1 - exp * 0.82) * phaseInfo.fadeAlpha

  drawAdditiveGlow(ctx, cx, cy, maxR * (0.45 + exp * 0.9), profile.palette.primary, '#ffffff', a * 0.95, true)
  drawFeatheredShockwave(
    ctx,
    cx,
    cy,
    maxR * (0.3 + exp * 0.88),
    maxR * (0.3 + exp * 0.88),
    profile.palette.secondary,
    '#ffffff',
    a,
    Math.max(1.2, (3.2 - exp * 1.8) * scale),
  )
  drawFeatheredShockwave(
    ctx,
    cx,
    cy,
    maxR * (0.18 + exp * 0.62),
    maxR * (0.18 + exp * 0.62),
    profile.palette.tertiary,
    '#ffffff',
    a * 0.72,
    Math.max(0.9, (2.0 - exp * 1.1) * scale),
  )

  // Expanding radial blast rays
  const rayCount = m.tier === 'ultimate' ? 10 : 6
  for (let i = 0; i < rayCount; i++) {
    const ang = (i * Math.PI * 2) / rayCount + 0.35
    const dist = maxR * (0.22 + exp * 0.78)
    drawVelocitySpark(
      ctx,
      cx + Math.cos(ang) * dist,
      cy + Math.sin(ang) * dist,
      ang,
      maxR * 0.42 * (1 - exp * 0.45),
      1.6 * scale,
      i % 2 === 0 ? profile.palette.primary : profile.palette.tertiary,
      '#ffffff',
      a * 0.88,
    )
  }
}

/** Layer 7: Particles — modern velocity-streaked sparks, glowing bokeh motes, crystals & petals */
export function drawDeterministicClassParticles(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  opts?: { count?: number; cx?: number; cy?: number; radius?: number },
) {
  const { profile, phaseInfo, targetX, targetY, floorY, scale, alpha } = m
  const k = m.tier === 'basic' ? phaseInfo.progress : Math.max(phaseInfo.attackK, phaseInfo.explosionK)
  if (k <= 0.02) return
  const count = opts?.count ?? (m.tier === 'ultimate' ? 14 : m.tier === 'special' ? 9 : 5)
  const cx = opts?.cx ?? targetX
  const cy = opts?.cy ?? targetY
  const spread = (opts?.radius ?? (m.tier === 'ultimate' ? 32 : 18)) * scale
  const shape = profile[m.tier].particleShape
  const a = alpha * phaseInfo.fadeAlpha

  for (let i = 0; i < count; i++) {
    const seedAng = (i * Math.PI * 2) / count + k * (i % 2 === 0 ? 1.8 : -1.3)
    const dist = spread * (0.25 + k * (0.65 + (i % 3) * 0.22))
    const px = cx + Math.cos(seedAng) * dist
    const py =
      shape === 'bubble' || shape === 'spirit'
        ? floorY - ((k * 34 + i * 7) % 34) * scale
        : shape === 'coin'
          ? cy - Math.sin(Math.min(1, k) * Math.PI) * (10 + (i % 4) * 5) * scale + Math.sin(seedAng) * dist * 0.4
          : cy + Math.sin(seedAng) * dist * 0.65
    const col = i % 3 === 0 ? profile.palette.tertiary : i % 2 === 0 ? profile.palette.primary : profile.palette.secondary

    if (shape === 'coin') {
      drawGoldCoin(ctx, px, py, 2.5 * scale, k * 10 + i, profile.palette.primary, profile.palette.secondary, a)
    } else if (shape === 'petal') {
      drawSakuraPetal(ctx, px, py, 3.3 * scale, seedAng + k * 4, profile.palette.tertiary, '#ffffff', a)
    } else if (shape === 'bubble') {
      const br = (2.6 + (i % 2) * 1.2) * scale
      drawAdditiveGlow(ctx, px, py, br * 1.9, col, '#ffffff', a * 0.55, true)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = a * 0.9
      const bg = ctx.createRadialGradient(px - br * 0.3, py - br * 0.3, br * 0.1, px, py, br)
      bg.addColorStop(0, '#ffffff')
      bg.addColorStop(0.35, rgba(col, 0.35))
      bg.addColorStop(0.85, rgba(col, 0.85))
      bg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(px, py, br, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else if (shape === 'shard') {
      drawFacetedCrystal(ctx, px, py, 2.1 * scale, 3.8 * scale, seedAng, profile.palette, a)
    } else if (shape === 'droplet' || shape === 'ember' || shape === 'spark') {
      drawVelocitySpark(ctx, px, py, seedAng, (5.5 + (i % 3) * 2.2) * scale, 1.35 * scale, col, '#ffffff', a * 0.92)
    } else {
      drawAdditiveGlow(ctx, px, py, 3.8 * scale, col, '#ffffff', a * 0.65, true)
      drawOpticalFlare(ctx, px, py, 3.2 * scale, col, '#ffffff', a * 0.88, seedAng, true)
    }
  }
}

export function renderCombatParticlePool(
  ctx: CanvasRenderingContext2D,
  pool: CombatVfxParticlePool,
  disableGlow = false,
) {
  const list = pool.getParticles()
  if (list.length === 0) return
  ctx.save()
  for (const pt of list) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife))
    if (a <= 0.02) continue
    if (pt.shape === 'coin') {
      drawGoldCoin(ctx, pt.x, pt.y, pt.size, pt.rotation, pt.color, pt.secondaryColor, a)
    } else if (pt.shape === 'petal') {
      drawSakuraPetal(ctx, pt.x, pt.y, pt.size * 1.25, pt.rotation, pt.color, '#ffffff', a)
    } else if (pt.shape === 'bubble') {
      if (!disableGlow) drawAdditiveGlow(ctx, pt.x, pt.y, pt.size * 1.8, pt.color, '#ffffff', a * 0.48, true)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = a * 0.9
      const bg = ctx.createRadialGradient(pt.x - pt.size * 0.3, pt.y - pt.size * 0.3, 0.2, pt.x, pt.y, pt.size)
      bg.addColorStop(0, '#ffffff')
      bg.addColorStop(0.4, rgba(pt.color, 0.35))
      bg.addColorStop(0.88, rgba(pt.color, 0.85))
      bg.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else if (pt.shape === 'droplet' || pt.shape === 'ember' || pt.shape === 'spark') {
      const velAng = Math.atan2(pt.vy, pt.vx)
      drawVelocitySpark(ctx, pt.x, pt.y, velAng, Math.max(5, pt.size * 2.6), Math.max(1, pt.size * 0.45), pt.color, '#ffffff', a)
    } else {
      drawAdditiveGlow(ctx, pt.x, pt.y, pt.size * 1.8, pt.color, pt.secondaryColor, a * 0.65, !disableGlow)
      drawOpticalFlare(ctx, pt.x, pt.y, pt.size * 1.4, pt.color, pt.secondaryColor, a * 0.85, pt.rotation, !disableGlow)
    }
  }
  ctx.restore()
}

/** Layer 8: Aura — brief caster volumetric glow & channeling aura during casting */
export function drawCastingAuraLayer(ctx: CanvasRenderingContext2D, m: ModularLayerContext) {
  const { profile, phaseInfo, sourceX, floorY, scale, alpha } = m
  const castPresence = Math.sin(Math.min(1, phaseInfo.progress * 1.45) * Math.PI)
  if (castPresence <= 0.02) return
  const a = alpha * castPresence * 0.88

  if (profile.jobId === 'sinister' && m.tier === 'ultimate') {
    // Infernal Awakening — feathered crimson plasma wings + dark eclipse halo + ember streaks
    drawAdditiveGlow(ctx, sourceX, floorY - 18 * scale, 28 * scale, profile.palette.primary, profile.palette.tertiary, a * 0.56, true)
    drawFeatheredShockwave(ctx, sourceX, floorY - 18 * scale, 18 * scale, 18 * scale, profile.palette.primary, '#ffffff', a * 0.6, 2 * scale)
    for (const side of [-1, 1] as const) {
      for (let b = 0; b < 3; b++) {
        const ang = side === 1 ? -0.52 + b * 0.28 : Math.PI + 0.52 - b * 0.28
        drawVelocitySpark(
          ctx,
          sourceX + side * (16 + b * 4) * scale,
          floorY - (28 - b * 5) * scale,
          ang,
          (22 - b * 3) * scale,
          (3.2 - b * 0.5) * scale,
          b === 0 ? profile.palette.tertiary : profile.palette.primary,
          '#ffffff',
          a * (0.9 - b * 0.14),
        )
      }
      drawTaperedCrescentSlash(
        ctx,
        sourceX + side * 6 * scale,
        floorY - 22 * scale,
        24 * scale,
        5.5 * scale,
        side === 1 ? -1.1 : Math.PI - 0.1,
        side === 1 ? 0.1 : Math.PI + 1.1,
        profile.palette.primary,
        profile.palette.tertiary,
        a * 0.85,
      )
    }
  } else {
    drawVolumetricBeam(
      ctx,
      sourceX,
      floorY - 42 * scale,
      floorY,
      11 * scale,
      profile.palette.glow,
      profile.palette.tertiary,
      a * 0.36,
    )
    drawAdditiveGlow(ctx, sourceX, floorY - 16 * scale, 19 * scale, profile.palette.glow, profile.palette.tertiary, a * 0.58, true)
  }
}

/** Layer 9: GroundEffect — luminous fissures, glossy toxic pools, prison seals & feathered shock rings */
export function drawGroundEffectLayer(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  variant: 'shockwave' | 'fissure' | 'toxic_pool' | 'holy_seal' | 'cursed_prison',
) {
  const { profile, phaseInfo, targetX, floorY, scale, alpha } = m
  const k = Math.max(phaseInfo.impactK, phaseInfo.explosionK)
  if (k <= 0.01) return
  const a = alpha * phaseInfo.fadeAlpha

  if (variant === 'fissure') {
    // Radial molten magma caldera + faceted eruption shards + concentric heatwave shockwaves
    drawAdditiveGlow(ctx, targetX, floorY, (22 + k * 18) * scale, profile.palette.primary, '#ffffff', a * 0.72, true)
    drawFeatheredShockwave(ctx, targetX, floorY, (12 + k * 24) * scale, (4.5 + k * 9) * scale, profile.palette.primary, profile.palette.tertiary, a * 0.9, 2.4 * scale)
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + 0.2
      const dist = (8 + k * 24) * scale
      const fx = targetX + Math.cos(ang) * dist
      const fy = floorY + Math.sin(ang) * dist * 0.36
      drawVelocitySpark(ctx, (targetX + fx) * 0.5, (floorY + fy) * 0.5, Math.atan2(fy - floorY, fx - targetX), dist * 0.95, 2.6 * scale, profile.palette.primary, '#ffffff', a * 0.9)
      drawFacetedCrystal(ctx, fx, fy - k * 4 * scale, 2.4 * scale, 5.2 * scale, ang * 0.3, profile.palette, a * 0.85)
    }
  } else if (variant === 'toxic_pool') {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const rx = (13 + k * 19) * scale
    const ry = (4.8 + k * 6.8) * scale
    ctx.translate(targetX, floorY)
    ctx.scale(1, ry / Math.max(0.01, rx))
    const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx)
    grad.addColorStop(0, rgba(profile.palette.tertiary, 0.85))
    grad.addColorStop(0.55, rgba(profile.palette.primary, 0.65))
    grad.addColorStop(0.85, rgba(profile.palette.secondary, 0.42))
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = a * 0.78
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    drawFeatheredShockwave(ctx, targetX, floorY, (12 + k * 18) * scale, (4.5 + k * 6.5) * scale, profile.palette.primary, profile.palette.tertiary, a * 0.65, 1.4 * scale)
  } else if (variant === 'cursed_prison') {
    drawMagicCircleLayer(ctx, m, { radius: 25, sides: 5, innerSides: 3 })
    const h = 28 * scale * Math.min(1, k * 1.4)
    for (const side of [-1, 1] as const) {
      drawVolumetricBeam(ctx, targetX + side * 12 * scale, floorY - h, floorY, 3.2 * scale, profile.palette.primary, profile.palette.tertiary, a * 0.72)
    }
  } else {
    const col = variant === 'holy_seal' ? profile.palette.tertiary : profile.palette.primary
    drawFeatheredShockwave(
      ctx,
      targetX,
      floorY,
      (10 + k * 23) * scale,
      (3.8 + k * 7.8) * scale,
      col,
      '#ffffff',
      a * 0.9,
      2.1 * scale,
    )
  }
}

/** Layer 10: UltimateEffect — distinct monumental modern centerpiece per class */
export function drawUltimateEffectLayer(ctx: CanvasRenderingContext2D, m: ModularLayerContext) {
  const { profile, phaseInfo, sourceX, targetX, targetY, floorY, scale, alpha } = m
  const k = phaseInfo.progress
  const a = alpha * phaseInfo.fadeAlpha

  switch (profile.jobId) {
    case 'novice': {
      // Rising Courage — volumetric silver-sky hero beacon + cresting nova shockwave
      drawMagicCircleLayer(ctx, m, { x: sourceX, y: floorY, radius: 28, sides: 4, innerSides: 4 })
      drawVolumetricBeam(ctx, targetX, targetY - 48 * scale, floorY, 13 * scale * Math.sin(Math.min(1, k) * Math.PI), profile.palette.secondary, '#ffffff', a * 0.65)
      drawExplosionLayer(ctx, m, { x: targetX, y: targetY, radius: 36 })
      drawTaperedCrescentSlash(ctx, targetX, targetY, (16 + k * 17) * scale, 5.4 * scale, -Math.PI, Math.PI * 0.35, profile.palette.secondary, '#ffffff', a)
      break
    }
    case 'swordsman': {
      // Heaven Splitter — celestial portal halo + giant plasma greatsword descending from heavens
      drawMagicCircleLayer(ctx, m, { radius: 30, sides: 6, innerSides: 3 })
      drawMagicCircleLayer(ctx, m, { x: targetX, y: targetY - 46 * scale, radius: 22, sides: 6 })
      const drop = Math.min(1, Math.max(0, (k - 0.14) / 0.42))
      const tipY = floorY - (1 - drop) * 58 * scale
      drawEnergySword(
        ctx,
        targetX,
        tipY,
        46 * scale,
        10.5 * scale,
        0,
        profile.palette.tertiary,
        '#ffffff',
        profile.palette.secondary,
        a,
      )
      if (drop >= 0.88) {
        drawGroundEffectLayer(ctx, m, 'shockwave')
        drawExplosionLayer(ctx, m, { radius: 38 })
      }
      break
    }
    case 'mage': {
      // Astral Tempest — dual cosmic magic seals + orbiting faceted prisms & astral nova
      drawMagicCircleLayer(ctx, m, { radius: 34, sides: 8, innerSides: 4 })
      drawVolumetricBeam(ctx, targetX, targetY - 52 * scale, floorY, 12 * scale, profile.palette.primary, profile.palette.tertiary, a * 0.45)
      for (let i = 0; i < 6; i++) {
        const ang = k * 7 + (i * Math.PI) / 3
        const rx = Math.cos(ang) * (10 + phaseInfo.attackK * 22) * scale
        const ry = Math.sin(ang) * (5 + phaseInfo.attackK * 9) * scale - (i % 3) * 8 * scale
        drawFacetedCrystal(ctx, targetX + rx, targetY + ry, 3.2 * scale, 6 * scale, ang * 0.5, profile.palette, a)
      }
      drawExplosionLayer(ctx, m, { radius: 36 })
      break
    }
    case 'archer': {
      // Celestial Rain — sky gale portal + raining luminous emerald arrow-lasers
      drawMagicCircleLayer(ctx, m, { x: targetX, y: targetY - 36 * scale, radius: 28, sides: 6 })
      for (let i = 0; i < 10; i++) {
        const localK = (k * 1.9 + i * 0.13) % 1
        const ax = targetX + (i - 4.5) * 5.6 * scale
        const ay = targetY - 38 * scale + localK * 50 * scale
        drawVelocitySpark(ctx, ax, ay, Math.PI * 0.44, 18 * scale, 1.8 * scale, i % 2 === 0 ? profile.palette.primary : profile.palette.secondary, '#ffffff', a * 0.94)
        if (localK > 0.82) {
          drawOpticalFlare(ctx, ax, floorY, 4.5 * scale, profile.palette.secondary, '#ffffff', a * 0.75, 0, true)
        }
      }
      drawGroundEffectLayer(ctx, m, 'shockwave')
      break
    }
    case 'cleric': {
      // Divine Judgment — radiant cathedral volumetric beam descending onto golden sanctuary halo
      drawMagicCircleLayer(ctx, m, { radius: 32, sides: 8, innerSides: 4 })
      const beamHalfW = (11 + Math.sin(k * Math.PI) * 7) * scale
      drawVolumetricBeam(ctx, targetX, targetY - 62 * scale, floorY + 2 * scale, beamHalfW, profile.palette.secondary, '#ffffff', a * 0.92)
      drawFeatheredShockwave(ctx, targetX, targetY - 24 * scale, beamHalfW * 1.6, beamHalfW * 0.52, profile.palette.tertiary, '#ffffff', a * 0.75, 1.8 * scale)
      drawImpactLayer(ctx, m, { radius: 26 })
      break
    }
    case 'merchant': {
      // Treasure Storm — glowing golden treasury seal + radiant vault burst & coin storm
      const openK = Math.min(1, k * 2.1)
      drawMagicCircleLayer(ctx, m, { radius: 30, sides: 6 })
      drawVolumetricBeam(ctx, targetX, floorY - 46 * scale, floorY, (8 + openK * 8) * scale, profile.palette.primary, '#ffffff', a * 0.62)
      drawOpticalFlare(ctx, targetX, floorY - 8 * scale, (14 + openK * 10) * scale, profile.palette.primary, '#ffffff', a * 0.9, k * 2, true)
      drawExplosionLayer(ctx, m, { radius: 32 })
      drawDeterministicClassParticles(ctx, m, { count: 16, radius: 36 })
      break
    }
    case 'thief': {
      // Shadow Execution — abyssal domain seal + 4 phantom clones executing razor crescent cuts
      drawMagicCircleLayer(ctx, m, { radius: 30, sides: 5 })
      const cloneAngles = [-Math.PI * 0.78, -Math.PI * 0.22, Math.PI * 0.22, Math.PI * 0.78]
      cloneAngles.forEach((ang, idx) => {
        const dash = Math.sin(Math.min(1, k * 1.45) * Math.PI)
        const dist = (28 - dash * 16) * scale
        const cx = targetX + Math.cos(ang) * dist
        const cy = targetY + Math.sin(ang) * dist * 0.55
        drawShadowCloneSilhouette(ctx, cx, cy, 0.85 * scale, cx < targetX ? 1 : -1, profile.palette.primary, profile.palette.dark, a * 0.88)
        drawVelocitySpark(ctx, cx, cy, ang + Math.PI, 14 * scale, 1.5 * scale, profile.palette.primary, profile.palette.tertiary, a * 0.7)
        if (k > 0.3) {
          drawTaperedCrescentSlash(ctx, targetX, targetY, (12 + idx * 3) * scale, 3.6 * scale, ang - 0.55, ang + 0.85, profile.palette.primary, '#ffffff', a)
        }
      })
      break
    }
    case 'kensei': {
      // Thousand Petals — multi-angle razor-sharp optical flash cuts + glowing petal storm
      const slashSpecs = [
        [-24, -17, 24, 17],
        [-26, 15, 26, -15],
        [-28, 0, 28, -4],
        [0, -24, -4, 24],
        [-18, -22, 20, 22],
      ]
      drawAdditiveGlow(ctx, targetX, targetY, 28 * scale, profile.palette.primary, '#ffffff', a * 0.45, true)
      slashSpecs.forEach(([x1, y1, x2, y2], idx) => {
        const local = Math.max(0, Math.min(1, k * 2.2 - idx * 0.14))
        if (local <= 0) return
        const sx = targetX + x1 * scale
        const sy = targetY + y1 * scale
        const ex = targetX + (x1 + (x2 - x1) * local) * scale
        const ey = targetY + (y1 + (y2 - y1) * local) * scale
        const ang = Math.atan2(ey - sy, ex - sx)
        const len = Math.hypot(ex - sx, ey - sy)
        drawVelocitySpark(ctx, (sx + ex) * 0.5, (sy + ey) * 0.5, ang, len * 1.15, (2.4 - idx * 0.2) * scale, idx % 2 === 0 ? profile.palette.primary : profile.palette.tertiary, '#ffffff', a * (1 - local * 0.25))
      })
      drawDeterministicClassParticles(ctx, m, { count: 16, radius: 34 })
      break
    }
    case 'iron_fist': {
      // Earthbreaker — colossal blazing meteor fist streak + molten ground fissures & dual shockwave
      const slamK = Math.min(1, k * 2.1)
      const fy = floorY - (1 - slamK) * 48 * scale
      drawVelocitySpark(ctx, targetX, fy - 10 * scale, Math.PI * 0.5, 26 * scale, 5 * scale, profile.palette.primary, '#ffffff', a * (1 - slamK * 0.4))
      drawAdditiveGlow(ctx, targetX, fy, 18 * scale, profile.palette.primary, '#ffffff', a * 0.95, true)
      if (slamK >= 0.72) {
        drawGroundEffectLayer(ctx, m, 'fissure')
        drawExplosionLayer(ctx, m, { radius: 38 })
      }
      break
    }
    case 'wicked_necromancer': {
      // Reaper's Domain — abyssal grimoire seal + swirling spectral scythes & soul cage
      drawMagicCircleLayer(ctx, m, { radius: 34, sides: 6, innerSides: 3 })
      for (let i = 0; i < 4; i++) {
        const ang = k * 5.2 + (i * Math.PI) / 2
        const sx = targetX + Math.cos(ang) * 22 * scale
        const sy = targetY + Math.sin(ang) * 10 * scale - 6 * scale
        drawAdditiveGlow(ctx, sx, sy, 9 * scale, profile.palette.primary, profile.palette.tertiary, a, true)
        drawTaperedCrescentSlash(ctx, sx, sy, 10.5 * scale, 3.4 * scale, ang, ang + 1.85, profile.palette.secondary, profile.palette.tertiary, a)
      }
      drawGroundEffectLayer(ctx, m, 'cursed_prison')
      break
    }
    case 'the_king': {
      // Imperial Judgment — Sovereign Gate of Royal Blades: overhead golden crown halo launching 5 royal crimson-gold blades + coin tempest
      drawMagicCircleLayer(ctx, m, { radius: 34, sides: 8, innerSides: 4 })
      drawModernMagicSeal(ctx, targetX, targetY - 48 * scale, 22 * scale, 7 * scale, profile.palette.primary, '#ffffff', 8, 4, k * 2.5, a)
      for (let b = 0; b < 5; b++) {
        const localK = Math.max(0, Math.min(1, k * 1.85 - b * 0.12))
        if (localK <= 0.02) continue
        const offsetX = (b - 2) * 10 * scale
        const tilt = (b - 2) * 0.16
        const tipX = targetX + offsetX * (0.4 + localK * 0.6)
        const tipY = floorY - (1 - localK) * 52 * scale
        drawEnergySword(
          ctx,
          tipX,
          tipY,
          (30 + (b === 2 ? 12 : 0)) * scale,
          (6.5 + (b === 2 ? 2.5 : 0)) * scale,
          tilt,
          b % 2 === 0 ? profile.palette.primary : profile.palette.tertiary,
          '#ffffff',
          profile.palette.primary,
          a * 0.92,
        )
      }
      drawExplosionLayer(ctx, m, { radius: 36 })
      drawDeterministicClassParticles(ctx, m, { count: 14, radius: 34 })
      break
    }
    case 'sinister': {
      // Infernal Awakening — demon wing aura + abyssal pentagram + triple crimson energy crescents
      drawCastingAuraLayer(ctx, m)
      drawMagicCircleLayer(ctx, m, { radius: 32, sides: 5 })
      drawExplosionLayer(ctx, m, { radius: 36 })
      for (const tilt of [-0.55, 0, 0.55]) {
        drawTaperedCrescentSlash(ctx, targetX, targetY, (16 + k * 14) * scale, 4.4 * scale, tilt - 1.15, tilt + 1.15, profile.palette.primary, profile.palette.tertiary, a)
      }
      break
    }
    case 'templar': {
      // Aegis Dominion — monumental golden-white hexagonal sanctuary dome & radiant pulse
      drawMagicCircleLayer(ctx, m, { radius: 36, sides: 6, innerSides: 6 })
      drawFeatheredShockwave(ctx, targetX, targetY, (15 + k * 24) * scale, (15 + k * 24) * scale, profile.palette.tertiary, '#ffffff', a * 0.8, 2.5 * scale)
      drawVolumetricBeam(ctx, targetX, targetY - 44 * scale, floorY, 10 * scale, profile.palette.tertiary, '#ffffff', a * 0.52)
      drawImpactLayer(ctx, m, { radius: 28 })
      break
    }
    case 'nekobaku': {
      // Mad Alchemist — chained colorful neon flask volley & cascading optical explosions
      for (let i = 0; i < 4; i++) {
        const localK = Math.max(0, Math.min(1, k * 1.85 - i * 0.18))
        const tx = targetX + (i - 1.5) * 11 * scale
        const ty = targetY + (i % 2 === 0 ? -4 : 5) * scale
        if (localK < 0.45) {
          const fl = localK / 0.45
          const fx = sourceX + (tx - sourceX) * fl
          const fy = m.sourceY + (ty - m.sourceY) * fl - Math.sin(fl * Math.PI) * 26 * scale
          drawAlchemicalFlask(
            ctx,
            fx,
            fy,
            3.8 * scale,
            fl * 12,
            i % 2 === 0 ? profile.palette.primary : profile.palette.secondary,
            profile.palette.tertiary,
            a,
          )
        } else {
          const bk = (localK - 0.45) / 0.55
          const col = i === 0 ? profile.palette.primary : i === 1 ? profile.palette.secondary : profile.palette.tertiary
          drawAdditiveGlow(ctx, tx, ty, (9 + bk * 18) * scale, col, '#ffffff', a * (1 - bk * 0.72), true)
          drawFeatheredShockwave(ctx, tx, ty, (6 + bk * 16) * scale, (6 + bk * 16) * scale, col, '#ffffff', a * (1 - bk * 0.8), 1.6 * scale)
        }
      }
      drawDeterministicClassParticles(ctx, m, { count: 16, radius: 34 })
      break
    }
    case 'mamushi': {
      // Toxic Dominion — luminous venom nebula pool + orbiting plasma vortex orbs & twin crescent serpent fangs
      drawGroundEffectLayer(ctx, m, 'toxic_pool')
      const serpentProgress = Math.min(1, k * 1.4)
      const segs = 12
      for (let s = 0; s < segs; s++) {
        const f = (s / segs) * serpentProgress
        const sx = sourceX + (targetX + 16 * scale - sourceX) * f
        const sy = targetY + Math.sin(f * Math.PI * 3.2 + k * 6) * 11 * scale
        const segScale = 0.45 + (s / segs) * 0.65
        drawAdditiveGlow(
          ctx,
          sx,
          sy,
          6.5 * segScale * scale,
          s % 2 === 0 ? profile.palette.primary : profile.palette.secondary,
          profile.palette.tertiary,
          a * 0.78,
          true,
        )
        if (s > 0) {
          const pf = ((s - 1) / segs) * serpentProgress
          const px = sourceX + (targetX + 16 * scale - sourceX) * pf
          const py = targetY + Math.sin(pf * Math.PI * 3.2 + k * 6) * 11 * scale
          const segAng = Math.atan2(sy - py, sx - px)
          drawVelocitySpark(ctx, (sx + px) * 0.5, (sy + py) * 0.5, segAng, 10 * segScale * scale, 2.2 * segScale * scale, profile.palette.primary, '#ffffff', a * 0.88)
        }
      }
      const headX = sourceX + (targetX + 16 * scale - sourceX) * serpentProgress
      const headY = targetY + Math.sin(serpentProgress * Math.PI * 3.2 + k * 6) * 11 * scale
      drawTaperedCrescentSlash(ctx, headX, headY - 4 * scale, 11 * scale, 3.2 * scale, -0.6, 0.9, profile.palette.primary, '#ffffff', a * 0.9)
      drawTaperedCrescentSlash(ctx, headX, headY + 4 * scale, 11 * scale, 3.2 * scale, -0.9, 0.6, profile.palette.secondary, profile.palette.tertiary, a * 0.9)
      drawOpticalFlare(ctx, headX, headY, 9.5 * scale, profile.palette.primary, profile.palette.tertiary, a, k * 4, true)
      drawDeterministicClassParticles(ctx, m, { count: 14, radius: 30 })
      break
    }
  }
}

// ── Master 15-Class & 60-Skill Unified Renderer ─────────────────────────────

export interface ClassCombatVfxDrawOptions {
  jobId: string
  tier: CombatVfxTier
  skillId?: string | null
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  floorY: number
  scale: number
  progress: number
  alpha: number
  disableGlow?: boolean
}

function drawHealSanctuaryEffect(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  sides = 6,
  withHexShield = false,
) {
  const { profile, phaseInfo, targetX, targetY, floorY, scale, alpha } = m
  const a = alpha * phaseInfo.fadeAlpha
  drawMagicCircleLayer(ctx, m, { radius: 22, sides, innerSides: sides >= 6 ? 4 : 0 })
  drawGroundEffectLayer(ctx, m, 'holy_seal')
  drawVolumetricBeam(
    ctx,
    targetX,
    floorY - 44 * scale,
    floorY,
    10 * scale,
    profile.palette.primary,
    '#ffffff',
    a * 0.62,
  )
  drawAdditiveGlow(ctx, targetX, targetY, 20 * scale, profile.palette.glow, '#ffffff', a * 0.65, true)
  if (withHexShield) {
    drawHexShieldDome(
      ctx,
      targetX,
      floorY - 14 * scale,
      19 * scale,
      19 * scale,
      profile.palette.primary,
      profile.palette.tertiary,
      phaseInfo.progress * 5,
      a * 0.85,
    )
  }
  for (let i = 0; i < 8; i++) {
    const ang = phaseInfo.progress * 4.5 + (i * Math.PI) / 4
    const rx = targetX + Math.cos(ang) * 14 * scale
    const ry = floorY - ((phaseInfo.progress * 42 + i * 6) % 38) * scale
    drawOpticalFlare(ctx, rx, ry, 4.2 * scale, i % 2 === 0 ? profile.palette.primary : profile.palette.secondary, '#ffffff', a * 0.9, ang, true)
  }
}

function drawPiercingBeamEffect(
  ctx: CanvasRenderingContext2D,
  m: ModularLayerContext,
  coneCount = 3,
) {
  const { profile, phaseInfo, sourceX, sourceY, targetX, targetY, scale, alpha } = m
  const a = alpha * phaseInfo.fadeAlpha
  const flight = Math.min(1, Math.max(0.08, phaseInfo.attackK * 1.45))
  const dx = targetX + 16 * scale - sourceX
  const dy = targetY - sourceY
  const ang = Math.atan2(dy, dx)
  const tipX = sourceX + dx * flight
  const tipY = sourceY + dy * flight

  drawVelocitySpark(ctx, (sourceX + tipX) * 0.5, (sourceY + tipY) * 0.5, ang, Math.hypot(tipX - sourceX, tipY - sourceY) * 1.05, 3.8 * scale, profile.palette.primary, '#ffffff', a * 0.92)
  for (let i = 1; i <= coneCount; i++) {
    const frac = (i / (coneCount + 0.5)) * flight
    const cx = sourceX + dx * frac
    const cy = sourceY + dy * frac
    drawFeatheredShockwave(ctx, cx, cy, (2.5 + phaseInfo.attackK * 4) * scale, (6 + phaseInfo.attackK * 9) * scale, profile.palette.secondary, '#ffffff', a * 0.82, 1.4 * scale)
  }
  drawOpticalFlare(ctx, tipX, tipY, 11 * scale, profile.palette.primary, '#ffffff', a * 0.95, ang, true)
  drawImpactLayer(ctx, m, { radius: 20 })
}

export function drawClassCombatVfx(
  ctx: CanvasRenderingContext2D,
  opts: ClassCombatVfxDrawOptions,
): void {
  const profile = getClassCombatVfxProfile(opts.jobId)
  const phaseInfo = evaluateCombatVfxPhase(opts.progress)
  const canonicalSkill = opts.skillId ? normalizeSkillId(opts.skillId) : ''
  const m: ModularLayerContext = {
    profile,
    tier: opts.tier,
    phaseInfo,
    sourceX: opts.sourceX,
    sourceY: opts.sourceY,
    targetX: opts.targetX,
    targetY: opts.targetY,
    floorY: opts.floorY,
    scale: opts.scale,
    alpha: opts.alpha,
    disableGlow: opts.disableGlow,
  }

  ctx.save()

  // Phase 1 & 2: Preparation & Casting
  drawAttackFlashLayer(ctx, m)
  if (opts.tier !== 'basic') {
    drawCastingAuraLayer(ctx, m)
  }

  // Tier dispatch: 15 distinct Basic attacks + 60 unique skill-specific effects
  if (opts.tier === 'basic') {
    const a = opts.alpha * phaseInfo.fadeAlpha
    switch (profile.jobId) {
      case 'novice':
        drawWeaponTrailLayer(ctx, m, { radius: 16, angleOffset: -0.25, count: 1 })
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 10 * opts.scale, profile.palette.secondary, '#ffffff', a, phaseInfo.progress * 4, true)
        drawImpactLayer(ctx, m, { radius: 13 })
        break
      case 'swordsman':
        drawTaperedCrescentSlash(ctx, opts.targetX - 2 * opts.scale, opts.targetY, 20 * opts.scale, 5.2 * opts.scale, -1.15, 0.95, profile.palette.tertiary, '#ffffff', a)
        drawFeatheredShockwave(ctx, opts.targetX, opts.floorY, (8 + phaseInfo.impactK * 14) * opts.scale, (3 + phaseInfo.impactK * 5) * opts.scale, profile.palette.secondary, '#ffffff', a * 0.85, 1.8 * opts.scale)
        break
      case 'mage': {
        const flight = Math.min(1, phaseInfo.progress * 1.45)
        drawModernMagicSeal(ctx, opts.sourceX, opts.sourceY, 9 * opts.scale, 9 * opts.scale, profile.palette.primary, profile.palette.tertiary, 6, 0, phaseInfo.progress * 4, a * 0.75)
        if (flight < 0.96) drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.42) {
          for (let c = 0; c < 3; c++) {
            const ang = phaseInfo.progress * 5 + (c * Math.PI * 2) / 3
            drawFacetedCrystal(ctx, opts.targetX + Math.cos(ang) * 9 * opts.scale, opts.targetY + Math.sin(ang) * 6 * opts.scale, 2.2 * opts.scale, 4.4 * opts.scale, ang, profile.palette, a * 0.9)
          }
          drawImpactLayer(ctx, m, { radius: 14 })
        }
        break
      }
      case 'archer': {
        const flight = Math.min(1, phaseInfo.progress * 1.55)
        if (flight < 0.96) drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.38) {
          drawFeatheredShockwave(ctx, opts.targetX, opts.targetY, 6 * opts.scale, 10 * opts.scale, profile.palette.primary, '#ffffff', a * 0.8, 1.5 * opts.scale)
          drawImpactLayer(ctx, m, { radius: 13 })
        }
        break
      }
      case 'cleric': {
        const flight = Math.min(1, phaseInfo.progress * 1.5)
        if (flight < 0.96) drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.42) {
          drawVolumetricBeam(ctx, opts.targetX, opts.targetY - 26 * opts.scale, opts.floorY, 4.5 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.78)
          drawOpticalFlare(ctx, opts.targetX, opts.targetY, 13 * opts.scale, profile.palette.tertiary, '#ffffff', a, 0, true)
        }
        break
      }
      case 'merchant': {
        const flight = Math.min(1, phaseInfo.progress * 1.5)
        drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.44) {
          for (const side of [-1, 1] as const) {
            drawGoldCoin(ctx, opts.targetX + side * 6 * opts.scale, opts.targetY - (6 + phaseInfo.impactK * 5) * opts.scale, 3.6 * opts.scale, phaseInfo.progress * 16 + side, profile.palette.primary, profile.palette.secondary, a)
          }
          drawImpactLayer(ctx, m, { radius: 14 })
        }
        break
      }
      case 'thief':
        drawShadowCloneSilhouette(ctx, (opts.sourceX + opts.targetX) * 0.52, opts.targetY, 0.72 * opts.scale, 1, profile.palette.primary, profile.palette.dark, a * 0.65)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 15 * opts.scale, 3.6 * opts.scale, -0.85, 0.75, profile.palette.primary, '#ffffff', a)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 15 * opts.scale, 3.2 * opts.scale, Math.PI - 0.75, Math.PI + 0.85, profile.palette.secondary, profile.palette.tertiary, a)
        drawImpactLayer(ctx, m, { radius: 12 })
        break
      case 'kensei':
        drawVelocitySpark(ctx, opts.targetX, opts.targetY, -0.18, 34 * opts.scale, 2.4 * opts.scale, profile.palette.primary, '#ffffff', a)
        drawTaperedCrescentSlash(ctx, opts.targetX - 3 * opts.scale, opts.targetY, 18 * opts.scale, 3.8 * opts.scale, -0.95, 0.85, profile.palette.primary, '#ffffff', a)
        for (let p = 0; p < 3; p++) {
          drawSakuraPetal(ctx, opts.targetX + (p - 1) * 8 * opts.scale, opts.targetY - (4 + p * 3) * opts.scale, 3 * opts.scale, phaseInfo.progress * 6 + p, profile.palette.tertiary, '#ffffff', a * 0.9)
        }
        break
      case 'iron_fist':
        drawVelocitySpark(ctx, (opts.sourceX + opts.targetX) * 0.5, opts.targetY, 0, 22 * opts.scale, 3.4 * opts.scale, profile.palette.primary, '#ffffff', a)
        drawImpactLayer(ctx, m, { radius: 18 })
        drawGroundEffectLayer(ctx, m, 'shockwave')
        break
      case 'wicked_necromancer': {
        const flight = Math.min(1, phaseInfo.progress * 1.45)
        if (flight < 0.96) drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.4) {
          drawModernMagicSeal(ctx, opts.targetX, opts.floorY, 13 * opts.scale, 5 * opts.scale, profile.palette.primary, profile.palette.tertiary, 5, 0, phaseInfo.progress * 5, a * 0.85)
          for (let w = 0; w < 3; w++) {
            const ang = phaseInfo.progress * 6 + (w * Math.PI * 2) / 3
            drawAdditiveGlow(ctx, opts.targetX + Math.cos(ang) * 9 * opts.scale, opts.targetY - phaseInfo.impactK * 10 * opts.scale, 5 * opts.scale, profile.palette.primary, profile.palette.tertiary, a * 0.85, true)
          }
        }
        break
      }
      case 'the_king':
        drawModernMagicSeal(ctx, opts.targetX, opts.targetY - 14 * opts.scale, 9 * opts.scale, 3.5 * opts.scale, profile.palette.primary, '#ffffff', 6, 0, phaseInfo.progress * 3, a * 0.8)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 20 * opts.scale, 4.6 * opts.scale, -1.05, 1.05, profile.palette.primary, '#ffffff', a)
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 11 * opts.scale, profile.palette.tertiary, '#ffffff', a * 0.9, 0, true)
        break
      case 'sinister':
        for (const off of [-5, 0, 5]) {
          drawVelocitySpark(ctx, opts.targetX, opts.targetY + off * opts.scale, -0.45, 25 * opts.scale, 2.2 * opts.scale, off === 0 ? profile.palette.tertiary : profile.palette.primary, '#ffffff', a)
        }
        drawImpactLayer(ctx, m, { radius: 13 })
        break
      case 'templar':
        drawHexShieldDome(ctx, opts.targetX - 4 * opts.scale, opts.targetY, 13 * opts.scale, 13 * opts.scale, profile.palette.tertiary, '#ffffff', phaseInfo.progress * 4, a * 0.88)
        drawImpactLayer(ctx, m, { radius: 15 })
        break
      case 'nekobaku': {
        const flight = Math.min(1, phaseInfo.progress * 1.42)
        if (flight < 0.94) drawProjectileLayer(ctx, m, flight)
        if (phaseInfo.progress > 0.42) {
          drawFeatheredShockwave(ctx, opts.targetX, opts.targetY, (7 + phaseInfo.impactK * 12) * opts.scale, (7 + phaseInfo.impactK * 12) * opts.scale, profile.palette.primary, profile.palette.secondary, a * 0.9, 1.6 * opts.scale)
          for (let b = 0; b < 4; b++) {
            const ang = phaseInfo.progress * 5 + (b * Math.PI) / 2
            drawAdditiveGlow(ctx, opts.targetX + Math.cos(ang) * 9 * opts.scale, opts.targetY - phaseInfo.impactK * 12 * opts.scale, 4.5 * opts.scale, b % 2 === 0 ? profile.palette.primary : profile.palette.secondary, '#ffffff', a * 0.85, true)
          }
        }
        break
      }
      case 'mamushi':
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY - 3 * opts.scale, 14 * opts.scale, 3.2 * opts.scale, 0.15, Math.PI - 0.15, profile.palette.primary, '#ffffff', a, 1, 0.72)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY + 3 * opts.scale, 14 * opts.scale, 3.2 * opts.scale, -Math.PI + 0.15, -0.15, profile.palette.secondary, profile.palette.tertiary, a, 1, 0.72)
        drawGroundEffectLayer(ctx, m, 'toxic_pool')
        break
    }
    drawDeterministicClassParticles(ctx, m, { count: 6, radius: 17 })
  } else if (opts.tier === 'special') {
    const a = opts.alpha * phaseInfo.fadeAlpha
    switch (canonicalSkill) {
      // ── 01. Wayfarer (novice) ──
      case 'power':
        drawWeaponTrailLayer(ctx, m, { radius: 20, count: 2 })
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 15 * opts.scale, profile.palette.secondary, '#ffffff', a, phaseInfo.progress * 3, true)
        drawImpactLayer(ctx, m, { radius: 19 })
        break
      case 'first-aid':
        drawModernMagicSeal(ctx, opts.targetX, opts.floorY, 18 * opts.scale, 6.5 * opts.scale, profile.palette.secondary, '#ffffff', 4, 0, phaseInfo.progress * 2.2, a * 0.82)
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 + phaseInfo.progress * 2.5
          const rx = opts.targetX + Math.cos(ang) * 12 * opts.scale
          const ry = opts.floorY - ((phaseInfo.progress * 34 + i * 6) % 32) * opts.scale
          drawOpticalFlare(ctx, rx, ry, 4.2 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.92, 0, true)
        }
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 16 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.9, 0, true)
        break
      case 'wayfarer-rush': {
        const dashK = Math.min(1, phaseInfo.attackK * 1.45)
        const rx = opts.sourceX + (opts.targetX - opts.sourceX) * dashK
        drawVelocitySpark(ctx, (opts.sourceX + rx) * 0.5, opts.targetY, 0, Math.max(12, Math.abs(rx - opts.sourceX)), 3.2 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.9)
        drawFeatheredShockwave(ctx, rx, opts.targetY, 5 * opts.scale, 13 * opts.scale, profile.palette.primary, '#ffffff', a * 0.85, 1.5 * opts.scale)
        drawWeaponTrailLayer(ctx, m, { radius: 17, angleOffset: 0.3, count: 1 })
        break
      }

      // ── 02. Vanguard (swordsman) ──
      case 'bash':
        drawTaperedCrescentSlash(ctx, opts.targetX - 3 * opts.scale, opts.targetY, 24 * opts.scale, 6.4 * opts.scale, -1.25, 1.05, profile.palette.tertiary, '#ffffff', a)
        drawGroundEffectLayer(ctx, m, 'shockwave')
        drawExplosionLayer(ctx, m, { radius: 24 })
        break
      case 'whirl':
        for (let r = 0; r < 3; r++) {
          drawTaperedCrescentSlash(
            ctx,
            opts.targetX,
            opts.targetY,
            (13 + r * 5 + phaseInfo.attackK * 10) * opts.scale,
            3.8 * opts.scale,
            phaseInfo.progress * 8 + (r * Math.PI * 2) / 3,
            phaseInfo.progress * 8 + (r * Math.PI * 2) / 3 + Math.PI * 1.1,
            r % 2 === 0 ? profile.palette.tertiary : profile.palette.primary,
            profile.palette.secondary,
            a,
          )
        }
        drawGroundEffectLayer(ctx, m, 'shockwave')
        break
      case 'vanguard-pierce':
        drawPiercingBeamEffect(ctx, m, 3)
        drawGroundEffectLayer(ctx, m, 'shockwave')
        break

      // ── 03. Arcanist (mage) ──
      case 'firebolt':
        for (const off of [-6, 0, 6]) {
          drawProjectileLayer(
            ctx,
            { ...m, sourceY: opts.sourceY + off * opts.scale, targetY: opts.targetY + off * 0.5 * opts.scale },
            Math.min(1, phaseInfo.attackK * 1.5),
          )
        }
        drawImpactLayer(ctx, m, { radius: 20 })
        break
      case 'arcane-ward':
        drawMagicCircleLayer(ctx, m, { radius: 26, sides: 6, innerSides: 4 })
        drawHexShieldDome(ctx, opts.targetX, opts.floorY - 14 * opts.scale, 20 * opts.scale, 18 * opts.scale, profile.palette.primary, profile.palette.tertiary, phaseInfo.progress * 5, a * 0.88)
        drawExplosionLayer(ctx, m, { radius: 24 })
        break
      case 'meteor': {
        const dropK = Math.min(1, phaseInfo.attackK * 1.45)
        const mx = opts.targetX - (1 - dropK) * 34 * opts.scale
        const my = opts.targetY - (1 - dropK) * 52 * opts.scale
        if (dropK < 0.96) {
          drawVelocitySpark(ctx, mx - 8 * opts.scale, my - 12 * opts.scale, 0.98, 28 * opts.scale, 4.6 * opts.scale, profile.palette.primary, '#ffffff', a)
          drawAdditiveGlow(ctx, mx, my, 15 * opts.scale, profile.palette.primary, '#ffffff', a, true)
        }
        drawMagicCircleLayer(ctx, m, { radius: 25, sides: 6 })
        drawExplosionLayer(ctx, m, { radius: 28 })
        break
      }

      // ── 04. Windstalker (archer) ──
      case 'double':
        for (const offset of [-5, 5]) {
          drawProjectileLayer(
            ctx,
            { ...m, sourceY: opts.sourceY + offset * opts.scale, targetY: opts.targetY + offset * opts.scale },
            Math.min(1, phaseInfo.attackK * 1.45),
          )
        }
        drawImpactLayer(ctx, m, { radius: 18 })
        break
      case 'wind-snipe':
        drawPiercingBeamEffect(ctx, m, 4)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 16 * opts.scale, 3.2 * opts.scale, -0.7, 0.7, profile.palette.secondary, '#ffffff', a * 0.88)
        break
      case 'gale-volley':
        for (const offset of [-10, -5, 0, 5, 10]) {
          drawProjectileLayer(
            ctx,
            { ...m, sourceY: opts.sourceY + offset * 0.4 * opts.scale, targetY: opts.targetY + offset * opts.scale },
            Math.min(1, phaseInfo.attackK * 1.5),
          )
        }
        drawExplosionLayer(ctx, m, { radius: 24 })
        break

      // ── 05. Luminary (cleric) ──
      case 'grace-heal':
        drawHealSanctuaryEffect(ctx, m, 8, false)
        break
      case 'holy-bolt':
        drawVolumetricBeam(ctx, opts.targetX, opts.targetY - 46 * opts.scale, opts.floorY, 6 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.85)
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 18 * opts.scale, profile.palette.tertiary, '#ffffff', a, 0, true)
        drawImpactLayer(ctx, m, { radius: 18 })
        break
      case 'radiant-cross':
        drawMagicCircleLayer(ctx, m, { radius: 24, sides: 8, innerSides: 4 })
        for (const offX of [-10 * opts.scale, 10 * opts.scale]) {
          drawVolumetricBeam(ctx, opts.targetX + offX, opts.targetY - 46 * opts.scale, opts.floorY, 6 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.8)
        }
        drawOpticalFlare(ctx, opts.targetX, opts.targetY - 10 * opts.scale, 22 * opts.scale, profile.palette.tertiary, '#ffffff', a, 0, true)
        drawExplosionLayer(ctx, m, { radius: 25 })
        break

      // ── 06. Goldweaver (merchant) ──
      case 'gold-strike':
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 21 * opts.scale, 5 * opts.scale, -1.05, 0.95, profile.palette.primary, '#ffffff', a)
        for (let c = 0; c < 5; c++) {
          const ang = phaseInfo.progress * 7 + (c * Math.PI * 2) / 5
          drawGoldCoin(ctx, opts.targetX + Math.cos(ang) * 14 * opts.scale, opts.targetY + Math.sin(ang) * 8 * opts.scale, 3.8 * opts.scale, ang * 2, profile.palette.primary, profile.palette.secondary, a)
        }
        drawImpactLayer(ctx, m, { radius: 18 })
        break
      case 'cart-strike': {
        const dashK = Math.min(1, phaseInfo.attackK * 1.45)
        const cx = opts.sourceX + (opts.targetX - opts.sourceX) * dashK
        drawVelocitySpark(ctx, cx, opts.targetY, 0, 34 * opts.scale, 4.4 * opts.scale, profile.palette.primary, '#ffffff', a * 0.92)
        drawFeatheredShockwave(ctx, cx, opts.floorY, 10 * opts.scale, 4 * opts.scale, profile.palette.tertiary, '#ffffff', a * 0.85, 1.8 * opts.scale)
        drawExplosionLayer(ctx, m, { radius: 26 })
        break
      }
      case 'golden-barrier': {
        drawMagicCircleLayer(ctx, m, { radius: 22, sides: 6 })
        for (let c = 0; c < 6; c++) {
          const ang = phaseInfo.progress * 5.2 + (c * Math.PI * 2) / 6
          const cx = opts.targetX + Math.cos(ang) * 19 * opts.scale
          const cy = opts.targetY + Math.sin(ang) * 9 * opts.scale
          drawGoldCoin(ctx, cx, cy, 4.2 * opts.scale, ang * 2, profile.palette.primary, profile.palette.secondary, a)
        }
        drawFeatheredShockwave(ctx, opts.targetX, opts.targetY, 20 * opts.scale, 16 * opts.scale, profile.palette.primary, '#ffffff', a * 0.72, 1.8 * opts.scale)
        break
      }

      // ── 07. Nightveil (thief) ──
      case 'dblatk':
        drawShadowCloneSilhouette(ctx, opts.targetX - 10 * opts.scale, opts.targetY, 0.8 * opts.scale, 1, profile.palette.primary, profile.palette.dark, a * 0.65)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 18 * opts.scale, 4.2 * opts.scale, -0.9, 0.85, profile.palette.primary, '#ffffff', a)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 18 * opts.scale, 4.2 * opts.scale, Math.PI - 0.85, Math.PI + 0.9, profile.palette.secondary, profile.palette.tertiary, a)
        drawImpactLayer(ctx, m, { radius: 19 })
        break
      case 'backstab': {
        const dashK = Math.min(1, phaseInfo.attackK * 1.4)
        for (const frac of [0.28, 0.62]) {
          const ax = opts.sourceX + (opts.targetX - opts.sourceX) * frac
          const ay = opts.sourceY + (opts.targetY - opts.sourceY) * frac
          drawShadowCloneSilhouette(ctx, ax, ay, 0.78 * opts.scale, 1, profile.palette.primary, profile.palette.dark, a * 0.65)
        }
        drawWeaponTrailLayer(ctx, m, { x: opts.sourceX + (opts.targetX - opts.sourceX) * dashK, radius: 18, count: 2 })
        break
      }
      case 'shadow-mark':
        drawMagicCircleLayer(ctx, m, { radius: 24, sides: 5, innerSides: 3 })
        drawOpticalFlare(ctx, opts.targetX, opts.targetY - 8 * opts.scale, 17 * opts.scale, profile.palette.primary, profile.palette.tertiary, a, phaseInfo.progress * 3, true)
        drawExplosionLayer(ctx, m, { radius: 23 })
        break

      // ── 08. Shinkage (kensei) ──
      case 'kensei-flash':
        for (let s = 0; s < 3; s++) {
          const ang = -0.35 + s * 0.35
          drawVelocitySpark(ctx, opts.targetX, opts.targetY + (s - 1) * 5 * opts.scale, ang, 40 * opts.scale, 2.4 * opts.scale, s % 2 === 0 ? profile.palette.primary : profile.palette.tertiary, '#ffffff', a)
        }
        drawImpactLayer(ctx, m, { radius: 20 })
        break
      case 'iaijutsu':
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 21 * opts.scale, 4.6 * opts.scale, -0.8, 0.8, profile.palette.primary, '#ffffff', a)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY, 21 * opts.scale, 4.6 * opts.scale, Math.PI - 0.8, Math.PI + 0.8, profile.palette.secondary, profile.palette.tertiary, a)
        for (let p = 0; p < 5; p++) {
          const ang = phaseInfo.progress * 5 + (p * Math.PI * 2) / 5
          drawSakuraPetal(ctx, opts.targetX + Math.cos(ang) * 16 * opts.scale, opts.targetY + Math.sin(ang) * 9 * opts.scale, 3.6 * opts.scale, ang, profile.palette.tertiary, '#ffffff', a)
        }
        drawImpactLayer(ctx, m, { radius: 18 })
        break
      case 'spirit-thrust':
        drawVelocitySpark(ctx, (opts.sourceX + opts.targetX + 14 * opts.scale) * 0.5, opts.targetY, 0, Math.abs(opts.targetX - opts.sourceX) + 28 * opts.scale, 3.4 * opts.scale, profile.palette.primary, '#ffffff', a)
        for (let p = 0; p < 6; p++) {
          const fx = opts.sourceX + ((opts.targetX - opts.sourceX) * p) / 5
          drawSakuraPetal(ctx, fx, opts.targetY + ((p % 2) * 2 - 1) * 6 * opts.scale, 3.4 * opts.scale, phaseInfo.progress * 6 + p, profile.palette.tertiary, '#ffffff', a)
        }
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 15 * opts.scale, profile.palette.primary, '#ffffff', a, 0.4, true)
        break

      // ── 09. Titanfist (iron_fist) ──
      case 'flash-smash': {
        const fK = Math.min(1, phaseInfo.attackK * 1.45)
        const fx = opts.sourceX + (opts.targetX - opts.sourceX) * fK
        const fy = opts.sourceY + (opts.targetY - opts.sourceY) * fK
        drawVelocitySpark(ctx, fx - 8 * opts.scale, fy, 0, 24 * opts.scale, 4.4 * opts.scale, profile.palette.primary, '#ffffff', a * 0.85)
        drawAdditiveGlow(ctx, fx, fy, 16 * opts.scale, profile.palette.primary, '#ffffff', a, true)
        drawExplosionLayer(ctx, m, { radius: 27 })
        drawGroundEffectLayer(ctx, m, 'shockwave')
        break
      }
      case 'iron-will':
        drawAdditiveGlow(ctx, opts.targetX, opts.floorY - 14 * opts.scale, 24 * opts.scale, profile.palette.primary, profile.palette.tertiary, a * 0.78, true)
        drawGroundEffectLayer(ctx, m, 'fissure')
        for (let r = 0; r < 3; r++) {
          const jetX = opts.targetX + (r - 1) * 9 * opts.scale
          drawVelocitySpark(ctx, jetX, opts.floorY - 18 * opts.scale, -Math.PI * 0.5, 24 * opts.scale, 2.8 * opts.scale, r === 1 ? profile.palette.tertiary : profile.palette.primary, '#ffffff', a * 0.92)
        }
        break
      case 'titan-combo':
        for (let c = 0; c < 3; c++) {
          const ox = opts.targetX + (c - 1) * 8 * opts.scale
          const oy = opts.targetY + (c % 2 === 0 ? -4 : 4) * opts.scale
          drawOpticalFlare(ctx, ox, oy, 13 * opts.scale, c === 1 ? profile.palette.tertiary : profile.palette.primary, '#ffffff', a * 0.9, c * 0.6, true)
        }
        drawGroundEffectLayer(ctx, m, 'fissure')
        drawExplosionLayer(ctx, m, { radius: 26 })
        break

      // ── 10. Grimcaller (wicked_necromancer) ──
      case 'black-cat-hex':
        drawProjectileLayer(ctx, m, Math.min(1, phaseInfo.attackK * 1.45))
        drawMagicCircleLayer(ctx, m, { radius: 22, sides: 5 })
        drawImpactLayer(ctx, m, { radius: 20 })
        break
      case 'lower-resist':
        drawGroundEffectLayer(ctx, m, 'cursed_prison')
        drawImpactLayer(ctx, m, { radius: 21 })
        break
      case 'soul-shroud':
        drawMagicCircleLayer(ctx, m, { radius: 23, sides: 5, innerSides: 3 })
        for (let w = 0; w < 5; w++) {
          const ang = phaseInfo.progress * 5.8 + (w * Math.PI * 2) / 5
          const wx = opts.targetX + Math.cos(ang) * 18 * opts.scale
          const wy = opts.targetY + Math.sin(ang) * 8 * opts.scale - Math.sin(phaseInfo.progress * Math.PI) * 5 * opts.scale
          drawAdditiveGlow(ctx, wx, wy, 7.5 * opts.scale, profile.palette.primary, profile.palette.tertiary, a * 0.9, true)
          drawOpticalFlare(ctx, wx, wy, 4.5 * opts.scale, profile.palette.secondary, '#ffffff', a * 0.85, ang, true)
        }
        break

      // ── 11. High Sovereign (the_king) ──
      case 'dividend-yield':
        drawModernMagicSeal(ctx, opts.targetX, opts.targetY - 26 * opts.scale, 15 * opts.scale, 5 * opts.scale, profile.palette.primary, '#ffffff', 8, 4, phaseInfo.progress * 2.5, a)
        drawVolumetricBeam(ctx, opts.targetX, opts.floorY - 46 * opts.scale, opts.floorY, 9 * opts.scale, profile.palette.primary, '#ffffff', a * 0.58)
        for (let c = 0; c < 4; c++) {
          const ang = phaseInfo.progress * 4.5 + (c * Math.PI) / 2
          drawGoldCoin(ctx, opts.targetX + Math.cos(ang) * 14 * opts.scale, opts.floorY - ((phaseInfo.progress * 38 + c * 8) % 34) * opts.scale, 3.6 * opts.scale, ang * 2, profile.palette.primary, '#ffffff', a)
        }
        break
      case 'candle-storm':
        drawMagicCircleLayer(ctx, m, { radius: 26, sides: 8, innerSides: 4 })
        for (const offX of [-12 * opts.scale, 0, 12 * opts.scale]) {
          drawVolumetricBeam(ctx, opts.targetX + offX, opts.targetY - 46 * opts.scale, opts.floorY, 4.5 * opts.scale, offX === 0 ? profile.palette.primary : profile.palette.tertiary, '#ffffff', a * 0.85)
        }
        drawExplosionLayer(ctx, m, { radius: 27 })
        break
      case 'stop-loss':
        drawPiercingBeamEffect(ctx, m, 3)
        for (let d = 0; d < 3; d++) {
          drawFacetedCrystal(ctx, opts.targetX + (d - 1) * 10 * opts.scale, opts.targetY + (d % 2 === 0 ? -5 : 5) * opts.scale, 2.8 * opts.scale, 5.8 * opts.scale, d * 0.6, profile.palette, a * 0.9)
        }
        break

      // ── 12. Dreadfang (sinister) ──
      case 'sinister-cross':
        for (const off of [-4, 0, 4]) {
          drawVelocitySpark(ctx, opts.targetX, opts.targetY + off * opts.scale, -0.65, 34 * opts.scale, 2.6 * opts.scale, profile.palette.primary, '#ffffff', a)
          drawVelocitySpark(ctx, opts.targetX, opts.targetY + off * opts.scale, 0.65, 34 * opts.scale, 2.6 * opts.scale, profile.palette.secondary, profile.palette.tertiary, a)
        }
        drawMagicCircleLayer(ctx, m, { radius: 20, sides: 5 })
        drawImpactLayer(ctx, m, { radius: 20 })
        break
      case 'reaper-ambush':
        drawMagicCircleLayer(ctx, m, { radius: 23, sides: 5 })
        drawVolumetricBeam(ctx, opts.targetX, opts.targetY - 44 * opts.scale, opts.floorY, 8 * opts.scale, profile.palette.primary, profile.palette.tertiary, a * 0.72)
        drawExplosionLayer(ctx, m, { radius: 26 })
        break
      case 'demon-spike':
        drawMagicCircleLayer(ctx, m, { radius: 24, sides: 5 })
        for (let i = 0; i < 6; i++) {
          const ang = (i * Math.PI) / 3 + 0.3
          const sx = opts.targetX + Math.cos(ang) * (10 + phaseInfo.explosionK * 14) * opts.scale
          const sy = opts.floorY + Math.sin(ang) * (4 + phaseInfo.explosionK * 5) * opts.scale - 6 * opts.scale
          drawFacetedCrystal(ctx, sx, sy, 2.8 * opts.scale, 7.2 * opts.scale, Math.cos(ang) * 0.25, profile.palette, a)
        }
        drawImpactLayer(ctx, m, { radius: 22 })
        break

      // ── 13. Aegis Knight (templar) ──
      case 'holy-strike':
        drawWeaponTrailLayer(ctx, m, { radius: 21, count: 2 })
        drawVolumetricBeam(ctx, opts.targetX, opts.targetY - 36 * opts.scale, opts.floorY, 6.5 * opts.scale, profile.palette.tertiary, '#ffffff', a * 0.7)
        drawImpactLayer(ctx, m, { radius: 21 })
        break
      case 'aegis-sanctuary':
        drawMagicCircleLayer(ctx, m, { radius: 25, sides: 6, innerSides: 6 })
        drawHexShieldDome(ctx, opts.targetX, opts.floorY - 12 * opts.scale, 22 * opts.scale, 20 * opts.scale, profile.palette.tertiary, '#ffffff', phaseInfo.progress * 4, a * 0.9)
        break
      case 'templar-bastion':
        drawHexShieldDome(ctx, opts.targetX, opts.floorY - 13 * opts.scale, 24 * opts.scale, 22 * opts.scale, profile.palette.tertiary, '#ffffff', phaseInfo.progress * 5, a * 0.94)
        drawMagicCircleLayer(ctx, m, { radius: 26, sides: 6, innerSides: 6 })
        drawFeatheredShockwave(ctx, opts.targetX, opts.floorY, (12 + phaseInfo.explosionK * 18) * opts.scale, (4 + phaseInfo.explosionK * 6) * opts.scale, profile.palette.tertiary, '#ffffff', a * 0.88, 2 * opts.scale)
        break

      // ── 14. Pawchemist (nekobaku) ──
      case 'fizz-flask': {
        const fl = Math.min(1, phaseInfo.attackK * 1.45)
        if (fl < 0.92) drawProjectileLayer(ctx, m, fl)
        else drawExplosionLayer(ctx, m, { radius: 26 })
        break
      }
      case 'tar-flask': {
        const fl = Math.min(1, phaseInfo.attackK * 1.45)
        if (fl < 0.9) drawProjectileLayer(ctx, m, fl)
        drawGroundEffectLayer(ctx, m, 'toxic_pool')
        drawExplosionLayer(ctx, m, { radius: 25 })
        break
      }
      case 'catnip-tonic':
        drawAdditiveGlow(ctx, opts.targetX, opts.targetY, 20 * opts.scale, profile.palette.primary, profile.palette.secondary, a * 0.65, true)
        drawFeatheredShockwave(ctx, opts.targetX, opts.targetY, 17 * opts.scale, 15 * opts.scale, profile.palette.primary, profile.palette.secondary, a * 0.85, 1.8 * opts.scale)
        for (let b = 0; b < 8; b++) {
          const ang = phaseInfo.progress * 4.5 + (b * Math.PI) / 4
          const bx = opts.targetX + Math.cos(ang) * (10 + (b % 2) * 5) * opts.scale
          const by = opts.floorY - ((phaseInfo.progress * 42 + b * 6) % 36) * opts.scale
          drawAdditiveGlow(ctx, bx, by, (4.2 + (b % 3) * 1.2) * opts.scale, b % 2 === 0 ? profile.palette.primary : profile.palette.secondary, '#ffffff', a * 0.92, true)
        }
        break

      // ── 15. Venomblade (mamushi) ──
      case 'viper-fang':
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY - 5 * opts.scale, 16 * opts.scale, 4 * opts.scale, 0.15, Math.PI - 0.15, profile.palette.primary, '#ffffff', a, 1, 0.72)
        drawTaperedCrescentSlash(ctx, opts.targetX, opts.targetY + 5 * opts.scale, 16 * opts.scale, 4 * opts.scale, -Math.PI + 0.15, -0.15, profile.palette.secondary, profile.palette.tertiary, a, 1, 0.72)
        drawOpticalFlare(ctx, opts.targetX, opts.targetY, 12 * opts.scale, profile.palette.primary, '#ffffff', a, 0.4, true)
        drawExplosionLayer(ctx, m, { radius: 23 })
        break
      case 'bouncing-shuriken':
        for (let i = 0; i < 3; i++) {
          const fl = Math.max(0, Math.min(1, phaseInfo.attackK * 1.5 - i * 0.14))
          const sx = opts.sourceX + (opts.targetX - opts.sourceX) * fl
          const sy = opts.sourceY + (i - 1) * 7 * opts.scale + (opts.targetY - opts.sourceY) * fl
          drawOpticalFlare(ctx, sx, sy, 6.5 * opts.scale, i % 2 === 0 ? profile.palette.primary : profile.palette.tertiary, '#ffffff', a, phaseInfo.progress * 14 + i, true)
        }
        drawImpactLayer(ctx, m, { radius: 19 })
        break
      case 'venom-overload':
        drawGroundEffectLayer(ctx, m, 'toxic_pool')
        drawExplosionLayer(ctx, m, { radius: 26 })
        break

      // Default per-class special fallback
      default:
        drawWeaponTrailLayer(ctx, m, { radius: 20, count: 2 })
        drawExplosionLayer(ctx, m, { radius: 24 })
        break
    }
    drawDeterministicClassParticles(ctx, m, { count: 9, radius: 24 })
  } else {
    drawUltimateEffectLayer(ctx, m)
  }

  ctx.restore()
}

function scaleIf(s: number): number {
  return Number.isFinite(s) && s > 0 ? s : 1
}
