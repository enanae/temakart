// The transcripts in a REFI-QDA project (.qdpx) from NVivo, ATLAS.ti,
// MAXQDA, QualCoder or this app: each text source with its text, and the
// variables of the case it belongs to. Codes are not brought in.
import { readZip } from './unzip.js';
import { readXml } from './xml.js';

const childrenNamed = (node, name) => node?.children.filter((c) => c.name === name) ?? [];
const childNamed = (node, name) => childrenNamed(node, name)[0];

// Returns { files: [{ name, text }], variables: { name: { variable: value } } }.
export async function qdpxTranscripts(arrayBuffer) {
  const entries = readZip(arrayBuffer);
  const qde = entries.get('project.qde');
  if (!qde) throw new Error('it is a zip file, but not a REFI-QDA project: it has no project.qde');
  let root;
  try { root = readXml(new TextDecoder().decode(await qde())); } catch { throw new Error('its project.qde could not be read as XML'); }
  const variableNames = new Map(childrenNamed(childNamed(root, 'Variables'), 'Variable').map((v) => [v.attributes.guid, v.attributes.name]));
  const sources = childrenNamed(childNamed(root, 'Sources'), 'TextSource');
  const files = [];
  const nameOf = new Map();
  for (const source of sources) {
    const path = (source.attributes.plainTextPath ?? '').replace(/^internal:\/\//, 'sources/');
    const read = entries.get(path);
    if (!read) continue;
    const name = source.attributes.name || `Source ${files.length + 1}`;
    files.push({ name, text: new TextDecoder().decode(await read()) });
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
  return { files, variables };
}
