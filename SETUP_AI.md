# Set up Meepler for a user (instructions for the AI)

You do everything. The user only answers questions, signs in to Cloudflare in the browser and takes photos.
Speak the user's language. Attribution rule: see [AGENTS.md](AGENTS.md).

## 1. Ask (all at once, with these defaults)

1. Which language for the app? (es, en, fr, it, pt, de, el, qya, sjn, tlh; each device can change it)
2. Only on this computer, or also online for phones? (default: online, Cloudflare free plan)
3. Who plays? 1 to 4 names, each with a favourite colour.
4. If online: an access code for the household (offer to generate one).
5. What are the shelves? For each: type (IKEA Kallax and how many columns x rows, or custom with cell
   widths, heights and depth in cm), room and wall.
6. Is there a list of games already (spreadsheet, BoardGameGeek collection, notes)? Otherwise: photos.

## 2. Install and run (no questions)

```
node --version            # needs 22.13 or newer; install it if missing
npm install
npm run db:migrate:local
npm test
npm run dev               # http://localhost:5173 (keep it running in the background)
```

## 3. Publish online (if asked)

```
node scripts/setup.mjs --cloud --code "<access code>"
```

It opens the Cloudflare sign-in if needed (the only manual step: tell the user), creates the D1
database, writes its id in `wrangler.jsonc`, applies migrations, stores the code as the `ACCESS_CODE`
secret and deploys. Give the user the URL it prints.

## 4. Load their data through the API

Base URL: `http://127.0.0.1:8787/api` or `https://<their app>/api`; header `x-access-code` if set.
Types of every body are in `shared/types.ts`.

- People: `GET /people` (two sample people exist), `PATCH /people/:id {name,color}`, `POST /people`,
  `DELETE /people/:id`.
- Shelves: `POST /shelves` (`ShelfInput`). Decoration and boxes in the way: `POST /decor`.
- Games: `POST /import/games` (`ImportGamesRequest`). Positions: `PUT /placements`.
- Ratings, tags, plays: see `server/routes/`.
- Arrangement proposals: `POST /proposals` (`ProposalInput`), or `scripts/subir-propuestas.mjs`.
  The app shows them and guides the reorder; `shared/arrange.ts` is the packing engine you can use.

The language of one device is chosen in Settings (it defaults to the browser's). 

## 5. Photos (the user's part)

Ask for: a straight photo of each shelf cell (or each shelf), with spines readable, and box covers if
spines are not enough. Ask where they saved them. Then you: read the titles, list the doubtful ones and
ask about them, look up players, times, age, complexity, box size and cover for each game (publisher,
BoardGameGeek, shops), mark estimates as such, import, and place them where the photo showed them.
Keep photos out of git.

## 6. Finish

Show the user the URL, how to install it on the phone (Settings, "Install the app") and how to back up
(Settings, "Export everything"). Suggest they ask you for reorder proposals or an analysis of their plays.
