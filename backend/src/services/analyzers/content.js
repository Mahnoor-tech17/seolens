import * as cheerio from 'cheerio';
import readability from 'text-readability';

const MAX_URLS = 50;
const VERY_THIN = 150;
const THIN = 300;

function issue(severity, title, description, evidence, urls = []) {
  return {
    category: 'content',
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

const sample = (arr, n = 3) => arr.slice(0, n).join(' | ');

function extract(html) {
  const $ = cheerio.load(html);
  const lang = ($('html').attr('lang') || '').toLowerCase();
  $('script, style, noscript, template, svg, nav, header, footer, aside, form').remove();
  const text = $('body').text().replace(/\s+/g, ' ').trim();
  const paragraphs = $('p').filter((_, el) => $(el).text().trim().split(/\s+/).length >= 20).length;
  return { lang, text, words: text ? text.split(' ').length : 0, paragraphs };
}

function isLatinText(text) {
  const letters = text.replace(/\s/g, '');
  if (!letters) return false;
  const latin = (letters.match(/[A-Za-z]/g) || []).length;
  return latin / letters.length > 0.8;
}

function readingEase(text) {
  try {
    const v = readability.fleschReadingEase(text.slice(0, 20000));
    return Number.isFinite(v) ? Math.round(v * 10) / 10 : null;
  } catch {
    return null;
  }
}

export function analyzeContent(crawl) {
  const issues = [];
  const pages = crawl.pages
    .filter((p) => p.status === 200 && p.isHtml)
    .map((p) => ({ url: p.finalUrl, ...extract(p.html) }));

  if (!pages.length) return { issues, metrics: { pagesAnalyzed: 0 } };

  const veryThin = pages.filter((p) => p.words < VERY_THIN);
  const thin = pages.filter((p) => p.words >= VERY_THIN && p.words < THIN);
  const noBlocks = pages.filter((p) => p.paragraphs === 0 && p.words >= VERY_THIN);

  if (veryThin.length) {
    issues.push(
      issue('MEDIUM', 'Bohat kam content wale pages', `In pages par ${VERY_THIN} se kam alfaz hain, is liye search engines inhein kam qeemti samajh sakte hain.`, `${veryThin.length} page(s): ${sample(veryThin.map((p) => `${p.url} (${p.words} alfaz)`))}`, veryThin.map((p) => p.url))
    );
  }
  if (thin.length) {
    issues.push(
      issue('LOW', 'Kam content wale pages', `In pages par ${VERY_THIN} se ${THIN - 1} alfaz hain. Zyada tafseeli content behtar rehta hai.`, `${thin.length} page(s): ${sample(thin.map((p) => `${p.url} (${p.words} alfaz)`))}`, thin.map((p) => p.url))
    );
  }
  if (noBlocks.length) {
    issues.push(
      issue('LOW', 'Content blocks missing hain', 'In pages par koi maqool lambai ka paragraph (20 ya zyada alfaz) nahi mila, sirf headings ya links hain.', `${noBlocks.length} page(s): ${sample(noBlocks.map((p) => p.url))}`, noBlocks.map((p) => p.url))
    );
  }

  const scored = [];
  for (const p of pages) {
    if (p.words < 100) continue;
    if (p.lang && !p.lang.startsWith('en')) continue;
    if (!isLatinText(p.text)) continue;
    const ease = readingEase(p.text);
    if (ease !== null) scored.push({ url: p.url, ease });
  }

  let avgReadability = null;
  if (scored.length) {
    avgReadability = Math.round((scored.reduce((s, x) => s + x.ease, 0) / scored.length) * 10) / 10;
    if (avgReadability < 50) {
      const worst = [...scored].sort((a, b) => a.ease - b.ease).slice(0, 3);
      issues.push(
        issue(
          avgReadability < 30 ? 'MEDIUM' : 'LOW',
          'Content parhne mein mushkil hai',
          'Flesch Reading Ease score kam hai, yani jumle lambe ya alfaz mushkil hain. 60 se upar score aam parhne walon ke liye munasib hota hai.',
          `Average score ${avgReadability} (${scored.length} page). Sab se mushkil: ${worst.map((w) => `${w.url} (${w.ease})`).join(' | ')}`,
          worst.map((w) => w.url)
        )
      );
    }
  }

  const avgWords = Math.round(pages.reduce((s, p) => s + p.words, 0) / pages.length);
  const easeByUrl = new Map(scored.map((s) => [s.url, s.ease]));
  return {
    issues,
    metrics: {
      pagesAnalyzed: pages.length,
      avgWordCount: avgWords,
      thinPages: veryThin.length + thin.length,
      avgReadability,
      readabilityPagesScored: scored.length,
      perPage: pages.slice(0, 25).map((p) => ({
        url: p.url,
        words: p.words,
        readability: easeByUrl.get(p.url) ?? null,
      })),
    },
  };
}