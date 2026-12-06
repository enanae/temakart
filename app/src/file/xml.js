// Small XML helpers for the REFI-QDA files: a writer that escapes
// everything it is given, and a reader for the codebook (.qdc) a person
// imports. The reader knows only elements, attributes, text and CDATA; it
// expands no entities except the five built-in ones and character
// references, so a hostile file cannot make it fetch or grow anything.

// Characters XML 1.0 does not allow, even escaped.
const NOT_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

export const xmlText = (value) => String(value).replace(NOT_XML, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const xmlAttribute = (value) => xmlText(value).replace(/"/g, '&quot;')
  .replace(/\r/g, '&#13;').replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');

// An element as a string. attributes: { name: value }, left out when
// undefined, null or ''. children: strings (already XML) or a text given
// as { text }.
export function element(name, attributes = {}, children = []) {
  const attrs = Object.entries(attributes)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => ` ${k}="${xmlAttribute(v)}"`).join('');
  const body = children.filter((c) => c !== null && c !== undefined && c !== '')
    .map((c) => (typeof c === 'string' ? c : xmlText(c.text))).join('');
  return body ? `<${name}${attrs}>${body}</${name}>` : `<${name}${attrs}/>`;
}

export const textElement = (name, text) => (text ? element(name, {}, [{ text }]) : '');

// ---- reading ----

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (text) => text.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, e) => {
  if (e[0] !== '#') return ENTITIES[e];
  const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : '';
});

const localName = (name) => name.slice(name.indexOf(':') + 1);

// Returns the root element as { name, attributes, children, text }, where
// name has no namespace prefix and text is the element's own text.
// Throws with a message for the person when the file is not XML.
export function readXml(source) {
  const bad = () => new Error('This file is not a codebook in the REFI-QDA format (.qdc): it could not be read as XML.');
  const root = { name: '', attributes: {}, children: [], text: '' };
  const stack = [root];
  let at = 0;
  const top = () => stack[stack.length - 1];
  while (at < source.length) {
    const lt = source.indexOf('<', at);
    const end = lt < 0 ? source.length : lt;
    if (end > at) top().text += decode(source.slice(at, end));
    if (lt < 0) break;
    if (source.startsWith('<!--', lt)) { const close = source.indexOf('-->', lt); if (close < 0) throw bad(); at = close + 3; continue; }
    if (source.startsWith('<![CDATA[', lt)) { const close = source.indexOf(']]>', lt); if (close < 0) throw bad(); top().text += source.slice(lt + 9, close); at = close + 3; continue; }
    if (source.startsWith('<?', lt)) { const close = source.indexOf('?>', lt); if (close < 0) throw bad(); at = close + 2; continue; }
    if (source.startsWith('<!', lt)) { const close = source.indexOf('>', lt); if (close < 0) throw bad(); at = close + 1; continue; }
    const close = source.indexOf('>', lt);
    if (close < 0) throw bad();
    const tag = source.slice(lt + 1, close);
    at = close + 1;
    if (tag.startsWith('/')) {
      if (stack.length < 2 || top().raw !== tag.slice(1).trim()) throw bad();
      stack.pop();
      continue;
    }
    const selfClosing = tag.endsWith('/');
    const inner = selfClosing ? tag.slice(0, -1) : tag;
    const raw = inner.match(/^[^\s/>]+/)?.[0];
    if (!raw) throw bad();
    const attributes = {};
    for (const [, key, , value] of inner.slice(raw.length).matchAll(/([^\s=]+)\s*=\s*(["'])([\s\S]*?)\2/g)) attributes[localName(key)] = decode(value);
    const node = { name: localName(raw), raw, attributes, children: [], text: '' };
    top().children.push(node);
    if (!selfClosing) stack.push(node);
  }
  if (stack.length !== 1 || root.children.length !== 1) throw bad();
  return root.children[0];
}
