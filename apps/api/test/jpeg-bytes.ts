// Generated JPEG-shaped bytes for the photo route's tests: every marker and segment of a real
// file, with filler where the coded picture would be. Not a picture of anything or anyone.

export interface JpegBytesOptions {
  width?: number;
  height?: number;
  /** 1 (grey) or 3 (colour). */
  components?: number;
  /** The start-of-frame marker: 0xc0 baseline, 0xc1 extended, 0xc2 progressive. */
  frame?: number;
  /** One entry per scan: its entropy-coded bytes. A DHT segment sits between scans. */
  scans?: Uint8Array[];
  /** The frame's component ids (default 1, 2, 3…). */
  frameIds?: number[];
  /** The component ids each scan names, by scan (default: every frame component). */
  scanIds?: number[][];
  /** Total size to pad the first scan's filler to (approximately), for size-sensitive tests. */
  size?: number;
}

const u16 = (v: number) => [(v >> 8) & 0xff, v & 0xff];

function segment(marker: number, body: number[]): number[] {
  return [0xff, marker, ...u16(body.length + 2), ...body];
}

/** Filler for coded data: never 0xFF, so it needs no stuffing. */
export function filler(length: number, seed = 11): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) out[i] = (i * 37 + seed) % 251;
  return out;
}

export function jpegBytes(opts: JpegBytesOptions = {}): Uint8Array {
  const { width = 64, height = 48, components = 3, frame = 0xc0 } = opts;
  const ids = opts.frameIds ?? Array.from({ length: components }, (_, i) => i + 1);
  const app0 = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  const dqt = segment(0xdb, [0, ...new Array<number>(64).fill(1)]);
  const sof = segment(frame, [
    8,
    ...u16(height),
    ...u16(width),
    components,
    ...ids.flatMap((id) => [id, 0x11, 0]),
  ]);
  const dht = segment(0xc4, [0x00, 1, ...new Array<number>(15).fill(0), 0]);
  const sosOf = (named: number[]) =>
    segment(0xda, [named.length, ...named.flatMap((id) => [id, 0]), 0, 63, 0]);
  const sos = sosOf(ids);
  const head = [0xff, 0xd8, ...app0, ...dqt, ...sof];
  const fixed = head.length + (dht.length + sos.length) + 2;
  const scans = opts.scans ?? [filler(Math.max(1, (opts.size ?? 400) - fixed))];
  const parts: number[] = [...head];
  scans.forEach((data, i) => {
    parts.push(...dht, ...sosOf(opts.scanIds?.[i] ?? ids), ...data);
  });
  parts.push(0xff, 0xd9);
  return Uint8Array.from(parts);
}

export const concat = (...chunks: (Uint8Array | number[])[]) =>
  Uint8Array.from(chunks.flatMap((c) => Array.from(c)));
