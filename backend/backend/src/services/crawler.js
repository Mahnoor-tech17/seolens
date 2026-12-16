import axios from 'axios';
import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import { assertSafeUrl } from './ssrf.js';

const ROBOTS_AGENT = 'SEOLensBot';
const USER_AGENT = 'SEOLensBot/1.0';
const TIMEOUT_MS = 10000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const SKIP_EXT =
  /\.(jpg|jpeg|png|gif|webp|svg|ico|pdf|zip|rar|mp3|mp4|avi|mov|css|js|json|xml|txt|woff2?|ttf|docx?|xlsx?|pptx?)$/i;

function appError(message, status = 502) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function friendlyError(err) {
  if (err.status) return err;
  const code = err.code || '';
  const msg = String(err.message || '');
  let text = 'The website could not be fetched';
  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    text = 'The website did not respond in time (timeout)';
  } else if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    text = 'This domain was not found';
  } else if (code === 'ECONNREFUSED' || code === 'ECONNRESET') {
    text = 'Could not connect to the website';
  } else if (/maxContentLength/i.test(msg)) {
    text = 'The page is too large (over 2 MB)';
  } else if (/certificate|CERT_|SSL/i.test(code + msg)) {
    text = 'There is a problem with the website SSL certificate';
  }
  return appError(text);
}

export async function fetchPage(inputUrl) {
  const started = Date.now();
  let current = inputUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safe = await assertSafeUrl(current);
    let res;
    try {
      res = await axios.get(safe, {
        timeout: TIMEOUT_MS,
        maxRedirects: 0,
        maxContentLength: MAX_BYTES,
        maxBodyLength: MAX_BYTES,
        responseType: 'text',
        transformResponse: (d) => d,
        validateStatus: () => true,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
        },
      });
    } catch (err) {
      throw friendlyError(err);
    }

    if ([301, 302, 303, 307, 308].includes(res.status) && res.headers.location) {
      current = new URL(res.headers.location, safe).href;
      continue;
    }

    const body = typeof res.data === 'string' ? res.data : '';
    const contentType = String(res.headers['content-type'] || '').toLowerCase();
    return {
      url: inputUrl,
      finalUrl: safe,
      status: res.status,
      headers: res.headers,
      contentType,
      isHtml: contentType.includes('text/html') || contentType.includes('application/xhtml'),
      body,
      loadTimeMs: Date.now() - started,
      sizeBytes: Buffer.byteLength(body),
    };
  }
  throw appError('Too many redirects');
}

async function fetchOptional(url) {
  try {
    const res = await fetchPage(url);
    return res.status === 200 ? res : null;
  } catch {
    return null;
  }
}

function bare(hostname) {
  return hostname.toLowerCase().replace(/^www\./, '');
}

function normalize(href, base) {
  try {
    const u = new URL(href, base);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    u.hash = '';
    return u.href;
  } catch {
    return null;
  }
}

async function loadSitemap(start, robots) {
  const declared = robots ? robots.getSitemaps() : [];
  const queue = declared.length ? [...declared] : [new URL('/sitemap.xml', start.origin).href];
  const urls = new Set();
  let found = false;
  let fetched = 0;

  while (queue.length && fetched < 5) {
    const sm = queue.shift();
    fetched++;
    const res = await fetchOptional(sm);
    if (!res) continue;
    found = true;
    const $ = cheerio.load(res.body, { xmlMode: true });
    $('sitemap > loc').each((_, el) => queue.push($(el).text().trim()));
    $('url > loc').each((_, el) => {
      if (urls.size < 500) urls.add($(el).text().trim());
    });
  }
  return { found, urls: [...urls] };
}

export async function crawlSite(startUrl, { maxPages = 25, onProgress } = {}) {
  const safeStart = await assertSafeUrl(startUrl);
  const start = new URL(safeStart);
  const host = bare(start.hostname);
  const sameSite = (u) => bare(new URL(u).hostname) === host;

  const robotsUrl = new URL('/robots.txt', start.origin).href;
  const robotsRes = await fetchOptional(robotsUrl);
  const robots = robotsRes ? robotsParser(robotsUrl, robotsRes.body) : null;
  const sitemap = await loadSitemap(start, robots);

  const visited = new Set();
  const queue = [safeStart];
  for (const u of sitemap.urls) {
    const n = normalize(u, start.origin);
    if (n && sameSite(n)) queue.push(n);
  }

  const pages = [];
  let skippedByRobots = 0;

  while (queue.length && pages.length < maxPages) {
    const url = queue.shift();
    if (visited.has(url)) continue;
    visited.add(url);

    const isHome = pages.length === 0;
    if (!isHome && SKIP_EXT.test(new URL(url).pathname)) continue;
    if (!isHome && robots && robots.isAllowed(url, ROBOTS_AGENT) === false) {
      skippedByRobots++;
      continue;
    }

    let page;
    try {
      page = await fetchPage(url);
    } catch (err) {
      if (isHome) throw err;
      page = {
        url,
        finalUrl: url,
        status: 0,
        error: err.message,
        headers: {},
        isHtml: false,
        body: '',
        loadTimeMs: 0,
        sizeBytes: 0,
      };
    }

    page.links = [];
    page.html = '';
    if (page.isHtml) {
      page.html = page.body;
      const $ = cheerio.load(page.html);
      const links = new Set();
      $('a[href]').each((_, el) => {
        const n = normalize($(el).attr('href'), page.finalUrl);
        if (n && sameSite(n)) links.add(n);
      });
      page.links = [...links];
      for (const l of page.links) if (!visited.has(l)) queue.push(l);
    }
    delete page.body;

    pages.push(page);
    if (onProgress) onProgress(pages.length, maxPages, url);
  }

  return {
    startUrl: safeStart,
    origin: start.origin,
    pages,
    robots: {
      found: !!robotsRes,
      url: robotsUrl,
      blocksAll: robots ? robots.isAllowed(start.origin + '/', 'Googlebot') === false : false,
    },
    sitemap,
    skippedByRobots,
    truncated: queue.some((u) => !visited.has(u)),
  };
}