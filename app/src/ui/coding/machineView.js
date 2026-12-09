// Design round 55 (option A2 + B3 + C2): machine-assisted coding, a view
// beside the answers left in Code all answers. The main job: see how much
// coding the computer could take off you, how well it agrees with you on the
// answers it is sure of in each group, and apply it variable by variable or
// keep coding yourself. Shown, not told (rule 0): the conditions are ticks,
// the time saved a bar, the check dots on the alpha scale, and the
// threshold a slider that moves the strip of answers left and the dots.
// Groups show as Group 1, 2 … here, since group names stay hidden while
// you code; the audit trail and Counts per code per group name them.
import { $, $$, esc } from '../dom.js';
import { choicePickHtml, bindChoicePick } from '../choicePick.js';
import { plural } from '../plural.js';
import { lookedAt, bookChangesSinceTest, variableAgreementOf } from '../../core/coders.js';
import { NO_VALUE } from '../../core/agreement.js';
import { groupStudents, groupsByStudent } from '../../core/groups.js';
import { misleadLine } from '../../core/computerHelp.js';
import { pointAt, weakGroups, unjudged, codingPace, duration, conditionsOf, spotSample, GOOD, MIN_EXAMPLES, WORTH_MINUTES } from '../../core/machineCoding.js';
import { readyLineHtml } from './readyLine.js';
import { toolOn } from '../../core/route.js';
import { appliesTo } from '../../core/variables.js';
import { runJob } from '../computerTools/workerJob.js';

const BUSY = 'Checking on the answers you coded…';

// Round 16 (deferred item): a variable is checked on the questions it
// applies to (design round 59, part 5), and per question when it applies to
// more than one, as Q1, Q2 … in the order of the file.
export function machineQuestions(ws, variable) {
  const all = [...new Set(ws.answers.map((a) => a.question).filter((q) => q !== null && q !== undefined && q !== ''))];
  const asked = all.filter((q) => appliesTo(variable, q));
  const label = new Map(asked.map((q) => [String(q), `Q${all.indexOf(q) + 1}`]));
  return { asked, labelOf: (q) => (asked.length > 1 ? label.get(String(q)) ?? null : null), names: Object.fromEntries(asked.map((q) => [label.get(String(q)), ws.corpus?.questionName?.(q) || String(q)])) };
}

// Group k -> the group's name, in the order of Compare groups; with a
// variable, Q k -> the question's name too.
const machineNames = (ws, variable = null) => ({
  ...Object.fromEntries(groupStudents(ws.students(), ws.compareBy ?? []).map((g, k) => [`Group ${k + 1}`, g.label])),
  ...(variable ? machineQuestions(ws, variable).names : {}),
});

const variablesOf = (ws) => ws.project.categories.ordered().filter((c) => c.codes.length);

function chosenVariable(ws) {
  const list = variablesOf(ws);
  return list.find((v) => v.id === ws.machineVariable) ?? list[0] ?? null;
}

// What the computer learns from and what it would code, for one variable.
// labelled: answers you looked at (read or coded), never ones the computer
// coded, in the coding step's fixed random order; left: answers neither.
export function machineInputs(ws, variable) {
  const machine = ws.project.machineCoded();
  const seen = new Set(lookedAt(ws.project));
  const values = variable.codes;
  const classes = [...values, NO_VALUE];
  const groups = groupStudents(ws.students(), ws.compareBy ?? []);
  const groupsOf = groupsByStudent(groups, (g, k) => `Group ${k + 1}`);
  const questions = machineQuestions(ws, variable);
  const names = { ...Object.fromEntries(groups.map((g, k) => [`Group ${k + 1}`, g.label])), ...questions.names };
  const valueOf = (id) => {
    const at = values.findIndex((v) => ws.project.codes.hasCode(id, v));
    return at < 0 ? classes.length - 1 : at;
  };
  const labelled = []; const left = []; const leftIds = [];
  for (const i of ws.order) {
    const a = ws.answers[i];
    const x = ws.vectors?.[i];
    if (!x || machine.has(a.id) || !appliesTo(variable, a.question)) continue;
    if (seen.has(a.id)) labelled.push({ x, label: valueOf(a.id), strata: [...(groupsOf.get(a.personId) ?? []), questions.labelOf(a.question)], id: a.id });
    else { left.push(x); leftIds.push(a.id); }
  }
  const counts = values.map((value, k) => ({ value, n: labelled.filter((r) => r.label === k).length }));
  return { classes, labelled, left, leftIds, counts, names };
}

function conditionsFor(ws, variable, inputs) {
  const tested = variableAgreementOf(ws.project).find((v) => v.name === variable.name)?.alpha ?? null;
  const changes = bookChangesSinceTest(ws.project);
  return conditionsOf({ tested: ws.project.coders.tested ? tested : null, changed: changes ? changes.total : null, counts: inputs.counts });
}

const mark = (ok) => (ok ? '<span class="tick" aria-hidden="true">✓</span>' : '<span class="cross" aria-hidden="true">✗</span>');

function conditionsHtml(c) {
  const row = (ok, text) => `<li class="${ok ? 'met' : 'unmet'}">${mark(ok)} ${text}<span class="srOnly">${ok ? ' (met)' : ' (not met)'}</span></li>`;
  // Round 17 walk: the values were one run-on line. Now a small table,
  // one row per value, so the counts line up and who codes it reads down.
  const values = `<table class="machineValues"><thead><tr><th scope="col">Value</th><th scope="col" class="num">Answers coded</th><th scope="col">Coded by</th></tr></thead>
    <tbody>${c.values.map((v) => `<tr class="${v.enough ? '' : 'few'}"><th scope="row">${esc(v.value)}</th><td class="num">${v.n}</td><td>${v.enough ? 'the computer' : 'you'}</td></tr>`).join('')}</tbody></table>`;
  return `<ul class="machineConditions">
    ${row(c.fixed, 'Codebook unchanged since the agreement test')}
    ${row(c.agreed, `Alpha in the agreement test ${c.tested === null ? 'not measured yet' : c.tested.toFixed(3)}, at least ${GOOD.toFixed(3)}`)}
    ${row(c.values.some((v) => v.enough), `At least ${MIN_EXAMPLES} answers coded with a value`)}
  </ul>
  ${values}`;
}

// Hours left by hand and with the computer, as two bars on one scale.
function timeHtml(ws, inputs, coded) {
  const machine = ws.project.machineCoded();
  const times = Object.fromEntries(Object.entries(ws.project.codingTimes.byAnswer).filter(([id]) => !machine.has(id)));
  const pace = codingPace(times);
  const left = inputs.left.length;
  if (!pace) return `<p class="small">${plural(left, 'answer')} left. Your pace shows once you have coded about 20 answers.</p>`;
  const byHand = (left * pace) / 60;
  const withIt = coded === null ? null : ((left - coded) * pace) / 60;
  const bar = (minutes, label, cls) => `<div class="timeRow"><span class="small">${label}</span><span class="timeBar ${cls}" style="--w:${Math.max(2, Math.round((100 * minutes) / Math.max(1, byHand)))}%"></span><span class="small">${duration(minutes)}</span></div>`;
  const small = byHand < WORTH_MINUTES ? `<p class="small"><b>Small enough to code by hand:</b> about ${duration(byHand)} left at your pace.</p>` : '';
  return `<div class="machineTime" role="group" aria-label="Time left">${bar(byHand, 'By hand', 'hand')}${withIt === null ? '' : bar(withIt, 'With the computer', 'with')}
    <p class="small">${plural(left, 'answer')} left, at your pace of ${Math.round(pace)} seconds an answer.</p>${small}</div>`;
}

// The strip of answers left: the computer's part dashed, yours highlighted.
function stripSvg(coded, left) {
  const W = 440; const w = left ? Math.round((W * coded) / left) : 0;
  return `<svg class="machineStrip" viewBox="0 0 ${W} 34" width="100%" role="img" aria-label="Of ${left} answers left, the computer codes ${coded} and you code ${left - coded}">
    <rect x="1" y="2" width="${Math.max(0, w - 2)}" height="14" rx="4" class="msComputer"/><rect x="${w}" y="2" width="${W - w - 1}" height="14" rx="4" class="msYou"/>
    <text x="2" y="30" class="msText">the computer ${coded}</text><text x="${W - 2}" y="30" text-anchor="end" class="msText">you ${left - coded}</text></svg>`;
}

// Alpha per group as dots on the same scale as the agreement test.
function dotsSvg(point) {
  const W = 440; const L = 90; const R = W - 8;
  const x = (v) => L + Math.max(0, Math.min(1, v)) * (R - L);
  const rows = [{ group: 'All', n: point.n, alpha: point.alpha }, ...point.groups];
  const H = 14 + rows.length * 20;
  const dots = rows.map((g, k) => {
    const y = 18 + k * 20;
    const label = `<text x="0" y="${y + 4}" class="msText">${esc(g.group)}</text>`;
    if (g.alpha === null) return `${label}<text x="${L}" y="${y + 4}" class="msText soft">too few to judge (${g.n})</text>`;
    const weak = g.alpha < GOOD;
    return `${label}<circle cx="${x(g.alpha).toFixed(1)}" cy="${y}" r="5" class="${weak ? 'msWeak' : 'msDot'}"/>${weak ? `<text x="${(x(g.alpha) + 8).toFixed(1)}" y="${y + 4}" class="msText weak">${g.alpha.toFixed(2)}</text>` : ''}`;
  }).join('');
  return `<svg class="machineDots" viewBox="0 0 ${W} ${H + 24}" width="100%" role="img" aria-label="Krippendorff’s alpha between you and the computer per group and question">
    <rect x="${x(0.667)}" y="6" width="${x(0.8) - x(0.667)}" height="${H}" class="hdTentative"/><rect x="${x(0.8)}" y="6" width="${x(1) - x(0.8)}" height="${H}" class="hdReliable"/>
    ${dots}<text x="${x(0.667)}" y="${H + 18}" text-anchor="middle" class="msText">0.667</text><text x="${x(0.8)}" y="${H + 18}" text-anchor="middle" class="msText">0.8</text><text x="${x(1)}" y="${H + 18}" text-anchor="end" class="msText">1</text></svg>`;
}

function tableHtml(point, caption = 'Alpha between you and the computer on held-out answers') {
  const n = (a) => (a === null ? 'too few to judge' : a.toFixed(3));
  return `<table class="srOnly"><caption>${caption}</caption><thead><tr><th scope="col">Group or question</th><th scope="col">Answers</th><th scope="col">Alpha</th></tr></thead>
    <tbody><tr><th scope="row">All</th><td>${point.n}</td><td>${n(point.alpha)}</td></tr>${point.groups.map((g) => `<tr><th scope="row">${esc(g.group)}</th><td>${g.n}</td><td>${n(g.alpha)}</td></tr>`).join('')}</tbody></table>`;
}

function checkHtml(ws, variable, state) {
  const { check } = state;
  const t = ws.machineT?.[variable.id] ?? check.best ?? 0.9;
  const point = pointAt(check, t);
  const weak = weakGroups(point);
  const few = unjudged(point);
  const good = point.alpha !== null && point.alpha >= GOOD && !weak.length;
  const apply = !point.coded ? '<p class="small">At this confidence no answer left is coded by the computer.</p>'
    : good ? `<button class="btn make" id="machineApply" data-focus="machineApply">Apply to ${plural(point.coded, 'answer')}</button>`
      : `<p class="small warn">${point.alpha === null || point.alpha < GOOD ? `Alpha ${point.alpha === null ? 'cannot be judged' : point.alpha.toFixed(2)} overall` : `Under ${GOOD.toFixed(1)} in ${weak.join(', ')}`}.</p>
        <div class="nav"><button class="btn small" id="machineApply" data-focus="machineApply" data-anyway>Apply anyway</button><span class="small">or keep coding “${esc(variable.name)}” yourself</span></div>`;
  return `<div class="machineCheck">
    <label class="small" for="machineSure">Confidence, at least: <b id="machineSureOut">${Math.round(t * 100)} %</b>${check.best === null ? '' : t === check.best ? ' <span class="small">(the confidence needed for 0.800 in every group and question)</span>' : ''}</label>
    <input type="range" id="machineSure" data-focus="machineSure" min="0.5" max="0.99" step="0.01" value="${t}" aria-valuetext="${Math.round(t * 100)} %: the computer codes ${point.coded}, alpha ${point.alpha === null ? 'cannot be judged' : point.alpha.toFixed(2)}">
    ${stripSvg(point.coded, state.inputs.left.length)}
    ${dotsSvg(point)}${tableHtml(point)}
    ${few.length ? `<p class="small">Too few held-out answers to judge ${few.join(', ')}.</p>` : ''}
    <p data-help="Machine-assisted coding">For each answer you coded, a model that did not learn from it says which value it would apply and with what confidence (5-fold cross-validation, multinomial logistic regression on the embeddings). The dots are Krippendorff’s alpha between you and the computer on the answers it codes at that confidence, per group and, where the variable applies to more than one question, per question (Q1, Q2 …), on the same scale as your agreement test. A group or question under 0.800 would bias a comparison between them (TeBlunthuis, Hase and Chan 2024). The computer codes a variable only on the questions it applies to. Higher confidence means fewer answers coded by the computer and better agreement (Schonlau and Couper 2016). The computer never codes “no value”, and never a value with fewer than ${MIN_EXAMPLES} examples: those answers stay with you.</p>
    ${apply}</div>`;
}

// Part 7: the spot check of a run, as a bar while open (rule 0), then its
// alpha per group as dots on the same scale. Group names stay hidden while
// coding, so groups show as Group 1, 2 … in the order of Compare groups.
function spotHtml(ws, run) {
  const { spot } = run;
  if (!spot) return '';
  if (!spot.done) {
    const done = spot.ids.filter((id) => ws.project.readAnswers.has(id)).length;
    const size = spot.ids.length;
    const W = 440; const w = Math.round((W * done) / Math.max(1, size));
    return `<div class="machineSpot"><p class="small"><b>Spot check</b> ${done} of ${size} coded</p><svg class="machineStrip" viewBox="0 0 ${W} 18" width="100%" aria-hidden="true">
      <rect x="1" y="2" width="${W - 2}" height="14" rx="4" class="msTrack"/>${done ? `<rect x="1" y="2" width="${Math.max(0, w - 2)}" height="14" rx="4" class="msYou"/>` : ''}</svg>
      <p class="small" data-help="Spot check">These answers come first in your answers left, without the computer’s codes, so you code them blind. When you have done the last one, alpha between you and the computer on them shows here (Grimmer and Stewart 2013; Song and colleagues 2020).</p></div>`;
  }
  const variable = ws.project.categories.ordered().find((c) => c.name === run.variable) ?? null;
  const hidden = new Map(Object.entries(machineNames(ws, variable)).map(([k, label]) => [label, k]));
  const point = { alpha: spot.alpha, n: spot.n, groups: spot.groups.map((g) => ({ ...g, group: hidden.get(g.group) ?? g.group })).sort((a, b) => a.group.localeCompare(b.group, 'en', { numeric: true })) };
  const weak = weakGroups(point);
  const low = point.alpha !== null && point.alpha < GOOD;
  return `<div class="machineSpot"><p class="small"><b>Spot check</b> of ${plural(spot.n, 'answer')} it coded, coded by you blind:</p>${dotsSvg(point)}${tableHtml(point, 'Alpha between you and the computer in the spot check')}
    ${low || weak.length ? `<p class="small warn">${low ? `Alpha ${point.alpha.toFixed(2)} overall` : `Under ${GOOD.toFixed(1)} in ${weak.join(', ')}`}: consider undoing this run.</p>` : ''}</div>`;
}

function runsHtml(ws, variable) {
  const runs = ws.project.machine.runs.filter((r) => r.variable === variable.name && !r.undone);
  if (!runs.length) return '';
  const poor = (r) => r.spot?.done && ((r.spot.alpha !== null && r.spot.alpha < GOOD) || r.spot.groups.some((g) => g.alpha !== null && g.alpha < GOOD));
  return `<ul class="machineRuns">${runs.map((r) => `<li><span class="small">${new Date(r.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: the computer coded ${plural(r.share?.coded ?? Object.keys(r.codes).length, 'answer')}, at a confidence of at least ${Math.round(r.threshold * 100)} %. Dashed until you open them.</span>
    ${spotHtml(ws, r)}<button class="btn small ${poor(r) ? 'make' : 'back'}" data-undo-run="${esc(r.id)}" data-focus="undo-${esc(r.id)}">Undo this run</button></li>`).join('')}</ul>`;
}

export function machineViewHtml(ws) {
  const variable = chosenVariable(ws);
  if (!variable) return '<p class="small">Machine-assisted coding works per variable. Put values in a variable in the codebook first.</p>';
  if (!ws.hasMeaning) return readyLineHtml(ws, '', { waiting: true });
  const list = variablesOf(ws);
  const pick = list.length > 1 ? choicePickHtml({ label: 'Variable', attr: 'machine-variable', focusPrefix: 'mv', items: list.map((v) => ({ value: v.id, text: v.name, on: v === variable })) }) : `<p class="small"><b>${esc(variable.name)}</b></p>`;
  const inputs = machineInputs(ws, variable);
  const c = conditionsFor(ws, variable, inputs);
  if (!toolOn(ws.project, 'machineCoding')) {
    return `<div class="machineView" data-computer="machineCoding">${pick}${conditionsHtml(c)}
      <div class="nav"><button class="btn show" id="machineTurnOn" data-focus="machineTurnOn">Use machine-assisted coding</button></div>
      <p class="small">Off until you turn it on. The audit trail and the methods section draft say when you did.</p>
      <p class="small misleadLine">${esc(misleadLine('machineCoding'))}</p></div>`;
  }
  const state = ws.machineChecks?.[variable.id];
  const fresh = state && state.labelled === inputs.labelled.length && state.left === inputs.left.length;
  const coded = fresh ? pointAt(state.check, ws.machineT?.[variable.id] ?? state.check.best ?? 0.9).coded : null;
  const body = !c.ok ? '<p class="small">Machine-assisted coding can be switched on once every condition is met.</p>'
    : fresh ? checkHtml(ws, variable, { ...state, inputs })
      : `<div class="nav"><button class="btn go" id="machineRun" data-focus="machineRun"${ws.machineRunning === variable.id ? ' disabled' : ''}>${state ? 'Check again with your new codes' : 'Check the computer'}</button><span class="small" id="machineBusy" role="status">${ws.machineRunning === variable.id ? BUSY : ''}</span></div>`;
  return `<div class="machineView" data-computer="machineCoding">
    ${pick}${conditionsHtml(c)}${timeHtml(ws, inputs, coded)}${body}${runsHtml(ws, variable)}
    <p class="small misleadLine">${esc(misleadLine('machineCoding'))}</p></div>`;
}

export function wireMachineView(body, ws) {
  const turnOn = $('#machineTurnOn', body);
  if (turnOn) {
    turnOn.onclick = () => {
      ws.project.switchTool('machineCoding', true, { name: 'Machine-assisted coding' });
      ws.say?.('Machine-assisted coding is on for this project.');
      ws.focusNext('machineRun');
      ws.changed();
    };
  }
  bindChoicePick(body, 'machine-variable', (value, focus) => { ws.machineVariable = value; ws.focusNext(focus); ws.render(); });
  const run = $('#machineRun', body);
  if (run) {
    run.onclick = () => {
      run.disabled = true;
      $('#machineBusy', body).textContent = BUSY;
      // Backlog 2.6: the check (six trainings) runs in the background
      // worker the whole map uses, so the page scrolls and answers keys
      // while it works: 1 to 8 s on a weak laptop at real size.
      const variable = chosenVariable(ws);
      const inputs = machineInputs(ws, variable);
      const codable = inputs.classes.map((_, k) => k < inputs.counts.length && inputs.counts[k].n >= MIN_EXAMPLES);
      ws.machineRunning = variable.id;
      runJob({ task: 'machineCheck', labelled: inputs.labelled.map(({ x, label, strata }) => ({ x, label, strata })), left: inputs.left, classes: inputs.classes, codable }, { watch: ws.watch }).promise
        .then((check) => {
          ws.machineChecks = { ...ws.machineChecks, [variable.id]: { check, labelled: inputs.labelled.length, left: inputs.left.length } };
          if (chosenVariable(ws)?.id === variable.id) ws.focusNext('machineSure');
        }, (error) => ws.say?.(`The check stopped: ${error.message}. Press Check the computer to try again.`))
        .finally(() => { ws.machineRunning = null; ws.render(); });
    };
  }
  const sure = $('#machineSure', body);
  if (sure) {
    sure.oninput = () => {
      const variable = chosenVariable(ws);
      ws.machineT = { ...ws.machineT, [variable.id]: Number(sure.value) };
      ws.focusNext('machineSure');
      ws.render();
    };
  }
  const apply = $('#machineApply', body);
  if (apply) {
    apply.onclick = () => {
      const variable = chosenVariable(ws);
      const state = ws.machineChecks[variable.id];
      const inputs = machineInputs(ws, variable);
      const t = ws.machineT?.[variable.id] ?? state.check.best ?? 0.9;
      const point = pointAt(state.check, t);
      const codes = {};
      state.check.left.forEach((a, k) => {
        if (a.sure >= t && k < inputs.leftIds.length && a.at < variable.codes.length && inputs.counts[a.at].n >= MIN_EXAMPLES) codes[inputs.leftIds[k]] = variable.codes[a.at];
      });
      const named = (g) => `${inputs.names[g] ?? g}`;
      const spot = spotSample(Object.keys(codes));
      ws.project.applyMachineRun({ spot, variable: variable.name, threshold: t, codes, alpha: point.alpha, groups: point.groups.map((g) => ({ ...g, group: named(g.group) })), left: inputs.left.length, weak: apply.dataset.anyway !== undefined ? [...(point.alpha === null || point.alpha < GOOD ? ['all answers'] : []), ...weakGroups(point).map(named)] : [] });
      ws.machineChecks = { ...ws.machineChecks, [variable.id]: null };
      ws.say?.(`The computer coded ${plural(Object.keys(codes).length - spot.length, 'answer')} for “${variable.name}”. They are dashed until you open them. ${spot.length ? `${plural(spot.length, 'answer')} it coded are held back for your spot check and come first.` : ''}`);
      ws.focusNext('machineRun');
      ws.changed();
    };
  }
  for (const b of $$('[data-undo-run]', body)) {
    b.onclick = () => {
      const off = ws.project.undoMachineRun(b.dataset.undoRun);
      ws.say?.(`Removed ${plural(off, 'computer code')}.`);
      ws.focusNext('machineRun');
      ws.changed();
    };
  }
}
