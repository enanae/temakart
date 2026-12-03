// The background worker that holds the language model. The page sends it
// work and gets progress back; heavy work here never freezes the page.
//
// Messages in:   { type: 'load', base }      download and start the model
//                { type: 'read', texts }     read texts (after 'load')
// Messages out:  { type: 'bytes', received, total }
//                { type: 'starting' }        files downloaded, model starting
//                { type: 'ready' }           model started
//                { type: 'batch', indexes, vectors }   one read batch
//                { type: 'finished' }        all texts read
//                { type: 'network', counts } what this worker sent out
//                { type: 'failed', message }
import { loadModel, embedTexts } from './embedder.js';
import { watchScope } from '../privacy/networkWatch.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

let model = null;

async function load(base) {
  model = await loadModel(
    base,
    (received, total) => self.postMessage({ type: 'bytes', received, total }),
    () => self.postMessage({ type: 'starting' }),
  );
  self.postMessage({ type: 'ready' });
}

async function read(texts) {
  await embedTexts(model, texts, (indexes, vectors) => {
    self.postMessage({ type: 'batch', indexes, vectors }, vectors.map((v) => v.buffer));
  });
  self.postMessage({ type: 'finished' });
}

const HANDLERS = { load: ({ base }) => load(base), read: ({ texts }) => read(texts) };

self.onmessage = async ({ data }) => {
  try {
    await HANDLERS[data.type](data);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
};
