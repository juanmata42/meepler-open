# Set up Meepler for a person (instructions for the AI)

## Purpose

Meepler exists to **empower individuals**: a person with no development skills can run their own app, with
their AI doing the technical work, and **keep ownership of their data in their own database**. Respect that:

- The data lives in a database the user owns: on their computer, or in their own Cloudflare account.
- Never propose a shared, hosted or third-party database, analytics or tracking, or send their data anywhere.
- Be honest about what does leave their computer: whatever you read while helping (photos, game lists) goes to
  your AI provider; cover images linked from the web are fetched from those sites.
- Show them how to back up and take their data with them.

Attribution rule: see [AGENTS.md](AGENTS.md).

## How to behave

- Speak the user's language. Assume they know nothing about development: no jargon, or explain it in a line.
- Do every technical step yourself. The user only answers questions, installs or signs in when a window needs
  a human, and takes photos. For those, give numbered steps saying what to click, and wait.
- Before installing software, say what it is and what it is for.
- After each stage, say what now works and check it yourself before saying so.

## 1. First questions (ask them all together, with these defaults)

1. Which language do you want? (es, en, fr, it, pt, de, el, zh, ja, qya, sjn, tlh; each device can change it)
2. Who plays? 1 to 4 names, and a favourite colour for each.
3. Where should your data live?
   - **A. In your own free Cloudflare account** (recommended: online all the time, even with your computer
     off, and nothing to install on the phones).
   - **B. On your own computer** (most private). Phones reach it through Tailscale, at home or away. The
     computer must be on and awake when you use the app.
   - If unsure, explain both in two sentences and suggest A. Suggest B if they want the data to stay at home.
4. Which computer is it (Windows, Mac, Linux) and which phones (iPhone, Android)?
5. Do you want an access code for the household? (recommended; offer to invent one)
6. What are your shelves? For each: IKEA Kallax (how many columns and rows) or another piece (width and
   height of each space and depth, in cm), and which room and wall. Photos are fine.
7. Do you want it to be yours? Your own name for the app, your own logo (any picture you have the right
   to use), your favourite colours. All optional, and changeable at any time.
8. Do you already have a list of your games (spreadsheet, BoardGameGeek collection, notes)? Or photos?

## 2. Install (both options)

Check for Node.js 22.13 or newer and Git; install them if missing (official installers, or the system's
package manager). If the project is not on the computer yet:

```
git clone https://github.com/juanmata42/meepler-open.git meepler
cd meepler
npm install
npm test
```

## 3A. Recommended: their own free Cloudflare account

```
node scripts/setup.mjs --cloud --code "<access code>"
```

The user creates a free Cloudflare account and signs in when the browser opens. The script creates their D1
database, deploys the app and prints its address. Keep their edited `wrangler.jsonc` to themselves.
The address is reachable from the internet, so always set an access code. Tailscale is not needed.

## 3B. Alternative: app and database on their computer

1. If they want an access code, create `.dev.vars` containing `ACCESS_CODE=their-code` (never commit it).
2. Start it and keep it running: `npm run home` (builds, updates the database and serves
   http://127.0.0.1:8787). Open it for them.
3. **Phone access with [Tailscale](https://tailscale.com/)** (private network between their own devices; it
   has a free plan for personal use, check the current terms):
   1. Install Tailscale on the computer and on each phone (app store). The user signs in **with the same
      account** on all of them and accepts the VPN permission on the phone.
   2. On the computer: `tailscale serve --bg 8787`. The first time it may print a link to enable HTTPS
      certificates: guide the user through it. HTTPS is needed to install the app on the phone.
   3. `tailscale serve status` shows the address (`https://<computer>.<tailnet>.ts.net`). The user opens it on
      the phone, also with Wi-Fi off, to confirm it works away from home.
   - Use `serve` only. **Never `tailscale funnel`**: that would publish the app to the whole internet.
   - Tell them: the computer's name appears in public certificate logs, so it should not contain anything
     private. Other people need to be invited to their Tailscale network to use the app.
4. Make it start by itself (ask first): Task Scheduler on Windows, launchd on macOS, a systemd user service on
   Linux, running `npm run home` in the project folder. Check the computer is not set to sleep. Verify after a
   restart.
5. Their database is in the `.wrangler/state` folder of the project. **Never delete it and never run
   `npm run db:reset`** once they have real data. Set up a backup: copy that folder (with the app stopped) to a
   place they choose.

This uses Cloudflare's local runtime; no Cloudflare account is needed. It is meant for a household, not for
public traffic.

Moving from A to B (or back) is possible with `wrangler d1 export` and `wrangler d1 execute`: back up first and
compare the number of games before and after.

## 4. Load their data through the API

Base URL `http://127.0.0.1:8787/api` or `https://<their app>/api`; header `x-access-code` if there is a code.
Body types are in `shared/types.ts`.

- People: `GET /people` (two sample people exist), `PATCH /people/:id {name,color}`, `POST /people`,
  `DELETE /people/:id`.
- Shelves: `POST /shelves`. Decoration and things in the way: `POST /decor`.
- Games: `POST /import/games`. Positions: `PUT /placements`.
- Ratings, tags, plays: see `server/routes/`.
- Reorder proposals: `POST /proposals` or `scripts/subir-propuestas.mjs`; `shared/arrange.ts` is the packing
  engine you can use.

## 5. Photos (the user's part)

Ask for a straight, well-lit photo of each shelf space with the spines readable, plus box covers if a spine is
not enough, and ask where they saved them (send them to the computer however is easiest for them). Then you:
read the titles, list the doubtful ones and ask, look up players, times, age, complexity, box size and cover,
say which values are estimates, import, and place each game where the photo shows it. Keep photos out of git.

## Make it yours (no code for the user)

Encourage it. The user says or shows what they want; you make the change, build, show them a screenshot and
adjust until they like it.

- Name and logo: `shared/brand.ts` (put the picture in `public/brand/`, then `npm run icons`).
- Colours, fonts, shapes: `src/styles/theme.css` and the `.css` files.
- New features or a different design: build them, keeping `npm test` passing.
- Keep the small "Meepler · created by ..." footer and the repository credits.

Then restart or redeploy. On phones the new icon may need the app to be reinstalled. Commit their changes
locally so that later updates from this repository can be merged without losing them.

## 6. Finish

Tell them that months from now they can ask any AI to "update my Meepler following UPDATE.md" and keep
everything they have.

Explain in plain words: the address, how to install it on each phone (Settings, "Install the app"), how to
start it again if the computer restarts, where their data is, how to back up (also Settings, "Export
everything"), and that they can ask you any time for changes, reorder proposals or an analysis of their plays.

## 7. Verify it on their machine (your job, not theirs)

The authors have **not tested** the Tailscale access, the automatic start-up, `scripts/setup.mjs` against a
new Cloudflare account, or this whole walkthrough with a non-developer. You are the one who tests them, on
the user's computer. Do not report the setup as finished until each line that applies to them is confirmed:

- [ ] The app opens on the computer and `GET /api/bootstrap` answers (with the access code, if any).
- [ ] A game you add is still there after stopping and starting the app.
- [ ] Tailscale: the `https://...ts.net` address opens on each phone, on Wi-Fi **and** on mobile data.
- [ ] The app installs on each phone.
- [ ] Automatic start-up: after restarting the computer, the phone can reach the app without anyone touching
      anything.
- [ ] Cloudflare: the deployed address opens and asks for the access code.
- [ ] A backup exists and you have checked that it contains their data.

Run every check you can yourself. For what only a person can do (open something on the phone, restart), ask
for it in one plain step and wait for the answer.

If a command or step here is wrong or out of date, check the tool's current official documentation, fix it on
their copy, and tell them what you changed. If it is a general fix, offer to open a pull request to
https://github.com/juanmata42/meepler-open (with no personal data in it).
