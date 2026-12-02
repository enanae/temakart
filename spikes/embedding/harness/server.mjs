// A tiny static file server for the spike. It logs every request it gets, so
// the network check can compare what the browser asked for with what the
// server saw. With --isolated it sends the headers browsers need before they
// allow multi-threaded WebAssembly (cross-origin isolation).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SPIKE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOUNTS = [
  ['/test-data/', path.resolve(SPIKE_DIR, '../../test-data')],
  ['/ort/', path.join(SPIKE_DIR, 'node_modules/onnxruntime-web/dist')],
  ['/', SPIKE_DIR],
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.wasm': 'application/wasm', '.onnx': 'application/octet-stream',
  '.xlsx': 'application/octet-stream',
};

function resolveFile(urlPath) {
  const [prefix, dir] = MOUNTS.find(([p]) => urlPath.startsWith(p));
  const file = path.resolve(dir, '.' + decodeURIComponent(urlPath.slice(prefix.length - 1)));
  return file.startsWith(dir) ? file : null;
}

export function startServer({ port = 0, isolated = false, onRequest = () => {} } = {}) {
  const server = http.createServer((req, res) => {
    onRequest({ method: req.method, url: req.url });
    const urlPath = new URL(req.url, 'http://localhost').pathname;
    const file = resolveFile(urlPath === '/' ? '/index.html' : urlPath);
    if (isolated) {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    }
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const isolated = process.argv.includes('--isolated');
  const server = await startServer({ port: 8000, isolated, onRequest: ({ method, url }) => console.log(method, url) });
  console.log(`Spike page: http://127.0.0.1:${server.address().port}/  (isolated: ${isolated})`);
}
