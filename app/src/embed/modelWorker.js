// The background worker that holds the embedding model. The page sends it
// work and gets progress back; heavy work here never freezes the page.
//
// Messages in:   { type: 'load', base }      download and start the model
//                { type: 'read', id, texts } read texts (after 'load'); a newer
//                                            read stops an older one
//                { type: 'stop' }            stop reading
// Messages out:  { type: 'bytes', received, total }
//                { type: 'starting' }        files downloaded, model starting
//                { type: 'ready' }           model started
//                { type: 'batch', id, indexes, vectors }   one read batch
//                { type: 'finished', id }    all texts read
//                { type: 'network', counts } what this worker sent out
//                { type: 'failed', message }
import { loadModel, embedTexts } from './embedder.js';
import { watchScope } from '../privacy/networkWatch.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

let model = null;
let currentRead = 0;

async function load(base) {
  model = await loadModel(
    base,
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

const HANDLERS = {
  load: ({ base }) => load(base),
  read: ({ id, texts }) => read(id, texts),
  stop: () => { currentRead = 0; },
};

self.onmessage = async ({ data }) => {
  try {
    await HANDLERS[data.type](data);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
};
