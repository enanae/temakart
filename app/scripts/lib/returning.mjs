// A returning project at real size, made up: about 600 of the answers coded
// with 91 codes (a few codes on many answers, a long tail on one or two),
// 8 categories, 22 definitions, memos, an audit trail and coding times,
// the last session two weeks ago. Only made-up code names and counts, no
// answer text. Used by the route check (FILLED=1), the stillness sweep and
// the door inventory (backlog 2.5, 9 Dec), so screens are checked as they
// look after real work, not only empty. First written for the round 15
// and 16 walks.

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Fills the project open in the page with a returning project, reloads,
// and opens it again where the work was. False when no answers are open.
export async function fillReturning(page) {
  await page.getByRole('button', { name: 'Overview' }).filter({ visible: true }).first().click();
  await sleep(800);
  const ids = await page.$$eval('.gridOpen', (bs) => bs.flatMap((b) => b.dataset.ids.split(' ')));
  if (!ids.length) return false;
  const key = await page.evaluate(() => Object.keys(localStorage).find((k) => /^temakart:/.test(k)));
  const method = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).project.history.find((e) => e.about === 'method')?.text ?? '', key);
  const state = buildReturning({ ids, method: method.replace(/^Chose the method: /, ''), now: Date.now() });
  await page.evaluate(({ k, state }) => {
    const v = JSON.parse(localStorage.getItem(k));
    const keep = v.project.history.filter((e) => e.about === 'method');
    Object.assign(v.project, state, { history: [...keep, ...state.history], firstSample: null });
    v.read = state.readAnswers; v.current = state.currentAnswer;
    localStorage.setItem(k, JSON.stringify(v));
  }, { k: key, state });
  await page.reload();
  await page.waitForSelector('#stepHead, .atHome', { timeout: 30000 });
  const go = page.getByRole('button', { name: /^Continue at / }).filter({ visible: true }).first();
  if (await go.count()) await go.click();
  await page.waitForSelector('#stepHead', { timeout: 30000 });
  return true;
}

export function buildReturning({ ids, method, now }) {
  const DAY = 864e5;
  const MIN = 6e4;
  const STEMS = ['teamwork', 'time pressure', 'own growth', 'language barrier', 'shared goal', 'feedback', 'supervisor support', 'conflict', 'role confusion',
    'learning from others', 'disciplinary identity', 'methods clash', 'curiosity', 'workload', 'grading worry', 'practical use', 'inner benefit', 'career value',
    'translation work', 'trust', 'meeting logistics', 'online tools', 'free riding', 'leadership', 'humility', 'confidence', 'frustration', 'new perspective',
    'complexity', 'real-world problem', 'societal impact', 'ethics', 'creativity', 'jargon', 'respect', 'power', 'gender', 'friendship', 'motivation', 'boredom'];
  // Week 5: no " (early)" suffix; evaluators read it as copies the app made.
  const MODS = ['', ' in practice', ' in writing', ' across faculties'];
  const names = [];
  for (const m of MODS) for (const s of STEMS) if (names.length < 91) names.push(`${s}${m}`);
  // Zipf-like use: a few codes on many answers, a long tail on one or two.
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ids = [...ids];
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const pick = () => names[Math.min(names.length - 1, Math.floor(names.length * rnd() ** 2.2))];
  const coded = ids.slice(0, Math.min(620, ids.length - 100));
  const sessions = [now - 35 * DAY, now - 28 * DAY, now - 14 * DAY];
  const codes = {}; const times = {}; const history = [];
  history.push({ at: sessions[0] - 2 * MIN, text: `Chose the method: ${method}`, about: 'method' });
  const made = new Set();
  coded.forEach((id, k) => {
    const s = Math.min(2, Math.floor((k / coded.length) * 3));
    const at = sessions[s] + (k % 210) * 0.6 * MIN;
    const list = [...new Set([pick(), ...(rnd() < 0.5 ? [pick()] : []), ...(rnd() < 0.2 ? [pick()] : [])])];
    codes[id] = list;
    times[id] = Object.fromEntries(list.map((c) => [c.toLowerCase(), at]));
    for (const c of list) if (!made.has(c)) { made.add(c); history.push({ at, text: `Made the code “${c}”` }); }
  });
  // Make sure every name is used at least once.
  names.forEach((c, k) => { if (!made.has(c)) { const id = ids[coded.length + k] ?? ids[k]; codes[id] = [...(codes[id] ?? []), c]; times[id] = { ...(times[id] ?? {}), [c.toLowerCase()]: sessions[2] + 100 * MIN }; history.push({ at: sessions[2] + 100 * MIN, text: `Made the code “${c}”` }); made.add(c); } });
  history.push({ at: sessions[1] + 50 * MIN, text: 'Merged “team work” into “teamwork”' });
  history.push({ at: sessions[2] + 118 * MIN, text: 'Renamed “stress” to “time pressure”' });
  history.sort((a, b) => a.at - b.at);
  // About 90 codes in 8 categories; 11 left loose.
  const catNames = ['Working together', 'Learning', 'What it is good for', 'Practicalities', 'Tensions', 'Identity', 'Feelings', 'Wider world'];
  const inCats = names.slice(0, 80);
  const categories = { categories: catNames.map((name, i) => ({ id: `c${i + 1}`, name, colour: ['--hl1', '--hl2', '--hl3', '--hl4', '--hl5', '--hl1', '--hl2', '--hl3'][i], codes: inCats.filter((_, k) => k % 8 === i), difference: '', parent: null })), pairs: {}, next: 9 };
  const codeCards = Object.fromEntries(names.slice(0, 22).map((c) => [c, { definition: `Talks about ${c}.`, example: null, rule: '', versions: [], fromCodebook: false, origin: '' }]));
  const memos = { memos: [
    { id: 'm1', at: sessions[0] + 90 * MIN, about: { kind: 'project', ref: null }, text: 'First pass: many codes about working together. Watch that I do not read everything as teamwork.' },
    { id: 'm2', at: sessions[1] + 80 * MIN, about: { kind: 'code', ref: 'conflict' }, text: 'Conflict is mostly about methods, not people.' },
    { id: 'm3', at: sessions[2] + 119 * MIN, about: { kind: 'project', ref: null }, text: 'Stopped halfway through the disadvantages. Next: look again at the small codes and define the big ones.' },
  ], next: 4 };
  const readAnswers = ids.slice(0, Math.min(800, ids.length));
  return { codes, codingTimes: times, history, categories, codeCards, memos, readAnswers, currentAnswer: ids[coded.length - 1] };
}
