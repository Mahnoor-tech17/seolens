import puppeteer from 'puppeteer-core';
import * as chromeLauncher from 'chrome-launcher';
import { assertSafeUrl } from './ssrf.js';

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export function findChrome() {
  let path = process.env.CHROME_PATH;
  if (!path) {
    try {
      path = chromeLauncher.Launcher.getFirstInstallation();
    } catch {
      path = null;
    }
  }
  if (!path) {
    throw new Error('Google Chrome install nahi mila. Chrome install karein ya .env mein CHROME_PATH set karein');
  }
  return path;
}

// Browser ke andar jo bhi sub-requests hon, unmein bhi private addresses block hote hain
function createRequestGuard() {
  const cache = new Map();
  return async function allowed(urlStr) {
    if (/^(data|blob|about):/i.test(urlStr)) return true;
    let u;
    try {
      u = new URL(urlStr);
    } catch {
      return false;
    }
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol)) return false;
    const host = u.hostname;
    if (!cache.has(host)) {
      cache.set(
        host,
        assertSafeUrl(`https://${host}`).then(() => true, () => false)
      );
    }
    return cache.get(host);
  };
}

export async function renderMobilePage(url) {
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent(MOBILE_UA);
    await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    const allowed = createRequestGuard();
    await page.setRequestInterception(true);
    page.on('request', async (req) => {
      try {
        if (await allowed(req.url())) await req.continue();
        else await req.abort('blockedbyclient');
      } catch {
        // request pehle hi handle ho chuki ho to ignore karein
      }
    });

    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 1500));

    return await page.evaluate(() => {
      const isVisible = (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
      };
      const label = (el) => {
        let s = el.tagName.toLowerCase();
        if (el.id) s += '#' + el.id;
        else if (typeof el.className === 'string' && el.className.trim()) {
          s += '.' + el.className.trim().split(/\s+/)[0];
        }
        return s;
      };

      let total = 0;
      let small = 0;
      const smallSamples = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.textContent.trim();
        const el = node.parentElement;
        if (!text || !el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || !isVisible(el)) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        total += text.length;
        if (size < 12) {
          small += text.length;
          if (smallSamples.length < 3) smallSamples.push(label(el) + ' (' + size + 'px)');
        }
      }

      const targets = [...document.querySelectorAll(
        'a[href],button,input:not([type="hidden"]),select,textarea,[role="button"]'
      )]
        .filter(isVisible)
        .filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline'));

      const smallTargets = targets.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      });

      return {
        overflow: {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        },
        fonts: { totalChars: total, smallChars: small, samples: smallSamples },
        taps: {
          total: targets.length,
          small: smallTargets.length,
          samples: smallTargets.slice(0, 3).map((el) => {
            const r = el.getBoundingClientRect();
            return label(el) + ' (' + Math.round(r.width) + 'x' + Math.round(r.height) + 'px)';
          }),
        },
        wordCount: document.body.innerText.split(/\s+/).filter(Boolean).length,
      };
    });
  } finally {
    await browser.close().catch(() => {});
  }
}