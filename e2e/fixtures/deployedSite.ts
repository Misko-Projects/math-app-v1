// A site that is updated while a tab is open (#302): a small server in front of the run's own
// (`pnpm preview:full`), on its own port, that serves the one build under two sets of file names.
//
// - Before `deploy()` it passes every request on as it is: the old version.
// - After it, every script and stylesheet has a new name (`v2-…`), in the page, in the scripts that
//   import each other and in the service worker's file list, and an old name is asked of the real
//   server as a file it does not have: the answer is the host's own for a missing file
//   (index.html, docs/DEPLOY.md "version skew"), so an import by the old name fails as it does
//   after a deploy.
//
// Nothing is timed or random: a tab is stale from the moment `deploy()` returns. The address is
// 127.0.0.1, a secure context, so the service worker's own life cycle runs too.
import { readdirSync } from 'node:fs';
import { createServer, type IncomingMessage, request, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';

const ASSETS = fileURLToPath(new URL('../../apps/web/dist/assets', import.meta.url));
const NEW = 'v2-';

export interface DeployedSite {
  origin: string;
  /** Puts the new version online; the old version's scripts and styles are gone. */
  deploy(): void;
  /** Every page (HTML document) the site was asked for, by path. */
  pages: string[];
  /** The scripts and styles it answered with, by name, each time. */
  served: string[];
  /** Old names asked for since the deploy, each time. */
  missing: string[];
  /** Names (old or new) that fail in every version from now on: a part that is really broken. */
  breakPart(name: RegExp): void;
  /** Mends what `breakPart` broke. */
  mend(): void;
  close(): Promise<void>;
}

export async function serveDeployedSite(upstream: string): Promise<DeployedSite> {
  const to = new URL(upstream);
  const names = readdirSync(ASSETS).filter((name) => /\.(js|css)$/.test(name));
  const known = new Set(names);
  // Longest first, so no name is taken for the end of another; a name already new is left alone.
  const anyName = new RegExp(
    `(?<![\\w-])(${[...names]
      .sort((a, b) => b.length - a.length)
      .map((name) => name.replaceAll('.', '\\.'))
      .join('|')})`,
    'g',
  );
  let deployed = false;
  let broken: RegExp | null = null;
  const pages: string[] = [];
  const served: string[] = [];
  const missing: string[] = [];

  /** The path to ask the real server for, or null for a part that is broken. */
  const pathFor = (path: string): string | null => {
    const name = /^\/assets\/([^/?]+\.(?:js|css))$/.exec(path)?.[1];
    if (!name) return path;
    if (broken?.test(name)) return null;
    const isNew = name.startsWith(NEW);
    const plain = isNew ? name.slice(NEW.length) : name;
    if (isNew === deployed && known.has(plain)) {
      served.push(name);
      return `/assets/${plain}`;
    }
    if (deployed) missing.push(name);
    return `/assets/gone-${name}`;
  };

  const renamed = (path: string, body: string): string => {
    const out = body.replace(anyName, `${NEW}$1`);
    // The new page is a new revision of index.html in the service worker's list.
    return path === '/sw.js'
      ? out.replace(/"revision":"(?=[0-9a-f]+","url":"index\.html")/, `"revision":"${NEW}`)
      : out;
  };

  const answer = (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', to);
    if (req.method === 'GET' && req.headers['sec-fetch-dest'] === 'document')
      pages.push(url.pathname);
    const path = pathFor(url.pathname);
    if (path === null) {
      res.writeHead(500, { 'content-type': 'text/plain' }).end('broken');
      return;
    }
    const headers = { ...req.headers, host: to.host };
    // Whole, plain answers: no 304 for a page that changed, nothing compressed to rename in.
    for (const name of ['accept-encoding', 'if-none-match', 'if-modified-since'] as const)
      delete headers[name];
    if (headers.origin) headers.origin = to.origin;
    const ask = request(
      { host: to.hostname, port: to.port, path: path + url.search, method: req.method, headers },
      (got) => {
        const out = { ...got.headers };
        delete out.etag;
        const text = /javascript|text\/(html|css)/.test(String(out['content-type'] ?? ''));
        if (!deployed || !text || req.method === 'HEAD') {
          res.writeHead(got.statusCode ?? 502, out);
          got.pipe(res);
          return;
        }
        const parts: Buffer[] = [];
        got.on('data', (part: Buffer) => parts.push(part));
        got.on('end', () => {
          const body = Buffer.from(renamed(url.pathname, Buffer.concat(parts).toString('utf8')));
          delete out['transfer-encoding'];
          res.writeHead(got.statusCode ?? 502, { ...out, 'content-length': String(body.length) });
          res.end(body);
        });
      },
    );
    ask.on('error', () => res.destroy());
    req.pipe(ask);
  };

  const server = createServer(answer);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    origin: `http://127.0.0.1:${port}`,
    deploy: () => {
      deployed = true;
    },
    pages,
    served,
    missing,
    breakPart: (name) => {
      broken = name;
    },
    mend: () => {
      broken = null;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
