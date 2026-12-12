# Running Number Island at home

This page is for a parent who wants the game running at home for everyday play, after trying the
[quick start in the README](../README.md#quick-start). Every command runs in a terminal, in the
`math-app-v1` folder you cloned.

## A computer that stays on

The family's island lives on one computer: a desktop, a laptop that stays plugged in, or a small
home server. Tablets play from it over the home network, so it must be on and running the game
while the children play. It needs Node 24, pnpm 10 and git, as in the quick start.

Each device keeps its own copy of the family's play and sends it to the computer when it can reach
it (every minute while open, and after each request in the game).

## Ways to run it

| Command | Who can play | What it is |
|---|---|---|
| `pnpm preview:lan` | this computer and tablets on the home network, at `http://<computer-address>:8787` | the built game, as it would be deployed, open to the home network |
| `pnpm preview:full` | this computer only, at `http://localhost:8787` | the same built game, for this computer only |
| `pnpm dev:lan` | this computer and tablets on the home network, at `http://<computer-address>:5173` | the development server, open to the home network |
| `pnpm dev:https` | the same, at `https://<computer-address>:5173` | the same, with a certificate made on this computer |

`<computer-address>` is the computer's address on the home network; its network settings show it.

**For everyday play on tablets, use `pnpm preview:lan`.** It builds the game first, then serves
the finished game and its server from one address, the way a deployment would, so what the
children play is exactly what was built. Run it again after an update, so it builds the new
version. `pnpm dev:lan` also reaches tablets; it is the development server, which rebuilds the
game as its files change.

Set up the island first, on the computer: run `pnpm dev`, open `http://localhost:5173` and make
the family. `pnpm preview:lan` refuses to start until a family exists, so that nobody else on the
network can be first to set it up.

Anyone on the home network can open the game's address while it runs. The parent area stays behind
the parent passphrase and PIN, and a tablet joins the family only with a code from the parent area.
`pnpm preview:lan` and `pnpm dev:lan` are plain HTTP: the parent passphrase, the sign-in cookie,
each device's key and the children's play cross the network unencrypted, and another device on
the same network could read them. Use them only on a home network you trust, never on shared or
public Wi-Fi.
Under `pnpm preview:lan` the limits on wrong tries (5 passphrase tries, 10 pairing tries, each per
15 minutes) count every device on the network together, because the server cannot tell their
addresses apart reliably: after 5 wrong passphrases anywhere at home, signing in waits 15 minutes.
So a child pressing at the parent sign-in on one tablet can block the parent's sign-in from the
computer or another device for a while. Each limit (sign-in 5, pairing 10, first setup 10) is a
window of 15 minutes that starts at the first counted try, so a block ends at most 15 minutes after
that try; the refusal tells the browser how many seconds are left. The counts are kept in the
game's local database, not in the server's memory, so restarting `pnpm preview:lan` does not
clear them: wait until the window ends. A correct passphrase clears the sign-in count, but it
cannot be entered while the block lasts.

What this means on a tablet:

- The tablet plays while the computer is running the game. If the computer is off, the game does
  not open on the tablet.
- Over plain HTTP nothing is kept on the tablet for offline play, and there is no app install:
  the browser does not start the game's service worker on an `http://` address from another
  device. `pnpm preview:lan` and `pnpm dev:lan` are plain HTTP, and the certificate of
  `pnpm dev:https` is one the tablet does not trust.
- What would change that is HTTPS with a certificate the tablet trusts: a certificate from a
  certificate authority installed on the tablet, or the game on a real domain
  ([`DEPLOY.md`](DEPLOY.md)). Getting a tablet to trust a certificate made at home is the missing
  step, and this guide does not cover it. What was checked: served over HTTPS with a certificate
  the device trusts, the built game registers its service worker and reloads offline (seen in
  desktop Chromium with the certificate pinned by a flag). The preview server turns on HTTPS with
  three wrangler flags, `--local-protocol https --https-key-path <key file> --https-cert-path
  <certificate file>`, added to the `wrangler dev` command that `pnpm preview:lan` runs (in
  `apps/api/package.json`).
- You can still add the page to the home screen from the browser's menu, as a shortcut. It opens
  the same page and still needs the computer.
- With `pnpm dev:https`, the tablet's browser warns that the connection is not private the first
  time. That is the certificate made on this computer; continue only on your own network.

On the computer itself, `pnpm preview:full` keeps the game for offline play in that browser after
the first visit.

Stop any of them with `Ctrl+C`. Only one can run at a time, because they share the ports 5173 and
8787. All of them use the same database (below), so switching from one to another keeps the island.

## Tablets joining the family

1. Start the game with `pnpm preview:lan` on the computer.
2. On the tablet, open `http://<computer-address>:8787` (`:5173` with `pnpm dev:lan`) and choose
   **Join with a code**.
3. On a device that is already set up, open the parent area: press and hold the grown-ups' lock
   for 2 seconds, then type the parent PIN. Go to **Family and this device** and tap
   **Pair a new device**. It shows a 6-digit code that works for 10 minutes, once.
4. Type the code and a name for the tablet, then **Join**.

If the family was set up with `pnpm dev`, the computer's browser at `http://localhost:8787` is a
new address with its own storage, so it is not set up there yet. Join it first: open
`http://localhost:8787`, choose **Join with a code**, then **Use the parent passphrase instead**,
type the passphrase and a name for the computer, and tap **Join**. The family's children and play
arrive with its first sync; then make the tablet's code there (step 3).

The children arrive on the tablet with its first sync. If the parent area there says
"No children on this island yet", tap **Sync now**. The same page lists the family's devices and
can remove one.

On an Amazon Kids profile that limits websites, the game's address must be on the profile's list
of allowed sites. Nobody has checked this on a real Kids profile yet: it is on the owner checklist
in [`PLAYTEST.md`](PLAYTEST.md).

## Where the data is

| What | Where |
|---|---|
| The family, devices, every child's play, settings, AI usage | on the computer, in `apps/api/.wrangler/state/v3/d1/` (one database for `pnpm dev`, `pnpm dev:lan`, `pnpm dev:https`, `pnpm preview:full` and `pnpm preview:lan`) |
| Each device's own copy | in that device's browser storage for the game's address |
| API keys | `~/.config/math-app-v1/secrets.env`, copied to `apps/api/.dev.vars` by `pnpm secrets:link` |

`apps/api/.wrangler/` and `apps/api/.dev.vars` are ignored by git: git commands that update the
code leave them alone. Two commands delete the database on purpose: `pnpm db:reset`, and
`git clean -fdx` (which deletes every file git ignores). Do not run them on your family's copy.

## Backups

There are two kinds, and both are worth having.

**A backup file from the parent area.** Open the parent area, go to **Family and this device** and
choose **Save a backup file**. It saves one JSON file with the family's children, settings and
every answer they have given, as this device holds them. Keep it somewhere private: it holds the
children's names.

**A copy of the computer's database.** Stop the game first (`Ctrl+C`), then:

```sh
mkdir -p ../island-backups
cp -R apps/api/.wrangler/state/v3/d1 "../island-backups/d1-$(date +%Y-%m-%d-%H%M%S)"
```

This copies the whole database folder into `island-backups`, next to the `math-app-v1` folder,
under the date and time.

## Restoring

**From a backup file.** In the parent area, **Family and this device**, choose
**Restore from a backup file**. A restore adds what is missing, and for each child's settings and
the family's the newer copy is kept. It deletes nothing on the device, with one exception: a child
the file records as removed from the family is removed from the device too, with all their play.
It cannot be undone. The restored play is sent to the computer at the next sync, and other devices
get it from there. On a computer set up afresh, finish the setup wizard first, then restore: the
file's children and play join the new family.

**From a copy of the database.** Use this only when the computer's database is lost or broken,
and prefer the backup file otherwise: rolling back has limits (below). Stop the game, then run
these lines, with the name of the copy you want in the first one (`ls ../island-backups` lists
them):

```sh
B=../island-backups/d1-2026-12-01-203000
D=apps/api/.wrangler/state/v3
rm -rf "$D/d1.restoring" && mkdir -p "$D" && cp -R "$B" "$D/d1.restoring" \
  && { [ ! -e "$D/d1" ] || mv "$D/d1" "../island-backups/d1-before-restore-$(date +%Y-%m-%d-%H%M%S)"; } \
  && mv "$D/d1.restoring" "$D/d1"
```

The copy is made first. Only when it has worked is the current database, if there is one, moved
aside into `island-backups` as `d1-before-restore-...`; nothing is deleted. A wrong name or a full
disk stops it before the current database is touched. It also works when the database folder is
already gone, and it can simply be run again.

What a rollback brings back, and what it loses:

- **Removed devices and children come back.** A device removed after the copy was made can sync
  again, and a child removed after it reappears with their play. So start the game first with
  `pnpm dev`, which tablets cannot reach, and remove those devices again in the parent area
  (**Family and this device**) before you start `pnpm preview:lan`. The parent area cannot remove a
  child yet. If you removed a child after the copy was made (only possible through
  `DELETE /api/children/:id` today), keep the game on `pnpm dev` and remove the child again the
  same way before you start `pnpm preview:lan`.
- **Play already sent after the copy was made is lost on the computer.** Devices still show it but
  do not send it again; play they had not sent yet still arrives at their next sync. To bring the
  rest back, save a backup file on each device **before** you restore the copy. Afterwards,
  restore each file in a browser that has never held this family (another browser profile, or a
  device whose site data was cleared), after joining it to the family with a code: only play that
  browser does not hold yet is sent to the computer.

## Updating to a newer version

Stop the game, make a copy of the database (above), then:

```sh
git pull
pnpm i
pnpm content:build
pnpm preview:lan
```

`pnpm content:build` rebuilds the game's problems and narration lists from the new version; the
game rebuilds them by itself only when they are missing. `pnpm dev`, `pnpm dev:lan`,
`pnpm dev:https`, `pnpm preview:full` and `pnpm preview:lan` apply any new database changes by themselves before they
start, and keep the family's data.

## When a tablet shows an older version

Over `pnpm preview:lan` or `pnpm dev:lan` the tablet loads the game from the computer each time,
so reloading the page shows the new version. If it does not, close the game's tab and open the address again.

On the computer with `pnpm preview:full`, the browser keeps the game. A new version waits until
every window of the game is closed, and starts the next time it is opened: the children never see
an update in the middle of play.

A device whose game is older than the computer's keeps working and syncing. If a backup file comes
from a newer version, the restore says so: update the game on that device first.

## The secrets file

The keys live in one file outside the repository: `~/.config/math-app-v1/secrets.env`. Make it
readable only by you:

```sh
mkdir -p ~/.config/math-app-v1
touch ~/.config/math-app-v1/secrets.env
chmod 600 ~/.config/math-app-v1/secrets.env
```

Then add the keys you have, one per line, in a text editor:

```sh
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
```

Run `pnpm secrets:link`, then restart the game. It copies only those two keys to
`apps/api/.dev.vars` and prints their names, never their values. To use a file somewhere else,
set `MATH_APP_SECRETS` to its path when you run it. To stop using a key, delete its line and run
`pnpm secrets:link` again. With no keys left, or with the secrets file deleted, it removes the
`apps/api/.dev.vars` it wrote earlier and says so. It knows its own file by the first line it
writes there (`# Generated by` and the command's name); a `.dev.vars` you wrote yourself, without
that line, is left alone.

Use API keys from a billed account. The game spends at most 10 US dollars a month on AI by default
(`AI_MONTHLY_BUDGET_USD` in `apps/api/wrangler.jsonc`). What each feature sends is in
[`PRIVACY.md`](PRIVACY.md).
