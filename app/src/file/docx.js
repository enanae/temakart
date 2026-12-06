// The text of a Word document (.docx), paragraphs apart by a blank line. Only the
// main document is read: headers, footers, comments and tracked deletions
// are left out.
import { readZip } from './unzip.js';

const PARAGRAPH = /<w:p[\s>][\s\S]*?<\/w:p>|<w:p\/>/g;
const PIECE = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>|<w:delText[\s\S]*?<\/w:delText>/g;

const decode = (text) => text
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&amp;/g, '&');

export function paragraphsOfDocumentXml(xml) {
  return (xml.match(PARAGRAPH) ?? []).map((p) => {
    let line = '';
    for (const [piece, text] of p.matchAll(PIECE)) {
      if (piece.startsWith('<w:delText')) continue;
      if (piece === '<w:tab/>') line += '\t';
      else if (piece === '<w:br/>') line += '\n';
      else line += decode(text);
    }
    return line;
  });
}

export async function docxText(arrayBuffer) {
  const entries = readZip(arrayBuffer);
  const main = entries.get('word/document.xml');
  if (!main) throw new Error('it is a zip file, but not a Word document');
  const xml = new TextDecoder().decode(await main());
  return paragraphsOfDocumentXml(xml).join('\n\n'); // each Word paragraph is a paragraph
}
