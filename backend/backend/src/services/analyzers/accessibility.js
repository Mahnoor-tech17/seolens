import * as cheerio from 'cheerio';

const MAX_URLS = 50;

function issue(severity, title, description, evidence, urls = []) {
  return {
    category: 'accessibility',
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

const sample = (arr, n = 3) => arr.slice(0, n).join(' | ');
const cut = (s, n = 120) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

const LH_RULES = {
  'color-contrast': [
    'MEDIUM',
    'Low colour contrast',
    'Some text does not stand out from its background, so people with low vision find it hard to read.',
  ],
  'button-name': [
    'MEDIUM',
    'Buttons have no accessible name',
    'Some buttons have no text or label, so screen readers cannot describe them.',
  ],
  'link-name': [
    'MEDIUM',
    'Links have no accessible name',
    'Some links have no meaningful text, so screen reader users cannot tell where they lead.',
  ],
};

const ARIA_AUDITS = new Set([
  'aria-allowed-attr',
  'aria-allowed-role',
  'aria-required-attr',
  'aria-valid-attr',
  'aria-valid-attr-value',
  'aria-roles',
  'aria-required-children',
  'aria-required-parent',
]);

function snippets(audit) {
  const items = (audit.details && audit.details.items) || [];
  return items.map((i) => i.node && i.node.snippet).filter(Boolean).map((s) => cut(s));
}

function lighthouseIssues(lhr, homeUrl) {
  const out = [];
  const refs = (lhr.categories.accessibility && lhr.categories.accessibility.auditRefs) || [];
  const ariaFailed = [];

  for (const ref of refs) {
    const a = lhr.audits[ref.id];
    if (!a || a.score !== 0) continue;

    if (LH_RULES[ref.id]) {
      const [sev, title, desc] = LH_RULES[ref.id];
      const s = snippets(a);
      out.push(issue(sev, title, desc, `${s.length || 'Kuch'} element(s): ${sample(s, 2)}`, [homeUrl]));
    } else if (ARIA_AUDITS.has(ref.id)) {
      ariaFailed.push(`${a.title} (${snippets(a).length || 1} element)`);
    }
  }

  if (ariaFailed.length) {
    out.push(
      issue('LOW', 'Problems with ARIA attributes', 'Some elements have wrong or incomplete ARIA attributes, which misleads assistive technology.', ariaFailed.join(' | '), [homeUrl])
    );
  }
  return out;
}

function isLabelled($, el) {
  const $el = $(el);
  if (($el.attr('aria-label') || '').trim()) return true;
  if ($el.attr('aria-labelledby')) return true;
  if (($el.attr('title') || '').trim()) return true;
  const id = $el.attr('id');
  if (id) {
    try {
      if ($(`label[for="${id.replace(/"/g, '\\"')}"]`).length) return true;
    } catch {
      // ajeeb id par selector fail ho to ignore
    }
  }
  return $el.closest('label').length > 0;
}

export function analyzeAccessibility(crawl, lhr) {
  const issues = [];
  const pages = crawl.pages
    .filter((p) => p.status === 200 && p.isHtml)
    .map((p) => ({ url: p.finalUrl, $: cheerio.load(p.html) }));

  const noAlt = [];
  const noAltUrls = new Set();
  const unlabelled = [];
  const unlabelledUrls = new Set();
  const noLang = [];
  const hiddenFocusable = [];
  const brokenRefs = [];

  for (const { url, $ } of pages) {
    if (!($('html').attr('lang') || '').trim()) noLang.push(url);

    $('img').each((_, el) => {
      const $el = $(el);
      if ($el.attr('alt') !== undefined) return;
      if ($el.attr('role') === 'presentation' || $el.attr('aria-hidden') === 'true') return;
      noAlt.push(cut($el.attr('src') || $el.attr('data-src') || '(no src)', 80));
      noAltUrls.add(url);
    });

    $('input, select, textarea').each((_, el) => {
      const type = ($(el).attr('type') || 'text').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;
      if (isLabelled($, el)) return;
      unlabelled.push(`<${el.name}${type !== 'text' && el.name === 'input' ? ` type="${type}"` : ''}>`);
      unlabelledUrls.add(url);
    });

    const focusable = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]';
    const hf = $('[aria-hidden="true"]')
      .find(focusable)
      .add($(focusable).filter('[aria-hidden="true"]'))
      .filter((_, el) => $(el).attr('tabindex') !== '-1' && !$(el).attr('disabled'));
    if (hf.length) hiddenFocusable.push({ url, count: hf.length });

    let broken = 0;
    $('[aria-labelledby], [aria-describedby]').each((_, el) => {
      const ids = `${$(el).attr('aria-labelledby') || ''} ${$(el).attr('aria-describedby') || ''}`
        .split(/\s+/)
        .filter(Boolean);
      for (const id of ids) {
        try {
          if (!$(`[id="${id.replace(/"/g, '\\"')}"]`).length) broken++;
        } catch {
          // ignore
        }
      }
    });
    if (broken) brokenRefs.push({ url, count: broken });
  }

  if (noAlt.length) {
    issues.push(
      issue('MEDIUM', 'Images are missing alt text', 'These images have no alt attribute, so screen reader users do not know what they show.', `${noAlt.length} image(s) without alt: ${sample(noAlt)}`, [...noAltUrls])
    );
  }
  if (unlabelled.length) {
    issues.push(
      issue('MEDIUM', 'Form fields have no label', 'These form fields have no label or aria-label, so assistive technology cannot describe them.', `${unlabelled.length} field(s) without a label: ${sample(unlabelled, 4)}`, [...unlabelledUrls])
    );
  }
  if (noLang.length) {
    issues.push(
      issue('MEDIUM', 'The html tag has no lang attribute', 'The page language is not declared, so screen readers may pronounce words wrongly.', `${noLang.length} page(s): ${sample(noLang)}`, noLang)
    );
  }
  if (hiddenFocusable.length) {
    issues.push(
      issue('MEDIUM', 'Focusable elements inside aria-hidden', 'Hidden sections contain elements that can still receive keyboard focus, which confuses screen reader users.', sample(hiddenFocusable.map((h) => `${h.url} (${h.count} element)`)), hiddenFocusable.map((h) => h.url))
    );
  }
  if (brokenRefs.length) {
    issues.push(
      issue('LOW', 'Broken ARIA references', 'aria-labelledby or aria-describedby point to an id that does not exist on the page.', sample(brokenRefs.map((b) => `${b.url} (${b.count} ghalat reference)`)), brokenRefs.map((b) => b.url))
    );
  }

  if (lhr) issues.push(...lighthouseIssues(lhr, crawl.pages[0].finalUrl));

  return {
    issues,
    metrics: {
      pagesChecked: pages.length,
      lighthouseChecksUsed: !!lhr,
      lighthouseScore: lhr && lhr.categories.accessibility
        ? Math.round((lhr.categories.accessibility.score || 0) * 100)
        : null,
    },
  };
}