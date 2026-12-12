# Update a copy of Meepler (instructions for the AI)

The person may have installed Meepler long ago and changed things. **Their data and their customisations come
first.** Speak their language, and do the technical work yourself.

1. Ask where their app runs (their computer, or their Cloudflare account) and stop it if it is running.
2. Run `node scripts/update.mjs` (add `--cloud` for Cloudflare). If their copy is so old that it lacks the
   script, run `git remote add meepler https://github.com/juanmata42/meepler-open.git`, then
   `git fetch meepler` and `git show meepler/main:scripts/update.mjs > scripts/update.mjs`, and run it.
   It backs up the data, commits their changes, merges the new version, installs, tests, migrates and builds.
3. **On conflicts:** keep what they customised (name, logo, colours, their features) and bring in the new
   behaviour around it. If both cannot be kept, show them the two options in plain words and let them choose.
   Never discard their work with `git checkout --theirs`, `reset --hard` or by cloning over it.
4. If tests fail after merging, fix the integration; do not delete tests. If you cannot, go back
   (`git reset --keep <previous version>`) and tell them.
5. Start the app, check their games are all there, show them what is new.

Their data is never touched by git: it is in `.wrangler/state` (local) or in their D1 database, and backups
go to `local/backups/`. Also keep their `.dev.vars` and `wrangler.jsonc`.

## Rules that keep updates easy (follow them when customising)

- Name and logo go in `shared/brand.ts`, pictures in `public/brand/`.
- Their own database migrations are numbered from `9000_` so they never collide with new ones.
- Prefer new files over rewriting existing ones, and commit their changes.

## Copies without git (ZIP download)

Clone the current version into a new folder, copy `.wrangler/state`, `.dev.vars`, `wrangler.jsonc`,
`shared/brand.ts` and `public/brand/` from the old one, then compare the rest of the old folder with the
public history to find their own changes and reapply them. Keep the old folder until they confirm.
