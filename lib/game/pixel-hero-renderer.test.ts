import test from 'node:test'
import assert from 'node:assert/strict'
import { JOBS } from './data'
import { jobHumanColors, type Dir } from './sprites'
import {
  BESPOKE_HERO_IDS,
  PIXEL_HERO_CANVAS_SIZE,
  PIXEL_HERO_GRID_SIZE,
  PIXEL_HERO_SCALE,
  buildHeroPixelFrame,
  resolveHeroPoseFrame,
  type FashionLoadoutInput,
} from './pixel-hero-renderer'

const CANONICAL_15_IDS = [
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
] as const

const ALL_DIRS: readonly Dir[] = ['down', 'right', 'up', 'left']

function hashGrid(grid: { pixels: (string | null)[][] }): string {
  return grid.pixels.map((row) => row.map((c) => c ?? '.').join(',')).join('|')
}

function getBounds(grid: { w: number; h: number; pixels: (string | null)[][] }) {
  let minX = grid.w
  let maxX = -1
  let minY = grid.h
  let maxY = -1
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      if (grid.pixels[y][x]) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  return { minX, maxX, minY, maxY, width: maxX - minX + 1, height: maxY - minY + 1 }
}

test('pixel hero constants and full 15-class bespoke set match 72x72 high-detail MMORPG rig', () => {
  assert.equal(PIXEL_HERO_GRID_SIZE, 72)
  assert.equal(PIXEL_HERO_SCALE, 2)
  assert.equal(PIXEL_HERO_CANVAS_SIZE, 144)
  assert.equal(BESPOKE_HERO_IDS.size, 15)
  assert.deepEqual([...BESPOKE_HERO_IDS].sort(), [...CANONICAL_15_IDS].sort())
})

test('all 15 classes render richly on the 72x72 2D MMORPG pixel rig', () => {
  for (const jobId of CANONICAL_15_IDS) {
    const job = JOBS[jobId]
    const colors = jobHumanColors(jobId, job.colors, false)
    const result = buildHeroPixelFrame({
      colors,
      dir: 'down',
      frame: 0,
      weapon: job.weaponTypes[0] ?? 'sword',
      weaponColor: job.colors.accent,
      actionOverride: 'idle',
    })
    assert.equal(result.isBatch1Bespoke, true)
    assert.ok(result.bodyGrid.countFilled() > 450, `${jobId} should have high-detail pixel density (got ${result.bodyGrid.countFilled()})`)

    const bounds = getBounds(result.bodyGrid)
    assert.ok(bounds.maxY >= 64 && bounds.maxY <= 68, `${jobId} feet should ground near y=66 (got ${bounds.maxY})`)
    assert.ok(bounds.minY >= 5 && bounds.minY <= 16, `${jobId} head/crown top should sit around y=7..15 (got ${bounds.minY})`)
    assert.ok(bounds.width >= 20, `${jobId} silhouette should have heroic width >=20px (got ${bounds.width})`)
  }
})

test('all 15 classes produce distinct silhouettes/palettes from each other in all 4 directions', () => {
  for (const dir of ALL_DIRS) {
    const signatures = new Set<string>()
    for (const jobId of CANONICAL_15_IDS) {
      const job = JOBS[jobId]
      const res = buildHeroPixelFrame({
        colors: jobHumanColors(jobId, job.colors, false),
        dir,
        frame: 0,
        weapon: job.weaponTypes[0] ?? 'sword',
        weaponColor: job.colors.accent,
        actionOverride: 'idle',
      })
      signatures.add(hashGrid(res.bodyGrid))
    }
    assert.equal(signatures.size, CANONICAL_15_IDS.length, `expected 15 distinct pixel silhouettes for dir=${dir}`)
  }
})

test('walk (6F), attack (5F), and skill (6F) animations produce multi-frame motion and 4-dir combat/skill VFX across all 15 classes', () => {
  for (const jobId of CANONICAL_15_IDS) {
    const job = JOBS[jobId]
    const colors = jobHumanColors(jobId, job.colors, false)
    const weapon = job.weaponTypes[0] ?? 'sword'

    // 6-frame walk cycle has distinct leg/arm poses
    const walkHashes = new Set<string>()
    for (let f = 0; f < 6; f++) {
      const res = buildHeroPixelFrame({
        colors,
        dir: 'right',
        frame: f,
        weapon,
        weaponColor: job.colors.accent,
        actionOverride: 'walk',
      })
      walkHashes.add(hashGrid(res.bodyGrid))
    }
    assert.ok(walkHashes.size >= 4, `${jobId} walk cycle should animate across multiple distinct frames`)

    // Attack (5F) & Skill (6F) produce directional VFX in all 4 directions
    for (const dir of ALL_DIRS) {
      let attackVfxCount = 0
      for (let f = 0; f < 5; f++) {
        const atk = buildHeroPixelFrame({
          colors,
          dir,
          frame: f,
          weapon,
          weaponColor: job.colors.accent,
          attacking: true,
          actionOverride: 'attack',
          attackFrameOverride: f,
        })
        attackVfxCount += atk.vfxGrid.countFilled()
      }
      assert.ok(attackVfxCount > 10, `${jobId} ${dir} attack should emit pixel VFX`)

      let skillVfxCount = 0
      for (let f = 0; f < 6; f++) {
        const sk = buildHeroPixelFrame({
          colors,
          dir,
          frame: f,
          weapon,
          weaponColor: job.colors.accent,
          actionOverride: 'skill',
          attackFrameOverride: f,
        })
        skillVfxCount += sk.vfxGrid.countFilled()
        if (dir === 'down') {
          for (let y = 23; y <= 30; y++) {
            for (let x = 30; x <= 42; x++) {
              assert.equal(
                sk.vfxGrid.get(x, y),
                null,
                `${jobId} skill frame ${f} should keep eye/face zone (${x},${y}) clear of VFX`,
              )
            }
          }
        }
      }
      assert.ok(skillVfxCount > 30, `${jobId} ${dir} skill should emit cool pixel VFX`)
    }
  }

  // Verify idle blink modifies facial pixels
  const colors = jobHumanColors('novice', JOBS.novice.colors, false)
  const openEyes = buildHeroPixelFrame({ colors, dir: 'down', frame: 0, weapon: 'sword', actionOverride: 'idle' })
  const blinkEyes = buildHeroPixelFrame({ colors, dir: 'down', frame: -1, weapon: 'sword', actionOverride: 'idle' })
  assert.notEqual(hashGrid(openEyes.bodyGrid), hashGrid(blinkEyes.bodyGrid))
  assert.equal(resolveHeroPoseFrame('idle', -1, 'sword').blink, true)
})

test('equipping wearable fashion across all 10 slots visibly modifies the pixel hero output', () => {
  const colors = jobHumanColors('swordsman', JOBS.swordsman.colors, false)
  const baseDown = buildHeroPixelFrame({
    colors,
    dir: 'down',
    frame: 0,
    weapon: 'sword',
    weaponColor: JOBS.swordsman.colors.accent,
    actionOverride: 'idle',
  })
  const baseBodyHash = hashGrid(baseDown.bodyGrid)
  const baseVfxHash = hashGrid(baseDown.vfxGrid)

  const slotsToTest: Array<{ slot: keyof FashionLoadoutInput; id: string; expectVfx?: boolean; dir?: Dir }> = [
    { slot: 'costume', id: 'costume_royal_knight' },
    { slot: 'hat', id: 'hat_wizard_pointed' },
    { slot: 'hair', id: 'hair_celestial_twintail' },
    { slot: 'pants', id: 'pants_knight_greaves' },
    { slot: 'shoes', id: 'shoes_royal_greaves' },
    { slot: 'wings', id: 'wing_anim_inferno_phoenix', expectVfx: true },
    { slot: 'back', id: 'back_cherry_parasol' },
    { slot: 'accessory', id: 'acc_scholar_glasses' },
    { slot: 'aura', id: 'aura_celestial_gold', expectVfx: true },
    { slot: 'weaponSkin', id: 'wskin_festival_crimson', expectVfx: true },
  ]

  for (const entry of slotsToTest) {
    const equipped = buildHeroPixelFrame({
      colors,
      dir: entry.dir ?? 'down',
      frame: 0,
      weapon: 'sword',
      weaponColor: JOBS.swordsman.colors.accent,
      actionOverride: 'idle',
      fashion: { [entry.slot]: entry.id },
      timeSec: 0.4,
    })
    const changed = hashGrid(equipped.bodyGrid) !== baseBodyHash || hashGrid(equipped.vfxGrid) !== baseVfxHash
    assert.ok(changed, `fashion slot ${entry.slot} (${entry.id}) must visibly change hero pixels`)
    if (entry.expectVfx) {
      assert.ok(equipped.vfxGrid.countFilled() > 0, `fashion slot ${entry.slot} should render glowing/particle pixels`)
    }
  }
})

test('walk and run cycles alternate legs symmetrically without lopsided stride bias', () => {
  for (const action of ['walk', 'run'] as const) {
    const frames = Array.from({ length: 6 }, (_, f) => resolveHeroPoseFrame(action, f, 'sword'))
    // Half-cycles (0 vs 3, 1 vs 4, 2 vs 5) should mirror leg A and leg B symmetrically
    for (let i = 0; i < 3; i++) {
      const a = frames[i]
      const b = frames[i + 3]
      assert.equal(a.legAX, b.legBX, `${action} frame ${i} legAX should mirror frame ${i + 3} legBX`)
      assert.equal(a.legBX, b.legAX, `${action} frame ${i} legBX should mirror frame ${i + 3} legAX`)
      assert.equal(a.legALift, b.legBLift, `${action} frame ${i} legALift should mirror frame ${i + 3} legBLift`)
      assert.equal(a.legBLift, b.legALift, `${action} frame ${i} legBLift should mirror frame ${i + 3} legALift`)
    }
  }
})

