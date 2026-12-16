const MAX_URLS = 50;

function issue(severity, title, description, evidence, urls = []) {
  return {
    category: 'performance',
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

// Severity ke fixed rules (Google ke Core Web Vitals thresholds par mabni).
// bands: pehla band jis ki hadd se value zyada ho, wahi severity hai.
const METRIC_RULES = [
  {
    id: 'largest-contentful-paint',
    label: 'LCP',
    kind: 'time',
    bands: [[4000, 'HIGH'], [2500, 'MEDIUM']],
    title: 'LCP is very slow',
    description: 'The largest part of the page (LCP) appears late, so the site feels slow.',
  },
  {
    id: 'first-contentful-paint',
    label: 'FCP',
    kind: 'time',
    bands: [[3000, 'MEDIUM'], [1800, 'LOW']],
    title: 'FCP is slow',
    description: 'It takes too long for the first content (FCP) to appear.',
  },
  {
    id: 'cumulative-layout-shift',
    label: 'CLS',
    kind: 'score',
    bands: [[0.25, 'MEDIUM'], [0.1, 'LOW']],
    title: 'Layout shifts while loading (CLS)',
    description: 'Items move while the page loads, which can cause wrong clicks.',
  },
  {
    id: 'total-blocking-time',
    label: 'TBT',
    kind: 'time',
    bands: [[600, 'MEDIUM'], [200, 'LOW']],
    title: 'JavaScript blocks the page (TBT)',
    description: 'Heavy JavaScript stops the page from responding to clicks or scrolling for a while.',
  },
  {
    id: 'speed-index',
    label: 'Speed Index',
    kind: 'time',
    bands: [[5800, 'MEDIUM'], [3400, 'LOW']],
    title: 'Page appears slowly (Speed Index)',
    description: 'Page content fills in slowly.',
  },
];

const THEMES = [
  {
    title: 'Optimize or compress images',
    description: 'Images are larger than needed or use old formats, which adds page weight.',
    audits: ['uses-optimized-images', 'modern-image-formats', 'uses-responsive-images', 'offscreen-images', 'efficient-animated-content'],
  },
  {
    title: 'Unused or unminified code',
    description: 'The page loads JavaScript or CSS that is unused or not minified.',
    audits: ['unused-javascript', 'unused-css-rules', 'unminified-javascript', 'unminified-css'],
  },
  {
    title: 'Poor caching and compression',
    description: 'The server does not compress files or tell the browser to cache them.',
    audits: ['uses-long-cache-ttl', 'uses-text-compression'],
  },
];

function severityFor(value, bands) {
  for (const [limit, sev] of bands) if (value > limit) return sev;
  return null;
}

function fmt(rule, v) {
  if (rule.kind === 'time') return `${(v / 1000).toFixed(1)} s`;
  return v.toFixed(3);
}

export function analyzePerformance(crawl, lhr) {
  const A = lhr.audits;
  const val = (id) => {
    const n = A[id] && A[id].numericValue;
    return typeof n === 'number' ? n : null;
  };
  const home = crawl.pages[0].finalUrl;
  const issues = [];

  const times = crawl.pages.filter((p) => p.status === 200 && p.loadTimeMs).map((p) => p.loadTimeMs);
  const avgResponseMs = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
  const totalBytes = val('total-byte-weight');

  const metrics = {
    score: Math.round(((lhr.categories.performance && lhr.categories.performance.score) || 0) * 100),
    lcpMs: val('largest-contentful-paint'),
    fcpMs: val('first-contentful-paint'),
    cls: val('cumulative-layout-shift'),
    tbtMs: val('total-blocking-time'),
    speedIndexMs: val('speed-index'),
    totalBytes,
    avgResponseMs,
    note: 'Lighthouse results simulate a mobile device and a slow network',
  };

  for (const rule of METRIC_RULES) {
    const v = val(rule.id);
    if (v === null) continue;
    const sev = severityFor(v, rule.bands);
    if (!sev) continue;
    const [limit] = rule.bands[rule.bands.length - 1];
    issues.push(
      issue(sev, rule.title, rule.description, `${rule.label}: ${fmt(rule, v)} (target: under ${fmt(rule, limit)})`, [home])
    );
  }

  if (totalBytes !== null && totalBytes > 3 * 1024 * 1024) {
    const mb = (totalBytes / 1024 / 1024).toFixed(1);
    issues.push(
      issue(totalBytes > 5 * 1024 * 1024 ? 'MEDIUM' : 'LOW', 'Total page weight is high', 'The homepage resources are heavy in total, so it loads slowly on slow connections.', `Homepage total size is ${mb} MB`, [home])
    );
  }

  if (avgResponseMs !== null && avgResponseMs > 1500) {
    const slowest = crawl.pages
      .filter((p) => p.status === 200)
      .sort((a, b) => b.loadTimeMs - a.loadTimeMs)
      .slice(0, 3);
    issues.push(
      issue(
        avgResponseMs > 3000 ? 'MEDIUM' : 'LOW',
        'Slow server response',
        'Page HTML takes too long to download.',
        `Average ${avgResponseMs} ms. Slowest: ${slowest.map((p) => `${p.finalUrl} (${p.loadTimeMs} ms)`).join(' | ')}`,
        slowest.map((p) => p.finalUrl)
      )
    );
  }

  for (const theme of THEMES) {
    const failed = theme.audits
      .map((id) => A[id])
      .filter((a) => a && a.score !== null && a.score !== undefined && a.score < 0.9);
    if (!failed.length) continue;

    const big = failed.some((a) => {
      const d = a.details || {};
      return (d.overallSavingsMs || 0) >= 1000 || (d.overallSavingsBytes || 0) >= 512000;
    });
    issues.push(
      issue(
        big ? 'MEDIUM' : 'LOW',
        theme.title,
        theme.description,
        failed.map((a) => `${a.title}${a.displayValue ? ' - ' + a.displayValue : ''}`).join(' | '),
        [home]
      )
    );
  }

  return { issues, metrics };
}