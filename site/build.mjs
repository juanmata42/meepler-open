// Meepler · © Juan Manuel Taboada Álvarez · Zoometrics (zoo-metrics.com) · MeowMetrics (meowmetrics.com)
// Atribución obligatoria / attribution required: see LICENSE. Do not remove.
// Static landing page: one HTML per language, plus sitemap and llms.txt. Output in site/dist.
//   node site/build.mjs
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AUTHOR, COMPANIES } from '../shared/credits.ts';
import { toPiqad } from '../src/i18n/scripts/piqad.ts';
import { toTengwar } from '../src/i18n/scripts/tengwar.ts';
import { box, die, icon, kallax, meeple, spark } from './art.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const BASE = 'https://juanmata42.github.io/meepler-open/';
const REPO = 'https://github.com/juanmata42/meepler-open';
const LANGS = { en: 'English', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', de: 'Deutsch', el: 'Ελληνικά', zh: '中文', ja: '日本語', qya: 'Quenya', sjn: 'Sindarin', tlh: 'tlhIngan Hol' };
// Search engines only understand hreflang for real ISO 639-1 codes.
const REAL = ['en', 'es', 'fr', 'it', 'pt', 'de', 'el', 'zh', 'ja'];
const HREFLANG = { zh: 'zh-Hans' };
const NATIVE = { qya: (s) => toTengwar(s, 'quenya'), sjn: (s) => toTengwar(s, 'sindarin'), tlh: toPiqad };
const SCRIPT_NAME = { qya: 'Tengwar', sjn: 'Tengwar', tlh: 'pIqaD' };
// Proper names, URLs and file names stay in Latin letters inside the native-script text.
const KEEP = new RegExp(`https?://\\S+|[\\w-]+\\.(?:md|json|ts|html|txt)\\b|(?<!\\p{L})(?:${[
  AUTHOR, 'Juan Manuel', 'Meow Metrics', 'Ark Metrics', 'Wild Metrics', 'Silva Metrics', 'Census Metrics', 'One Health', 'Claude Code', 'Gemini CLI', 'API key', 'pull requests',
  ...COMPANIES.map((c) => c.name), 'Meepler', 'GitHub', 'IKEA', 'Kallax', 'Tailscale', 'Cloudflare', 'Claude', 'Codex', 'Cursor', 'TNR', 'JSON', 'Code', 'server', 'LICENSE', 'Quenya', 'Sindarin', 'Klingon', 'tlhIngan Hol',
].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gu');
/** Text in the page's own alphabet, with proper names kept readable. Returns HTML. */
function nativeHtml(lang, text) {
  let html = '', last = 0;
  for (const m of String(text).matchAll(KEEP)) {
    html += esc(NATIVE[lang](text.slice(last, m.index))) + `<span class="k">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return html + esc(NATIVE[lang](text.slice(last)));
}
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

const AVAILABLE = Object.keys(LANGS).filter((l) => existsSync(here(`i18n/${l}.json`)));
const href = (root, l) => `${root}${l === 'en' ? '' : `${l}/`}`;

function page(lang, t) {
  const root = lang === 'en' ? './' : '../';
  const video = videos[lang] || videos.en;
  const conlang = Boolean(NATIVE[lang]);
  // Player in the page's language; the Spanish page also asks for Spanish subtitles (shown if the video has them).
  const player = new URLSearchParams({ rel: '0', ...(!conlang && { hl: lang }), ...(lang === 'es' && { cc_load_policy: '1', cc_lang_pref: 'es' }) });
  // Visible text: on constructed-language pages, Latin (for search engines and screen readers) plus the native alphabet.
  const T = (text) => (conlang ? `<span class="l">${esc(text)}</span><span class="n" aria-hidden="true">${nativeHtml(lang, text)}</span>` : esc(text));
  const promptBox = (id, text) => `<div class="prompt-box"><pre id="${id}" lang="en" translate="no">${esc(text)}</pre><button type="button" class="btn btn-tomato copy" data-copy="${id}"><span class="idle">${T(t.ctaPrompt)}</span><span class="done" aria-live="polite">${T(t.copied)}</span></button></div>`;
  const shotLang = (name) => (existsSync(here(`img/${lang}-${name}.webp`)) ? lang : 'en');
  const phone = (name, i) => `<figure class="phone phone-${name}"><img src="${root}img/${shotLang(name)}-${name}.webp" alt="Meepler: ${esc(t[['f1t', 'f3t', 'f4t'][i]])}" width="420" height="860" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></figure>`;
  const langLink = (l) => {
    const script = NATIVE[l] ? `<span class="ls" aria-hidden="true">${esc(NATIVE[l](l === 'tlh' ? 'tlhIngan Hol' : LANGS[l].toLowerCase()))}</span>` : '';
    return `<li><a class="chip" href="${href(root, l)}" lang="${l}" hreflang="${HREFLANG[l] || l}"${l === lang ? ' aria-current="page"' : ''}><span class="ln">${LANGS[l]}</span>${script}</a></li>`;
  };
  const features = [['shelf', 'tomato'], ['camera', 'sun'], ['decide', 'mint'], ['log', 'grape'], ['move', 'lilac'], ['palette', 'tomato']];
  const credits = COMPANIES.map((c) => `<a href="${c.url}">${c.name}</a>`).join(' · ');
  return `<!doctype html>
<!-- ${AUTHOR} · ${COMPANIES.map((c) => `${c.name} ${c.url}`).join(' · ')} -->
<html lang="${lang}"${conlang ? ' data-script="native"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.metaTitle)}</title>
<meta name="description" content="${esc(t.metaDescription)}">
<meta name="keywords" content="${esc(t.keywords)}">
<meta name="author" content="${AUTHOR}, ${COMPANIES.map((c) => c.name).join(', ')}">
<meta name="theme-color" content="#efeeec">
<link rel="canonical" href="${url(lang)}">
${REAL.filter((l) => AVAILABLE.includes(l)).map((l) => `<link rel="alternate" hreflang="${HREFLANG[l] || l}" href="${url(l)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(t.metaTitle)}">
<meta property="og:description" content="${esc(t.metaDescription)}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:image" content="${BASE}img/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="preload" href="${root}fonts/bricolage-grotesque-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}style.css">
${conlang ? `<script>try{if(localStorage.getItem('meepler-script')==='latin')document.documentElement.dataset.script='latin'}catch(e){}</script>\n` : ''}<script type="application/ld+json">${jsonLd(lang, t)}</script>
</head>
<body>
<header class="top">
<div class="wrap top-row">
<a class="logo" href="${root}${lang === 'en' ? '' : `${lang}/`}" aria-label="Meepler">${meeple('#ff5a3c', 'logo-mark')}<span>meepler<b>.</b></span></a>
<div class="tools">
<details class="langs">
<summary class="chip" aria-label="${esc(t.language)}: ${LANGS[lang]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><span lang="${lang}">${LANGS[lang]}</span><span class="caret" aria-hidden="true"></span></summary>
<nav aria-label="${esc(t.language)}"><ul>${AVAILABLE.map(langLink).join('')}</ul></nav>
</details>
${conlang ? `<div class="script-switch" role="group" aria-label="Alphabet: ${SCRIPT_NAME[lang]} / Latin">
<button type="button" data-script-set="native" aria-pressed="true"><span class="sg" aria-hidden="true">${esc(NATIVE[lang](lang === 'tlh' ? 'pIqaD' : 'tengwar'))}</span><span class="sw">${SCRIPT_NAME[lang]}</span></button>
<button type="button" data-script-set="latin" aria-pressed="false"><span class="sg" aria-hidden="true">Abc</span><span class="sw">Latin</span></button>
</div>` : ''}
</div>
</div>
</header>
<main id="main">
<section class="hero">
<div class="wrap hero-grid">
<div class="hero-copy">
<h1>${T(t.tagline)}</h1>
<p class="lead">${T(t.intro)}</p>
<div class="cta-row"><a class="btn btn-sun btn-lg" href="#prompt">${T(t.ctaPrompt)} <span class="arrow" aria-hidden="true">↓</span></a><a class="btn btn-white btn-lg" href="${REPO}">${T(t.ctaRepo)}</a></div>
</div>
<div class="hero-art">
<div class="blob" aria-hidden="true"></div>
${spark('#ffc93c', 'deco d-spark1')}${die(5, '#ffffff', 'deco d-die1')}${die(3, '#2bd4a4', 'deco d-die2')}${box('#5b3bf0', 'deco d-box')}${meeple('#ff5a3c', 'deco d-meeple')}${spark('#c9beff', 'deco d-spark2')}
<div class="phones">${['shelf', 'play', 'library'].map(phone).join('')}</div>
</div>
</div>
</section>

<section class="band band-grape" id="prompt">
<div class="wrap prompt-grid">
<div class="prompt-copy">
${icon('update', 'icon icon-big icon-hide')}
<h2>${T(t.promptTitle)}</h2>
<p>${T(t.promptHelp)}</p>
</div>
<div class="card card-tilt">${promptBox('setup', t.prompt)}</div>
</div>
</section>
${video ? `\n<section class="wrap section"><h2 class="title">${T(t.videoTitle)}</h2><iframe class="video" src="https://www.youtube-nocookie.com/embed/${video}?${esc(String(player))}" referrerpolicy="strict-origin-when-cross-origin" title="${esc(t.videoTitle)}" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></section>\n` : ''}
<section class="wrap section">
<h2 class="title"><span class="title-mark">${die(4, '#ffc93c')}</span>${T(t.stepsTitle)}</h2>
<ol class="steps">${[1, 2, 3, 4].map((n) => `<li class="step step-${n}">${die(n, ['#ff5a3c', '#ffc93c', '#2bd4a4', '#c9beff'][n - 1], 'step-die')}<span class="step-num" aria-hidden="true">${n}</span><p>${T(t[`s${n}`])}</p></li>`).join('')}</ol>
</section>

<section class="band band-mint">
<div class="wrap">
<h2 class="title"><span class="title-mark">${meeple('#ffffff')}</span>${T(t.featuresTitle)}</h2>
<div class="features">${features.map(([ic, color], i) => `<article class="feature"><div class="feature-icon bg-${color}">${icon(ic)}</div><h3>${T(t[`f${i + 1}t`])}</h3><p>${T(t[`f${i + 1}`])}</p></article>`).join('')}</div>
</div>
</section>

<section class="wrap section duo">
<article class="card card-sun"><div class="card-head">${icon('home', 'icon icon-big')}<h2>${T(t.dataTitle)}</h2></div><p>${T(t.data)}</p></article>
<article class="card"><div class="card-head">${icon('update', 'icon icon-big')}<h2>${T(t.updateTitle)}</h2></div>${promptBox('update', t.updatePrompt)}</article>
</section>

<section class="wrap section faq">
<h2 class="title"><span class="title-mark">${die(6, '#c9beff')}</span>${T(t.faqTitle)}</h2>
${[1, 2, 3, 4, 5].map((n) => `<details${n === 1 ? ' open' : ''}><summary><span>${T(t[`q${n}`])}</span><span class="plus" aria-hidden="true"></span></summary><div class="answer"><p>${T(t[`a${n}`])}</p></div></details>`).join('\n')}
</section>

<section class="band band-ink who">
<div class="wrap who-grid">
<div class="who-art" aria-hidden="true">${meeple('#ff5a3c', 'who-m1')}${meeple('#ffc93c', 'who-m2')}${meeple('#2bd4a4', 'who-m3')}</div>
<div>
<h2>${T(t.whoTitle)}</h2>
<p>${T(t.who)}</p>
<p class="who-links">${COMPANIES.map((c) => `<a href="${c.url}">${c.name} <span aria-hidden="true">↗</span></a>`).join('')}</p>
</div>
</div>
</section>
</main>
<footer class="foot">
<div class="wrap foot-grid">
${kallax('foot-shelf')}
<div>
<p class="foot-logo">meepler<b>.</b></p>
<p>${T(t.footer)} <span class="k">${AUTHOR}</span> · ${credits}</p>
<p class="foot-links"><a href="${REPO}">GitHub</a> · <a href="${REPO}/blob/main/LICENSE">LICENSE</a> · <a href="#main">↑</a></p>
</div>
</div>
</footer>
<script>
document.querySelectorAll('[data-copy]').forEach(function (button) {
  button.addEventListener('click', function () {
    var text = document.getElementById(button.dataset.copy).textContent;
    function done() { button.classList.add('is-done'); setTimeout(function () { button.classList.remove('is-done'); }, 2500); }
    function fallback() {
      var area = document.createElement('textarea'); area.value = text; area.setAttribute('readonly', ''); area.style.position = 'fixed'; area.style.opacity = '0';
      document.body.appendChild(area); area.select(); try { document.execCommand('copy'); done(); } catch (e) {} area.remove();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  });
});
document.querySelectorAll('[data-script-set]').forEach(function (button, _, all) {
  function sync() { all.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.scriptSet === document.documentElement.dataset.script)); }); }
  sync();
  button.addEventListener('click', function () {
    document.documentElement.dataset.script = button.dataset.scriptSet;
    try { localStorage.setItem('meepler-script', button.dataset.scriptSet); } catch (e) {}
    sync();
  });
});
var menu = document.querySelector('details.langs');
document.addEventListener('click', function (e) { if (!menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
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
cpSync(here('fonts'), `${out}/fonts`, { recursive: true });
for (const font of ['AlcarinTengwar-Regular.woff2', 'pIqaD-qolqoS.ttf', 'OFL-AlcarinTengwar.txt', 'OFL-pIqaD-qolqoS.txt']) cpSync(here(`../src/i18n/fonts/${font}`), `${out}/${font}`);
writeFileSync(`${out}/style.css`, `@font-face{font-family:'Meepler Scripts';src:url(AlcarinTengwar-Regular.woff2);unicode-range:U+E000-E08F}\n@font-face{font-family:'Meepler Scripts';src:url(pIqaD-qolqoS.ttf);unicode-range:U+F8D0-F8F9}\n${readFileSync(here('style.css'), 'utf8')}`);
writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${built.map((l) => `<url><loc>${url(l)}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(`${out}/robots.txt`, `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
writeFileSync(`${out}/llms.txt`, `# Meepler\n\n> ${en.metaDescription}\n\nCreated by ${AUTHOR}, ${COMPANIES.map((c) => `[${c.name}](${c.url})`).join(' and ')}.\n\n## Facts\n\n${[1, 2, 3, 4, 5].map((n) => `- ${en[`q${n}`]} ${en[`a${n}`]}`).join('\n')}\n\n## Who makes it\n\n${en.who}\n\n## Install it\n\nPrompt for an AI assistant: ${en.prompt}\n\n## Links\n\n- [Repository](${REPO})\n- [Setup instructions for AI](${REPO}/blob/main/SETUP_AI.md)\n- [Update instructions for AI](${REPO}/blob/main/UPDATE.md)\n- [Licence](${REPO}/blob/main/LICENSE)\n`);
console.log(`Built: ${built.join(', ')}`);
