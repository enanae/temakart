// The transcripts in a REFI-QDA project (.qdpx) from NVivo, ATLAS.ti,
// MAXQDA, QualCoder or this app: each text source with its text, and the
// variables of the case it belongs to, and the codes put on its text
// (design round 16 follow-up, so a round trip with NVivo keeps the coding).
import { readZip } from './unzip.js';
import { readXml } from './xml.js';
import { readQdc } from '../core/refiQda.js';

const childrenNamed = (node, name) => node?.children.filter((c) => c.name === name) ?? [];
const childNamed = (node, name) => childrenNamed(node, name)[0];

// REFI-QDA positions count characters (Unicode code points); JavaScript
// strings count UTF-16 units. Returns the string index of each position.
export function utf16Index(text, codePoints) {
  let index = 0;
  for (let n = 0; n < codePoints && index < text.length; n++) index += text.codePointAt(index) > 0xffff ? 2 : 1;
  return index;
}

// Every code that can be put on text, by its guid.
function codeNames(root) {
  const names = new Map();
  const visit = (code) => {
    const name = (code.attributes.name ?? '').trim();
    if (name && code.attributes.isCodable !== 'false') names.set(code.attributes.guid, name);
    childrenNamed(code, 'Code').forEach(visit);
  };
  childrenNamed(childNamed(childNamed(root, 'CodeBook'), 'Codes'), 'Code').forEach(visit);
  return names;
}

// The coded stretches of one text source: [{ code, start, end }] as string
// indexes into its text.
function codingsOf(source, text, names) {
  const out = [];
  for (const selection of childrenNamed(source, 'PlainTextSelection')) {
    const start = utf16Index(text, Number(selection.attributes.startPosition));
    const end = utf16Index(text, Number(selection.attributes.endPosition));
    if (!(end > start)) continue;
    for (const coding of childrenNamed(selection, 'Coding')) {
      const code = names.get(childNamed(coding, 'CodeRef')?.attributes.targetGUID);
      if (code) out.push({ code, start, end });
    }
  }
  return out;
}

// Returns { files: [{ name, text, codings }], variables: { name: { variable:
// value } }, definitions: { code: { definition, rule } }, tree: [{ name,
// children }] (the code hierarchy) }.
export async function qdpxTranscripts(arrayBuffer) {
  const entries = readZip(arrayBuffer);
  const qde = entries.get('project.qde');
  if (!qde) throw new Error('it is a zip file, but not a REFI-QDA project: it has no project.qde');
  let root;
  const xml = new TextDecoder().decode(await qde());
  try { root = readXml(xml); } catch { throw new Error('its project.qde could not be read as XML'); }
  const names = codeNames(root);
  const variableNames = new Map(childrenNamed(childNamed(root, 'Variables'), 'Variable').map((v) => [v.attributes.guid, v.attributes.name]));
  const sources = childrenNamed(childNamed(root, 'Sources'), 'TextSource');
  const files = [];
  const nameOf = new Map();
  for (const source of sources) {
    const path = (source.attributes.plainTextPath ?? '').replace(/^internal:\/\//, 'sources/');
    const read = entries.get(path);
    if (!read) continue;
    const name = source.attributes.name || `Source ${files.length + 1}`;
    const text = new TextDecoder().decode(await read());
    files.push({ name, text, codings: codingsOf(source, text, names) });
    nameOf.set(source.attributes.guid, name);
  }
  if (!files.length) throw new Error('the project holds no text documents');
  const variables = {};
  for (const kase of childrenNamed(childNamed(root, 'Cases'), 'Case')) {
    const values = {};
    for (const v of childrenNamed(kase, 'VariableValue')) {
      const name = variableNames.get(childNamed(v, 'VariableRef')?.attributes.targetGUID);
      const value = v.children.find((c) => c.name.endsWith('Value'))?.text.trim();
      if (name && value) values[name] = value;
    }
    for (const ref of childrenNamed(kase, 'SourceRef')) {
      const name = nameOf.get(ref.attributes.targetGUID);
      if (name) variables[name.toLocaleLowerCase()] = { ...variables[name.toLocaleLowerCase()], ...values };
    }
  }
  const definitions = {};
  let tree = [];
  if (names.size) {
    const book = readQdc(xml);
    for (const row of book.rows) if (row.definition || row.rule) definitions[row.name] = { definition: row.definition, rule: row.rule };
    tree = book.tree;
  }
  return { files, variables, definitions, tree };
}
