import tls from 'node:tls';
import * as cheerio from 'cheerio';

const MAX_URLS = 50;

function issue(severity, title, description, evidence, urls = []) {
  return {
    category: 'security',
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

function checkCertificate(hostname, port = 443) {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port, servername: hostname, rejectUnauthorized: false, timeout: 8000 },
      () => {
        const cert = socket.getPeerCertificate();
        resolve({
          authorized: socket.authorized,
          authError: socket.authorizationError ? String(socket.authorizationError) : null,
          validTo: cert && cert.valid_to ? new Date(cert.valid_to) : null,
        });
        socket.end();
      }
    );
    socket.on('error', () => resolve(null));
    socket.on('timeout', () => {
      socket.destroy();
      resolve(null);
    });
  });
}

const HEADERS = [
  ['content-security-policy', 'Content-Security-Policy'],
  ['strict-transport-security', 'Strict-Transport-Security'],
  ['x-frame-options', 'X-Frame-Options'],
  ['x-content-type-options', 'X-Content-Type-Options'],
];

export async function analyzeSecurity(crawl) {
  const issues = [];
  const home = crawl.pages[0];
  const homeUrl = new URL(home.finalUrl);
  const isHttps = homeUrl.protocol === 'https:';

  if (!isHttps) {
    issues.push(
      issue('CRITICAL', 'Site HTTPS par nahi hai', 'Site encrypted connection istemal nahi karti, is liye visitors ka data raaste mein parha ja sakta hai.', `Homepage ka final URL ${home.finalUrl} hai`, [home.finalUrl])
    );
  }

  if (isHttps) {
    const cert = await checkCertificate(homeUrl.hostname, Number(homeUrl.port) || 443);
    if (cert) {
      const daysLeft = cert.validTo ? Math.floor((cert.validTo - Date.now()) / 86400000) : null;
      if (!cert.authorized || (daysLeft !== null && daysLeft < 0)) {
        issues.push(
          issue('CRITICAL', 'SSL certificate valid nahi', 'Browsers is site par security warning dikhayenge.', `Wajah: ${cert.authError || 'certificate expire ho chuka hai'}`, [home.finalUrl])
        );
      } else if (daysLeft !== null && daysLeft < 14) {
        issues.push(
          issue('HIGH', 'SSL certificate jald expire hoga', 'Certificate renew na hua to site par security warning aane lagegi.', `${daysLeft} din baqi hain (${cert.validTo.toISOString().slice(0, 10)})`, [home.finalUrl])
        );
      }
    }
  }

  const missing = HEADERS.filter(([key, label]) => {
    if (key === 'strict-transport-security' && !isHttps) return false;
    return !home.headers[key];
  }).map(([, label]) => label);
  for (const label of missing) {
    issues.push(
      issue('MEDIUM', `Security header missing: ${label}`, `Homepage ke response mein ${label} header nahi hai.`, `${home.finalUrl} ke response headers mein ${label} nahi mila`, [home.finalUrl])
    );
  }

  if (isHttps) {
    const mixed = [];
    for (const page of crawl.pages.filter((p) => p.isHtml && p.status === 200)) {
      const $ = cheerio.load(page.html);
      const found = [];
      $('img[src], script[src], iframe[src], source[src], video[src], audio[src], link[rel="stylesheet"][href]').each((_, el) => {
        const v = $(el).attr('src') || $(el).attr('href') || '';
        if (v.startsWith('http://')) found.push(v);
      });
      if (found.length) mixed.push({ url: page.finalUrl, example: found[0] });
    }
    if (mixed.length) {
      issues.push(
        issue('MEDIUM', 'Mixed content mili', 'HTTPS pages par kuch resources HTTP se load ho rahe hain, jo security kamzor karte hain.', mixed.slice(0, 3).map((m) => `${m.url} -> ${m.example}`).join(' | '), mixed.map((m) => m.url))
      );
    }
  }

  return issues;
}