# Privacy

This file grows as Number Island's features land. Each section states only what the code does
today. The full data inventory, retention and deletion notes (08 §7–§8) are still to come.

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
  OpenAI says API data is not used for training unless you opt in, and abuse monitoring logs are
  kept for up to 30 days. Anthropic says API data is not used for training and is deleted within
  30 days.

**Feedback hints on the tablet** (07 §2, §7). The hint code loads only while the family's switch
is on. A parent turns the hints on in Settings or in the setup wizard; both post the parent's
consent to the server first (the wizard posts exactly what the parent chose, and nothing when
everything is off; Settings posts the weekly summary and the photo feature as off). Turning the hints off in Settings writes the family
switch first, so every tablet stops after its next sync, and then withdraws the consent.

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
