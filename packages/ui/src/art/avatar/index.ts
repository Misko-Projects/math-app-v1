// The child's avatar (05 §9, #19): loaded as its own chunk (apps/web avatarArt.ts), never from the
// package index, so its art stays out of the initial JS.
export {
  AvatarArt,
  type AvatarArtProps,
  type AvatarFraming,
  DollArt,
  type DollProps,
} from './AvatarDoll';
export type { Expression } from './face';
export type { AvatarTier } from './kit';
