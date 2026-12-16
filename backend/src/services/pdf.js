import puppeteer from 'puppeteer-core';
import { findChrome } from './browser.js';

const ORDER = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
let active = 0;

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function buildReportHtml(audit) {
  const scores = Object.entries(audit.categoryScores || {})
    .map(([name, score]) => `<tr><td class="cap">${esc(name)}</td><td>${esc(score)}</td></tr>`)
    .join('');

  const issues = [...audit.issues]
    .sort((a, b) => ORDER[a.severity] - ORDER[b.severity])
    .map((i) => {
      const urls = Array.isArray(i.affectedUrls) ? i.affectedUrls.slice(0, 5) : [];
      const row = (label, text) => (text ? `<p><b>${label}:</b> ${esc(text)}</p>` : '');
      return `<div class="issue">
        <h3>[${esc(i.severity)}] ${esc(i.title)}</h3>
        <p class="cap muted">${esc(i.category)}</p>
        <p>${esc(i.description)}</p>
        ${row('Explained simply', i.aiExplanation)}
        ${row('Evidence', i.evidence)}
        ${row('Recommended fix', i.recommendation)}
        ${row('Pages', urls.join(', '))}
      </div>`;
    })
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Arial,sans-serif;font-size:12px;color:#111;line-height:1.5;overflow-wrap:anywhere}
    h1{font-size:26px;margin:0}h2{font-size:16px;border-bottom:2px solid #111;padding-bottom:4px;margin-top:26px}
    h3{font-size:13px;margin:0}p{margin:4px 0}.muted{color:#666}.cap{text-transform:capitalize}
    table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #ddd;padding:6px 0}
    .issue{border:1px solid #ccc;padding:10px;margin-bottom:10px;break-inside:avoid}
  </style></head><body>
    <h1>SEOLens audit report</h1>
    <p>${esc(audit.website.url)}</p>
    <p class="muted">${esc(new Date(audit.startedAt).toDateString())} | Pages scanned: ${esc(audit.pagesScanned)}</p>
    <h2>Overall score: ${esc(audit.overallScore)} / 100</h2>
    <table>${scores}</table>
    <h2>Issues (${audit.issues.length})</h2>
    ${issues || '<p>No issues were detected.</p>'}
  </body></html>`;
}

export async function createReportPdf(audit) {
  if (active >= 2) {
    throw Object.assign(new Error('PDF service is busy, try again shortly'), { status: 429 });
  }
  active += 1;
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: findChrome(),
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
    const page = await browser.newPage();
    await page.setJavaScriptEnabled(false);
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().startsWith('http') ? r.abort() : r.continue()));
    await page.setContent(buildReportHtml(audit), { waitUntil: 'load' });
    const pdf = await page.pdf({
      format: 'A4',
      margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser?.close().catch(() => {});
    active -= 1;
  }
}
