// The Vite dev proxy in front of `wrangler dev` (02 §3, 08 §3). `wrangler dev` passes a request's
// own `CF-Connecting-IP` through unchanged, and the API trusts that header as the client's address
// (it is Cloudflare's in production). So the proxy drops it: wrangler then sees this machine as the
// peer, and the API uses the last `X-Forwarded-For` hop, which the proxy appends (`xfwd`) from the
// real connection. A tablet on `pnpm dev:lan` cannot pick its own address to escape a rate limit.

/** Headers a client must not be able to send to the API through the dev proxy. */
export const CLIENT_SET_ADDRESS_HEADERS = ['cf-connecting-ip'] as const;

interface ProxyRequest {
  removeHeader(name: string): void;
}
interface ProxyServer {
  on(event: 'proxyReq', listener: (proxyReq: ProxyRequest) => void): unknown;
}

/** Vite's `server.proxy[path].configure`: strips the client-set address headers on every request. */
export function dropClientAddressHeaders(proxy: ProxyServer): void {
  proxy.on('proxyReq', (proxyReq) => {
    for (const name of CLIENT_SET_ADDRESS_HEADERS) proxyReq.removeHeader(name);
  });
}
