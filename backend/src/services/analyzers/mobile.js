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
      issue('mobile', 'HIGH', 'Viewport meta tag missing hai', 'Viewport tag ke baghair mobile browsers page ko desktop size mein dikhate hain aur sab kuch bohat chhota nazar aata hai.', `${missing.length} page(s): ${sample(missing)}`, missing)
    );
  }
  if (noWidth.length) {
    issues.push(
      issue('mobile', 'MEDIUM', 'Viewport mein width=device-width nahi', 'Viewport tag maujood hai lekin device ki width ke mutabiq set nahi.', `${noWidth.length} page(s): ${sample(noWidth)}`, noWidth)
    );
  }
  if (noZoom.length) {
    issues.push(
      issue('mobile', 'LOW', 'Viewport zoom ko rokta hai', 'user-scalable=no ya maximum-scale=1 se kam nazar wale users zoom nahi kar sakte.', `${noZoom.length} page(s): ${sample(noZoom)}`, noZoom)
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
        issue('mobile', 'MEDIUM', 'Mobile par page side mein scroll hota hai', 'Mobile screen par page ki chorai screen se zyada hai, is liye user ko left-right scroll karna parta hai.', `375px ki screen par page ki width ${overflow.scrollWidth}px hai`, [homeUrl])
      );
    }

    if (fonts.totalChars > 0) {
      const pct = fonts.smallChars / fonts.totalChars;
      if (pct > 0.05) {
        issues.push(
          issue('mobile', pct > 0.2 ? 'MEDIUM' : 'LOW', 'Mobile par font bohat chhota hai', '12px se chhota text mobile par parhna mushkil hota hai.', `Text ka ${Math.round(pct * 100)}% hissa 12px se chhota hai. Misalen: ${sample(fonts.samples)}`, [homeUrl])
        );
      }
    }

    if (taps.total >= 3) {
      const pct = taps.small / taps.total;
      if (pct > 0.1) {
        issues.push(
          issue('mobile', pct > 0.3 ? 'MEDIUM' : 'LOW', 'Tap targets chhote hain', 'Buttons aur links 44x44px se chhote hain, is liye ungli se dabana mushkil hota hai.', `${taps.total} mein se ${taps.small} tap targets chhote hain. Misalen: ${sample(taps.samples)}`, [homeUrl])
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
        issue('content', 'LOW', 'Content JavaScript se render hota hai', 'Homepage ka asal content JavaScript chalne ke baad nazar aata hai. Kuch search engines ise der se ya adhoora parhte hain, aur SEOLens ke HTML checks (title, H1 waghera) is page par adhoore ho sakte hain.', `Raw HTML mein ${rawWords} alfaz, browser mein render hone ke baad ${wordCount} alfaz`, [homeUrl])
      );
    }
  }

  return { issues, metrics };
}