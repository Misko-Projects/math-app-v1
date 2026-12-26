import { type ReactElement, useSyncExternalStore } from 'react';
import grainUrl from '../../tokens/felt-grain.webp';
import { createTexture } from './grainTexture';

/** Kept once loaded, so the browser holds the decoded file for the drawings. */
let tile: HTMLImageElement | undefined;

const grain = createTexture(async () => {
  const image = new Image();
  image.src = grainUrl;
  await image.decode();
  tile = image;
});

const always = () => true;

/**
 * The felt grain tile (05 §11) as the content of an SVG `<pattern>`: the only way a drawing uses
 * the texture. Nothing until the file has loaded and decoded, so a piece whose texture is missing
 * shows its plain colour. Static markup always has it.
 */
export function GrainTile({ size }: { size: number }): ReactElement | null {
  const usable = useSyncExternalStore(grain.subscribe, grain.usable, always);
  if (!usable) return null;
  return <image href={tile?.src ?? grainUrl} width={size} height={size} onError={grain.failed} />;
}
