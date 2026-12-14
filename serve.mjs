import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

// Serve an explicit list so the project tree and original pictures stay private.
const routes = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/studio.css', ['studio.css', 'text/css']],
  ['/bouquet.js', ['bouquet.js', 'text/javascript']],
  ['/flowers/', ['docs/index.html', 'text/html']],
  ['/flowers/index.html', ['docs/index.html', 'text/html']],
  ['/flowers/letter.sealed', ['docs/letter.sealed', 'text/plain']]
]);

export function previewServer() {
  return createServer(async (request, response) => {
    const path = request.url.split('?')[0];
    const route = routes.get(path);
    if (!route) return response.writeHead(404).end();
    if (!['GET', 'HEAD'].includes(request.method))
      return response.writeHead(405, {Allow: 'GET, HEAD'}).end();
    const [file, type] = route;
    try {
      const data = await readFile(new URL(file, import.meta.url));
      response.writeHead(200, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-cache'
      }).end(data);
    } catch (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = previewServer();
  server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
    const base = 'http://127.0.0.1:' + server.address().port;
    console.log('Pages preview', base + '/flowers/');
    console.log('Local viewer', base + '/');
  });
}
