// 確認用の小さなサーバー（shimaigoto フォルダを配る。GitHub Pages と同じ並び）
// 使い方: node tools/serve.mjs [ポート]
//   http://localhost:8771/                      … ゲーム
//   http://localhost:8771/?sw=1                 … 電波なしで開く仕組み（sw.js）も試す
//   http://localhost:8771/tools/make-icons.html … アイコンの PNG を作り直す（icons に保存）
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const iconsDir = join(root, 'icons');
const port = +(process.argv[2] || 8771);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);

  // アイコンの保存（このパソコンの中だけ。名前は決まった形のものだけ）
  if (req.method === 'POST' && p === '/__save-icon') {
    const name = url.searchParams.get('name') || '';
    if (!/^(icon-\d+(-maskable)?|apple-touch-icon|favicon-\d+)\.png$/.test(name)) { res.writeHead(400); return res.end('bad name'); }
    const chunks = []; for await (const c of req) chunks.push(c);
    await mkdir(iconsDir, { recursive: true });
    await writeFile(join(iconsDir, name), Buffer.concat(chunks));
    res.writeHead(200); return res.end('saved ' + name);
  }

  // アイコンの ?v= を今日の番号（YYYYMMDD + 2桁の連番）に上げる。
  // アドレスが同じだと、iPhone のホーム画面が古いアイコンを使い続けるため。index.html・manifest・sw.js をそろえる
  if (req.method === 'POST' && p === '/__bump-icons') {
    const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const files = ['index.html', 'manifest.webmanifest', 'sw.js'].map(f => join(root, f));
    const re = /((?:manifest\.webmanifest|icon\.svg|icons\/[\w-]+\.png)\?v=)(\d+)/g;
    let maxV = 0;
    for (const f of files) for (const m of (await readFile(f, 'utf8')).matchAll(re)) maxV = Math.max(maxV, +m[2]);
    const v = String(maxV).startsWith(day) ? String(maxV + 1) : day + '01';
    for (const f of files) await writeFile(f, (await readFile(f, 'utf8')).replace(re, `$1${v}`));
    console.log('アイコンの ?v= を上げました:', v);
    res.writeHead(200); return res.end(v);
  }

  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(root, p));
  if (!file.startsWith(normalize(root))) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/`));
