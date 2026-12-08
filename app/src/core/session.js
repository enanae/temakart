// Remembers a person's work on one file, in this browser only: themes,
// reading progress and the project (codes, expectation, history). It stores
// answer ids, the person's own words and the file's name, never interview
// text. (Ane, 2026-12-03: codes, expectation and history are kept by
// default, like themes.)
import { ThemeBook } from './themes.js';
import { moveSavedStep } from './stepMigration.js';
import { Project } from './project.js';

const PREFIX = 'temakart:';
// How the file was read (sheet, column names, table names), so coming back
// opens at the saved step without Check the columns (design round 3, 6
// December 2026). Column and group names only, never interview text. Its
// own prefix, so savedWork never reads it as a project.
const SETUP_PREFIX = 'temakart-setup:';

export async function fileKey(arrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// The key that saved work is filed under. Changing either format orphans
// everyone's saved work, so test/session.test.js pins both. If they must
// change, migrate the old keys on load.
export function tableSessionKey(file, sheetName) {
  return `${file}:table:${sheetName}`;
}

// One text column keeps the key saved projects have; a survey read with
// several open questions names them all.
export function columnsSessionKey(file, mapping) {
  const texts = mapping.texts?.length > 1 ? mapping.texts.join('+') : mapping.text;
  return `${file}:${texts}:${mapping.person}`;
}

export function loadSession(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key));
    if (saved) {
      const project = Project.fromJSON(saved.project);
      moveSavedStep(project, saved.about?.savedAt, saved.project?.routes);
      return { themes: ThemeBook.fromJSON(saved.themes), read: new Set(saved.read), current: saved.current ?? null, project };
    }
  } catch { /* storage blocked or damaged: start fresh */ }
  return { themes: new ThemeBook(), read: new Set(), current: null, project: new Project() };
}

// current: the id of the answer being read, so a return visit opens on it.
// about: { fileName, savedAt } for the start screen's "your work is saved" note.
export function saveSession(key, { themes, read, current, project, about }) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ themes: themes.toJSON(), read: [...read], current, project: project?.toJSON(), about }));
    return true;
  } catch {
    return false;
  }
}

// Saved work in this browser, newest first, for the start screen.
export function savedWork() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => ({ key: k.slice(PREFIX.length), saved: JSON.parse(localStorage.getItem(k)) }))
      .filter(({ saved }) => saved?.about)
      .map(({ key, saved }) => ({
        ...saved.about,
        key,
        themes: saved.themes.length,
        read: saved.read.length,
        codes: Project.fromJSON(saved.project).codes.names().length,
        answersRead: saved.project?.readAnswers?.length ?? 0,
        // Coding happens in every method, whenever the computer helps.
        coding: saved.project?.help === 'after' || Boolean(saved.project?.method),
      }))
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

// setup: { kind: 'columns', sheetName, headerRow, mapping, shown } or
// { kind: 'table', sheetName, names }.
export function rememberSetup(key, setup) {
  try {
    localStorage.setItem(SETUP_PREFIX + key, JSON.stringify(setup));
  } catch { /* storage full or blocked: the check screen shows next time */ }
}

export function setupFor(key) {
  try {
    return JSON.parse(localStorage.getItem(SETUP_PREFIX + key));
  } catch {
    return null;
  }
}

// Removes one file's saved themes and progress from this browser.
export function removeSession(key) {
  try {
    localStorage.removeItem(PREFIX + key);
    localStorage.removeItem(SETUP_PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

// How much room one file's saved work takes in this browser, in bytes
// (browsers keep this text as two bytes per character).
export function sessionBytes(key) {
  try {
    return ((localStorage.getItem(PREFIX + key)?.length ?? 0) + (localStorage.getItem(SETUP_PREFIX + key)?.length ?? 0)) * 2;
  } catch {
    return 0;
  }
}
