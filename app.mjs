import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const jsonHeaders = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const htmlHeaders = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
const jsHeaders = { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' };
const staticHtmlUrl = new URL('./static/index.html', import.meta.url);
const staticJsUrl = new URL('./static/app.js', import.meta.url);

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let text = '';
    req.setEncoding('utf8');
    req.on('data', chunk => { text += chunk; });
    req.on('end', () => resolve(text));
    req.on('error', reject);
  });
}

export function createNewWebApp() {
  const items = [{ id: 1, title: 'Seed checklist item' }];
  const template = existsSync(staticHtmlUrl)
    ? readFileSync(staticHtmlUrl, 'utf8')
    : '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>NEW-WEB</title></head><body><div id="root"><main data-app="new-web"><h1>NEW-WEB Items</h1><ul id="items"><li>Seed checklist item</li></ul></main></div></body></html>';
  const clientJs = existsSync(staticJsUrl) ? readFileSync(staticJsUrl, 'utf8') : '';

  function handleRequest(method, pathname, bodyText = '') {
    if (method === 'GET' && pathname === '/api/health') {
      return { status: 200, headers: jsonHeaders, body: JSON.stringify({ status: 'ok', service: 'new-web', itemCount: items.length }) };
    }
    if (method === 'GET' && pathname === '/static/app.js') {
      return { status: 200, headers: jsHeaders, body: clientJs };
    }
    if (method === 'GET' && pathname === '/api/items') {
      return { status: 200, headers: jsonHeaders, body: JSON.stringify({ items }) };
    }
    if (method === 'POST' && pathname === '/api/items') {
      let payload;
      try {
        payload = JSON.parse(bodyText);
      } catch {
        return { status: 400, headers: jsonHeaders, body: JSON.stringify({ error: 'invalid-json' }) };
      }

      const title = typeof payload?.title === 'string' ? payload.title.trim() : '';
      if (title === '') {
        return { status: 400, headers: jsonHeaders, body: JSON.stringify({ error: 'title-required' }) };
      }

      const item = { id: items.length + 1, title };
      items.push(item);
      return { status: 201, headers: jsonHeaders, body: JSON.stringify(item) };
    }
    if (method === 'GET' && pathname === '/') {
      const renderedList = items.map(item => '<li data-item-id="' + String(item.id) + '">' + escapeHtml(item.title) + '</li>').join('');
      const html = template.replace(/<ul id="items">[\s\S]*?<\/ul>/, '<ul id="items">' + renderedList + '</ul>');
      return { status: 200, headers: htmlHeaders, body: html };
    }
    return { status: 404, headers: jsonHeaders, body: JSON.stringify({ error: 'not-found' }) };
  }

  function startServer(port = 0) {
    const server = createServer(async (req, res) => {
      const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const bodyText = req.method === 'POST' ? await readBody(req) : '';
      const reply = handleRequest(req.method || 'GET', parsedUrl.pathname, bodyText);
      res.writeHead(reply.status, reply.headers);
      res.end(reply.body);
    });
    return new Promise((resolve, reject) => {
      server.once('error', reject).listen(port, '127.0.0.1', () => {
        const addr = server.address();
        resolve({
          server,
          port: addr.port,
          items,
          close: () => new Promise(done => { server.closeAllConnections(); server.close(done); }),
        });
      });
    });
  }

  return { items, handleRequest, startServer };
}

export function startNewWebServer(port = 0) {
  return createNewWebApp().startServer(port);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2] === '--serve') {
  const requestedPort = Number(process.argv[3] || '0');
  startNewWebServer(requestedPort).then(({ port }) => {
    process.stdout.write(JSON.stringify({ listeningPort: port }) + '\n');
  });
}
