import grainUrl from '../../tokens/felt-grain.webp';
import { relativeLuminance } from '../../tokens/tokens';

/**
 * What the grain does to a contrast ratio (05 §11, "Grain and numerals"). The token tests compare
 * flat colours, but a felt face is its colour with the grain tile blended soft-light, so some
 * fibres are lighter or darker than the token. Story-only: it reads the shipped tile in a canvas.
 */

export interface GrainContrast {
  /** The ratio against the face's average luminance: what a label a few strokes wide sees. */
  mean: number;
  /** The ratio that 99% of the face's pixels reach or beat. */
  p99: number;
}

/** The grain tile's pixels, RGBA. */
export async function loadGrain(): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = grainUrl;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas to read the grain tile with');
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

/** CSS `soft-light` of a source channel over a backdrop channel, both 0…1 (Compositing 1, §9.1). */
function softLight(backdrop: number, source: number): number {
  if (source <= 0.5) return backdrop - (1 - 2 * source) * backdrop * (1 - backdrop);
  const d =
    backdrop <= 0.25 ? ((16 * backdrop - 12) * backdrop + 4) * backdrop : Math.sqrt(backdrop);
  return backdrop + (2 * source - 1) * (d - backdrop);
}

function linear(channel: number): number {
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The contrast of a solid `mark` on a `face` that carries the grain (both #rrggbb). */
export function contrastOverGrain(
  mark: string,
  face: string,
  grain: Uint8ClampedArray,
): GrainContrast {
  const markLuminance = relativeLuminance(mark);
  // One table per channel: the weighted linear value the face takes under each grain level.
  const tables = [0.2126, 0.7152, 0.0722].map((weight, i) => {
    const backdrop = Number.parseInt(face.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return Float64Array.from(
      { length: 256 },
      (_, level) => weight * linear(softLight(backdrop, level / 255)),
    );
  }) as [Float64Array, Float64Array, Float64Array];
  const count = grain.length / 4;
  const ratios = new Float64Array(count);
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    const luminance =
      (tables[0][grain[4 * i] as number] as number) +
      (tables[1][grain[4 * i + 1] as number] as number) +
      (tables[2][grain[4 * i + 2] as number] as number);
    sum += luminance;
    ratios[i] = ratio(markLuminance, luminance);
  }
  ratios.sort();
  return {
    mean: ratio(markLuminance, sum / count),
    p99: ratios[Math.floor(count * 0.01)] as number,
  };
}
