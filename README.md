# Number Island (math-app-v1)

Number Island is a math game for children in kindergarten through grade 3. Two siblings share an island. Every building is a workshop where doing real math is how things get built. The game works out what each child has mastered, teaches what they are ready for next, and brings older skills back before they fade. Shelly the turtle and 22 the bunny are the guides; Glim is the helper.

Each family runs its own copy on its own computer. There is no public service, no ads and no tracking.

## Status: v1, playable on your own computer

What v1 includes (the full list is in [`docs/spec/01-product.md`](docs/spec/01-product.md)):

- a setup wizard for a parent, with a passphrase, a PIN and the children;
- a character creator, a placement adventure that finds where each child is, the island with its residents, building and festivals;
- 13 workshop games and the Practice Pier, covering kindergarten to grade 3;
- every prompt spoken aloud, sound effects and music;
- a parent area with each child's skills, time limits, AI settings, gifts and backups;
- tablets that join the family with a code and keep in step with the computer.

What v1 does not include:

- a hosted service or an app store listing: you run it yourself;
- offline play on a tablet over your home network (see [Play on a tablet](#play-on-a-tablet-at-home));
- grades 4 and up (a small set of grade-4 stretch skills exists; the grade-4 curriculum is not covered);
- a cloud deployment run for you ([`docs/DEPLOY.md`](docs/DEPLOY.md) is a recipe for putting the game on Cloudflare yourself, and the game has been deployed with it).

## Quick start

You need `git`, Node 24 (the version in `.nvmrc`; [nvm](https://github.com/nvm-sh/nvm) installs it with `nvm install 24`) and pnpm 10. Turn pnpm on once with `corepack enable`, which picks the version this repository pins.

```sh
git clone https://github.com/Misko-Projects/math-app-v1.git
cd math-app-v1
pnpm i
pnpm secrets:link   # optional: copies API keys from ~/.config/math-app-v1/secrets.env; fine if the file is missing
pnpm dev
```

Wait until the terminal shows `Local:   http://localhost:5173/`, then open that address. The welcome screen asks a grown-up to set up the island: a family name, a passphrase, a PIN, then each child. After that, tap to start, pick a child and play.

The first `pnpm dev` also prints a few messages that look like problems but are expected:

- wrangler asking whether to apply a migration, and answering yes by itself;
- `Scheduled Workers are not automatically triggered during local development`;
- `Network: use --host to expose` (that is what `pnpm dev:lan` is for).

Press `Ctrl+C` in the terminal to stop the game.

## With and without API keys

Everything works with no keys at all, including every spoken prompt: the narration clips are already in the repository.

Keys add three optional AI features, each off until a parent turns it on:

| Key in `~/.config/math-app-v1/secrets.env` | Adds |
|---|---|
| `OPENAI_API_KEY=...` | AI hints after a wrong answer, and an AI wording of the weekly summary |
| `ANTHROPIC_API_KEY=...` | "Make a look from a photo" for a child's character |

Without a key, the game uses its own hints, its own weekly summary and the character creator by hand. After you change the secrets file, run `pnpm secrets:link` again and restart `pnpm dev`. What each feature sends, and to whom, is in [`docs/PRIVACY.md`](docs/PRIVACY.md).

## Play on a tablet at home

The tablet and the computer must be on the same home network.

Set up the island first with `pnpm dev` (above): `pnpm preview:lan` refuses to start until a family exists.

1. On the computer, stop `pnpm dev` and run `pnpm preview:lan`. It builds the game, then serves it to the home network, the way a deployment would. It keeps the same island as `pnpm dev`.
2. On the computer, open `http://localhost:8787`. It is a new address for the browser, so join it once: **Join with a code**, then **Use the parent passphrase instead**, type the passphrase and a name for the computer, then **Join**.
3. On the tablet, open `http://<computer-address>:8787`, where `<computer-address>` is the computer's address on your network (the network settings of the computer show it), and choose **Join with a code**.
4. On the computer, open the parent area, go to **Family and this device** and tap **Pair a new device** to get a code, then type it on the tablet with a name for it and tap **Join**.

Anyone on your home network can open that address while the game runs; the parent area stays behind the passphrase and PIN. It is plain HTTP, so the passphrase and the family's data cross the network unencrypted: use it only on a home network you trust, never on shared or public Wi-Fi. `pnpm dev:lan` (port 5173) also reaches tablets: it is the development server, for changing the game. `pnpm dev:https` does the same over `https://` with a certificate made on your computer; the tablet warns about it the first time.

Over the home network the tablet plays while the computer is running, and nothing is kept for offline play: no offline play and no installed app over plain HTTP. That needs HTTPS with a certificate the tablet trusts (a certificate authority installed on the tablet, or a real domain, [`docs/DEPLOY.md`](docs/DEPLOY.md)), and this guide does not set that up. You can add the page to the tablet's home screen from the browser menu, but it still needs the computer. More in [`docs/SELF-HOSTING.md`](docs/SELF-HOSTING.md).

## Your family's data and backups

The family's data lives on the computer, in `apps/api/.wrangler/state/v3/d1/`, and each device keeps its own copy in its browser. To back up, open the parent area, go to **Family and this device** and choose **Save a backup file**. [`docs/SELF-HOSTING.md`](docs/SELF-HOSTING.md) explains backups, restoring and updating without losing anything.

## Troubleshooting

**`Error: Port 5173 is already in use` (or 8787).** Another program, often an earlier `pnpm dev` in another terminal, is using the port. Stop it (`Ctrl+C` in that terminal) and start again. The ports cannot be changed yet.

**The page does not load right after `pnpm dev`.** The first start builds the game's content. Wait for the `Local:` line, then reload.

**The parent area says "No children on this island yet."** On a device you just paired, this usually means the family's children haven't arrived yet: they come with the first sync, so a failed or slow sync shows an empty family for a while. Tap **Sync now** in the parent area, and check that the device is on the same network as the island server (and that the server is running). Nothing is lost while you wait; the children's profiles stay on the server.

## More documents

- [`docs/SELF-HOSTING.md`](docs/SELF-HOSTING.md): running it at home for real use, backups, updates
- [`docs/PLAYTEST.md`](docs/PLAYTEST.md): a three-day playtest for each child, and the checks only a parent can do
- [`docs/PRIVACY.md`](docs/PRIVACY.md): what is stored, what the AI features send, and how to delete it
- [`docs/DEPLOY.md`](docs/DEPLOY.md): the recipe for Cloudflare that the game has been deployed with
- [`LICENSES-ASSETS.md`](LICENSES-ASSETS.md): fonts, sounds, art and libraries, with their licences
- [`AGENTS.md`](AGENTS.md): commands and rules for contributors; [`docs/spec/`](docs/spec/README.md) is the full specification

## License

MIT for the code (`LICENSE`). Third-party assets and their licences are listed in [`LICENSES-ASSETS.md`](LICENSES-ASSETS.md).
