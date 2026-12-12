# Playtest: three days with your children

A plan for a parent's first three days of real play (spec 09 §6), the checks that only someone at
home with the real tablet can do, and a template for telling us what you saw.

Write things down as they happen. The most useful notes are short and concrete: what was on the
screen, what the child did or said, and the time.

## Before you start

- Set up the island and pair the tablet ([`SELF-HOSTING.md`](SELF-HOSTING.md)).
- Decide the session length and daily limit for each child in the parent area, under
  **Settings**, before the first session.
- Turn the sound on and the tablet's volume up. Every prompt is spoken.
- Stay nearby on day 1, but let the child drive. Help only when they ask twice.

## A kindergartner (about 5–6)

**Day 1: first run.** The child picks a guide (Shelly the turtle or 22 the bunny), makes a
character, names the island, then sorts a row of boxes: that is the placement adventure, which
finds where they are.

Watch for, and note:

- whether they can do everything by ear, without reading;
- any prompt they did not hear, heard twice, or heard cut off;
- any target too small or too close to another for their finger;
- the box they found hardest, and whether they used "I haven't learned this";
- how long until they lost interest, and what they did then.

**Day 2: the island.** They come back to the island, help the residents with their requests and
build.

- Did they find the next thing to do without your help?
- Which workshop games did they choose again?
- After a wrong answer, did the hint help, or did they guess?

**Day 3: on their own.** Say only "you can play Number Island", and watch from across the room.

- Did they ask to play, and did they start alone?
- Did the session end at the wind-down, or did they walk away?
- Anything that upset them, or that they were proud of.

## A second-grader (about 7–8)

**Day 1: first run.** The same first run, with more boxes and harder ones; placement can take two
or three days for an advanced child.

- Was the placement too easy, about right, or too hard?
- Did they read the words, or wait for the voice?
- Note any box whose question or answer they thought was wrong.

**Day 2: workshops and building.**

- Which workshops did they choose, and which did they avoid?
- Did they notice their island growing, and talk about it?
- Any problem they called boring or too easy.

**Day 3: challenge.**

- Did they look for harder problems, puzzles or personal bests?
- Did they and their sibling talk about the shared island?
- What they asked for that the game does not have.

## Reading the parent dashboard

Open the parent area (press and hold the grown-ups' lock for 2 seconds, then type the PIN). Its
sections:

- **Overview:** for each child, the time played this week, what they learned, what they are
  working on and what is ready to start, plus **Things to watch for** (mistakes that came up on a
  skill's last tries). With the weekly summary turned on, a summary of last week.
- **Skills:** every skill by topic, with its status. Tap one to see the evidence: the last tries,
  which kinds of problems, and when it comes back for review. You can mark a skill learned or
  start it over, with a confirmation.
- **Settings:** session length, daily limit, quiet hours, voice speed, the AI helpers, picture
  passwords and placement.
- **Gifts:** leave a surprise on a child's island, with a short message the game reads aloud.
- **Family and this device:** the children, the paired devices, pairing a new one, backups and the
  diagnostics page.

After three days, look for: first-try answers mostly right but not all (the game aims for about
80–90 percent); the same skill under **Things to watch for** more than once; and whether the time
played matches what you saw.

## Owner verification checklist

These need the real tablet, your ears, or an outside party, so no automated test covers them.
They come from the "Owner verification" notes of the merged pull requests and spec 09 §5.

**Installing on the tablet**

- [ ] Log in from the real tablet over `pnpm preview:lan` (plain HTTP), and pair it with a code.
- [ ] Install the game from Chrome on the Amazon tablet ("Add to Home screen" or the install
      prompt), and start it offline. This needs the built game (not `pnpm preview:lan`, `pnpm dev:lan` or
      `pnpm dev:https`, which never keep the game for offline play) served at an HTTPS address
      the tablet trusts, such as a deployment ([`DEPLOY.md`](DEPLOY.md)). Nothing in this
      repository serves that on the home network yet; see [`SELF-HOSTING.md`](SELF-HOSTING.md).
- [ ] On Android, a game resumed from the background is not a new start: an update applies only
      after the game is fully closed and opened again.

**An Amazon Kids profile**

- [ ] How the game behaves in a Kids profile on the new tablets: whether the address has to be
      added to the profile's allowed sites, and whether it then plays normally.

**Touch**

- [ ] Drag feel and snap distance on the real Amazon tablet, and whether the 48-pixel targets feel
      right for a 5-year-old.
- [ ] Holding the grown-ups' lock with a finger (a long press, with no menu popping up).
- [ ] A look at the colours on the device (the colour-vision checks were simulations).

**Audio on Android Chrome**

- [ ] Sound starts on the first tap; spoken lines work offline; sound comes back after the tablet
      leaves the game and returns.
- [ ] The narration clips play on the tablet.
- [ ] Sound effects and music on the tablet speaker and on headphones: warmth, and loudness next
      to the narration.
- [ ] The tablet's own voice for Glim versus the narrator, and how the children's names and the
      picture-password words sound in it.
- [ ] A few stitched lines with numbers (for example the counting lessons): the clips were checked
      by measurement, not by ear.

**Choosing the voice**

- [ ] Listen to the candidate voices: with a `GEMINI_API_KEY` in the secrets file, run
      `pnpm narration:audition` (it spends at most 0.50 US dollars by default) and open
      `tmp/audition/index.html`. `pnpm narration:audition --provider stub` makes a free set of
      placeholder files to see the page. The voices stay as they are until someone chooses.

**Google's terms for the narration**

- [ ] Ask Google in writing whether rendering the narration ahead of time with Gemini text-to-speech
      is allowed for a children's app (spec 07 §3). If not, the narration is rendered again with
      Kokoro (`NARRATION_PROVIDER=kokoro`).

## Feedback template

Open a new issue on GitHub and paste this:

```markdown
**Child:** kindergartner / second-grader (no names, please)
**Day of the playtest:** 1 / 2 / 3
**Device:** tablet model and browser, or computer and browser
**How the game was running:** pnpm preview:lan / pnpm dev:lan / pnpm dev:https / pnpm preview:full / other

**What happened**
(What was on the screen, what the child did or said.)

**What you expected**

**How often**
once / sometimes / every time

**Screenshot or the diagnostics page**
(Parent area, Family and this device, diagnostics: "copy". Check it shows no names first.)
```
