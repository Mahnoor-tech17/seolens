import * as cheerio from 'cheerio';

const MAX_URLS = 50;

function issue(category, severity, title, description, evidence, urls = []) {
  return {
    category,
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

const sample = (arr, n = 3) => arr.slice(0, n).join(' | ');

// rendered: renderMobilePage() ka natija (ya null agar browser check nahi chala)
export function analyzeMobile(crawl, rendered) {
  const issues = [];
  const metrics = { renderingChecked: !!rendered };
  const home = crawl.pages[0];

  const pages = crawl.pages
    .filter((p) => p.status === 200 && p.isHtml)
    .map((p) => ({ url: p.finalUrl, $: cheerio.load(p.html) }));

  const missing = [];
  const noWidth = [];
  const noZoom = [];
  for (const p of pages) {
    const content = p.$('meta[name="viewport"]').attr('content');
    if (!content) {
      missing.push(p.url);
      continue;
    }
    if (!/width\s*=\s*device-width/i.test(content)) noWidth.push(p.url);
    if (/user-scalable\s*=\s*(no|0)/i.test(content) || /maximum-scale\s*=\s*1(\.0)?\b/i.test(content)) {
      noZoom.push(p.url);
    }
  }

  if (missing.length) {
    issues.push(
      issue('mobile', 'HIGH', 'Viewport meta tag is missing', 'Without a viewport tag, mobile browsers show the desktop layout and everything looks tiny.', `${missing.length} page(s): ${sample(missing)}`, missing)
    );
  }
  if (noWidth.length) {
    issues.push(
      issue('mobile', 'MEDIUM', 'Viewport has no width=device-width', 'The viewport tag exists but does not follow the device width.', `${noWidth.length} page(s): ${sample(noWidth)}`, noWidth)
    );
  }
  if (noZoom.length) {
    issues.push(
      issue('mobile', 'LOW', 'Viewport blocks zooming', 'user-scalable=no or maximum-scale=1 stops people with low vision from zooming.', `${noZoom.length} page(s): ${sample(noZoom)}`, noZoom)
    );
  }

  if (rendered) {
    const homeUrl = home.finalUrl;
    const { overflow, fonts, taps, wordCount } = rendered;

    metrics.horizontalOverflow = overflow.scrollWidth > overflow.innerWidth + 1;
    metrics.smallFontPercent = fonts.totalChars ? Math.round((fonts.smallChars / fonts.totalChars) * 100) : 0;
    metrics.tapTargets = { total: taps.total, small: taps.small };
    metrics.renderedWordCount = wordCount;

    if (metrics.horizontalOverflow) {
      issues.push(
        issue('mobile', 'MEDIUM', 'Page scrolls sideways on mobile', 'The page is wider than a mobile screen, so users have to scroll left and right.', `On a 375px screen the page is ${overflow.scrollWidth}px wide`, [homeUrl])
      );
    }

    if (fonts.totalChars > 0) {
      const pct = fonts.smallChars / fonts.totalChars;
      if (pct > 0.05) {
        issues.push(
          issue('mobile', pct > 0.2 ? 'MEDIUM' : 'LOW', 'Font is too small on mobile', 'Text smaller than 12px is hard to read on mobile.', `${Math.round(pct * 100)}% of text is smaller than 12px. Examples: ${sample(fonts.samples)}`, [homeUrl])
        );
      }
    }

    if (taps.total >= 3) {
      const pct = taps.small / taps.total;
      if (pct > 0.1) {
        issues.push(
          issue('mobile', pct > 0.3 ? 'MEDIUM' : 'LOW', 'Tap targets are too small', 'Buttons and links are smaller than 44x44px, so they are hard to tap.', `${taps.small} of ${taps.total} tap targets are too small. Examples: ${sample(taps.samples)}`, [homeUrl])
        );
      }
    }

    let rawWords = 0;
    if (home.isHtml) {
      const $ = cheerio.load(home.html);
      $('script, style, noscript, template').remove();
      rawWords = $('body').text().split(/\s+/).filter(Boolean).length;
    }
    metrics.rawWordCount = rawWords;
    if (rawWords < 50 && wordCount >= 150) {
      issues.push(
        issue('content', 'LOW', 'Content is rendered by JavaScript', 'The main content appears only after JavaScript runs. Some search engines read it late or partly, and SEOLens HTML checks (title, H1 and so on) may be incomplete here.', `${rawWords} words in raw HTML, ${wordCount} words after rendering`, [homeUrl])
      );
    }
  }

  return { issues, metrics };
}