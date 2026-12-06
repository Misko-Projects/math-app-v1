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
  typed by a child is sent. Before sending, the server checks every one of these fields against
  what it holds for the family: the ids of the family, the children and the devices, the
  children's names and birth years, the family's name and the devices' names. It also looks for
  anything shaped like an id, an email address, a web address or a phone number. If any of these
  appears, it sends nothing.
- **What is kept:** the server keeps the checked hint for 30 days, keyed by a hash of the fields
  above, so the same mistake gets the same hint without a new request. It keeps no family, child
  or device id with it. It keeps monthly usage totals (calls, tokens, estimated cost) per family
  and day for the spending cap (`AI_MONTHLY_BUDGET_USD`, 10 US dollars a month by default).
- **At the provider:** requests to OpenAI ask it not to store the response (`store: false`).
  OpenAI says API data is not used for training unless you opt in, and abuse-monitoring logs are
  kept for up to 30 days. Anthropic says API data is not used for training and is deleted within
  30 days.
