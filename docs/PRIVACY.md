# Privacy

This page describes what the Number Island software stores and sends, as the code does it today
(spec 08 §7–§8, 07). It describes the software; it is not legal advice, and it does not say that
running the game meets any law.

**If you host this for children outside your own family, you become an operator under COPPA and
similar laws.** Each copy is run by the family that installs it; nobody else receives its data.

## What is stored

On the family's computer (the server's database, `apps/api/.wrangler/state/v3/d1/`; tables in
`apps/api/src/db/schema.ts`):

- **The family:** its name, and the parent passphrase and PIN as salted PBKDF2 hashes, never as
  typed.
- **Each child:** first name or nickname, birth year, grade, the character's look (ids from the
  character creator's lists) and the guide chosen. No email, photo, voice or location.
- **Play:** every answer and game event the devices send, with the device and the time.
- **Settings:** the family's and each child's settings.
- **Devices:** each paired device's name, when it was added and last seen, and a hash of its
  token. Pairing codes are kept only as hashes (see [How long it is kept](#how-long-it-is-kept)).
- **Parent sessions:** a hash of each session (see [How long it is kept](#how-long-it-is-kept)).
- **Rate limits:** counts of recent tries, keyed by a hash of the address or device, never the
  address itself.
- **AI usage and cache:** see [AI services](#ai-services-server) below.

On each device, in its browser storage for the game's address (`apps/web/src/data/`):

- a copy of the family's play, settings and children, kept in step with the server;
- a picture password, if a parent set one, as a salted hash (a convenience lock, not a security
  boundary);
- the AI log and saved AI summaries described below, never synced;
- recent errors, for the diagnostics page in the parent area, never sent anywhere.

The game loads no third-party scripts, fonts, analytics or crash reporters. Fonts, sounds and
narration ship with the game ([`../LICENSES-ASSETS.md`](../LICENSES-ASSETS.md)).

## How long it is kept

Some records stop working at a set time but stay in storage until a later cleanup removes them:

| Record | Stops working | Removed |
|---|---|---|
| Play, settings and profiles | never | when deleted (below) |
| A parent session (passphrase login) | 12 hours after login, or at log out | at log out, or when a later login clears expired ones (`apps/api/src/routes/auth.ts`) |
| A parent session from the PIN (the in-app parent gate) | 10 minutes after the PIN | the same way as a parent session |
| A pairing code | 10 minutes after it was made, or after 5 wrong tries | at once when it is used; an unused one once it has expired, when a parent next asks for a new code (`apps/api/src/routes/devices.ts`) |
| A cached AI reply on the server | 30 days after it was saved: never used again | when a newer reply of the same kind is saved, or by the server's daily run, which runs on a deployment's schedule but not under `pnpm dev` (`apps/api/src/ai/feedback/cache.ts`) |
| A line in a device's AI log | never: parents can read it in Settings until it is removed | once it is older than 90 days, the next time the game opens on that device (`apps/web/src/data/store.ts`) |

## Deleting data

- **One device's copy:** first tap **Sync now** in the parent area and check that it worked, or
  save a backup file on that device: play the device has not sent to the computer yet exists only
  there. Then clear the browser's site data for the game's address on that device. What reached
  the computer stays there, and the device can join again with a code.
- **A device's access:** in the parent area, **Family and this device**, **Remove** it.
- **One child:** the server can delete a child and every event of theirs, and tells every device
  to do the same at its next sync (`DELETE /api/children/:id`, parent only). The parent area has
  no button for it yet.
- **Everything:** stop the game and run `pnpm db:reset`, which deletes the computer's database,
  then clear the site data on each device. Backup files you saved are separate: delete them too.

## AI services (server)

Every AI feature is optional and off until a parent turns it on. With no API key, the game uses
its own hints.

**Feedback hints** (`POST /api/ai/feedback`, 07 §2). After a wrong answer, the family server may
ask an AI provider for a hint. It does so only when a key is set, the family's "AI feedback"
switch is on, and a parent has given consent on the server. Only a parent session can give that
consent (`POST /api/ai/consent`); a paired device alone cannot.

- **Provider:** OpenAI by default (`AI_FEEDBACK_PROVIDER`); Anthropic's Claude is a one-line
  alternative. The Gemini API is never called by the server.
- **What is sent:** only the age band (such as `5-6`), the grade, the skill and the math question,
  the correct answer, the child's answer (a number or a choice from the question), the attempt
  number, misconception ids and descriptions, and phrase ids. The server builds the request from
  this fixed list of fields and drops everything else. No name, id, birth year, photo or text
  typed by a child is sent.
- **Checked against the game's own content:** the server keeps a table of the content it ships
  (`pnpm ai:table`). The skill, misconception and phrase ids in a request must be ones in that
  table, and every word of the question, the answers and the item's details must be a word the
  game's content can produce, a math word or a number word. Otherwise it sends nothing. The server
  sends its own skill name and misconception descriptions, never the tablet's. A tablet with newer
  content than the server's gets no hint until the server is updated. Numbers are not words to
  this check, so a number passes it; the checks below still look at numbers.
- **Checked against the family:** the server also checks every field against what it holds for
  the family: the ids of the family, the children and the devices, the children's names and birth
  years, the family's name and the devices' names. It also looks for anything shaped like an id,
  an email address, a web address or a phone number. If any of these appears, it sends nothing.
  One exception: a name that is also a word of the game's content (a child called Will, Penny or
  May, a device called "Look tablet") does not stop a question that uses that word, because the
  game's own questions use it. Any other name found in a request still stops it.
- **What is kept:** the server keeps the checked hint for 30 days, keyed by a hash of the fields
  above, so the same mistake gets the same hint without a new request. It keeps no family, child
  or device id with it. It keeps monthly usage totals (calls, tokens, estimated cost) per family
  and day for the spending cap (`AI_MONTHLY_BUDGET_USD`, 10 US dollars a month by default).
- **At the provider:** requests to OpenAI ask it not to store the response (`store: false`).
  OpenAI says data sent to its API is not used to train its models unless you opt in, and its
  abuse monitoring logs, which may hold prompts and responses, are kept for up to 30 days, or
  longer when the law requires it or to protect its services or others from harm
  ([OpenAI, "Data controls in the OpenAI platform"](https://developers.openai.com/api/docs/guides/your-data),
  read 2026-12-12). Anthropic says it does not, by default, use API inputs and outputs for
  training, and deletes them within 30 days, except when it must keep them longer to enforce its
  usage policy or by law ([Anthropic Privacy Center](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data),
  read 2026-12-12). A photo for a look (below) goes to Anthropic only, never to OpenAI, under the
  same statement. Families must use billed API keys.

**Feedback hints on the tablet** (07 §2, §7). The hint code loads only while the family's switch
is on. A parent turns the hints on in Settings or in the setup wizard; both post the parent's
consent to the server first (the wizard posts exactly what the parent chose, and nothing when
everything is off; Settings posts only the feature it changes, and the server keeps the others as
they were). Turning the hints off in Settings writes the family switch first, so every tablet
stops after its next sync, and then withdraws the consent.

- **What the tablet sends:** the fields listed above, built from the game's content and the
  answer only. A hint that does not arrive within 5 seconds of the answer, and before the child's
  next action (another answer, a hint, moving on or leaving), is never shown. Any failure (offline, no key, the budget used up, a refusal) shows
  the game's own hint, and nothing is retried.
- **The helper:** every AI line is shown and said by the helper character, who introduces itself
  as a computer helper, not a person, before its first line to each child. A text line is at most
  110 characters (`AI_TEXT_MAX_CHARS`) and is read by the tablet's own voice; nothing is sent to
  a speech service.
- **What is kept:** each line shown is written to the tablet's AI log (the time, the child, the
  skill, the words, and the helper's guess at the mistake when it was confident), kept 90 days on
  that tablet only and never synced. Parents read it from Settings, under AI help. A
  synced `ai.feedback.shown` event records that a line was shown, with a hash of its words, not
  the words.

**Weekly summary** (`POST /api/ai/parent-summary`, 07 §5). The Overview always shows a summary of
last week made by Number Island from the child's play, on the tablet, with nothing sent. A parent
may turn on "Weekly summary with AI" in Settings or the setup wizard; then, once a week, when a
parent opens the Overview, the tablet asks the family server for AI's wording of the same summary.
It is never asked in the background, from the child's side, or for the week still going.

- **What is sent:** the age band, the grade, the Monday the week starts, the ids of the skills
  learned, practised and coming next, the ids of the mistakes seen with how often, the minutes
  played, a first-try accuracy band (low, medium, high) and the share of play that was maths. No
  name, child id, device id or birth year is sent, and the tablet sends no text: the server looks
  up the skill names and mistake descriptions by id in its content table and refuses an unknown
  id. The provider gets those names and numbers, the child called "your child", and not the week's
  date.
- **Checked:** only a parent session can ask, and only with the switch on and the parent's
  consent on the server. The server checks the reply before it is returned: length, plain
  characters, no link, no judgement of the child, no pronoun, no skill or number that was not in
  the request, and none of the family's names or ids. Any failure, a slow reply (30 seconds) or the
  budget used up gives no AI version, and the parent sees Number Island's own summary.
- **Limits:** at most one new AI summary per child a week for the family (the server counts per
  family and week, up to the number of children), within the same monthly budget as the hints.
- **Kept on the server:** the checked summary for 30 days, keyed by a hash of the fields sent, with
  no family, child or device id; a daily job deletes older entries.
- **Kept on the tablet:** the AI wording is saved in this tablet's browser storage
  (`localStorage`, under `ni.parentSummary.v1:`), per child and week, so reopening the Overview
  does not ask again. It is never synced. At most the newest 24 are kept; a "no AI version" answer
  is kept one hour. Turning the switch off in Settings deletes every saved summary on that tablet;
  another tablet deletes its own the next time a parent opens its Overview after a sync. Removing a
  child deletes that child's when the tablet next opens or syncs. (Today a tablet
  has no unpair, erase or change-of-family action; clearing the browser's site data deletes them
  too.)

**A look from a photo** (`POST /api/ai/avatar-from-photo`, 07 §4, #24). Off until a parent turns on
"Make a look from a photo" in Settings or the setup wizard, which posts the parent's consent to the
server. Only a parent session can ask, and only while that consent and the family switch are both
on, a key is set and the monthly budget has room. The page shows a privacy note before any photo
is chosen.

- **What is sent:** one photo, once. The tablet draws it at most 768 pixels on its longer side and
  saves it again as a JPEG, which drops the camera's details (EXIF: where and when it was taken).
  The server refuses a body over 2 MB or anything that is not a JPEG before any provider sees it,
  and sends the photo to Anthropic's vision model in memory, with a fixed instruction and a reply
  schema.
- **What comes back:** only ids from the character creator's own lists (skin colour swatch, hair
  style, hair colour, eye colour, eyebrows, glasses, freckles), plus whether the photo had one face.
  The schema is generated from those lists; anything else (another value, an extra field, text, a
  refusal, no face or more than one) gives no look. Nothing about age, race or anything else is
  asked for or kept. No picture of the child is made.
- **Never kept:** the photo is not written to the server's database, its AI cache (this route is
  never cached), any log, or the usage rows (which hold the feature name, the day and counts); not
  to the tablet's database, local or session storage, the service worker's caches, the page
  history, or a retry queue. Neither the tablet nor the server sends it a second time, even
  after a failure. Tests search each of these for a
  piece of the photo (`apps/api/test/ai-avatar-photo.test.ts`,
  `apps/web/src/parent/photo/PhotoLookPage.test.tsx`, `apps/web/src/sw.test.ts`, golden journey 7b).
- **What is kept:** the suggested look, as a synced `avatar.suggestion` event for that child, with
  the family's other data, also after the parent takes it back. The child sees it in their own
  character creator the next time they come to the island; Done saves it as their look
  (`avatar.updated`, source `photo-suggestion`), and leaving saves nothing. A parent can never
  change a child's look directly.
- **Limits:** at most 3 photos a day for the family (the family's own day), within the same
  monthly budget as the other AI features. A photo that never reached the provider (no key, the
  budget used up) does not count.
