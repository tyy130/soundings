// The one rule the whole drawing rests on: depth is silence.
// Each day gets a weighted average of the two weeks around it. A stretch with
// nothing in it is 100 fathoms. The busiest stretch of the year is the shoal.

export const DEEPEST = 100;
export const SHOAL = 4;
const REACH = 7; // days either side

export function average(counts, i) {
  let sum = 0, weight = 0;
  for (let k = -REACH; k <= REACH; k++) {
    const v = counts[i + k];
    if (v === undefined) continue; // the year has edges
    const w = REACH + 1 - Math.abs(k);
    sum += v * w;
    weight += w;
  }
  return sum / weight;
}

export function soundings(counts) {
  const means = counts.map((_, i) => average(counts, i));
  const top = Math.log1p(Math.max(...means));
  if (!top) return means.map(() => DEEPEST);
  // Log scale: going from 0 to 3 a day matters more than going from 20 to 23.
  return means.map(m => SHOAL + (DEEPEST - SHOAL) * (1 - Math.log1p(m) / top));
}

export function dayIndex(date) {
  return Math.round((Date.parse(date + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 864e5);
}

export function dateOf(i) {
  return new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
}

// Longest run of days with nothing recorded.
export function longestSilence(counts) {
  let best = { start: 0, length: 0 }, run = 0;
  counts.forEach((c, i) => {
    run = c ? 0 : run + 1;
    if (run > best.length) best = { start: i - run + 1, length: run };
  });
  return best;
}
