import { auditModel } from '../models/audit.js';
import { crawlSite } from './crawler.js';
import { analyzeAll } from './analysis.js';
import { calculateScores } from './scoring.js';
import { addAiToIssues, aiModel, isAiEnabled } from './ai.js';

const MAX_PAGES = Number(process.env.AUDIT_MAX_PAGES) || 25;

const STAGE_PROGRESS = { static: 62, lighthouse: 70, mobile: 82 };

export async function runAudit(auditId) {
  const audit = await auditModel.findWithWebsite(auditId);
  if (!audit || audit.status !== 'QUEUED') return;

  try {
    await auditModel.update(auditId, { status: 'CRAWLING', progress: 5, startedAt: new Date() });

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
      progress: 60,
      pagesScanned: crawl.pages.length,
    });

    const analysis = await analyzeAll(crawl, {
      onStage: (stage) =>
        auditModel.update(auditId, { status: 'ANALYZING', progress: STAGE_PROGRESS[stage] }),
    });

    await auditModel.update(auditId, { status: 'GENERATING_REPORT', progress: 90 });

    // AI sirf explain karta hai. Fail ho jaye to audit phir bhi COMPLETED hota hai.
    let suggestions = null;
    let ai = { status: 'disabled' };
    if (isAiEnabled()) {
      try {
        const out = await addAiToIssues({
          url: audit.website.url,
          crawl,
          issues: analysis.issues,
        });
        suggestions = out.suggestions;
        ai = { status: 'done', model: aiModel(), explained: out.explained, total: out.total };
      } catch (err) {
        console.error(`[audit ${auditId}] AI nakam:`, err.message);
        ai = { status: 'failed' };
      }
    }

    const { categoryScores, overallScore } = calculateScores(analysis.issues, analysis.categories);
    const metrics = {
      ...analysis.metrics,
      ai,
      crawl: {
        pages: crawl.pages.length,
        robotsFound: crawl.robots.found,
        sitemapFound: crawl.sitemap.found,
        sitemapUrls: crawl.sitemap.urls.length,
        skippedByRobots: crawl.skippedByRobots,
        truncated: crawl.truncated,
      },
    };

    await auditModel.saveResults(auditId, {
      issues: analysis.issues,
      categoryScores,
      overallScore,
      pagesScanned: crawl.pages.length,
      metrics,
      suggestions,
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
        error: err.status ? err.message : 'An internal error occurred during the audit',
      })
      .catch(() => {});
  }
}