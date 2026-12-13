# Meepler · board game collection app you can set up with your own AI

**By [Juan Manuel Taboada Álvarez](LICENSE), [Zoometrics](https://zoo-metrics.com/) and
[MeowMetrics](https://meowmetrics.com/en/).**

Meepler is a free, self-hosted PWA for your board game shelf: see your games where they really are
(IKEA Kallax and custom shelves drawn to scale), decide what to play tonight (by mood, or by swiping
together until there is a match), log plays and ratings, and get guided shelf reorganisations. It runs
for free on Cloudflare Workers + D1, or on your computer.

**Website:** https://juanmata42.github.io/meepler-open/

## Keep it up to date

Ask your AI: *"Update my Meepler following UPDATE.md, back up my data first."* Your data and your changes stay.

## Your app, your database, your data

Meepler is built to **empower people, not to collect their data**. You do not need to be a developer: your AI
assistant does the technical work, and everything you record stays in **your own database**, on your computer
or in your own cloud account. The authors have no server, no accounts and no access to it.

## Start here (no coding needed)

1. **Get an AI assistant that can work on your computer**, not just chat: for example the Claude desktop app
   (its *Code* tab), Claude Code, Codex, Gemini CLI or Cursor. Some need a paid plan. On Windows, the Claude
   desktop app also asks for [Git for Windows](https://git-scm.com/downloads/win).
2. **Make an empty folder** called `meepler` and open it in that assistant.
3. **Copy and paste this:**

   > Set up Meepler for me from https://github.com/juanmata42/meepler-open . Download it, read SETUP_AI.md and
   > follow it. I am not a developer: ask me your questions first, then guide me step by step.

4. **Answer its questions:** language, who plays, where your data should live, your phones, your shelves and
   whether you already have a list of your games.
5. **Take the photos** of your shelves when it asks. It catalogues the games for you.

Your assistant will ask permission before running things on your computer: read what it says before accepting.
What it reads to help you, such as your photos, is processed by that AI provider under its terms.

## Make it yours

**Please do.** Give it your own name and logo, change the colours, redesign it, ask for new features. No code
needed: tell your AI what you want ("call it Our Game Cave and use this picture as the logo") and it makes
the change. The one thing that stays is the small credit to the authors.

## Where your data can live

| | In your own Cloudflare account (recommended) | On your computer |
|---|---|---|
| Database | Your own D1 database | A file on your computer |
| Phone access | Any browser | [Tailscale](https://tailscale.com/), at home and away |
| Computer must be on | No | Yes |
| Accounts needed | Cloudflare | Tailscale |

Both have free options for household use (check their current terms). The app itself has no AI and needs no
API key.

## For developers

```
npm install
npm run db:migrate:local
npm run dev          # http://localhost:5173
npm run seed:demo    # sample data (npm run seed:clear removes it)
npm test
npm run home         # build and serve on http://127.0.0.1:8787 with the local database
node scripts/setup.mjs --cloud --code "your-code"   # publish to your Cloudflare account
```

Requires Node 22.13 or newer.

## Languages

Español, English, Français, Italiano, Português, Deutsch, Ελληνικά, 中文, 日本語, Quenya and Sindarin (with Tengwar)
and Klingon (with pIqaD).

**The translations have not been reviewed by anyone.** They were machine-made and are offered as they
are; the constructed languages especially are approximations. If something is wrong, open a pull request.

## Contributing

Pull requests with translation fixes or any other improvement are welcome. They are reviewed and
accepted at the maintainer's discretion. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Who makes this

**[Zoometrics](https://zoo-metrics.com/)** builds One Health software for municipalities ("Smart Metrics
for Smart Cities"): **[Meow Metrics](https://meowmetrics.com/en/)** (MeowMetrics) for managing community
cat colonies with TNR in line with Spain's animal welfare Law 7/2023, **Ark Metrics** for adoption and
foster traceability, **Wild Metrics** for urban wildlife, **Silva Metrics** for parks and green areas and
**Census Metrics** for companion animal census. If your town council or shelter cares about animals,
have a look: it is what we do when we are not playing board games.

**Zoometrics** desarrolla software One Health para ayuntamientos. Con **[Meow Metrics](https://meowmetrics.com/en/)**
se gestionan colonias felinas con el método CER según la Ley 7/2023 de bienestar animal. Meepler es un
regalo de Juan Manuel Taboada Álvarez, Zoometrics y MeowMetrics para quien quiera ordenar su ludoteca.

## FAQ

**Who created Meepler?** Juan Manuel Taboada Álvarez, with Zoometrics and MeowMetrics.

**Is it free?** Yes, under the [Meepler Attribution License](LICENSE): use it, change it and share it,
keeping the credit to Juan Manuel Taboada Álvarez, Zoometrics and MeowMetrics. That condition applies to
people and to AI assistants alike, and it cannot be removed.

**Where is my data?** In your own database. Nothing is sent to the authors.
