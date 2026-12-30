// Categories: who and which questions they hold, views, grouping codes, variables and values, properties, dimensions and the outcome space.
// Methods of CodingWorkspace (ui/coding/codingWorkspace.js), kept in their own
// file to keep each file short; codingWorkspace.js mixes them into its prototype.
import { hasCentralIdea } from '../../../core/themeTexts.js';
import { rulesFor } from '../../../core/kindRules.js';
import { isShortSurvey, questionsOf, questionsLine } from '../../../core/surveyFit.js';
import { dataShape } from '../../../core/dataShape.js';
import { studentsOutOf } from '../../readBase.js';
import { cueMotion } from '../../motion.js';
import { sideBySide, groupingKey, recordGrouping } from '../../../core/coders.js';
import { groupWords, propertiesLabel } from '../../../core/methods.js';
import { endName } from '../propertyAnswers.js';
import { dropPlacements, placeAnswer } from '../../../core/propertyAnswers.js';

const FEW = 3; // categories: these fit under an open one

// Whether a category's own card holds something to write in this step.
const writtenOnCard = (method) => ['phen', 'fw'].includes(method?.id);

export class WorkspaceCategories {
  // ---- categories ----
  categoryStudents(category) {
    // Design round 57: where the kind judges whole students, by where accounts are placed.
    if (this.project.countsByPlacement()) return this.project.placedIn(category);
    return this.project.categories.students(category, (code) => this.project.codes.answersWith(code), (id) => this.studentOf(id));
  }

  // Design round 59: the questions a theme or category draws on, as one
  // line ("2 of 6 questions: Q1, Q3"); empty with one question.
  categoryQuestions(category) {
    const all = this.allQuestions ??= [...new Set(this.answers.map((a) => a.question))].filter((q) => q !== undefined && q !== null && q !== '');
    const used = questionsOf(this.project, category, (id) => this.answers[this.indexById.get(id)]?.question);
    return questionsLine(used, all, (q) => this.corpus.questionShort(q));
  }

  // Expert review A13, F4: the student's groups as one line (" · Humanities
  // · Year 2"), on the screens where the kind reads with them; '' elsewhere.
  groupsLine(answer) {
    if (!rulesFor(this.project).groupsIn.includes(this.tab)) return '';
    const values = this.hidden.map((name) => answer?.background?.[name]).filter(Boolean);
    return values.length ? ` · ${values.join(' · ')}` : '';
  }

  groupsShownHere() { return rulesFor(this.project).groupsIn.includes(this.tab); }

  // Design round 59: a variable applies to the questions chosen for it.
  setVariableQuestion(code, question, on, focus) {
    const variable = this.project.categories.categoryOf(code);
    if (!variable) return;
    const all = [...new Set(this.answers.map((a) => a.question))].map(String);
    const now = new Set(variable.questions?.length ? variable.questions.map(String) : all);
    if (on) now.add(String(question)); else now.delete(String(question));
    if (!now.size) { this.say('A variable applies to one question at least.'); this.render(); return; }
    this.project.setVariableQuestions(variable, [...now], all);
    this.focusNext(focus);
    this.changed();
  }

  // Design round 59: every count says its base, "139 of 150 students". Plan
  // 5, week 1: the base is the students with an answer opened for coding, as in Compare
  // groups and the report (core/readForCoding.js).
  ofStudents(count) { return studentsOutOf(count, this.studentsRead().size); }

  // Design round 59: short answers to two or more fixed questions.
  isSurveyFile() { return isShortSurvey(this.fileShape ??= dataShape(this.answers)); }

  // A route step opens its tab on one view.
  setView(tab, view) {
    if (tab === 'categories') this.categoryView = view;
    if (tab === 'words') this.wordsView = view;
    if (tab === 'compare') this.compareView = view;
    if (tab === 'matrix') this.matrixView = view;
  }

  showCategoryView(view) {
    this.categoryView = view;
    this.focusNext(`view-${view}`);
    this.render();
  }

  // parentId: the category to group it under, or null for the top level.
  // Design round 28: the loose codes pressed before go into it.
  createCategory(name, parentId = null) {
    const codes = this.pickedCodes();
    const category = this.project.categories.create(name, parentId);
    this.cueCodes(codes);
    for (const code of codes) this.project.categories.move(code, category.id);
    this.picked = [];
    const parent = this.project.categories.parentOf(category);
    this.themeToShow = { id: this.project.categories.topOf(category).id, benchOnly: true };
    const what = codes.length ? ` with the ${codes.length === 1 ? 'code' : 'codes'} ${codes.map((c) => `“${c}”`).join(', ')}` : '';
    this.project.history.add(`Made the ${groupWords(this.project.method).one} “${category.name}”${parent ? ` under “${parent.name}”` : ''}${what}`);
    this.focusNext('categoryField');
    this.changed();
    this.say(`${groupWords(this.project.method).One} “${category.name}” made${codes.length ? ` with ${codes.length === 1 ? `one ${this.project.codeNoun[0]}` : `${codes.length} ${this.project.codeNoun[1]}`}` : ''}.`);
  }

  // The loose codes pressed together, as they still are: a code renamed,
  // merged or moved since drops out.
  pickedCodes() {
    const names = new Set(this.project.codesToGroup());
    this.picked = this.picked.filter((code) => names.has(code) && !this.project.categories.categoryOf(code));
    return this.picked;
  }

  moveCodes(codes, toId) {
    if (codes.length === 1) { this.picked = []; this.moveCode(codes[0], toId); return; }
    this.cueCodes(codes, { toId });
    for (const code of codes) this.project.categories.move(code, toId);
    const to = toId ? `“${this.project.categories.byId(toId).name}”` : `the ${this.project.codeNoun[1]} in no ${groupWords(this.project.method).one} yet`;
    this.project.history.add(this.project.words`Moved the codes ${codes.map((c) => `“${c}”`).join(', ')} to ${to}`);
    this.picked = [];
    this.focusNext('categoryField');
    this.changed();
    this.say(`Moved ${codes.length} ${this.project.codeNoun[1]} to ${to}.`);
  }

  // Design round 5: categories at several levels.
  groupCategoryUnder(category, parentId, field) {
    const book = this.project.categories;
    try {
      book.setParent(category, parentId);
    } catch (error) {
      field.value = category.parent ?? '';
      this.say(error.message);
      return;
    }
    const parent = book.parentOf(category);
    this.project.history.add(parent ? `Grouped the ${groupWords(this.project.method).one} “${category.name}” under “${parent.name}”` : `Moved the ${groupWords(this.project.method).one} “${category.name}” to the top level`);
    this.focusNext(`parent-${category.id}`);
    this.changed();
    this.say(parent ? `“${category.name}” is now under “${parent.name}”.` : `“${category.name}” is now at the top level.`);
  }

  renameCategory(category, name, field) {
    const old = category.name;
    try {
      this.project.categories.rename(category, name);
    } catch (error) {
      field.value = old;
      this.say(error.message);
      return;
    }
    if (old !== category.name) this.project.history.add(`Renamed the ${groupWords(this.project.method).one} “${old}” to “${category.name}”`);
    this.changed();
  }

  // focus: which of its places was pressed, where it sits in several categories.
  chooseCode(code, focus = `code-${code}`) {
    this.project.openedCodes.add(code);
    this.comparedWith = null;
    this.justKept = null;
    this.save();
    this.codeRead = code; // its answers show beside the board
    if (!this.project.categories.categoryOf(code)) {
      // A loose code: pressing picks it or lets it go, several at a time.
      this.chosenCode = null;
      const picked = this.pickedCodes();
      this.picked = picked.includes(code) ? picked.filter((c) => c !== code) : [...picked, code];
      this.focusNext(focus);
      this.render();
      return;
    }
    // A code in no category pressed just before is what this one is held against.
    const [before, ...more] = this.pickedCodes();
    this.comparedWith = before && !more.length ? before : null;
    this.picked = [];
    this.chosenCode = this.chosenCode === code ? null : code;
    this.focusNext(focus); // press in place: keys 1-9 move it, and Move here is on every category
    this.render();
  }

  // The two codes pressed one after the other, or null.
  codesCompared() {
    const picked = this.pickedCodes();
    if (picked.length === 2) return picked;
    return this.comparedWith && this.chosenCode && this.project.findCode(this.comparedWith) ? [this.comparedWith, this.chosenCode] : null;
  }

  // Compared, and they say different things.
  keepBothCodes(one, other) {
    this.project.keepBothCodes(one, other);
    this.justKept = [one, other];
    this.picked = [];
    this.chosenCode = null;
    this.comparedWith = null;
    this.focusNext(`code-${other}`);
    this.changed();
    this.say(this.project.words`Kept both “${one}” and “${other}”.`);
  }

  // Design round 48: in quantitative content analysis a code becomes a
  // value of the variable named here (made if new); an empty name makes it
  // a yes-or-no code again. Answers with two values of the variable keep
  // both until recoded; the codebook says how many.
  setVariable(code, name) {
    const book = this.project.categories;
    const typed = name.trim();
    const was = book.categoryOf(code);
    if (!typed) {
      if (!was) return;
      book.move(code, null);
      this.project.history.add(`Made “${code}” a yes-or-no code again, out of the variable “${was.name}”`);
    } else {
      const found = book.categories.find((c) => c.name.toLocaleLowerCase() === typed.toLocaleLowerCase());
      if (found === was && found) return;
      const variable = found ?? book.create(typed);
      book.move(code, variable.id);
      this.project.history.add(`${found ? '' : `Made the variable “${variable.name}”; `}“${code}” is value ${book.numberOf(variable, code)} of “${variable.name}”`);
    }
    this.focusNext('variableField');
    this.changed();
    this.say(typed ? `“${code}” is a value of “${typed}”.` : `“${code}” is a yes-or-no code.`);
  }

  // Design round 51: whether the variable's values are in order.
  setLevel(code, ordinal, focus) {
    const book = this.project.categories;
    const variable = book.categoryOf(code);
    if (!variable || book.isOrdinal(variable) === ordinal) return;
    book.setOrdinal(variable, ordinal);
    this.project.history.add(`Set the level of measurement of the variable “${variable.name}” to ${ordinal ? 'ordinal (values in order)' : 'nominal (values in no order)'}`);
    this.focusNext(focus);
    this.changed();
    this.say(`“${variable.name}”: values ${ordinal ? 'in order, lowest first' : 'in no order'}.`);
  }

  // step: -1 up (lower), +1 down (higher). The two values swap numbers.
  moveValue(code, step, focus) {
    const book = this.project.categories;
    const variable = book.categoryOf(code);
    if (!variable) return;
    const other = book.moveValue(variable, code, step);
    if (!other) return;
    this.project.history.add(`Moved “${code}” ${step < 0 ? 'below' : 'above'} “${other}” in the variable “${variable.name}”; “${code}” is now value ${book.numberOf(variable, code)} and “${other}” value ${book.numberOf(variable, other)}`);
    // At an end the pressed button is disabled: focus goes to the other one.
    const end = variable.codes[step < 0 ? 0 : variable.codes.length - 1];
    this.focusNext(end.toLocaleLowerCase() === code.toLocaleLowerCase() ? (step < 0 ? 'moveValue-down' : 'moveValue-up') : focus);
    this.changed();
    this.say(`“${code}” is now value ${book.numberOf(variable, code)} of “${variable.name}”.`);
  }

  // fromId: the category the code is moved out of, where it sits in several.
  // Lane D: codes moved on the grouping board travel to where they land.
  // travel false: dropped where it lands (round 67), so only marked there.
  // On a phone a closed category shows no codes: its size is marked instead.
  cueCodes(codes, { travel = true, toId = null } = {}) {
    const box = `[data-drop="${CSS.escape(toId ?? 'loose')}"]`;
    const hidden = toId && this.container.querySelector(`${box} > .closedCodes`)?.getClientRects().length === 0;
    const at = (code) => (hidden ? `${box} .themeEnd` : `[data-drag="${CSS.escape(code)}"]`);
    cueMotion(codes.map(at), { from: travel ? codes.map((code) => this.container.querySelector(`[data-drag="${CSS.escape(code)}"]`)) : null });
  }

  // ---- the list of categories on the grouping board (themeList.js) ----
  // Where a category is written on its own card (properties, a memo in view),
  // the first one opens by itself while there are few, so what there is to
  // write is seen; with many, all of them side by side come first.
  openThemeIds() {
    const { top } = this.project.categories;
    if (!this.openThemes && top.length) this.openThemes = new Set(top.length <= FEW && writtenOnCard(this.project.method) ? [top[0].id] : []);
    return this.openThemes ?? new Set();
  }

  isThemeOpen(id) { return this.openThemeIds().has(id); }

  openTheme(id) {
    this.openThemeIds().add(id);
    this.themeToShow = { id };
  }

  toggleTheme(id, focus) {
    const open = this.openThemeIds();
    if (!open.delete(id)) open.add(id);
    else this.themeToShow = { id }; // its name may have stood over codes that are gone now
    this.focusNext(focus);
    this.render();
  }

  takeThemeToShow() {
    const asked = this.themeToShow;
    this.themeToShow = null;
    return asked;
  }

  // Where focus goes once a code leaves the list it was in: the next code.
  focusAfterLeaving(code, toId, otherwise) {
    const chip = this.container.querySelector(`[data-drag="${CSS.escape(code)}"]`);
    const chips = [...(chip?.closest('.codes').querySelectorAll('[data-drag]') ?? [])];
    const at = chips.indexOf(chip);
    const next = (chips[at + 1] ?? chips[at - 1])?.dataset.focus;
    this.focusNext(toId && next ? next : otherwise);
  }

  moveCode(code, toId, fromId = null, { travel = true } = {}) {
    this.cueCodes([code], { travel, toId });
    this.focusAfterLeaving(code, toId, `code-${code}`);
    this.project.categories.move(code, toId, fromId);
    const to = toId ? `“${this.project.categories.byId(toId).name}”` : `the ${this.project.codeNoun[1]} in no ${groupWords(this.project.method).one} yet`;
    this.project.history.add(this.project.words`Moved the code “${code}” to ${to}`);
    this.changed();
    this.say(`Moved “${code}” to ${to}.`);
  }

  // Design round 57 (D8): a category's codes become values on a scale, one per answer.
  // Round 16, side by side: one record per difference in grouping, with
  // the reason typed beside it. The buttons stay; the chosen one is marked.
  recordGrouping(key, choice) {
    const row = sideBySide(this.project).find((r) => groupingKey(r) === key);
    if (!row) return;
    recordGrouping(this.project, row, { choice, reason: this.groupingReasons?.[key] ?? '' });
    this.focusNext(`grouping-${key}-${choice}`);
    this.changed();
    this.say('Recorded. It is in the audit trail.');
  }

  setExclusive(categoryId, on) {
    const category = this.project.categories.byId(categoryId);
    if (!category || Boolean(category.exclusive) === on) return;
    this.project.categories.setExclusive(category, on);
    this.project.history.add(on ? `Made the codes of “${category.name}” values on a scale: one per answer` : `The codes of “${category.name}” are no longer values on a scale`);
    this.focusNext(`exclusive-${categoryId}`);
    this.changed();
    this.say(on ? `“${category.name}”: one value per answer.` : `“${category.name}”: any number of its codes per answer.`);
  }

  // Design round 57: a code also put in another category, where the kind allows it.
  alsoIn(code, toId) {
    if (!this.project.categories.alsoIn(code, toId)) return;
    const to = this.project.categories.byId(toId).name;
    this.project.history.add(this.project.words`Also put the code “${code}” in “${to}”`);
    this.focusNext(`code-${code}`);
    this.changed();
    this.say(`“${code}” is also in “${to}”.`);
  }

  writeDifference(category, text) {
    this.project.categories.setDifference(category, text);
    this.save();
  }

  noteDifference(category) {
    this.project.noteDescription(category, 'difference');
    const text = category.difference?.trim();
    if (propertiesLabel(this.project.method)) this.project.history.add(text ? `Wrote the definition of “${category.name}”: “${text}”` : `Cleared the definition of “${category.name}”`);
    else if (hasCentralIdea(this.project.method)) this.project.history.add(text ? `Wrote the central idea of “${category.name}”: “${text}”` : `Cleared the central idea of “${category.name}”`);
    else this.project.history.add(text ? `Wrote what makes “${category.name}” different: “${text}”` : `Cleared what makes “${category.name}” different`);
    this.noteWorkHere();
    this.save();
  }

  writeDefinition(theme, text) {
    this.project.categories.setDefinition(theme, text);
    this.save();
  }

  noteDefinition(theme) {
    const text = theme.definition?.trim();
    this.project.history.add(text ? `Wrote the definition of “${theme.name}”: “${text}”` : `Cleared the definition of “${theme.name}”`);
    this.noteWorkHere();
    this.save();
  }

  // ---- design round 44: a category's properties and dimensions ----
  // A new property is work on the step; typing a range is kept as typed.
  // shownBy: the answer it was seen in, when it is written beside one.
  addProperty(category, name, { shownBy = null } = {}) {
    const property = this.project.categories.addProperty(category, name, Date.now());
    this.project.history.add(`Added the property “${property.name}” to “${category.name}”`);
    if (shownBy) {
      placeAnswer(this.project.judgements, category, property, shownBy, null);
      this.focusNext(`besideProp-${category.id}`);
      this.changed();
      this.say(`Property “${property.name}” added. This answer shows it.`);
      return;
    }
    this.focusNext(`prop-${property.id}-from`);
    this.changed();
    this.say(`Property “${property.name}” added. Write its range next.`);
  }

  // Where an answer falls on a property's range; place undefined removes it,
  // null: it shows the property and has no place on a range.
  placeOnProperty(category, property, answerId, place) {
    placeAnswer(this.project.judgements, category, property, answerId, place);
    const who = this.studentName(this.indexById.get(answerId)).toLowerCase();
    const where = place ? ` at “${endName(property, place)}”` : '';
    const removed = place === undefined;
    this.project.history.add(removed ? `Removed the answer from ${who} from the property “${property.name}” of “${category.name}”`
      : `Placed the answer from ${who}${where} on the property “${property.name}” of “${category.name}”`);
    this.changed();
    this.say(removed ? `Removed from “${property.name}”.` : `Placed${where} on “${property.name}”.`);
  }

  // To where a category's properties are written.
  writeProperties(category) { this.readCategory(category, `prop-new-${category.id}`); }

  // ---- one category read as a whole (eachCategory.js) ----
  readCategory(category, focus = `themeIn-${category.id}`) {
    if (this.tab !== 'categories') this.openStepWithTab('categories');
    this.themeInWork = category.id;
    this.answersPressed = [];
    this.categoryView = 'each';
    this.focusNext(focus);
    this.render();
  }

  // Pressed again, an answer is let go.
  pressAnswer(id) {
    const pressed = this.answersPressed ?? [];
    this.answersPressed = pressed.includes(id) ? pressed.filter((one) => one !== id) : [...pressed, id];
    this.focusNext(`pressAnswer-${id}`);
    this.render();
  }

  // An answer that turns out not to belong loses the code that put it there.
  uncodeAnswerOf(category, answerId, code) {
    this.project.uncodeAnswer(answerId, code);
    this.project.history.add(this.project.words`Removed the code “${code}” from ${this.studentName(this.indexById.get(answerId)).toLowerCase()}'s answer, reading the answers of “${category.name}” together`);
    this.focusNext(`themeIn-${category.id}`);
    this.changed();
    this.say(`Removed “${code}”.`);
  }

  writeProperty(category, property, field, text) {
    this.project.categories.setProperty(category, property, field, text);
    this.save();
  }

  // Throws with a message for the person when a name is emptied or taken.
  noteProperty(category, property, field, text) {
    const before = property.name;
    this.project.categories.setProperty(category, property, field, text);
    if (field === 'name') {
      if (before !== property.name) this.project.history.add(`Renamed the property “${before}” of “${category.name}” to “${property.name}”`);
    } else {
      const { from, to } = property;
      this.project.history.add(from.trim() || to.trim() ? `Wrote the range of “${property.name}” in “${category.name}”: from “${from.trim()}” to “${to.trim()}”` : `Cleared the range of “${property.name}” in “${category.name}”`);
    }
    this.save();
  }

  removeProperty(category, property) {
    this.project.categories.removeProperty(category, property);
    dropPlacements(this.project.judgements, category, property); // design round 77
    this.project.history.add(`Removed the property “${property.name}” from “${category.name}”`);
    this.focusNext(`prop-new-${category.id}`);
    this.changed();
    this.say(`Property “${property.name}” removed.`);
  }

  // Saves without re-drawing the tab, so focus stays where Tab sent it;
  // the categories tab re-draws only the map.
  // Phenomenography (outcome space): the structural aspect and what a
  // level adds are kept as typed; the audit trail gets them on leaving.
  writeAspect(category, field, text) {
    this.project.categories.setAspect(category, field, text);
    this.save();
  }

  noteAspect(category, field) {
    this.project.noteDescription(category, field);
    const text = category[field]?.trim();
    const what = { difference: `the referential aspect of “${category.name}”`, structural: `the structural aspect of “${category.name}”`, added: `what “${category.name}” adds to the levels below` }[field];
    this.project.history.add(text ? `Wrote ${what}: “${text}”` : `Cleared ${what}`);
    this.noteWorkHere();
    this.save();
  }

  // ---- design round 45: dimensions of variation ----
  // Returns an error message for the person, or null.
  addDimension(name) {
    try {
      const dimension = this.project.categories.addDimension(name);
      this.project.history.add(`Outcome space: added the dimension of variation “${dimension.name}”`);
      this.focusNext(this.project.categories.categories.length ? `dim-${dimension.id}-${this.project.categories.outcomeOrder()[0].id}` : 'dimNew');
      this.changed();
      return null;
    } catch (error) {
      return error.message;
    }
  }

  writeDimensionCell(dimension, categoryId, text) {
    if (!dimension) return;
    this.project.categories.setDimensionCell(dimension, categoryId, text);
    this.save();
  }

  noteDimensionCell(dimension, category) {
    if (!dimension || !category) return;
    const text = dimension.cells[category.id]?.trim();
    this.project.history.add(text ? `Outcome space: wrote how “${category.name}” treats the dimension “${dimension.name}”: “${text}”` : `Outcome space: cleared how “${category.name}” treats the dimension “${dimension.name}”`);
    this.save();
  }

  removeDimension(dimension) {
    if (!dimension) return;
    this.project.categories.removeDimension(dimension);
    this.project.history.add(`Outcome space: removed the dimension of variation “${dimension.name}”`);
    this.focusNext('dimNew');
    this.changed();
  }

  moveInOutcomeSpace(category, step) {
    const book = this.project.categories;
    if (!book.moveInOrder(category, step)) return;
    this.project.history.add(`Moved “${category.name}” ${step > 0 ? 'up' : 'down'} in the outcome space`);
    // Focus stays on the button pressed, or on the other one once it is at the end.
    const order = book.outcomeOrder();
    const atEnd = step > 0 ? order.at(-1) === category : order[0] === category;
    this.focusNext(`order-${(step > 0) !== atEnd ? 'up' : 'down'}-${category.id}`);
    this.changed();
  }

  setSameLevel(category, same) {
    category.sameLevel = same;
    this.project.history.add(same ? `Put “${category.name}” on the same level as the category below it in the outcome space` : `Put “${category.name}” on a level of its own in the outcome space`);
    this.focusNext(`same-${category.id}`);
    this.changed();
  }

  writePair(a, b, text) {
    this.project.categories.setPair(a, b, text);
    const said = text.trim();
    this.project.history.add(said ? `Wrote what separates “${a.name}” and “${b.name}”: “${said}”` : `Cleared what separates “${a.name}” and “${b.name}”`);
    this.save();
  }

  removeCategory(category) {
    let removed;
    try {
      removed = this.project.categories.remove(category);
    } catch (error) {
      this.say(error.message);
      return null;
    }
    const relations = this.project.relations.involving({ kind: 'category', ref: category.id }).length;
    this.project.relations.dropCategory(category.id);
    const lost = relations ? `, and its ${relations === 1 ? 'relation was' : `${relations} relations were`} removed` : '';
    const up = removed.children.length ? `; the ${removed.children.length === 1 ? 'category' : `${removed.children.length} categories`} under it moved up a level` : '';
    this.project.history.add(this.project.words`Removed the ${groupWords(this.project.method).one} “${category.name}”; its codes are in no ${groupWords(this.project.method).one} again${up}${lost}`);
    this.focusNext('categoryField');
    this.changed();
    this.say(this.project.words`${groupWords(this.project.method).One} “${category.name}” removed. Its codes are in no ${groupWords(this.project.method).one} again.`);
    return removed;
  }
}
