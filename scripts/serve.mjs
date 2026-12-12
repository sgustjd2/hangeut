// 한끗 공개판 로컬 서버 — 의존성 없음. 운영(Vercel cleanUrls)과 같게 /today 처럼 .html 없는 주소를 연다.
//   node scripts/serve.mjs [포트=8000]   →  http://localhost:8000/today
//   · /today.html → /today 로 308 · /story.html·/pulse.html → / · 없는 /trend/<id> 는 /trend?id=<id> 로 넘김
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const port = Number(process.argv[2]) || 8000;
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const redirect = (res, to, code = 308) => { res.writeHead(code, { Location: to }); res.end(); };

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(u.pathname);
  if (p.includes('..')) { res.writeHead(400); return res.end(); }
  if (p === '/story.html' || p === '/pulse.html') return redirect(res, '/');
  if (p.endsWith('.html') && isFile(path.join(root, p))) {
    const clean = p.slice(0, -5).replace(/\/index$/, '') || '/';
    return redirect(res, clean + u.search);
  }
  let file = p.endsWith('/') ? path.join(root, p, 'index.html') : path.join(root, p);
  if (!isFile(file)) file = path.join(root, p + '.html');
  if (!isFile(file) && /^\/trend\/[^/]+$/.test(p)) file = path.join(root, 'trend-redirect.html');
  if (!isFile(file)) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port}/today`));
