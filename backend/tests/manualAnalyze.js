import { crawlSite } from '../src/services/crawler.js';
import { analyzeAll } from '../src/services/analysis.js';
import { calculateScores, countBySeverity } from '../src/services/scoring.js';

const url = process.argv[2];
if (!url) {
  console.log('Istemal: node tests/manualAnalyze.js https://example.com');
  process.exit(1);
}

try {
  const crawl = await crawlSite(url, { maxPages: 5 });
  console.log(`Crawl mukammal: ${crawl.pages.length} page(s)`);

  const t0 = Date.now();
  const { issues, metrics, categories } = await analyzeAll(crawl, {
    onStage: (s) => console.log(`-> ${s} stage shuru (${Math.round((Date.now() - t0) / 1000)}s)`),
  });
  const { categoryScores, overallScore } = calculateScores(issues, categories);

  console.log('\n=== NATIJA ===');
  console.log('Categories:', categoryScores, '| Overall:', overallScore);
  console.log('Issues:', countBySeverity(issues));
  console.log('Skipped:', metrics.skipped);
  console.log('\nMetrics:');
  console.log(JSON.stringify({ ...metrics, content: { ...metrics.content, perPage: undefined } }, null, 2));
  console.log('');
  for (const i of issues) {
    console.log(`[${i.severity}] (${i.category}) ${i.title}`);
    console.log(`    Evidence: ${i.evidence}`);
  }
} catch (err) {
  console.log('Analysis nahi ho saka:', err.message);
}