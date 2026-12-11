// The photo leaves this device only as a fresh JPEG drawn on a canvas (07 §4, #24): at most 768 px
// on its long side, and with none of the original file's bytes, so its EXIF (where and when it was
// taken, the camera) is gone. Everything here is in memory: nothing is written anywhere.

export const PHOTO_MAX_PX = 768;
const QUALITY = 0.85;

/** The size to draw `w` × `h` at so that its long side is at most PHOTO_MAX_PX. */
export function fitSize(w: number, h: number): { width: number; height: number } {
  const scale = Math.min(1, PHOTO_MAX_PX / Math.max(w, h, 1));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // Turned the way the camera held it, then the EXIF goes with the original bytes.
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

/** The photo redrawn as a JPEG of at most PHOTO_MAX_PX; throws when it is not a picture. */
export async function shrinkToJpeg(file: Blob): Promise<Blob> {
  const image = await decode(file);
  const { width, height } = fitSize(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.drawImage(image, 0, 0, width, height);
  if ('close' in image) image.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', QUALITY),
  );
  // Clear the canvas: its pixels are dropped with it.
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error('no jpeg');
  return blob;
}

/** Base64 of a blob, for the JSON body (08 §3: mutating routes are JSON only). */
export async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step)
    bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}
