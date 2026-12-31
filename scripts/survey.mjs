// Builds data/year.json. Needs the GitHub CLI, signed in.
//
// What leaves this script: one number per day, plus facts about the public
// repositories named in data/finds.json. Private work only ever shows up inside
// the daily number. Repo names, messages and hours are never written down.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = p => JSON.parse(readFileSync(new URL(p, root)));
const gh = (...a) => JSON.parse(execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 5e7 }));

const query = `{viewer{login contributionsCollection(from:"2026-01-01T00:00:00Z",to:"2026-12-31T23:59:59Z"){contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
const { login, contributionsCollection: c } = gh('graphql', '-f', `query=${query}`).data.viewer;
const today = new Date().toLocaleDateString('en-CA');
const days = c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
  .filter(d => d.date.startsWith('2026') && d.date <= today)
  .map(d => d.contributionCount);

async function answers(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(45000) });
    return r.ok;
  } catch { return false; }
}

const finds = await Promise.all(read('data/finds.json').finds.map(async f => {
  if (f.kind === 'post') return f;
  const repo = gh(`repos/${login}/${f.repo}`);
  if (repo.private) throw new Error(`${f.repo} is private. Take it out of finds.json.`);
  if (repo.fork) throw new Error(`${f.repo} is a fork, not my work.`);
  const commits = gh('--paginate', '--slurp', `repos/${login}/${f.repo}/commits?per_page=100`).flat()
    .filter(x => !/\[bot\]/.test(x.commit.author.name))
    .map(x => x.commit.author.date.slice(0, 10)).sort();
  const live = f.live ? await answers(f.live) : false;
  const last = commits.at(-1);
  // Afloat means anyone can check it: the live address answered during this
  // survey, or it had a commit in December. Everything else is on the bottom.
  return { ...f, live: live ? f.live : undefined, url: repo.html_url, date: commits[0], last,
    commits: commits.length, afloat: live || last >= '2026-12-01' };
}));

writeFileSync(new URL('data/year.json', root), JSON.stringify({
  surveyed: today, complete: today > '2026-12-31', days, finds, notes: read('data/notes.json')
}, null, 1).replace(/\n\s+(\d+)(?=,|\n)/g, ' $1') + '\n');
console.log(`${days.length} days, ${days.reduce((a, b) => a + b)} contributions, ${finds.length} finds, ${finds.filter(f => f.afloat).length} afloat`);
