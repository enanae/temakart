// Plan 2, C4: the real-user kit. Writes, into the folder given, the
// console snippet a moderator pastes into the browser before task 8 (the
// return task), so a tester meets a made-up project with about 600
// answers coded and 91 codes, the last session two weeks ago. It is the
// same project the route check fills with FILLED=1 (lib/returning.mjs).
// The other kit files (cards, script, log sheet) are plain documents.
//
//   node scripts/real-user-kit.mjs /mnt/project-files/user-tests/real-users
import fs from 'node:fs';
import path from 'node:path';
import { buildReturning } from './lib/returning.mjs';

const out = process.argv[2] ?? 'real-user-kit';
fs.mkdirSync(out, { recursive: true });

// Runs in the tester's browser, on the Project overview of a project made
// from the made-up file. It refuses when the browser holds more than one
// temakart project, so it can never write into someone's real work.
function fill(build) {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('temakart:'));
  if (keys.length !== 1) return `Stopped: this browser holds ${keys.length} temakart projects. Use a browser with only the made-up project (Details, then Delete everything, then open the made-up file again).`;
  const ids = [...document.querySelectorAll('.gridOpen')].flatMap((b) => b.dataset.ids.split(' '));
  if (!ids.length) return 'Stopped: open the Project overview first (the Overview button in the list of steps).';
  const saved = JSON.parse(localStorage.getItem(keys[0]));
  const method = saved.project.history.find((e) => e.about === 'method')?.text ?? '';
  const state = build({ ids, method: method.replace(/^Chose the method: /, ''), now: Date.now() });
  const keep = saved.project.history.filter((e) => e.about === 'method');
  Object.assign(saved.project, state, { history: [...keep, ...state.history], firstSample: null });
  saved.read = state.readAnswers;
  saved.current = state.currentAnswer;
  localStorage.setItem(keys[0], JSON.stringify(saved));
  location.reload();
  return 'Done: the page reloads with the return project.';
}

const snippet = `// temakart real-user kit: the return project for task 8 (made up).
// Paste into the browser console on the Project overview, press Enter.
(() => {
  const buildReturning = ${buildReturning.toString()};
  return (${fill.toString()})(buildReturning);
})();
`;
const file = path.join(out, 'return-project.js');
fs.writeFileSync(file, snippet);
console.log(`Wrote ${file}`);
