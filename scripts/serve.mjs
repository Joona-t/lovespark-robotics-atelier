import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RADIO_ROOT = process.env.LOVESPARK_RADIO_DIR
  ? path.resolve(process.env.LOVESPARK_RADIO_DIR)
  : path.resolve(ROOT, '..', 'lovespark-radio');
const PORT = Number(process.env.PORT || 4180);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

function resolveFile(urlPath) {
  if (urlPath.startsWith('/lovespark-radio/')) {
    const sub = urlPath.slice('/lovespark-radio/'.length);
    const full = path.resolve(RADIO_ROOT, sub);
    if (!full.startsWith(RADIO_ROOT)) return { forbidden: true };
    if (fs.existsSync(full) && fs.statSync(full).isFile()) return { found: full };
    return { found: null };
  }
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const full = path.resolve(ROOT, rel);
  if (!full.startsWith(ROOT)) return { forbidden: true };
  const tryPaths = [full, path.join(ROOT, 'public', rel)];
  const found = tryPaths.find((p) => fs.existsSync(p) && fs.statSync(p).isFile()) || null;
  return { found };
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const { forbidden, found } = resolveFile(urlPath);
  if (forbidden) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!found) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Not found: ${urlPath}`);
    return;
  }
  const ext = path.extname(found).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(found);
  const total = stat.size;
  const range = req.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
    if (start >= total || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(found, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Content-Length': total,
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(found).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`LoveSpark Robotics Atelier listening at http://${HOST}:${PORT}`);
});
