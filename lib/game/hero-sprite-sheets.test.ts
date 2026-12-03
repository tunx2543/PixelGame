import test from 'node:test'
import assert from 'node:assert/strict'
import { JOBS, normalizeJobId } from './data'
import {
  HERO_ANIMATION_DEFS,
  HERO_SPRITE_SHEETS,
  JOB_TO_HERO_SHEET,
  type HeroSheetId,
  resolveHeroSheetSpec,
} from './sprite-sheets'
import { jobHumanColors, resolveHumanDrawable } from './sprites'

const CANONICAL_15: HeroSheetId[] = [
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

test('all 15 Pixel Quest classes resolve to their bundled transparent PNG sprite sheets', () => {
  assert.equal(Object.keys(HERO_SPRITE_SHEETS).length, 15)

  for (const id of CANONICAL_15) {
    const spec = resolveHeroSheetSpec(id)
    assert.ok(spec, `Missing bundled sheet for ${id}`)
    assert.equal(spec.sheetPath.startsWith('/assets/characters/pixel-quest-15/sheets/'), true)
    assert.equal(spec.portraitPath.startsWith('/assets/characters/pixel-quest-15/portraits/'), true)
    assert.equal(spec.frameWidth, 144)
    assert.equal(spec.frameHeight, 144)
    assert.equal(spec.cols, 6)
    assert.equal(spec.rows, 32)
    assert.equal(spec.hdScale, 2)
    assert.equal(spec.anchorX, 0.5)

    for (const anim of HERO_ANIMATION_DEFS) {
      for (const dir of ['down', 'up', 'left', 'right']) {
        assert.ok(spec.actions[`${anim.name}_${dir}`], `${id} missing ${anim.name}_${dir}`)
        assert.equal(spec.actions[`${anim.name}_${dir}`].frames, anim.frames)
      }
    }
  }
})

test('every playable job and public class alias resolves to a bundled class sprite', () => {
  for (const id of Object.keys(JOBS)) {
    assert.ok(JOB_TO_HERO_SHEET[id], `Missing class-sheet mapping for ${id}`)
    assert.ok(resolveHeroSheetSpec(id), `Missing sprite sheet for job ${id}`)
  }

  const aliases: Array<[string, HeroSheetId]> = [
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

  for (const [alias, expected] of aliases) {
    assert.equal(normalizeJobId(alias), expected)
    assert.equal(resolveHeroSheetSpec(alias)?.id, expected)
  }
})

test('player character rendering never falls back to a code-drawn mannequin', () => {
  for (const id of CANONICAL_15) {
    const job = JOBS[id]
    const drawable = resolveHumanDrawable(
      jobHumanColors(id, job.colors, false),
      'down',
      0,
      job.weaponTypes[0] ?? 'sword',
      job.colors.accent,
      false,
      'idle',
    )
    assert.equal(drawable.sheetId, id)
    assert.equal(drawable.pixelHeroParams, undefined)
    assert.equal(drawable.canvas, undefined)
  }
})
