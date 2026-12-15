import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { findChrome } from './browser.js';

const TIMEOUT_MS = 150000;

export async function runLighthouse(url) {
  const chrome = await chromeLauncher.launch({
    chromePath: findChrome(),
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });

  let timer;
  try {
    const run = lighthouse(url, {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility'],
      maxWaitForLoad: 45000,
    });
    run.catch(() => {});

    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Lighthouse ne bohat der laga di (timeout)')), TIMEOUT_MS);
    });

    const result = await Promise.race([run, timeout]);
    const lhr = result && result.lhr;
    if (!lhr) throw new Error('Lighthouse ka natija nahi mila');
    if (lhr.runtimeError) {
      throw new Error(`Lighthouse page load nahi kar saka: ${lhr.runtimeError.message || lhr.runtimeError.code}`);
    }
    return lhr;
  } finally {
    clearTimeout(timer);
    try {
      await chrome.kill();
    } catch {
      // Windows par temp folder lock ho sakta hai, ignore karein
    }
  }
}