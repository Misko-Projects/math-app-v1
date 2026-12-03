// The Character Creator (05 §9, issue #19): loaded as its own chunk (apps/web CreatorScreen), never
// from the package index, so the creator and its renderer stay out of the initial JS.
export {
  type BuddyChoice,
  CharacterCreator,
  type CharacterCreatorProps,
  type EarnInfo,
  EarnStars,
  optionKey,
} from './CharacterCreator';
