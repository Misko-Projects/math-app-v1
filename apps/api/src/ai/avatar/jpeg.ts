// The photo route's JPEG check (07 §4): before a photo reaches the vision provider, its bytes must
// be one whole JPEG, walked marker by marker from SOI to EOI. Nothing is decoded: the walk reads
// segment lengths, the frame header and the scans' marker structure only.

/** 07 §4: the client draws the photo's long side at no more than 768 px (`PHOTO_MAX_PX`). */
export const PHOTO_MAX_SIDE_PX = 768;

/** Frame types a browser or a camera writes: baseline, extended sequential, progressive (Huffman). */
const SOF_ACCEPTED = new Set([0xc0, 0xc1, 0xc2]);
/** Every other start-of-frame marker (lossless, hierarchical, arithmetic coding): refused. */
const SOF_OTHER = new Set([0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const isRst = (m: number) => m >= 0xd0 && m <= 0xd7;

const be16 = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);

/**
 * True when `bytes` is one structurally whole JPEG: SOI, length-checked segments, exactly one
 * accepted frame header with each side 1..`maxSide` px and 1 or 3 distinct components, at least one
 * scan naming only the frame's components, each once
 * (restart markers and stuffed 0xFF bytes allowed in its data), and EOI as the very last bytes.
 */
export function isWholeJpeg(bytes: Uint8Array, maxSide = PHOTO_MAX_SIDE_PX): boolean {
  const n = bytes.length;
  if (n < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) return false;
  let pos = 2;
  let frame = false;
  /** The frame's component ids: every scan may name only these, each once. */
  let ids = new Set<number>();
  let scans = 0;
  while (pos < n) {
    if (bytes[pos] !== 0xff) return false;
    // Any number of 0xFF fill bytes may precede a marker.
    while (pos < n && bytes[pos] === 0xff) pos++;
    if (pos >= n) return false;
    const marker = bytes[pos] as number;
    pos++;
    if (marker === EOI) return frame && scans > 0 && pos === n;
    if (marker === 0x00 || marker === SOI || isRst(marker)) return false;
    if (marker === 0x01) continue; // TEM: a marker with no segment
    if (pos + 2 > n) return false;
    const len = be16(bytes, pos);
    if (len < 2 || pos + len > n) return false;
    const seg = pos + 2;
    if (SOF_OTHER.has(marker)) return false;
    if (SOF_ACCEPTED.has(marker)) {
      if (frame || len < 8) return false;
      const height = be16(bytes, seg + 1);
      const width = be16(bytes, seg + 3);
      const components = bytes[seg + 5] as number;
      if (components !== 1 && components !== 3) return false;
      if (len !== 8 + 3 * components) return false;
      if (height < 1 || width < 1 || height > maxSide || width > maxSide) return false;
      ids = new Set(Array.from({ length: components }, (_, i) => bytes[seg + 6 + 3 * i] as number));
      if (ids.size !== components) return false;
      frame = true;
    }
    pos += len;
    if (marker !== SOS) continue;
    if (!frame) return false;
    const inScan = bytes[seg] as number;
    if (inScan < 1 || inScan > ids.size || len !== 6 + 2 * inScan) return false;
    const named = new Set<number>();
    for (let i = 0; i < inScan; i++) {
      const id = bytes[seg + 1 + 2 * i] as number;
      if (!ids.has(id) || named.has(id)) return false;
      named.add(id);
    }
    // The entropy-coded data runs to the next marker that is not a stuffed byte or a restart.
    const start = pos;
    while (pos < n) {
      if (bytes[pos] !== 0xff) {
        pos++;
        continue;
      }
      const next = bytes[pos + 1];
      if (next === undefined) return false;
      if (next === 0x00 || isRst(next)) {
        pos += 2;
        continue;
      }
      break; // a real marker (or fill before one): the scan ends here
    }
    if (pos === start || pos >= n) return false;
    scans++;
  }
  return false;
}
