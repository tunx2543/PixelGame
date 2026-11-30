import test from 'node:test'
import assert from 'node:assert/strict'
import { JOBS, normalizeJobId } from './data'
import { getJobModelSpec } from './models-2d'
import {
  HERO_ANIMATION_DEFS,
  WAYFARER_HD_SHEET_SPEC,
  type HeroSheetId,
  clearSpriteSheetRuntimeCache,
  getHeroSheetFrameSpec,
  isHeroSheetReady,
  resolveHeroSheetSpec,
} from './sprite-sheets'
import { PIXEL_HERO_CANVAS_SIZE, PIXEL_HERO_SCALE } from './pixel-hero-renderer'
import { jobHumanColors, resolveHumanDrawable } from './sprites'
import { drawHeroDrawableWithFashion } from './fashion-renderer'

const PIXEL_HERO_ONLY_IDS: HeroSheetId[] = [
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

test('Wayfarer (novice) resolves to the bespoke HD 2D sprite sheet while other 14 classes stay on the pixel hero renderer', () => {
  clearSpriteSheetRuntimeCache()

  for (const noviceKey of ['novice', 'wayfarer']) {
    const spec = resolveHeroSheetSpec(noviceKey)
    assert.ok(spec, `${noviceKey} should resolve WAYFARER_HD_SHEET_SPEC`)
    assert.equal(spec.sheetPath, '/assets/heroes/wayfarer/sheet.png')
    assert.equal(spec.portraitPath, '/assets/heroes/wayfarer/portrait.png')
    assert.equal(spec.frameWidth, 256)
    assert.equal(spec.frameHeight, 256)
    assert.equal(spec.cols, 4)
    assert.equal(spec.rows, 11)
    assert.equal(spec.worldHeight, 45)
    assert.ok(spec.portraitCrop)
  }
  assert.equal(WAYFARER_HD_SHEET_SPEC.actions.skill_down?.row, 8)
  assert.equal(WAYFARER_HD_SHEET_SPEC.actions.victory_down?.row, 10)

  const noviceDrawable = resolveHumanDrawable(
    jobHumanColors('novice', JOBS.novice.colors, false),
    'down',
    0,
    JOBS.novice.weaponTypes[0] ?? 'sword',
    JOBS.novice.colors.accent,
    false,
    'idle',
  )
  assert.equal(noviceDrawable.width, 256)
  assert.equal(noviceDrawable.height, 256)
  assert.equal(noviceDrawable.sheetId, 'novice')
  assert.ok(noviceDrawable.pixelHeroParams, 'novice keeps pixelHeroParams for body-fashion swaps')

  for (const id of PIXEL_HERO_ONLY_IDS) {
    assert.equal(resolveHeroSheetSpec(id), null, `${id} remains on the pixel hero renderer`)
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

test('Wayfarer keeps HD sheet with wings/aura/back overlays and swaps cleanly when body costume/hat/hair is equipped', () => {
  const colors = jobHumanColors('novice', JOBS.novice.colors, false)

  const wingOnlyDrawable = resolveHumanDrawable(
    colors,
    'down',
    0,
    'sword',
    JOBS.novice.colors.accent,
    false,
    'idle',
    undefined,
    { wings: 'wing_anim_inferno_phoenix', aura: 'aura_celestial_gold', back: 'back_astral_ring' },
  )
  assert.equal(wingOnlyDrawable.sheetId, 'novice')
  assert.equal(wingOnlyDrawable.width, 256)

  const costumeDrawable = resolveHumanDrawable(
    colors,
    'down',
    0,
    'sword',
    JOBS.novice.colors.accent,
    false,
    'idle',
    undefined,
    { costume: 'costume_royal_knight', wings: 'wing_anim_inferno_phoenix' },
  )
  assert.equal(costumeDrawable.sheetId, undefined)
  assert.equal(costumeDrawable.width, PIXEL_HERO_CANVAS_SIZE)
})

test('drawHeroDrawableWithFashion supports full fashion equipping on Wayfarer and pixel hero drawables', () => {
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
