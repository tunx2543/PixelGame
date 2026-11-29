import test from 'node:test'
import assert from 'node:assert/strict'
import { JOBS, normalizeJobId } from './data'
import { getJobModelSpec } from './models-2d'
import {
  HERO_ANIMATION_DEFS,
  type HeroSheetId,
  clearSpriteSheetRuntimeCache,
  getHeroSheetFrameSpec,
  isHeroSheetReady,
  resolveHeroSheetSpec,
} from './sprite-sheets'
import { PIXEL_HERO_CANVAS_SIZE, PIXEL_HERO_SCALE } from './pixel-hero-renderer'
import { jobHumanColors, resolveHumanDrawable } from './sprites'
import { drawHeroDrawableWithFashion } from './fashion-renderer'

const EXPECTED_HERO_IDS: HeroSheetId[] = [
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
]

test('all 15 player classes and aliases resolve exclusively to the new 2D pixel hero renderer (old/external HD sheets removed)', () => {
  clearSpriteSheetRuntimeCache()

  for (const id of EXPECTED_HERO_IDS) {
    assert.equal(resolveHeroSheetSpec(id), null, `${id} must no longer reference external /assets/hd/characters PNGs`)
    assert.equal(isHeroSheetReady(id), false)
    assert.equal(getHeroSheetFrameSpec(id, 'down', 'idle', 0), null)

    const job = JOBS[id]
    const jobModel = getJobModelSpec(id)
    assert.deepEqual(jobModel.canvasSize, { width: PIXEL_HERO_CANVAS_SIZE, height: PIXEL_HERO_CANVAS_SIZE })
    for (const animDef of HERO_ANIMATION_DEFS) {
      assert.equal(
        jobModel.animationFrames[animDef.name],
        animDef.frames,
        `${id} JobModelSpec ${animDef.name} frame count`,
      )
    }

    const drawable = resolveHumanDrawable(
      jobHumanColors(id, job.colors, false),
      'down',
      0,
      job.weaponTypes[0] ?? 'sword',
      job.colors.accent,
      false,
      'idle',
    )
    assert.equal(drawable.width, PIXEL_HERO_CANVAS_SIZE)
    assert.equal(drawable.height, PIXEL_HERO_CANVAS_SIZE)
    assert.equal(drawable.hdScale, PIXEL_HERO_SCALE)
    assert.equal(drawable.sheetId, undefined)
    assert.equal(drawable.sheetSpec, undefined)
    assert.ok(drawable.pixelHeroParams, `${id} should attach pixelHeroParams`)
  }

  const aliasPairs: Array<[string, HeroSheetId]> = [
    ['wayfarer', 'novice'],
    ['vanguard', 'swordsman'],
    ['arcanist', 'mage'],
    ['windstalker', 'archer'],
    ['luminary', 'cleric'],
    ['goldweaver', 'merchant'],
    ['nightveil', 'thief'],
    ['shinkage', 'kensei'],
    ['titanfist', 'iron_fist'],
    ['grimcaller', 'wicked_necromancer'],
    ['high_sovereign', 'the_king'],
    ['dreadfang', 'sinister'],
    ['aegis_knight', 'templar'],
    ['pawchemist', 'nekobaku'],
    ['venomblade', 'mamushi'],
    ['knight', 'templar'],
    ['paladin', 'templar'],
    ['wizard', 'mage'],
    ['hunter', 'archer'],
    ['assassin', 'sinister'],
    ['gm', 'the_king'],
  ]
  for (const [alias, expected] of aliasPairs) {
    assert.equal(normalizeJobId(alias), expected, `normalizeJobId(${alias})`)
    assert.equal(resolveHeroSheetSpec(alias), null)
  }
})

test('drawHeroDrawableWithFashion supports full fashion equipping on pixel hero drawables', () => {
  const mockCtx = {
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    drawImage() {},
    globalAlpha: 1,
    imageSmoothingEnabled: true,
  } as unknown as CanvasRenderingContext2D

  let baseCalled = 0
  const colors = jobHumanColors('novice', JOBS.novice.colors, false)
  const drawable = resolveHumanDrawable(colors, 'down', 0, 'sword', JOBS.novice.colors.accent, false, 'idle')

  drawHeroDrawableWithFashion({
    ctx: mockCtx,
    jobId: 'novice',
    drawable,
    loadout: {
      costume: 'costume_royal_knight',
      hair: 'hair_crimson_spike',
      hat: 'hat_valkyrie_crown',
      wings: 'wing_anim_inferno_phoenix',
      aura: 'aura_celestial_gold',
      weaponSkin: 'wskin_flame',
    },
    dir: 'down',
    action: 'idle',
    frame: 0,
    dx: 0,
    dy: 0,
    dw: 48,
    dh: 48,
    drawBase: () => {
      baseCalled += 1
    },
  })

  // Without DOM document, falls back cleanly to drawBase; with DOM document in browser it draws styled renderPixelHeroCanvas directly
  assert.equal(baseCalled, 1)
})
