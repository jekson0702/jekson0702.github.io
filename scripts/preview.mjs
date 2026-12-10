import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const types = {
  '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp'
};

createServer(async (request, response) => {
  const path = new URL(request.url, 'http://127.0.0.1').pathname;
  if (/^\/game-policies\/(?:[a-z-]+\/privacy(?:-en)?\.html)?$/.test(path)) {
    response.writeHead(302, { Location: 'https://jekson0702.github.io' + path }).end();
    return;
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (/^(?:index\.html|styles\.css|site\.js|app-ads\.txt|assets\/[A-Za-z0-9._/-]+)$/.test(file) && !file.includes('..')) {
    try {
      const body = await readFile(new URL(file, root));
      response.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-cache' });
      response.end(body);
      return;
    } catch { /* Missing asset */ }
  }
  response.writeHead(404).end('Not found');
}).listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173/'));
