import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { soundings, average, dayIndex, dateOf, longestSilence, DEEPEST, SHOAL } from '../src/depth.js';

const year = JSON.parse(readFileSync(new URL('../data/year.json', import.meta.url)));

test('silence is the bottom and the busiest stretch is the shoal', () => {
  const d = soundings([...Array(30).fill(0), ...Array(30).fill(9)]);
  assert.equal(d[0], DEEPEST);
  assert.equal(Math.min(...d), SHOAL);
});
test('an entirely silent year is flat, not NaN', () => {
  assert.deepEqual(soundings([0, 0, 0]), [DEEPEST, DEEPEST, DEEPEST]);
});
test('averages do not dip at the edges of the year', () => {
  const flat = Array(40).fill(5);
  assert.equal(average(flat, 0), 5);
  assert.equal(average(flat, 39), 5);
});
test('dates and day numbers agree', () => {
  assert.equal(dayIndex('2026-01-01'), 0);
  assert.equal(dateOf(364), '2026-12-31');
  assert.equal(dayIndex(dateOf(200)), 200);
});
test('longest silence', () => {
  assert.deepEqual(longestSilence([1, 0, 0, 2, 0, 0, 0]), { start: 4, length: 3 });
});
test('every find is dated inside the surveyed year and links to a public page', () => {
  for (const f of year.finds) {
    const i = dayIndex(f.date);
    assert.ok(i >= 0 && i < 365, f.id);
    assert.match(f.url, /^https:\/\/(github\.com\/tyy130|dev\.to\/tyy130)\//, f.id);
  }
});
test('the published data holds only the fields we mean to publish', () => {
  const ok = new Set(['id', 'kind', 'title', 'repo', 'live', 'line', 'url', 'date', 'last', 'commits', 'afloat']);
  assert.deepEqual(Object.keys(year).sort(), ['complete', 'days', 'finds', 'notes', 'surveyed']);
  for (const f of year.finds) for (const k of Object.keys(f)) assert.ok(ok.has(k), `${f.id}.${k}`);
  assert.ok(year.days.every(Number.isInteger));
});
test('every script parses', async () => {
  const { readdirSync } = await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(src).filter(f => f.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check', new URL(f, src).pathname]);
  }
});
