'use strict';

// capioCOR standalone HI loader — Node.js built-ins only.
// Place this file beside OBS index.html, or set HI_ROOT to the OBS folder.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.HI_PORT || 8083);
const HOST = process.env.HI_HOST || '0.0.0.0'; // LAN by default; set HI_HOST=127.0.0.1 for localhost-only access.
const ROOT = path.resolve(process.env.HI_ROOT || __dirname);
const ROOT_REAL = fs.realpathSync(ROOT);
const TYPES = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg', '.gif':'image/gif', '.webp':'image/webp',
  '.ico':'image/x-icon', '.woff':'font/woff', '.woff2':'font/woff2',
  '.ttf':'font/ttf', '.wasm':'application/wasm', '.txt':'text/plain; charset=utf-8'
};

function error(res, status, message) {
  res.writeHead(status, { 'Content-Type':'text/plain; charset=utf-8', 'X-Content-Type-Options':'nosniff' });
  res.end(message);
}

const server = http.createServer((req, res) => {
  // One line per request; log after the HTTP response finishes, without query parameters.
  const client = req.socket.remoteAddress || 'unknown';
  const requestPath = (req.url || '/').split('?')[0].split('#')[0];
  res.on('finish', () => {
    console.log('[HI] ' + new Date().toISOString() + ' ' + client + ' ' +
      req.method + ' ' + requestPath + ' ' + res.statusCode);
  });
  if (req.method !== 'GET' && req.method !== 'HEAD') return error(res, 405, 'GET and HEAD only');
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { return error(res, 400, 'Invalid URL'); }
  if (urlPath.includes('\\') || urlPath.includes('\0')) return error(res, 403, 'Forbidden');
  const parts = urlPath.split('/').filter(Boolean);
  if (parts.some(p => p === '.' || p === '..' || p.startsWith('.'))) return error(res, 403, 'Forbidden');
  if (urlPath.endsWith('/')) parts.push('index.html');
  const candidate = path.resolve(ROOT, ...parts);
  if (candidate !== ROOT && !candidate.startsWith(ROOT + path.sep)) return error(res, 403, 'Forbidden');
  if (path.basename(candidate) === path.basename(__filename) || !TYPES[path.extname(candidate).toLowerCase()]) return error(res, 403, 'Forbidden');
  fs.realpath(candidate, (err, realPath) => {
    if (err) return error(res, 404, 'Not found');
    if (!realPath.startsWith(ROOT_REAL + path.sep)) return error(res, 403, 'Forbidden');
    fs.stat(realPath, (err, stat) => {
      if (err || !stat.isFile()) return error(res, 404, 'Not found');
      res.writeHead(200, {
        'Content-Type': TYPES[path.extname(realPath).toLowerCase()],
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') return res.end();
      const stream = fs.createReadStream(realPath);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    });
  });
});

server.listen(PORT, HOST, () => console.log('HI loader: http://' + HOST + ':' + PORT + '/  (folder: ' + ROOT + ')'));
