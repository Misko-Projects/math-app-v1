// Helpers for golden journey 7b (a look from a photo, #24). No photograph of anyone: the "photo" is
// a cartoon face drawn with canvas shapes, saved as a JPEG, with an EXIF segment the test adds
// itself (a camera maker and a GPS marker) so it can prove the upload carries none of it.
import type { Page } from '@playwright/test';

/** Text the test plants in the EXIF segment; it must never reach the server. */
export const EXIF_MARKER = 'NI-TEST-GPS-48.8584N-2.2945E';

/** A drawn face, 1600 × 1200, as JPEG bytes (from the page's own canvas). */
export async function drawnFaceJpeg(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1600;
    c.height = 1200;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.fillStyle = '#bfe3f2';
    g.fillRect(0, 0, 1600, 1200);
    g.fillStyle = '#7a3b1e';
    g.beginPath();
    g.ellipse(800, 560, 380, 420, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e8b48f';
    g.beginPath();
    g.ellipse(800, 660, 290, 340, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2f6b3a';
    for (const x of [690, 910]) {
      g.beginPath();
      g.arc(x, 610, 36, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#3a2416';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(800, 760, 110, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    return c.toDataURL('image/jpeg', 0.9).split(',')[1] as string;
  });
  return Buffer.from(b64, 'base64');
}

/** The same JPEG with an APP1 "Exif" segment right after its SOI marker. */
export function withExif(jpeg: Buffer): Buffer {
  const tiff = Buffer.concat([
    Buffer.from('MM\0*\0\0\0\x08', 'binary'),
    Buffer.from(`\0\x01Make\0NumberIslandTestCamera\0GPS\0${EXIF_MARKER}\0`, 'binary'),
  ]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), tiff]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), app1, body, jpeg.subarray(2)]);
}

/** The JPEG's marker segments before its image data, and its size from the frame header. */
export function jpegFacts(bytes: Buffer): {
  markers: number[];
  width: number;
  height: number;
} {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('not a JPEG');
  const markers: number[] = [];
  let width = 0;
  let height = 0;
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) throw new Error(`bad marker at ${i}`);
    const marker = bytes[i + 1] as number;
    const len = bytes.readUInt16BE(i + 2);
    markers.push(marker);
    if (marker >= 0xc0 && marker <= 0xc3) {
      height = bytes.readUInt16BE(i + 5);
      width = bytes.readUInt16BE(i + 7);
    }
    if (marker === 0xda) break; // start of scan: image data follows
    i += 2 + len;
  }
  return { markers, width, height };
}

/**
 * Everything the page can keep, as one string: every IndexedDB database and store, local and
 * session storage, Cache Storage (each cached URL and its body as text) and the history state.
 */
export async function everythingTheBrowserKeeps(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const parts: string[] = [];
    const dbs = (await indexedDB.databases?.()) ?? [{ name: 'number-island' }];
    for (const { name } of dbs) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        const rows = await new Promise<unknown[]>((resolve, reject) => {
          const req = db.transaction(store, 'readonly').objectStore(store).getAll();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        parts.push(`${name}/${store}`, JSON.stringify(rows));
      }
      db.close();
    }
    for (const s of [localStorage, sessionStorage])
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i) as string;
        parts.push(k, s.getItem(k) ?? '');
      }
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      for (const req of await cache.keys()) {
        parts.push(req.url);
        const res = await cache.match(req);
        const type = res?.headers.get('content-type') ?? '';
        if (res && !type.startsWith('audio/')) parts.push(await res.text());
      }
    }
    parts.push(JSON.stringify(history.state));
    return parts.join('\n');
  });
}
