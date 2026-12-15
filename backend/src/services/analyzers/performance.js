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
    title: 'LCP bohat slow hai',
    description: 'Page ka sab se bara hissa (LCP) der se nazar aata hai, jis se visitors ko site slow lagti hai.',
  },
  {
    id: 'first-contentful-paint',
    label: 'FCP',
    kind: 'time',
    bands: [[3000, 'MEDIUM'], [1800, 'LOW']],
    title: 'FCP slow hai',
    description: 'Page par pehli cheez (FCP) nazar aane mein zyada waqt lagta hai.',
  },
  {
    id: 'cumulative-layout-shift',
    label: 'CLS',
    kind: 'score',
    bands: [[0.25, 'MEDIUM'], [0.1, 'LOW']],
    title: 'Layout load ke dauran hilta hai (CLS)',
    description: 'Page load hote waqt cheezein apni jagah se khiskti hain, jis se galat click ho sakte hain.',
  },
  {
    id: 'total-blocking-time',
    label: 'TBT',
    kind: 'time',
    bands: [[600, 'MEDIUM'], [200, 'LOW']],
    title: 'JavaScript page ko block karta hai (TBT)',
    description: 'Zyada JavaScript ki wajah se page kuch der click ya scroll ka jawab nahi deta.',
  },
  {
    id: 'speed-index',
    label: 'Speed Index',
    kind: 'time',
    bands: [[5800, 'MEDIUM'], [3400, 'LOW']],
    title: 'Page dheere dikhai deta hai (Speed Index)',
    description: 'Page ka content visually dheere dheere bharta hai.',
  },
];

const THEMES = [
  {
    title: 'Images ko optimize ya compress karein',
    description: 'Images zaroorat se zyada bari hain ya purane format mein hain, jis se page weight barhta hai.',
    audits: ['uses-optimized-images', 'modern-image-formats', 'uses-responsive-images', 'offscreen-images', 'efficient-animated-content'],
  },
  {
    title: 'Unused ya unminified code mojood hai',
    description: 'Page par aisi JavaScript ya CSS load ho rahi hai jo istemal nahi hoti, ya compress nahi ki gayi.',
    audits: ['unused-javascript', 'unused-css-rules', 'unminified-javascript', 'unminified-css'],
  },
  {
    title: 'Caching aur compression theek nahi',
    description: 'Server files ko compress nahi karta ya browser ko unhein cache karne ki hidayat nahi deta.',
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
    note: 'Lighthouse ke natije mobile device aur slow network simulate kar ke nikalte hain',
  };

  for (const rule of METRIC_RULES) {
    const v = val(rule.id);
    if (v === null) continue;
    const sev = severityFor(v, rule.bands);
    if (!sev) continue;
    const [limit] = rule.bands[rule.bands.length - 1];
    issues.push(
      issue(sev, rule.title, rule.description, `${rule.label}: ${fmt(rule, v)} (behtar hadd: ${fmt(rule, limit)} se kam)`, [home])
    );
  }

  if (totalBytes !== null && totalBytes > 3 * 1024 * 1024) {
    const mb = (totalBytes / 1024 / 1024).toFixed(1);
    issues.push(
      issue(totalBytes > 5 * 1024 * 1024 ? 'MEDIUM' : 'LOW', 'Page ka total weight zyada hai', 'Homepage ke saare resources milakar bohat bhari hain, jis se slow connections par load der se hota hai.', `Homepage ka total size ${mb} MB hai`, [home])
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
        'Server ka jawab dheere aata hai',
        'Pages ka HTML download hone mein zyada waqt lag raha hai.',
        `Average ${avgResponseMs} ms. Sab se slow: ${slowest.map((p) => `${p.finalUrl} (${p.loadTimeMs} ms)`).join(' | ')}`,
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