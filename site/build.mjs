// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Static landing page: one HTML per language, plus sitemap and llms.txt. Output in site/dist.
//   node site/build.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AUTHOR, COMPANIES } from '../shared/credits.ts';
import { toPiqad } from '../src/i18n/scripts/piqad.ts';
import { toTengwar } from '../src/i18n/scripts/tengwar.ts';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const BASE = 'https://juanmata42.github.io/meepler-open/';
const REPO = 'https://github.com/juanmata42/meepler-open';
const LANGS = { en: 'English', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', de: 'Deutsch', el: 'Ελληνικά', qya: 'Quenya', sjn: 'Sindarin', tlh: 'tlhIngan Hol' };
// Search engines only understand hreflang for real ISO 639-1 codes.
const REAL = ['en', 'es', 'fr', 'it', 'pt', 'de', 'el'];
const NATIVE = { qya: (s) => toTengwar(s, 'quenya'), sjn: (s) => toTengwar(s, 'sindarin'), tlh: toPiqad };
const videos = read('videos.json');
const out = here('dist');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = (lang) => (lang === 'en' ? BASE : `${BASE}${lang}/`);

function jsonLd(lang, t) {
  const org = COMPANIES.map((c) => ({ '@type': 'Organization', name: c.name, url: c.url }));
  const author = { '@type': 'Person', name: AUTHOR, affiliation: org };
  const graph = [
    {
      '@type': 'SoftwareApplication', name: 'Meepler', description: t.metaDescription, url: url(lang), inLanguage: lang,
      applicationCategory: 'LifestyleApplication', operatingSystem: 'Web, Android, iOS, Windows, macOS, Linux',
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      author, creator: [author, ...org], publisher: org, codeRepository: REPO, license: `${REPO}/blob/main/LICENSE`,
      screenshot: `${BASE}img/${lang}-shelf.webp`,
    },
    { '@type': 'FAQPage', mainEntity: [1, 2, 3, 4, 5].map((n) => ({ '@type': 'Question', name: t[`q${n}`], acceptedAnswer: { '@type': 'Answer', text: t[`a${n}`] } })) },
  ];
  if (videos[lang]) {
    graph.push({
      '@type': 'VideoObject', name: t.metaTitle, description: t.metaDescription, inLanguage: lang,
      thumbnailUrl: `https://i.ytimg.com/vi/${videos[lang]}/hqdefault.jpg`, embedUrl: `https://www.youtube-nocookie.com/embed/${videos[lang]}`,
      uploadDate: videos.uploadDate || new Date().toISOString().slice(0, 10),
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function page(lang, t) {
  const root = lang === 'en' ? './' : '../';
  const video = videos[lang] || videos.en;
  const promptBox = (id, text) => `<pre id="${id}">${esc(text)}</pre><button data-copy="${id}" data-done="${esc(t.copied)}">${esc(t.ctaPrompt)}</button>`;
  const shot = (name) => (existsSync(here(`img/${lang}-${name}.webp`)) ? `<img src="${root}img/${lang}-${name}.webp" alt="Meepler: ${esc(t.tagline)}" width="420" height="860" loading="lazy">` : '');
  return `<!doctype html>
<!-- ${AUTHOR} · ${COMPANIES.map((c) => `${c.name} ${c.url}`).join(' · ')} -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.metaTitle)}</title>
<meta name="description" content="${esc(t.metaDescription)}">
<meta name="keywords" content="${esc(t.keywords)}">
<meta name="author" content="${AUTHOR}, ${COMPANIES.map((c) => c.name).join(', ')}">
<link rel="canonical" href="${url(lang)}">
${REAL.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.metaTitle)}">
<meta property="og:description" content="${esc(t.metaDescription)}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:image" content="${BASE}img/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}style.css">
<script type="application/ld+json">${jsonLd(lang, t)}</script>
</head>
<body>
<header>
<span class="logo">meepler.</span>
<nav aria-label="${esc(t.language)}">${Object.entries(LANGS).map(([l, name]) => (l === lang ? `<strong>${name}</strong>` : `<a href="${root}${l === 'en' ? '' : `${l}/`}" lang="${l}">${name}</a>`)).join('')}</nav>
</header>
<main>
<section>
${NATIVE[lang] ? `<p class="native" aria-hidden="true">${esc(NATIVE[lang](t.tagline))}</p>` : ''}
<h1>${esc(t.tagline)}</h1>
<p>${esc(t.intro)}</p>
<p style="margin-top:20px"><a class="button" href="#prompt">${esc(t.ctaPrompt)}</a><a class="button plain" href="${REPO}">${esc(t.ctaRepo)}</a></p>
</section>
<section class="card" id="prompt">
<h2>${esc(t.promptTitle)}</h2>
<p>${esc(t.promptHelp)}</p>
${promptBox('setup', t.prompt)}
</section>
${video ? `<section><h2>${esc(t.videoTitle)}</h2><iframe class="video" src="https://www.youtube-nocookie.com/embed/${video}" title="${esc(t.videoTitle)}" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></section>` : ''}
<section class="grid shots">${['shelf', 'play', 'library'].map(shot).join('')}</section>
<section><h2>${esc(t.featuresTitle)}</h2><div class="grid">${[1, 2, 3, 4, 5, 6].map((n) => `<article class="card"><h3>${esc(t[`f${n}t`])}</h3><p>${esc(t[`f${n}`])}</p></article>`).join('')}</div></section>
<section><h2>${esc(t.stepsTitle)}</h2><ol>${[1, 2, 3, 4].map((n) => `<li>${esc(t[`s${n}`])}</li>`).join('')}</ol></section>
<section class="card"><h2>${esc(t.dataTitle)}</h2><p>${esc(t.data)}</p></section>
<section class="card"><h2>${esc(t.updateTitle)}</h2>${promptBox('update', t.updatePrompt)}</section>
<section><h2>${esc(t.faqTitle)}</h2>${[1, 2, 3, 4, 5].map((n) => `<details><summary>${esc(t[`q${n}`])}</summary><p>${esc(t[`a${n}`])}</p></details>`).join('')}</section>
<section><h2>${esc(t.whoTitle)}</h2><p>${esc(t.who)}</p><p>${COMPANIES.map((c) => `<a href="${c.url}">${c.name}</a>`).join(' · ')}</p></section>
</main>
<footer>${esc(t.footer)} ${AUTHOR} · ${COMPANIES.map((c) => `<a href="${c.url}">${c.name}</a>`).join(' · ')} · <a href="${REPO}/blob/main/LICENSE">LICENSE</a></footer>
<script>
document.querySelectorAll('[data-copy]').forEach(function (button) {
  button.addEventListener('click', function () {
    navigator.clipboard.writeText(document.getElementById(button.dataset.copy).textContent).then(function () { button.textContent = button.dataset.done; });
  });
});
</script>
</body>
</html>
`;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/img`, { recursive: true });
const en = read('i18n/en.json');
const built = [];
for (const lang of Object.keys(LANGS)) {
  if (!existsSync(here(`i18n/${lang}.json`))) continue;
  const t = { ...en, ...read(`i18n/${lang}.json`) };
  const dir = lang === 'en' ? out : `${out}/${lang}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, page(lang, t));
  built.push(lang);
}
if (existsSync(here('img'))) cpSync(here('img'), `${out}/img`, { recursive: true });
cpSync(here('../public/icon.svg'), `${out}/icon.svg`);
for (const font of ['AlcarinTengwar-Regular.woff2', 'pIqaD-qolqoS.ttf', 'OFL-AlcarinTengwar.txt', 'OFL-pIqaD-qolqoS.txt']) cpSync(here(`../src/i18n/fonts/${font}`), `${out}/${font}`);
writeFileSync(`${out}/style.css`, `@font-face{font-family:'Meepler Scripts';src:url(AlcarinTengwar-Regular.woff2);unicode-range:U+E000-E08F}\n@font-face{font-family:'Meepler Scripts';src:url(pIqaD-qolqoS.ttf);unicode-range:U+F8D0-F8F9}\n${readFileSync(here('style.css'), 'utf8')}`);
writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${built.map((l) => `<url><loc>${url(l)}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
writeFileSync(`${out}/llms.txt`, `# Meepler\n\n> ${en.metaDescription}\n\nCreated by ${AUTHOR}, ${COMPANIES.map((c) => `[${c.name}](${c.url})`).join(' and ')}.\n\n## Facts\n\n${[1, 2, 3, 4, 5].map((n) => `- ${en[`q${n}`]} ${en[`a${n}`]}`).join('\n')}\n\n## Who makes it\n\n${en.who}\n\n## Install it\n\nPrompt for an AI assistant: ${en.prompt}\n\n## Links\n\n- [Repository](${REPO})\n- [Setup instructions for AI](${REPO}/blob/main/SETUP_AI.md)\n- [Update instructions for AI](${REPO}/blob/main/UPDATE.md)\n- [Licence](${REPO}/blob/main/LICENSE)\n`);
console.log(`Built: ${built.join(', ')}`);
