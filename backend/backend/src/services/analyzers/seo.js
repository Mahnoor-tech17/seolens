import * as cheerio from 'cheerio';

const MAX_URLS = 50;

function issue(severity, title, description, evidence, urls = []) {
  return {
    category: 'seo',
    severity,
    title,
    description,
    evidence,
    affectedUrls: urls.slice(0, MAX_URLS),
    recommendation: null,
  };
}

const sample = (arr, n = 3) => arr.slice(0, n).join(' | ');

export function analyzeSeo(crawl) {
  const issues = [];
  const home = crawl.pages[0];

  if (home.status >= 500) {
    issues.push(
      issue(
        'CRITICAL',
        'Homepage returns a server error',
        'The homepage returns a server error, so neither search engines nor visitors can see the site.',
        `HTTP status ${home.status}`,
        [home.finalUrl]
      )
    );
  }

  const htmlPages = crawl.pages
    .filter((p) => p.status === 200 && p.isHtml)
    .map((p) => ({ url: p.finalUrl, $: cheerio.load(p.html), headers: p.headers }));

  // Poori site noindex ya robots.txt se block
  const homeParsed = htmlPages.find((p) => p.url === home.finalUrl);
  const metaRobots = homeParsed ? homeParsed.$('meta[name="robots"]').attr('content') || '' : '';
  const xRobots = String(home.headers['x-robots-tag'] || '');
  if (/noindex/i.test(`${metaRobots} ${xRobots}`)) {
    issues.push(
      issue(
        'CRITICAL',
        'Site is blocked by noindex',
        'The homepage has a noindex directive, so search engines will not index it.',
        `robots meta: "${metaRobots}", X-Robots-Tag: "${xRobots}"`,
        [home.finalUrl]
      )
    );
  }
  if (crawl.robots.blocksAll) {
    issues.push(
      issue(
        'CRITICAL',
        'robots.txt blocks the whole site',
        'robots.txt keeps search engine crawlers out of the whole site.',
        `${crawl.robots.url} disallows all paths`,
        [crawl.robots.url]
      )
    );
  }

  // Titles
  const titles = htmlPages.map((p) => ({ url: p.url, text: p.$('title').first().text().trim() }));
  const noTitle = titles.filter((t) => !t.text);
  if (noTitle.length) {
    issues.push(
      issue(
        'HIGH',
        'Page title is missing',
        'These pages have no title tag or an empty one. The title matters most in search results.',
        `${noTitle.length} page(s) without a title: ${sample(noTitle.map((t) => t.url))}`,
        noTitle.map((t) => t.url)
      )
    );
  }
  const badLen = titles.filter((t) => t.text && (t.text.length < 30 || t.text.length > 60));
  if (badLen.length) {
    issues.push(
      issue(
        'LOW',
        'Page title length is not ideal',
        'The best titles are 30 to 60 characters. Short ones say little and long ones are cut off in search results.',
        sample(badLen.map((t) => `"${t.text}" (${t.text.length} chars)`)),
        badLen.map((t) => t.url)
      )
    );
  }
  const byTitle = new Map();
  for (const t of titles.filter((x) => x.text)) {
    const key = t.text.toLowerCase();
    byTitle.set(key, [...(byTitle.get(key) || []), t]);
  }
  const dupes = [...byTitle.values()].filter((g) => g.length > 1);
  if (dupes.length) {
    issues.push(
      issue(
        'MEDIUM',
        'Duplicate page titles',
        'Several pages share the same title, so search engines struggle to tell them apart.',
        sample(dupes.map((g) => `"${g[0].text}" on ${g.length} pages`)),
        dupes.flat().map((t) => t.url)
      )
    );
  }

  // Meta descriptions
  const descs = htmlPages.map((p) => ({
    url: p.url,
    text: (p.$('meta[name="description"]').attr('content') || '').trim(),
  }));
  const noDesc = descs.filter((d) => !d.text);
  if (noDesc.length) {
    issues.push(
      issue(
        'MEDIUM',
        'Meta description is missing',
        'These pages have no meta description, so search engines pick their own snippet.',
        `${noDesc.length} page(s) without a meta description: ${sample(noDesc.map((d) => d.url))}`,
        noDesc.map((d) => d.url)
      )
    );
  }
  const badDesc = descs.filter((d) => d.text && (d.text.length < 70 || d.text.length > 160));
  if (badDesc.length) {
    issues.push(
      issue(
        'MEDIUM',
        'Meta description length is not ideal',
        'A meta description should be 70 to 160 characters.',
        sample(badDesc.map((d) => `${d.text.length} characters: ${d.url}`)),
        badDesc.map((d) => d.url)
      )
    );
  }

  // Headings
  const noH1 = [];
  const multiH1 = [];
  const badOrder = [];
  for (const p of htmlPages) {
    const count = p.$('h1').length;
    if (count === 0) noH1.push(p.url);
    if (count > 1) multiH1.push(p.url);
    const levels = p.$('h1,h2,h3,h4,h5,h6')
      .map((_, el) => Number(el.name.charAt(1)))
      .get();
    for (let i = 1; i < levels.length; i++) {
      if (levels[i] - levels[i - 1] > 1) {
        badOrder.push(p.url);
        break;
      }
    }
  }
  if (noH1.length) {
    issues.push(
      issue('HIGH', 'H1 tag is missing', 'These pages have no H1 heading.', `${noH1.length} page(s): ${sample(noH1)}`, noH1)
    );
  }
  if (multiH1.length) {
    issues.push(
      issue('MEDIUM', 'More than one H1 tag', 'These pages have more than one H1. Each page should have only one.', `${multiH1.length} page(s): ${sample(multiH1)}`, multiH1)
    );
  }
  if (badOrder.length) {
    issues.push(
      issue('LOW', 'Gap in heading order', 'Heading levels are skipped (for example H2 straight to H4).', `${badOrder.length} page(s): ${sample(badOrder)}`, badOrder)
    );
  }

  // Canonical aur Open Graph
  const noCanonical = htmlPages.filter((p) => !p.$('link[rel="canonical"]').attr('href')).map((p) => p.url);
  if (noCanonical.length) {
    issues.push(
      issue('LOW', 'Canonical tag is missing', 'A canonical tag prevents duplicate content problems.', `${noCanonical.length} page(s): ${sample(noCanonical)}`, noCanonical)
    );
  }
  const noOg = htmlPages.filter((p) => !p.$('meta[property="og:title"]').attr('content')).map((p) => p.url);
  if (noOg.length) {
    issues.push(
      issue('LOW', 'Open Graph tags are missing', 'Without Open Graph tags, link previews on social media look poor.', `${noOg.length} page(s): ${sample(noOg)}`, noOg)
    );
  }

  // Broken links
  const broken = crawl.pages.filter((p) => p.status === 0 || p.status >= 400);
  if (broken.length) {
    const lines = broken.map((b) => {
      const ref = crawl.pages.find((p) => p.links.includes(b.url));
      return `${b.url} -> ${b.status || 'no response'}${ref ? ` (link: ${ref.finalUrl})` : ''}`;
    });
    issues.push(
      issue(
        broken.length >= 5 ? 'HIGH' : 'MEDIUM',
        'Broken links',
        'The site has internal links that return errors.',
        sample(lines),
        broken.map((b) => b.url)
      )
    );
  }

  // robots.txt aur sitemap
  if (!crawl.robots.found) {
    issues.push(
      issue('LOW', 'robots.txt not found', 'The site has no robots.txt file.', `No 200 response from ${crawl.robots.url}`, [crawl.robots.url])
    );
  }
  if (!crawl.sitemap.found) {
    issues.push(
      issue('MEDIUM', 'sitemap.xml not found', 'A sitemap helps search engines find the pages of a site.', 'No sitemap.xml or sitemap listed in robots.txt was found', [])
    );
  }

  return issues;
}