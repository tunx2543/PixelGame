import { MONSTER_CATALOG_META } from './biome-monsters'
import { getCatalogMonsterFrameSpec } from './catalog-sprites'
import { COMBAT_PETS } from './systems'
import type { Dir, SpriteAction } from './sprites'

export type HeroSheetId =
  | 'novice'
  | 'swordsman'
  | 'mage'
  | 'archer'
  | 'cleric'
  | 'merchant'
  | 'thief'
  | 'kensei'
  | 'iron_fist'
  | 'wicked_necromancer'
  | 'the_king'
  | 'sinister'
  | 'templar'
  | 'nekobaku'
  | 'mamushi'

export type HeroLayerName = 'full' | 'body' | 'armor' | 'hair' | 'weapon'

const HERO_LAYER_FILE_MAP: Record<HeroLayerName, string> = {
  full: 'sheet.png',
  body: 'body_sheet.png',
  armor: 'armor_sheet.png',
  hair: 'hair_sheet.png',
  weapon: 'weapon_sheet.png',
}

export type NpcSheetId =
  | 'merchant'
  | 'blacksmith'
  | 'goddess'
  | 'keeper'
  | 'gacha'
  | 'rebirth'

export type MountSheetId =
  | 'meadow_pony'
  | 'frost_wolf'
  | 'chocobo'
  | 'aurora_cloud_dragon'
  | 'elephant'
  | 'cat'
  | 'dog'
  | 'turtle'
  | 'panda'

export interface SpriteSheetActionSpec {
  row: number
  frames: number
  /** Base horizontal facing of frames in this row ('right' | 'left' | 'front' | 'back') */
  baseFacing: 'right' | 'left' | 'front' | 'back'
}

export interface SpriteSheetPortraitCrop {
  sx: number
  sy: number
  sw: number
  sh: number
}

export interface SpriteSheetSpec {
  id: string
  sheetPath: string
  portraitPath: string
  frameWidth: number
  frameHeight: number
  cols: number
  rows: number
  /** Normalized bottom-center anchor [0..1] */
  anchorX: number
  anchorY: number
  /** Equivalent pixel-ratio scale relative to base world rig (e.g., 4 -> 192px/4 = 48u) */
  hdScale: number
  /** Optional world height override to preserve canonical hero height */
  worldHeight?: number
  /** Optional foot padding fraction from bottom edge of frame cell */
  footPadFrac?: number
  /** Optional preview box boost for gallery/stage framing */
  previewScaleBoost?: number
  /** Optional tight portrait crop rect inside frame 0 */
  portraitCrop?: SpriteSheetPortraitCrop
  actions: Record<string, SpriteSheetActionSpec>
  individualFrames?: string[]
}

const HERO_FRAME_W = 168
const HERO_FRAME_H = 192
const HERO_ANCHOR_Y = 178 / HERO_FRAME_H

export const HERO_ANIMATION_DEFS = [
  { name: 'idle', frames: 4, fps: 5 },
  { name: 'walk', frames: 6, fps: 10 },
  { name: 'run', frames: 6, fps: 14 },
  { name: 'attack', frames: 5, fps: 14 },
  { name: 'skill', frames: 6, fps: 12 },
  { name: 'hit', frames: 3, fps: 12 },
  { name: 'death', frames: 5, fps: 8 },
  { name: 'victory', frames: 5, fps: 10 },
] as const

const HERO_DIRS = ['down', 'up', 'left', 'right'] as const

function makeHeroSheetSpec(id: HeroSheetId): SpriteSheetSpec {
  const base = `/assets/hd/characters/${id}`
  const individualFrames: string[] = []
  const actions: Record<string, SpriteSheetActionSpec> = {}
  let rowIdx = 0

  for (const anim of HERO_ANIMATION_DEFS) {
    for (const dir of HERO_DIRS) {
      const baseFacing: SpriteSheetActionSpec['baseFacing'] =
        dir === 'down' ? 'front' : dir === 'up' ? 'back' : dir
      actions[`${anim.name}_${dir}`] = {
        row: rowIdx,
        frames: anim.frames,
        baseFacing,
      }
      for (let f = 0; f < anim.frames; f++) {
        individualFrames.push(`${base}/${anim.name}/${dir}/${f}.png`)
      }
      rowIdx += 1
    }
  }

  return {
    id,
    sheetPath: `${base}/sheet.png`,
    portraitPath: `${base}/portrait.png`,
    frameWidth: HERO_FRAME_W,
    frameHeight: HERO_FRAME_H,
    cols: 6,
    rows: rowIdx, // 32 rows (8 anims x 4 dirs)
    anchorX: 0.5,
    anchorY: HERO_ANCHOR_Y,
    hdScale: 4,
    actions,
    individualFrames,
  }
}

const WAYFARER_HD_FRAME_SIZE = 256
export const WAYFARER_HD_FOOT_PAD_FRAC = 18 / WAYFARER_HD_FRAME_SIZE
const WAYFARER_HD_ANCHOR_Y = (WAYFARER_HD_FRAME_SIZE - 18) / WAYFARER_HD_FRAME_SIZE

export const WAYFARER_HD_SHEET_SPEC: SpriteSheetSpec = {
  id: 'novice',
  sheetPath: '/assets/heroes/wayfarer/sheet.png',
  portraitPath: '/assets/heroes/wayfarer/portrait.png',
  frameWidth: WAYFARER_HD_FRAME_SIZE,
  frameHeight: WAYFARER_HD_FRAME_SIZE,
  cols: 4,
  rows: 11,
  anchorX: 0.5,
  anchorY: WAYFARER_HD_ANCHOR_Y,
  hdScale: 4,
  worldHeight: 45,
  footPadFrac: WAYFARER_HD_FOOT_PAD_FRAC,
  previewScaleBoost: 1.22,
  portraitCrop: { sx: 68, sy: 64, sw: 120, sh: 112 },
  actions: {
    idle_down: { row: 0, frames: 4, baseFacing: 'front' },
    walk_down: { row: 1, frames: 4, baseFacing: 'front' },
    run_down: { row: 1, frames: 4, baseFacing: 'front' },
    follow_down: { row: 1, frames: 4, baseFacing: 'front' },
    idle_right: { row: 2, frames: 4, baseFacing: 'right' },
    walk_right: { row: 3, frames: 4, baseFacing: 'right' },
    run_right: { row: 3, frames: 4, baseFacing: 'right' },
    follow_right: { row: 3, frames: 4, baseFacing: 'right' },
    idle_up: { row: 4, frames: 4, baseFacing: 'back' },
    walk_up: { row: 5, frames: 4, baseFacing: 'back' },
    run_up: { row: 5, frames: 4, baseFacing: 'back' },
    follow_up: { row: 5, frames: 4, baseFacing: 'back' },
    attack_right: { row: 6, frames: 4, baseFacing: 'right' },
    attack_down: { row: 7, frames: 4, baseFacing: 'right' },
    skill_down: { row: 8, frames: 4, baseFacing: 'front' },
    skill_right: { row: 8, frames: 4, baseFacing: 'front' },
    attack_up: { row: 9, frames: 4, baseFacing: 'back' },
    skill_up: { row: 9, frames: 4, baseFacing: 'back' },
    victory_down: { row: 10, frames: 4, baseFacing: 'front' },
    victory_right: { row: 10, frames: 4, baseFacing: 'front' },
    victory_up: { row: 10, frames: 4, baseFacing: 'front' },
  },
}

export const HERO_SPRITE_SHEETS: Record<HeroSheetId, SpriteSheetSpec> = {
  novice: WAYFARER_HD_SHEET_SPEC,
  swordsman: makeHeroSheetSpec('swordsman'),
  mage: makeHeroSheetSpec('mage'),
  archer: makeHeroSheetSpec('archer'),
  cleric: makeHeroSheetSpec('cleric'),
  merchant: makeHeroSheetSpec('merchant'),
  thief: makeHeroSheetSpec('thief'),
  kensei: makeHeroSheetSpec('kensei'),
  iron_fist: makeHeroSheetSpec('iron_fist'),
  wicked_necromancer: makeHeroSheetSpec('wicked_necromancer'),
  the_king: makeHeroSheetSpec('the_king'),
  sinister: makeHeroSheetSpec('sinister'),
  templar: makeHeroSheetSpec('templar'),
  nekobaku: makeHeroSheetSpec('nekobaku'),
  mamushi: makeHeroSheetSpec('mamushi'),
}

function makeNpcSheetSpec(id: NpcSheetId): SpriteSheetSpec {
  const base = `/assets/hd/npcs/${id}`
  return {
    id: `npc_${id}`,
    sheetPath: `${base}/sheet.png`,
    portraitPath: `${base}/portrait.png`,
    frameWidth: HERO_FRAME_W,
    frameHeight: HERO_FRAME_H,
    cols: 4,
    rows: 1,
    anchorX: 0.5,
    anchorY: HERO_ANCHOR_Y,
    hdScale: 4,
    actions: {
      idle: { row: 0, frames: 4, baseFacing: 'front' },
    },
  }
}

export const NPC_SPRITE_SHEETS: Record<NpcSheetId, SpriteSheetSpec> = {
  merchant: makeNpcSheetSpec('merchant'),
  blacksmith: makeNpcSheetSpec('blacksmith'),
  goddess: makeNpcSheetSpec('goddess'),
  keeper: makeNpcSheetSpec('keeper'),
  gacha: makeNpcSheetSpec('gacha'),
  rebirth: makeNpcSheetSpec('rebirth'),
}

const MOUNT_FRAME_W = 224
const MOUNT_FRAME_H = 192
export const MOUNT_FOOT_PAD_FRAC = 22 / MOUNT_FRAME_H
const MOUNT_ANCHOR_Y = (MOUNT_FRAME_H - 22) / MOUNT_FRAME_H

function makeMountSheetSpec(id: MountSheetId): SpriteSheetSpec {
  const base = `/assets/hd/mounts/${id}`
  return {
    id: `mount_${id}`,
    sheetPath: `${base}/sheet.png`,
    portraitPath: `${base}/portrait.png`,
    frameWidth: MOUNT_FRAME_W,
    frameHeight: MOUNT_FRAME_H,
    cols: 6,
    rows: 15,
    anchorX: 0.5,
    anchorY: MOUNT_ANCHOR_Y,
    hdScale: 4,
    actions: {
      idle_down: { row: 0, frames: 4, baseFacing: 'front' },
      idle_right: { row: 1, frames: 4, baseFacing: 'right' },
      idle_up: { row: 2, frames: 4, baseFacing: 'back' },
      walk_down: { row: 3, frames: 6, baseFacing: 'front' },
      walk_right: { row: 4, frames: 6, baseFacing: 'right' },
      walk_up: { row: 5, frames: 6, baseFacing: 'back' },
      run_down: { row: 6, frames: 6, baseFacing: 'front' },
      run_right: { row: 7, frames: 6, baseFacing: 'right' },
      run_up: { row: 8, frames: 6, baseFacing: 'back' },
      mount_down: { row: 9, frames: 4, baseFacing: 'front' },
      mount_right: { row: 10, frames: 4, baseFacing: 'right' },
      mount_up: { row: 11, frames: 4, baseFacing: 'back' },
      dismount_down: { row: 12, frames: 4, baseFacing: 'front' },
      dismount_right: { row: 13, frames: 4, baseFacing: 'right' },
      dismount_up: { row: 14, frames: 4, baseFacing: 'back' },
    },
  }
}

export const MOUNT_SPRITE_SHEETS: Record<MountSheetId, SpriteSheetSpec> = {
  meadow_pony: makeMountSheetSpec('meadow_pony'),
  frost_wolf: makeMountSheetSpec('frost_wolf'),
  chocobo: makeMountSheetSpec('chocobo'),
  aurora_cloud_dragon: makeMountSheetSpec('aurora_cloud_dragon'),
  elephant: makeMountSheetSpec('elephant'),
  cat: makeMountSheetSpec('cat'),
  dog: makeMountSheetSpec('dog'),
  turtle: makeMountSheetSpec('turtle'),
  panda: makeMountSheetSpec('panda'),
}

const MOUNT_SHEET_ALIASES: Record<string, MountSheetId> = {
  horse: 'meadow_pony',
  wolf: 'frost_wolf',
  dragon: 'aurora_cloud_dragon',
  royal_griffin: 'chocobo',
  starlight_kirin: 'elephant',
}

export function getMountSheetSpec(mountId?: string | null): SpriteSheetSpec | null {
  if (!mountId) return null
  const resolved = MOUNT_SHEET_ALIASES[mountId] ?? mountId
  return MOUNT_SPRITE_SHEETS[resolved as MountSheetId] ?? null
}

const PET_FRAME_SIZE = 136
export const PET_FOOT_PAD_FRAC = 20 / PET_FRAME_SIZE
const PET_ANCHOR_Y = (PET_FRAME_SIZE - 20) / PET_FRAME_SIZE

function makePetSheetSpec(id: string): SpriteSheetSpec {
  const base = `/assets/hd/pets/${id}`
  return {
    id: `pet_${id}`,
    sheetPath: `${base}/sheet.png`,
    portraitPath: `${base}/portrait.png`,
    frameWidth: PET_FRAME_SIZE,
    frameHeight: PET_FRAME_SIZE,
    cols: 6,
    rows: 15,
    anchorX: 0.5,
    anchorY: PET_ANCHOR_Y,
    hdScale: 4,
    actions: {
      idle_down: { row: 0, frames: 4, baseFacing: 'front' },
      idle_right: { row: 1, frames: 4, baseFacing: 'right' },
      idle_up: { row: 2, frames: 4, baseFacing: 'back' },
      walk_down: { row: 3, frames: 6, baseFacing: 'front' },
      walk_right: { row: 4, frames: 6, baseFacing: 'right' },
      walk_up: { row: 5, frames: 6, baseFacing: 'back' },
      run_down: { row: 6, frames: 6, baseFacing: 'front' },
      run_right: { row: 7, frames: 6, baseFacing: 'right' },
      run_up: { row: 8, frames: 6, baseFacing: 'back' },
      follow_down: { row: 9, frames: 6, baseFacing: 'front' },
      follow_right: { row: 10, frames: 6, baseFacing: 'right' },
      follow_up: { row: 11, frames: 6, baseFacing: 'back' },
      attack_down: { row: 12, frames: 4, baseFacing: 'front' },
      attack_right: { row: 13, frames: 4, baseFacing: 'right' },
      attack_up: { row: 14, frames: 4, baseFacing: 'back' },
    },
  }
}

export const PET_SPRITE_SHEETS: Record<string, SpriteSheetSpec> = Object.fromEntries(
  COMBAT_PETS.map((pet) => [pet.id, makePetSheetSpec(pet.id)]),
)

export function getPetSheetSpec(petId?: string | null): SpriteSheetSpec | null {
  if (!petId) return null
  return PET_SPRITE_SHEETS[petId] ?? null
}

export const JOB_TO_HERO_SHEET: Record<string, HeroSheetId> = {
  novice: 'novice',
  swordsman: 'swordsman',
  mage: 'mage',
  archer: 'archer',
  cleric: 'cleric',
  merchant: 'merchant',
  thief: 'thief',
  kensei: 'kensei',
  iron_fist: 'iron_fist',
  wicked_necromancer: 'wicked_necromancer',
  the_king: 'the_king',
  sinister: 'sinister',
  templar: 'templar',
  nekobaku: 'nekobaku',
  mamushi: 'mamushi',
  // New primary class slugs & normalized names
  wayfarer: 'novice',
  vanguard: 'swordsman',
  arcanist: 'mage',
  windstalker: 'archer',
  luminary: 'cleric',
  goldweaver: 'merchant',
  nightveil: 'thief',
  shinkage: 'kensei',
  titanfist: 'iron_fist',
  titan_fist: 'iron_fist',
  grimcaller: 'wicked_necromancer',
  high_sovereign: 'the_king',
  highsovereign: 'the_king',
  sovereign: 'the_king',
  dreadfang: 'sinister',
  aegis_knight: 'templar',
  aegisknight: 'templar',
  pawchemist: 'nekobaku',
  venomblade: 'mamushi',
  ironfist: 'iron_fist',
  wickednecromancer: 'wicked_necromancer',
  theking: 'the_king',
  // Legacy aliases fallback cleanly
  priest: 'cleric',
  high_priest: 'cleric',
  knight: 'templar',
  paladin: 'templar',
  berserker: 'kensei',
  wizard: 'mage',
  hunter: 'archer',
  assassin: 'sinister',
  gm: 'the_king',
}

export function resolveHeroSheetSpec(jobId?: string | null): SpriteSheetSpec | null {
  if (!jobId) return null
  const key = jobId.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const resolved = JOB_TO_HERO_SHEET[key]
  if (resolved === 'novice') {
    return WAYFARER_HD_SHEET_SPEC
  }
  return null
}

export interface SheetFrameDrawSpec {
  image: HTMLImageElement
  sx: number
  sy: number
  sw: number
  sh: number
  flipX: boolean
  hdScale: number
  sheetId: string
  anchorX: number
  anchorY: number
  /** Logical union frame box dimensions & normalized sub-rect placement for trimmed packed atlases */
  boxW?: number
  boxH?: number
  subX?: number
  subY?: number
  subW?: number
  subH?: number
  footPadFrac?: number
  worldHeight?: number
  previewScaleBoost?: number
  portraitCrop?: SpriteSheetPortraitCrop
}

export const HERO_ASSET_REVISION = 'hd15-wayfarer-v4'
export const HERO_CACHE_VERSION_KEY = 'pixel-quest-hero-asset-version'

export function withHeroAssetRevision(url: string): string {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return url
  const rev = encodeURIComponent(HERO_ASSET_REVISION)
  const sep = url.includes('?') ? '&' : '?'
  if (/[?&]v=/.test(url)) {
    return url.replace(/([?&]v=)[^&]*/, `$1${rev}`)
  }
  return `${url}${sep}v=${rev}`
}

const MAX_SLICED_FRAMES = 48
const sheetImageCache = new Map<string, HTMLImageElement>()
const slicedFrameCache = new Map<string, HTMLCanvasElement>()
const sheetLoadListeners = new Set<() => void>()
let sheetLoadVersion = 0
let sheetsPreloaded = false
let heroSheetsPreloaded = false
let heroCachePurged = false

export function notifySpriteSheetLoad(): void {
  sheetLoadVersion += 1
  for (const listener of sheetLoadListeners) {
    try {
      listener()
    } catch {
      // Ignore subscriber errors during async sprite decode callbacks
    }
  }
}

export function subscribeSpriteSheetLoad(listener: () => void): () => void {
  sheetLoadListeners.add(listener)
  return () => {
    sheetLoadListeners.delete(listener)
  }
}

export function getSpriteSheetLoadVersion(): number {
  return sheetLoadVersion
}

export function clearSpriteSheetRuntimeCache(): void {
  sheetImageCache.clear()
  for (const canvas of slicedFrameCache.values()) {
    try {
      canvas.width = 0
      canvas.height = 0
    } catch {
      // ignore
    }
  }
  slicedFrameCache.clear()
  sheetsPreloaded = false
  heroSheetsPreloaded = false
}

export function purgeStaleHeroClientCaches(force = false): boolean {
  if (typeof window === 'undefined') return false
  if (heroCachePurged && !force) return false
  heroCachePurged = true
  let purged = false
  try {
    const prevVersion = window.localStorage.getItem(HERO_CACHE_VERSION_KEY)
    if (prevVersion !== HERO_ASSET_REVISION || force) {
      clearSpriteSheetRuntimeCache()
      window.localStorage.setItem(HERO_CACHE_VERSION_KEY, HERO_ASSET_REVISION)
      purged = true
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return purged
}

function resolveSheetSrc(sheetPath: string): string {
  return sheetPath.startsWith('/assets/heroes/') || sheetPath.startsWith('/assets/hd/characters/')
    ? withHeroAssetRevision(sheetPath)
    : sheetPath
}

function shouldSkipUnbundledSheetFetch(sheetPath: string): boolean {
  if (typeof window === 'undefined') return false
  if (!sheetPath.startsWith('/assets/hd/')) return false
  // NPC & Pet sprite sheets are committed under public/assets/hd/{npcs,pets} and are
  // served by the same app. Always load these bundled assets; do not require the
  // optional external-HD-sheets runtime flag.
  if (sheetPath.startsWith('/assets/hd/npcs/')) return false
  if (sheetPath.startsWith('/assets/hd/pets/')) return false
  return !(window as unknown as { __ENABLE_EXTERNAL_HD_SHEETS__?: boolean }).__ENABLE_EXTERNAL_HD_SHEETS__
}

function getSheetImage(sheetPath: string): HTMLImageElement | null {
  if (typeof Image === 'undefined' || shouldSkipUnbundledSheetFetch(sheetPath)) return null
  let img = sheetImageCache.get(sheetPath)
  if (!img) {
    img = new Image()
    img.decoding = 'async'
    img.onload = () => notifySpriteSheetLoad()
    img.onerror = () => notifySpriteSheetLoad()
    img.src = resolveSheetSrc(sheetPath)
    sheetImageCache.set(sheetPath, img)
  }
  return img.complete && img.naturalWidth > 0 ? img : null
}

export function isHeroSheetReady(jobId?: string | null): boolean {
  const spec = resolveHeroSheetSpec(jobId)
  if (!spec) return false
  return getSheetImage(spec.sheetPath) !== null
}

export function preloadHeroSheet(jobId?: string | null): void {
  if (typeof Image === 'undefined') return
  purgeStaleHeroClientCaches()
  const spec = resolveHeroSheetSpec(jobId)
  if (spec) {
    getSheetImage(spec.sheetPath)
  }
}

export function preloadAllHeroSheets(): void {
  if (heroSheetsPreloaded || typeof Image === 'undefined') return
  purgeStaleHeroClientCaches()
  heroSheetsPreloaded = true
  getSheetImage(WAYFARER_HD_SHEET_SPEC.sheetPath)
}

export function preloadAllSpriteSheets(): void {
  if (sheetsPreloaded || typeof Image === 'undefined') return
  sheetsPreloaded = true
  preloadAllHeroSheets()
  for (const spec of Object.values(NPC_SPRITE_SHEETS)) {
    getSheetImage(spec.sheetPath)
  }
  for (const spec of Object.values(MOUNT_SPRITE_SHEETS)) {
    getSheetImage(spec.sheetPath)
  }
}

export function preloadHeroLayerSheets(_jobId?: string | null): void {
  if (typeof Image === 'undefined') return
  purgeStaleHeroClientCaches()
}

export function preloadMountSpriteSheet(mountId?: string | null): void {
  const spec = getMountSheetSpec(mountId)
  if (spec) getSheetImage(spec.sheetPath)
}

export function preloadPetSpriteSheet(petId?: string | null): void {
  const spec = getPetSheetSpec(petId)
  if (spec) getSheetImage(spec.sheetPath)
}

function buildFrameDrawSpec(
  spec: SpriteSheetSpec,
  row: number,
  col: number,
  flipX = false,
  sheetPathOverride?: string,
  sheetIdOverride?: string,
): SheetFrameDrawSpec | null {
  const img = getSheetImage(sheetPathOverride ?? spec.sheetPath)
  if (!img) return null
  const safeRow = Math.max(0, Math.min(spec.rows - 1, row))
  const safeCol = Math.max(0, Math.min(spec.cols - 1, col))
  return {
    image: img,
    sx: safeCol * spec.frameWidth,
    sy: safeRow * spec.frameHeight,
    sw: spec.frameWidth,
    sh: spec.frameHeight,
    flipX,
    hdScale: spec.hdScale,
    sheetId: sheetIdOverride ?? spec.id,
    anchorX: spec.anchorX,
    anchorY: spec.anchorY,
  }
}

export function drawSheetFrameSpec(
  ctx: CanvasRenderingContext2D,
  spec: SheetFrameDrawSpec,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  if (!spec.image.complete || spec.image.naturalWidth <= 0) return
  const rx = spec.subX ?? 0
  const ry = spec.subY ?? 0
  const rw = spec.subW ?? 1
  const rh = spec.subH ?? 1
  const subDw = rw * dw
  const subDh = rh * dh
  if (!spec.flipX) {
    ctx.drawImage(spec.image, spec.sx, spec.sy, spec.sw, spec.sh, dx + rx * dw, dy + ry * dh, subDw, subDh)
    return
  }
  ctx.save()
  ctx.translate(dx + dw, dy)
  ctx.scale(-1, 1)
  ctx.drawImage(spec.image, spec.sx, spec.sy, spec.sw, spec.sh, rx * dw, ry * dh, subDw, subDh)
  ctx.restore()
}

export function getNpcSheetFrameSpec(npcId: string, frame: number): SheetFrameDrawSpec | null {
  const spec = NPC_SPRITE_SHEETS[npcId as NpcSheetId]
  if (!spec) return null
  return buildFrameDrawSpec(spec, 0, Math.abs(frame) % 4, false)
}

export function getMountSheetFrameSpec(
  mountId: string | undefined,
  dir: Dir,
  action: SpriteAction,
  frame: number,
): SheetFrameDrawSpec | null {
  const spec = getMountSheetSpec(mountId)
  if (!spec) return null

  const normalizedAction =
    action === 'attack' || action === 'skill'
      ? 'run'
      : action === 'idle' || action === 'walk' || action === 'run' || action === 'mount' || action === 'dismount'
        ? action
        : 'idle'
  const dirKey = dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'right'
  const flipX = dir === 'left'
  const rowSpec = spec.actions[`${normalizedAction}_${dirKey}`] ?? spec.actions.idle_down
  const col = Math.abs(Math.floor(frame)) % rowSpec.frames
  const drawSpec = buildFrameDrawSpec(spec, rowSpec.row, col, flipX)
  if (!drawSpec) return null
  return {
    ...drawSpec,
    footPadFrac: MOUNT_FOOT_PAD_FRAC,
  }
}

export function getPetSheetFrameSpec(
  petId: string | undefined,
  dir: Dir,
  action: SpriteAction,
  frame: number,
): SheetFrameDrawSpec | null {
  const spec = getPetSheetSpec(petId)
  if (!spec) return null

  const normalizedAction =
    action === 'skill'
      ? 'attack'
      : action === 'idle' || action === 'walk' || action === 'run' || action === 'follow' || action === 'attack'
        ? action
        : 'idle'
  const dirKey = dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'right'
  const flipX = dir === 'left'
  const rowSpec = spec.actions[`${normalizedAction}_${dirKey}`] ?? spec.actions.idle_down
  const col = Math.abs(Math.floor(frame)) % rowSpec.frames
  const drawSpec = buildFrameDrawSpec(spec, rowSpec.row, col, flipX)
  if (!drawSpec) return null
  return {
    ...drawSpec,
    footPadFrac: PET_FOOT_PAD_FRAC,
  }
}

function resolveHeroRowAndCol(
  spec: SpriteSheetSpec,
  dir: Dir,
  action: SpriteAction,
  frame: number,
): { rowSpec: SpriteSheetActionSpec; col: number; flipX: boolean } {
  const normalizedAction =
    action === 'follow' || action === 'run'
      ? 'walk'
      : action === 'hit' || action === 'death' || action === 'mount' || action === 'dismount'
        ? 'idle'
        : action
  const dirKey = dir === 'down' ? 'down' : dir === 'up' ? 'up' : 'right'
  const rowSpec =
    spec.actions[`${normalizedAction}_${dirKey}`] ??
    spec.actions[`${normalizedAction}_down`] ??
    spec.actions[`idle_${dirKey}`] ??
    spec.actions.idle_down
  const flipX = dir === 'left' && rowSpec.baseFacing === 'right'
  const safeFrame = frame < 0 ? 0 : Math.floor(frame)
  let col: number
  if (normalizedAction === 'attack') {
    const atkMap = [0, 1, 2, 2, 3]
    col = atkMap[Math.min(atkMap.length - 1, safeFrame % atkMap.length)]
  } else if (normalizedAction === 'skill') {
    const skillMap = [0, 1, 1, 2, 2, 3]
    col = skillMap[Math.min(skillMap.length - 1, safeFrame % skillMap.length)]
  } else if (normalizedAction === 'victory') {
    const vicMap = [0, 1, 0, 1, 0]
    col = vicMap[Math.min(vicMap.length - 1, safeFrame % vicMap.length)]
  } else {
    col = safeFrame % rowSpec.frames
  }
  return { rowSpec, col, flipX }
}

export function getHeroSheetFrameSpec(
  jobId: string | undefined,
  dir: Dir,
  action: SpriteAction,
  frame: number,
  layer: HeroLayerName = 'full',
): SheetFrameDrawSpec | null {
  if (layer !== 'full') return null
  const spec = resolveHeroSheetSpec(jobId)
  if (!spec) return null
  const { rowSpec, col, flipX } = resolveHeroRowAndCol(spec, dir, action, frame)
  const drawSpec = buildFrameDrawSpec(spec, rowSpec.row, col, flipX)
  if (!drawSpec) return null
  return {
    ...drawSpec,
    footPadFrac: spec.footPadFrac,
    worldHeight: spec.worldHeight,
    previewScaleBoost: spec.previewScaleBoost,
    portraitCrop: spec.portraitCrop,
  }
}

export function getMonsterSheetFrameSpec(
  defId: string | undefined,
  _spriteFallback: string | undefined,
  dir: Dir,
  action: SpriteAction,
  frame: number,
): SheetFrameDrawSpec | null {
  const isBoss = Boolean(defId && MONSTER_CATALOG_META[defId]?.boss)
  return getCatalogMonsterFrameSpec(defId, dir, action, frame, isBoss)
}

export function getNpcSheetFrame(npcId: string, frame: number): HTMLCanvasElement | null {
  const spec = NPC_SPRITE_SHEETS[npcId as NpcSheetId]
  if (!spec) return null
  return sliceSheetFrame(spec, 0, Math.abs(frame) % 4, false)
}

export function sliceSheetFrame(
  spec: SpriteSheetSpec,
  row: number,
  col: number,
  flipX = false,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null
  const img = getSheetImage(spec.sheetPath)
  if (!img) return null

  const safeRow = Math.max(0, Math.min(spec.rows - 1, row))
  const safeCol = Math.max(0, Math.min(spec.cols - 1, col))
  const key = `${spec.id}|${safeRow}|${safeCol}|${flipX ? 1 : 0}`
  const existing = slicedFrameCache.get(key)
  if (existing) {
    if (existing.width > 0 && existing.height > 0) {
      slicedFrameCache.delete(key)
      slicedFrameCache.set(key, existing)
      return existing
    }
    slicedFrameCache.delete(key)
  }

  const canvas = document.createElement('canvas')
  canvas.width = spec.frameWidth
  canvas.height = spec.frameHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const sx = safeCol * spec.frameWidth
  const sy = safeRow * spec.frameHeight

  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'medium'
  if (flipX) {
    ctx.translate(spec.frameWidth, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(
    img,
    sx,
    sy,
    spec.frameWidth,
    spec.frameHeight,
    0,
    0,
    spec.frameWidth,
    spec.frameHeight,
  )
  ctx.restore()

  canvas.dataset.hdScale = String(spec.hdScale)
  canvas.dataset.sheetId = spec.id
  canvas.dataset.anchorX = String(spec.anchorX)
  canvas.dataset.anchorY = String(spec.anchorY)
  slicedFrameCache.set(key, canvas)
  while (slicedFrameCache.size > MAX_SLICED_FRAMES) {
    const oldestKey = slicedFrameCache.keys().next().value
    if (oldestKey === undefined) break
    const oldest = slicedFrameCache.get(oldestKey)
    slicedFrameCache.delete(oldestKey)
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

export function getHeroSheetFrame(
  jobId: string | undefined,
  dir: Dir,
  action: SpriteAction,
  frame: number,
): HTMLCanvasElement | null {
  const spec = resolveHeroSheetSpec(jobId)
  if (!spec) return null
  const { rowSpec, col, flipX } = resolveHeroRowAndCol(spec, dir, action, frame)
  return sliceSheetFrame(spec, rowSpec.row, col, flipX)
}
