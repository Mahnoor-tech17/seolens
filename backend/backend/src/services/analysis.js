import { analyzeSeo } from './analyzers/seo.js';
import { analyzeSecurity } from './analyzers/security.js';
import { analyzeContent } from './analyzers/content.js';
import { analyzeAccessibility } from './analyzers/accessibility.js';
import { analyzePerformance } from './analyzers/performance.js';
import { analyzeMobile } from './analyzers/mobile.js';
import { runLighthouse } from './lighthouse.js';
import { renderMobilePage } from './browser.js';

const reason = (err) => String((err && err.message) || err).slice(0, 200);

export async function analyzeAll(crawl, { onStage } = {}) {
  const issues = [];
  const metrics = { skipped: {} };
  const categories = ['seo', 'security', 'content', 'accessibility', 'mobile'];
  const home = crawl.pages[0];
  const renderable = home.isHtml && home.status > 0 && home.status < 400;

  if (onStage) await onStage('static');
  issues.push(...analyzeSeo(crawl));
  issues.push(...(await analyzeSecurity(crawl)));

  const content = analyzeContent(crawl);
  issues.push(...content.issues);
  metrics.content = content.metrics;

  if (onStage) await onStage('lighthouse');
  let lhr = null;
  if (renderable) {
    try {
      lhr = await runLighthouse(home.finalUrl);
    } catch (err) {
      metrics.skipped.performance = reason(err);
    }
  } else {
    metrics.skipped.performance = 'Homepage is not an HTML page or returns an error';
  }

  const a11y = analyzeAccessibility(crawl, lhr);
  issues.push(...a11y.issues);
  metrics.accessibility = a11y.metrics;

  if (lhr) {
    const perf = analyzePerformance(crawl, lhr);
    issues.push(...perf.issues);
    metrics.performance = perf.metrics;
    categories.push('performance');
  }

  if (onStage) await onStage('mobile');
  let rendered = null;
  if (renderable) {
    try {
      rendered = await renderMobilePage(home.finalUrl);
    } catch (err) {
      metrics.skipped.mobileRendering = reason(err);
    }
  } else {
    metrics.skipped.mobileRendering = 'Homepage is not an HTML page or returns an error';
  }

  const mobile = analyzeMobile(crawl, rendered);
  issues.push(...mobile.issues);
  metrics.mobile = mobile.metrics;

  return { issues, metrics, categories };
}