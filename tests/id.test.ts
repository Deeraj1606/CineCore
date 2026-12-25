import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clamp, formatDateShort, formatMoney, formatTimeAgo, makeId, slugify } from '../src/utils/id';

describe('id & formatting utilities', () => {
  it('generates unique prefixed IDs across rapid consecutive calls', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const id = makeId('sc');
      assert.match(id, /^sc_[a-z0-9]+_[a-z0-9]+_[a-z0-9]+$/);
      assert.equal(seen.has(id), false);
      seen.add(id);
    }
  });

  it('slugifies arbitrary titles cleanly', () => {
    assert.equal(slugify('  Monsoon Signal: Draft #2!! '), 'monsoon-signal-draft-2');
    assert.equal(slugify('---'), '');
  });

  it('formats money and falls back gracefully on invalid currency codes', () => {
    const usd = formatMoney(12500, 'USD');
    assert.match(usd, /12,500/);
    assert.match(usd, /\$/);

    const fallback = formatMoney(999.7, 'NOT_A_CODE');
    assert.match(fallback, /^NOT_A_CODE /);
    assert.match(fallback, /1,000/);
  });

  it('formats short dates and relative timestamps safely', () => {
    assert.equal(formatDateShort(''), '—');
    assert.equal(formatDateShort('not-a-date'), 'not-a-date');
    assert.ok(formatDateShort('2026-06-15T12:00:00.000Z').length > 0);

    assert.equal(formatTimeAgo('invalid'), '');
    assert.equal(formatTimeAgo(new Date(Date.now() - 10_000).toISOString()), 'just now');
    assert.equal(formatTimeAgo(new Date(Date.now() - 5 * 60_000).toISOString()), '5m ago');
    assert.equal(formatTimeAgo(new Date(Date.now() - 3 * 3600_000).toISOString()), '3h ago');
    assert.equal(formatTimeAgo(new Date(Date.now() - 2 * 86_400_000).toISOString()), '2d ago');
    assert.equal(
      formatTimeAgo(new Date(Date.now() - 20 * 86_400_000).toISOString()),
      formatDateShort(new Date(Date.now() - 20 * 86_400_000).toISOString())
    );
  });

  it('clamps numeric values within bounds', () => {
    assert.equal(clamp(-5, 0, 10), 0);
    assert.equal(clamp(4, 0, 10), 4);
    assert.equal(clamp(15, 0, 10), 10);
  });
});
