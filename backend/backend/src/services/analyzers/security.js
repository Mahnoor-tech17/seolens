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
      issue('CRITICAL', 'Site does not use HTTPS', 'The site has no encrypted connection, so visitor data can be read in transit.', `The final homepage URL is ${home.finalUrl}`, [home.finalUrl])
    );
  }

  if (isHttps) {
    const cert = await checkCertificate(homeUrl.hostname, Number(homeUrl.port) || 443);
    if (cert) {
      const daysLeft = cert.validTo ? Math.floor((cert.validTo - Date.now()) / 86400000) : null;
      if (!cert.authorized || (daysLeft !== null && daysLeft < 0)) {
        issues.push(
          issue('CRITICAL', 'SSL certificate is not valid', 'Browsers will show a security warning on this site.', `Reason: ${cert.authError || 'certificate has expired'}`, [home.finalUrl])
        );
      } else if (daysLeft !== null && daysLeft < 14) {
        issues.push(
          issue('HIGH', 'SSL certificate jald expire hoga', 'If the certificate is not renewed, visitors will see a security warning.', `${daysLeft} days left (${cert.validTo.toISOString().slice(0, 10)})`, [home.finalUrl])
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
      issue('MEDIUM', `Security header missing: ${label}`, `The homepage response has no ${label} header.`, `${label} not found in the response headers of ${home.finalUrl}`, [home.finalUrl])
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
        issue('MEDIUM', 'Mixed content mili', 'Some resources on HTTPS pages load over HTTP, which weakens security.', mixed.slice(0, 3).map((m) => `${m.url} -> ${m.example}`).join(' | '), mixed.map((m) => m.url))
      );
    }
  }

  return issues;
}