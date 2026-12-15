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
    'Colour contrast kam hai',
    'Kuch text apne background se wazeh tor par alag nahi, is liye kam nazar wale users ke liye parhna mushkil hai.',
  ],
  'button-name': [
    'MEDIUM',
    'Buttons ka accessible naam nahi',
    'Kuch buttons par koi text ya label nahi, is liye screen reader unhein bayan nahi kar sakta.',
  ],
  'link-name': [
    'MEDIUM',
    'Links ka accessible naam nahi',
    'Kuch links par koi samajh aane wala text nahi, is liye screen reader users ko pata nahi chalta ke wo kahan le jate hain.',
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
      issue('LOW', 'ARIA attributes mein masail', 'Kuch elements par ARIA attributes ghalat ya adhoore hain, jis se assistive technology ko galat maloomat milti hain.', ariaFailed.join(' | '), [homeUrl])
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
      noAlt.push(cut($el.attr('src') || $el.attr('data-src') || '(src nahi)', 80));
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
      issue('MEDIUM', 'Images par alt text nahi', 'In images par alt attribute nahi hai, is liye screen reader users ko pata nahi chalta ke image kya dikha rahi hai.', `${noAlt.length} image(s) bina alt ke: ${sample(noAlt)}`, [...noAltUrls])
    );
  }
  if (unlabelled.length) {
    issues.push(
      issue('MEDIUM', 'Form fields ka label nahi', 'In form fields ke saath koi label ya aria-label nahi, is liye assistive technology unhein bayan nahi kar sakti.', `${unlabelled.length} field(s) bina label ke: ${sample(unlabelled, 4)}`, [...unlabelledUrls])
    );
  }
  if (noLang.length) {
    issues.push(
      issue('MEDIUM', 'html tag par lang attribute nahi', 'Page ki zaban declare nahi hai, is liye screen readers sahi talaffuz nahi chun paate.', `${noLang.length} page(s): ${sample(noLang)}`, noLang)
    );
  }
  if (hiddenFocusable.length) {
    issues.push(
      issue('MEDIUM', 'aria-hidden ke andar focusable elements', 'aria-hidden se chupaye gaye hissay mein aise elements hain jin par keyboard se ja sakte hain, jis se screen reader users uljhte hain.', sample(hiddenFocusable.map((h) => `${h.url} (${h.count} element)`)), hiddenFocusable.map((h) => h.url))
    );
  }
  if (brokenRefs.length) {
    issues.push(
      issue('LOW', 'ARIA references ghalat hain', 'aria-labelledby ya aria-describedby aise id ki taraf ishara karte hain jo page par maujood nahi.', sample(brokenRefs.map((b) => `${b.url} (${b.count} ghalat reference)`)), brokenRefs.map((b) => b.url))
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