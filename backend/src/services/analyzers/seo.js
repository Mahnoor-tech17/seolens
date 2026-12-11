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
        'Homepage server error deta hai',
        'Homepage khulne par server error wapis aata hai, is liye search engines aur visitors dono site nahi dekh sakte.',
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
        'Site noindex se block hai',
        'Homepage par noindex directive laga hai, jis se search engines site ko index nahi karenge.',
        `robots meta: "${metaRobots}", X-Robots-Tag: "${xRobots}"`,
        [home.finalUrl]
      )
    );
  }
  if (crawl.robots.blocksAll) {
    issues.push(
      issue(
        'CRITICAL',
        'robots.txt poori site block karta hai',
        'robots.txt search engine crawlers ko poori site se rokta hai.',
        `${crawl.robots.url} mein sab paths disallow hain`,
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
        'Page title missing hai',
        'In pages par title tag nahi hai ya khali hai. Title search results mein sab se ahem cheez hai.',
        `${noTitle.length} page(s) par title nahi: ${sample(noTitle.map((t) => t.url))}`,
        noTitle.map((t) => t.url)
      )
    );
  }
  const badLen = titles.filter((t) => t.text && (t.text.length < 30 || t.text.length > 60));
  if (badLen.length) {
    issues.push(
      issue(
        'LOW',
        'Page title ki lambai munasib nahi',
        'Behtareen titles 30 se 60 characters ke hote hain. Chhote titles kam maloomat dete hain aur lambe titles search results mein kat jate hain.',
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
        'Kai pages ka title bilkul ek jaisa hai, is se search engines ko pages mein farq karna mushkil hota hai.',
        sample(dupes.map((g) => `"${g[0].text}" ${g.length} pages par`)),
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
        'Meta description missing hai',
        'In pages par meta description nahi hai, is liye search engines khud koi bhi text snippet bana lete hain.',
        `${noDesc.length} page(s) par meta description nahi: ${sample(noDesc.map((d) => d.url))}`,
        noDesc.map((d) => d.url)
      )
    );
  }
  const badDesc = descs.filter((d) => d.text && (d.text.length < 70 || d.text.length > 160));
  if (badDesc.length) {
    issues.push(
      issue(
        'MEDIUM',
        'Meta description ki lambai munasib nahi',
        'Meta description 70 se 160 characters ke darmiyan honi chahiye.',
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
      issue('HIGH', 'H1 tag missing hai', 'In pages par koi H1 heading nahi hai.', `${noH1.length} page(s): ${sample(noH1)}`, noH1)
    );
  }
  if (multiH1.length) {
    issues.push(
      issue('MEDIUM', 'Aik se zyada H1 tags', 'In pages par ek se zyada H1 hai, jab ke har page par sirf ek hona chahiye.', `${multiH1.length} page(s): ${sample(multiH1)}`, multiH1)
    );
  }
  if (badOrder.length) {
    issues.push(
      issue('LOW', 'Heading order mein gap', 'Headings ka silsila toot raha hai (maslan H2 ke baad seedha H4).', `${badOrder.length} page(s): ${sample(badOrder)}`, badOrder)
    );
  }

  // Canonical aur Open Graph
  const noCanonical = htmlPages.filter((p) => !p.$('link[rel="canonical"]').attr('href')).map((p) => p.url);
  if (noCanonical.length) {
    issues.push(
      issue('LOW', 'Canonical tag missing hai', 'Canonical tag duplicate content ke masail se bachata hai.', `${noCanonical.length} page(s): ${sample(noCanonical)}`, noCanonical)
    );
  }
  const noOg = htmlPages.filter((p) => !p.$('meta[property="og:title"]').attr('content')).map((p) => p.url);
  if (noOg.length) {
    issues.push(
      issue('LOW', 'Open Graph tags missing hain', 'Open Graph tags ke baghair social media par links ka preview theek nahi dikhta.', `${noOg.length} page(s): ${sample(noOg)}`, noOg)
    );
  }

  // Broken links
  const broken = crawl.pages.filter((p) => p.status === 0 || p.status >= 400);
  if (broken.length) {
    const lines = broken.map((b) => {
      const ref = crawl.pages.find((p) => p.links.includes(b.url));
      return `${b.url} -> ${b.status || 'jawab nahi aaya'}${ref ? ` (link: ${ref.finalUrl})` : ''}`;
    });
    issues.push(
      issue(
        broken.length >= 5 ? 'HIGH' : 'MEDIUM',
        'Broken links',
        'Site ke andar aise links hain jo kholne par error dete hain.',
        sample(lines),
        broken.map((b) => b.url)
      )
    );
  }

  // robots.txt aur sitemap
  if (!crawl.robots.found) {
    issues.push(
      issue('LOW', 'robots.txt nahi mili', 'Site par robots.txt file maujood nahi.', `${crawl.robots.url} se 200 response nahi aaya`, [crawl.robots.url])
    );
  }
  if (!crawl.sitemap.found) {
    issues.push(
      issue('MEDIUM', 'sitemap.xml nahi mili', 'Sitemap search engines ko site ke pages dhoondne mein madad deti hai.', 'sitemap.xml ya robots.txt mein diya gaya sitemap nahi mila', [])
    );
  }

  return issues;
}