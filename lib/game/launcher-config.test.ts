import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_LOCAL_ORIGIN,
  getAppHostLabel,
  getConfiguredAppUrl,
  normalizeAppOrigin,
  resolveAppTargetUrl,
} from './launcher-config'

describe('launcher-config (AI Studio single runner)', () => {
  it('normalizes valid origins and rejects invalid protocols', () => {
    assert.equal(
      normalizeAppOrigin('https://ais-dev-example.asia-east1.run.app/some/path?x=1'),
      'https://ais-dev-example.asia-east1.run.app',
    )
    assert.equal(normalizeAppOrigin('javascript:alert(1)'), '')
    assert.equal(normalizeAppOrigin(''), '')
  })

  it('resolves host label and autostart URL cleanly', () => {
    const sampleOrigin = 'https://ais-dev-example.asia-east1.run.app'
    assert.equal(getAppHostLabel(sampleOrigin), 'ais-dev-example.asia-east1.run.app')
    assert.equal(resolveAppTargetUrl(sampleOrigin), sampleOrigin)
    assert.equal(resolveAppTargetUrl(sampleOrigin, { autostart: true }), `${sampleOrigin}/?autostart=1`)
    assert.equal(resolveAppTargetUrl(''), DEFAULT_LOCAL_ORIGIN)
    assert.ok(getConfiguredAppUrl().startsWith('http'))
  })
})
