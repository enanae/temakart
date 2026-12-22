// A background worker that holds one copy of the embedding model. The page
// sends it work and gets results back; heavy work here never freezes the
// page. On a computer with cores to spare the page runs two of these and
// hands each the next batch as it finishes one (modelClient.js).
//
// Messages in:   { type: 'load', base, manifest }  download and start the model
//                { type: 'embed', texts }          read one batch (after 'load')
// Messages out:  { type: 'bytes', received, total }
//                { type: 'starting' }        files downloaded, model starting
//                { type: 'ready' }           model started
//                { type: 'vectors', vectors }  the batch's vectors, in order
//                { type: 'network', counts } what this worker sent out
//                { type: 'failed', message }
import { loadModel, embedBatch } from './embedder.js';
import { watchScope } from '../privacy/networkWatch.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

let model = null;

async function load(base, manifest) {
  model = await loadModel(
    base,
    manifest,
    (received, total) => self.postMessage({ type: 'bytes', received, total }),
    () => self.postMessage({ type: 'starting' }),
  );
  self.postMessage({ type: 'ready' });
}

async function embed(texts) {
  const vectors = await embedBatch(model, texts);
  self.postMessage({ type: 'vectors', vectors }, vectors.map((v) => v.buffer));
}

const HANDLERS = {
  load: ({ base, manifest }) => load(base, manifest),
  embed: ({ texts }) => embed(texts),
};

async function answer(message) {
  try {
    await HANDLERS[message.type](message);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
}

// One message at a time, in the order they came: the page sends the next
// batch while this one is read, and the model runs one batch at once.
let before = Promise.resolve();
self.onmessage = ({ data }) => { before = before.then(() => answer(data)); };
