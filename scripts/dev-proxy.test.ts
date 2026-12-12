import { mkdtempSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

// apps/web/dev-proxy.ts behind a real Vite dev proxy (08 §3): a client on `pnpm dev:lan` cannot
// choose the address the API rate-limits it by.

const WEB = fileURLToPath(new URL('../apps/web/', import.meta.url));
const { dropClientAddressHeaders } = (await import(
  pathToFileURL(join(WEB, 'dev-proxy.ts')).href
)) as { dropClientAddressHeaders: (proxy: unknown) => void };

interface DevServer {
  listen(): Promise<{ httpServer: { address(): AddressInfo | string | null } | null }>;
  close(): Promise<void>;
}
const vitePath = createRequire(join(WEB, 'package.json')).resolve('vite');
const vite = (await import(pathToFileURL(vitePath).href)) as {
  createServer(config: Record<string, unknown>): Promise<DevServer>;
};

const closers: (() => Promise<void>)[] = [];
afterAll(async () => {
  for (const close of closers.splice(0)) await close();
});

const portOf = (a: AddressInfo | string | null | undefined) => (a as AddressInfo).port;

describe('the dev proxy in front of wrangler dev', () => {
  it('drops a client’s own CF-Connecting-IP and appends the real peer to X-Forwarded-For', async () => {
    // Stands in for `wrangler dev`: answers with the headers it received.
    let seen: IncomingHttpHeaders = {};
    const api = createServer((req, res) => {
      seen = req.headers;
      res.end('{}');
    });
    await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
    closers.push(() => new Promise((resolve) => api.close(() => resolve())));

    const server = await vite.createServer({
      configFile: false,
      root: mkdtempSync(join(tmpdir(), 'ni-proxy-')),
      logLevel: 'silent',
      server: {
        host: '127.0.0.1',
        port: 0,
        proxy: {
          '/api': {
            target: `http://127.0.0.1:${portOf(api.address())}`,
            changeOrigin: false,
            xfwd: true,
            configure: dropClientAddressHeaders,
          },
        },
      },
    });
    const { httpServer } = await server.listen();
    closers.push(() => server.close());

    const res = await fetch(`http://127.0.0.1:${portOf(httpServer?.address())}/api/health`, {
      headers: { 'cf-connecting-ip': '203.0.113.5', 'x-forwarded-for': '198.51.100.7' },
    });
    expect(res.status).toBe(200);
    expect(seen['cf-connecting-ip']).toBeUndefined();
    // The client's own X-Forwarded-For stays first; the proxy appends the real peer last, which is
    // the hop the API reads.
    expect(String(seen['x-forwarded-for']).split(',').at(-1)?.trim()).toMatch(
      /^(::ffff:)?127\.0\.0\.1$/,
    );
  });
});
