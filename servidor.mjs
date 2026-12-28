// Servidor local mínimo: node servidor.mjs
import http from 'http'; import { exec } from 'child_process'; import fs from 'fs/promises'; import path from 'path'; import { fileURLToPath } from 'url';
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), 'app'), porta = +process.env.PORT || 5180;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
http.createServer(async (q, r) => {
  try {
    const p = path.join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = p.endsWith(path.sep) ? path.join(p, 'index.html') : p;
    if (!f.startsWith(raiz + path.sep)) throw 0;
    const c = await fs.readFile(f); r.writeHead(200, { 'Content-Type': tipos[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(c);
  } catch { r.writeHead(404).end('Não encontrado'); }
}).listen(porta, '127.0.0.1', () => {
  console.log(`Aberto em http://localhost:${porta}\nFeche esta janela para parar.`);
  if (process.argv.includes('--abrir')) exec(`start "" http://localhost:${porta}`);
});
