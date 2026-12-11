// The photo → look request (07 §4, §8.3; #24). The system prompt is stable (the cacheable prefix);
// the photo is the only other input, and the reply schema is `avatarVisionSchema`.

/** Anthropic's guidance for organisations serving minors, condensed to what this call needs. */
const CHILD_SAFETY =
  'This app is for young children and their parents. The photo is of a child and was given by their parent. Treat it with care: do not describe the child, do not comment on their appearance, and do not output anything except the requested option ids.';

export const AVATAR_SYSTEM_PROMPT = [
  "You look at one photo of a child's face and choose cartoon avatar options.",
  'Choose only from the options the schema allows.',
  'Describe visible style only: skin colour swatch, hair style, hair colour, eye colour, eyebrows, glasses, freckles.',
  'Never infer or mention race, ethnicity, age, gender, identity or anything else.',
  'Write no text.',
  "If there is not exactly one face, set people to 'none' or 'more' and look to null.",
  CHILD_SAFETY,
].join(' ');

/** Output cap: the reply is a handful of enum values. */
export const AVATAR_MAX_TOKENS = 400;

/**
 * Input characters for the worst-case reservation (07 §1): the prompt plus a photo of at most
 * 768 × 768 px, which Anthropic counts as about (768 × 768) / 750 ≈ 790 tokens; 4 characters a
 * token is the reservation's own unit, with room to spare.
 */
export const AVATAR_IMAGE_INPUT_CHARS = 4 * 1600;

/** Photos a family may send in one local day, on top of the monthly budget. */
export const AVATAR_DAILY_TRIES = 3;

/** The day's tries in `ai_usage`: a zero-cost row, day = the family's local date. */
export const AVATAR_DAY_FEATURE = 'vision.day';
