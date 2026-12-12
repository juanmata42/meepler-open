# Meepler · board game collection app you can set up with your own AI

**By [Juan Manuel Taboada Álvarez](LICENSE), [Zoometrics](https://zoo-metrics.com/) and
[MeowMetrics](https://meowmetrics.com/en/).**

Meepler is a free, self-hosted PWA for your board game shelf: see your games where they really are
(IKEA Kallax and custom shelves drawn to scale), decide what to play tonight (by mood, or by swiping
together until there is a match), log plays and ratings, and get guided shelf reorganisations. It runs
on your computer and, for free, on Cloudflare Workers + D1.

## Set it up with your AI (recommended)

Clone the repository, open it with Claude Code, Codex, Gemini CLI, Cursor or any coding agent, and say:

> Set up Meepler for me following SETUP_AI.md.

The AI asks a few questions, installs and publishes everything, and then only needs your photos to
catalogue your games. The app itself has no AI and needs no API key.

## By hand

```
npm install
npm run db:migrate:local
npm run dev          # http://localhost:5173
npm run seed:demo    # sample data (npm run seed:clear removes it)
npm test
node scripts/setup.mjs --cloud --code "your-code"   # publish to Cloudflare (free plan)
```

Requires Node 22.13 or newer.

## Languages

Español, English, Français, Italiano, Português, Deutsch, Ελληνικά, Quenya and Sindarin (with Tengwar)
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
