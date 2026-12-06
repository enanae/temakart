// The background worker that holds the embedding model. The page sends it
// work and gets progress back; heavy work here never freezes the page.
//
// Messages in:   { type: 'load', base, manifest }  download and start the model
//                { type: 'read', id, texts } read texts (after 'load'); a newer
//                                            read stops an older one
//                { type: 'stop' }            stop reading
//                { type: 'one', text }       read one text, such as a code's
//                                            definition (after 'load', and
//                                            only when no read is running)
// Messages out:  { type: 'bytes', received, total }
//                { type: 'starting' }        files downloaded, model starting
//                { type: 'ready' }           model started
//                { type: 'batch', id, indexes, vectors }   one read batch
//                { type: 'finished', id }    all texts read
//                { type: 'one', vector }     the one text's vector
//                { type: 'network', counts } what this worker sent out
//                { type: 'failed', message }
import { loadModel, embedTexts } from './embedder.js';
import { watchScope } from '../privacy/networkWatch.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

let model = null;
let currentRead = 0;

async function load(base, manifest) {
  model = await loadModel(
    base,
    manifest,
    (received, total) => self.postMessage({ type: 'bytes', received, total }),
    () => self.postMessage({ type: 'starting' }),
  );
  self.postMessage({ type: 'ready' });
}

async function read(id, texts) {
  currentRead = id;
  const stillWanted = () => currentRead === id;
  await embedTexts(model, texts, (indexes, vectors) => {
    self.postMessage({ type: 'batch', id, indexes, vectors }, vectors.map((v) => v.buffer));
  }, stillWanted);
  if (stillWanted()) self.postMessage({ type: 'finished', id });
}

async function readOne(text) {
  let vector = null;
  await embedTexts(model, [text], (_, vectors) => { [vector] = vectors; });
  self.postMessage({ type: 'one', vector }, [vector.buffer]);
}

const HANDLERS = {
  load: ({ base, manifest }) => load(base, manifest),
  read: ({ id, texts }) => read(id, texts),
  stop: () => { currentRead = 0; },
  one: ({ text }) => readOne(text),
};

self.onmessage = async ({ data }) => {
  try {
    await HANDLERS[data.type](data);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
};
