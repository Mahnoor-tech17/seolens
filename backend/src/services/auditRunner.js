import { auditModel } from '../models/audit.js';
import { crawlSite } from './crawler.js';
import { analyzeSeo } from './analyzers/seo.js';
import { analyzeSecurity } from './analyzers/security.js';
import { calculateScores } from './scoring.js';

const MAX_PAGES = Number(process.env.AUDIT_MAX_PAGES) || 25;
// Jaise jaise nayi categories ke analyzers banenge, unke naam yahan add honge
const ANALYZED_CATEGORIES = ['seo', 'security'];

export async function runAudit(auditId) {
  const audit = await auditModel.findWithWebsite(auditId);
  if (!audit || audit.status !== 'QUEUED') return;

  try {
    await auditModel.update(auditId, { status: 'CRAWLING', progress: 5 });

    let chain = Promise.resolve();
    const crawl = await crawlSite(audit.website.url, {
      maxPages: MAX_PAGES,
      onProgress: (n, max) => {
        const progress = 5 + Math.round((n / max) * 55);
        chain = chain
          .then(() => auditModel.update(auditId, { progress, pagesScanned: n }))
          .catch(() => {});
      },
    });
    await chain;

    await auditModel.update(auditId, {
      status: 'ANALYZING',
      progress: 65,
      pagesScanned: crawl.pages.length,
    });

    const issues = [...analyzeSeo(crawl), ...(await analyzeSecurity(crawl))];

    // AI explanations Phase 5 mein yahan judengi
    await auditModel.update(auditId, { status: 'GENERATING_REPORT', progress: 85 });

    const { categoryScores, overallScore } = calculateScores(issues, ANALYZED_CATEGORIES);
    await auditModel.saveResults(auditId, {
      issues,
      categoryScores,
      overallScore,
      pagesScanned: crawl.pages.length,
    });

    await auditModel.update(auditId, {
      status: 'COMPLETED',
      progress: 100,
      finishedAt: new Date(),
    });
    console.log(`[audit ${auditId}] mukammal, score ${overallScore}`);
  } catch (err) {
    console.error(`[audit ${auditId}] nakam:`, err.message);
    await auditModel
      .update(auditId, {
        status: 'FAILED',
        finishedAt: new Date(),
        error: err.status ? err.message : 'Audit ke dauran andruni masla aa gaya',
      })
      .catch(() => {});
  }
}