// Servidor SÓ para testar no computador: serve o site estático e a função
// /api/contato do mesmo jeito que a Vercel faz. Não vai para produção
// (está no .vercelignore).
//   DATABASE_URL=postgres://...local... npm run dev   ->  http://localhost:4321

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { POST } from './api/contato.ts';

const RAIZ = resolve(import.meta.dirname);
const PORTA = Number(process.env.PORT || 4321);
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
};
const REWRITES: Record<string, string> = { '/3D': '/3D/index.html', '/aeropixel': '/aeropixel/index.html' };

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORTA}`);
  try {
    if (url.pathname === '/api/contato') {
      if (req.method !== 'POST') { res.writeHead(405).end(); return; }
      const partes: Buffer[] = [];
      for await (const p of req) partes.push(p as Buffer);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
      if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', req.socket.remoteAddress || '');
      const r = await POST(new Request(url, { method: 'POST', headers, body: Buffer.concat(partes) }));
      res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
      console.log(`POST /api/contato -> ${r.status}`);
      return;
    }
    let caminho = REWRITES[url.pathname] || decodeURIComponent(url.pathname);
    if (caminho.endsWith('/')) caminho += 'index.html';
    const arquivo = normalize(join(RAIZ, caminho));
    if (!arquivo.startsWith(RAIZ)) { res.writeHead(403).end(); return; }
    const s = await stat(arquivo).catch(() => null);
    const final = s?.isDirectory() ? join(arquivo, 'index.html') : arquivo;
    const dados = await readFile(final);
    res.writeHead(200, { 'content-type': TIPOS[extname(final).toLowerCase()] || 'application/octet-stream' }).end(dados);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('404');
  }
}).listen(PORTA, () => console.log(`LMP local em http://localhost:${PORTA}`));
