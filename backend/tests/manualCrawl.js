import { crawlSite } from '../src/services/crawler.js';
import { analyzeSeo } from '../src/services/analyzers/seo.js';
import { analyzeSecurity } from '../src/services/analyzers/security.js';
import { calculateScores, countBySeverity } from '../src/services/scoring.js';

const url = process.argv[2];
if (!url) {
  console.log('Istemal: node tests/manualCrawl.js https://example.com');
  process.exit(1);
}

try {
  const crawl = await crawlSite(url, {
    maxPages: 10,
    onProgress: (n, max, u) => console.log(`[${n}/${max}] ${u}`),
  });

  const issues = [...analyzeSeo(crawl), ...(await analyzeSecurity(crawl))];
  const { categoryScores, overallScore } = calculateScores(issues, ['seo', 'security']);

  console.log('\n=== NATIJA ===');
  console.log('Pages crawl hue:', crawl.pages.length);
  console.log('robots.txt mili:', crawl.robots.found, '| sitemap mili:', crawl.sitemap.found);
  console.log('Scores:', categoryScores, '| Overall:', overallScore);
  console.log('Issues:', countBySeverity(issues));
  console.log('');
  for (const i of issues) {
    console.log(`[${i.severity}] (${i.category}) ${i.title}`);
    console.log(`    Evidence: ${i.evidence}`);
    console.log(`    URLs: ${i.affectedUrls.slice(0, 3).join(', ')}`);
  }
} catch (err) {
  console.log('Audit nahi ho saka:', err.message);
}