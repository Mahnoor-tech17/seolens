import Reveal from '../components/common/Reveal.jsx';
import { ButtonLink } from '../components/common/Button.jsx';
import ScoreBar from '../components/user/ScoreBar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const checks = [
  ['SEO', 'Titles, meta descriptions, headings, broken links, sitemap, robots.txt, canonical and Open Graph tags.'],
  ['Performance', 'Lighthouse metrics (LCP, FCP, CLS, TBT, Speed Index), page weight and the biggest optimization opportunities.'],
  ['Accessibility', 'Missing alt text, unlabelled form fields, language declaration, ARIA problems and colour contrast.'],
  ['Content', 'Readability, thin pages and missing content blocks.'],
  ['Mobile usability', 'Viewport setup, behaviour at phone width, font sizes and tap targets.'],
  ['Security basics', 'HTTPS and certificate validity, key security headers and mixed content.'],
];

const steps = [
  ['Crawl', 'We read your homepage and follow internal links up to a page limit, respecting robots.txt and your sitemap.'],
  ['Analyze', 'Fixed checks run against what we actually fetched. Lighthouse and a real browser cover speed and mobile.'],
  ['Score', 'Every issue gets a severity from fixed rules written in code. Category scores follow from the issues, so a result can be reproduced.'],
  ['Explain', 'An AI model turns each detected issue into plain language and a recommended fix. It only sees issues we found, and it cannot add new ones.'],
];

const sample = [
  ['SEO', 64],
  ['Performance', 58],
  ['Accessibility', 81],
  ['Content', 77],
  ['Mobile', 69],
  ['Security', 83],
];

export default function Landing() {
  const { user } = useAuth();
  const startTo = user ? '/app/new' : '/signup';

  return (
    <>
      <section className="wrap pb-20 pt-16 sm:pb-28 sm:pt-24">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <Reveal as="h1" className="text-5xl font-semibold sm:text-6xl lg:text-7xl">
              Find what is holding your website back.
            </Reveal>
            <Reveal as="p" delay={0.08} className="mt-6 max-w-xl text-lg text-muted">
              Paste a URL. SEOLens crawls your site, checks SEO, speed, accessibility, content, mobile and
              security, then tells you what to fix first, with proof taken from your own pages.
            </Reveal>
            <Reveal delay={0.16} className="mt-9 flex flex-wrap gap-3">
              <ButtonLink to={startTo} size="lg">
                Audit a website
              </ButtonLink>
              {!user && (
                <ButtonLink to="/login" variant="secondary" size="lg">
                  Sign in
                </ButtonLink>
              )}
            </Reveal>
          </div>

          <Reveal delay={0.2} className="lg:col-span-5">
            <div className="border border-line bg-surface p-6 sm:p-8">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Example report</p>
                <p className="font-mono text-xs text-muted">example-store.com</p>
              </div>
              <div className="mt-6 flex items-end gap-3 border-b border-line pb-6">
                <span className="font-display text-7xl font-semibold leading-none tabular-nums">72</span>
                <span className="pb-1 text-sm text-muted">out of 100, overall</span>
              </div>
              <div className="mt-6 space-y-5">
                {sample.map(([label, value], i) => (
                  <ScoreBar key={label} label={label} value={value} delay={0.25 + i * 0.07} />
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="wrap py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <Reveal as="h2" className="text-3xl font-semibold sm:text-4xl">Six areas. One report.</Reveal>
              <Reveal as="p" delay={0.05} className="mt-4 max-w-sm text-muted">
                Each area gets its own score from 0 to 100, and the overall score is a weighted average of them.
              </Reveal>
            </div>
            <dl className="divide-y divide-line border-y border-line lg:col-span-8">
              {checks.map(([title, text], i) => (
                <Reveal
                  key={title}
                  delay={i * 0.04}
                  className="grid gap-1 py-6 sm:grid-cols-[11rem_1fr] sm:gap-6"
                >
                  <dt className="font-display text-lg font-semibold">{title}</dt>
                  <dd className="text-muted">{text}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="wrap py-20 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Reveal as="h2" className="text-3xl font-semibold sm:text-4xl">How an audit runs.</Reveal>
          </div>
          <ol className="space-y-10 lg:col-span-8">
            {steps.map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 0.04} className="flex gap-6">
                <span className="font-display text-5xl font-semibold leading-none text-line">{i + 1}</span>
                <div>
                  <h3 className="font-display text-xl font-semibold">{title}</h3>
                  <p className="mt-2 max-w-xl text-muted">{text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="wrap py-20 sm:py-28">
          <Reveal as="h2" className="max-w-2xl text-3xl font-semibold sm:text-4xl">
            Every finding points to the page it came from.
          </Reveal>
          <Reveal delay={0.1} className="mt-10 max-w-3xl border border-line">
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
              <span className="border border-fg px-2 py-0.5 text-xs font-semibold">High</span>
              <span className="font-display text-lg font-semibold">Page title is missing</span>
            </div>
            <div className="px-5 py-5">
              <p className="text-sm text-muted">
                Search engines use the title as the headline of your listing. These pages have none.
              </p>
              <pre className="mt-4 overflow-x-auto bg-surface px-4 py-3 font-mono text-xs leading-relaxed">
3 page(s) with no title tag: /pricing | /about | /contact
              </pre>
            </div>
          </Reveal>
          <Reveal as="p" delay={0.15} className="mt-6 max-w-2xl text-sm text-muted">
            Severity comes from fixed rules in code, never from the AI. The AI only explains what was detected
            and suggests a fix.
          </Reveal>
        </div>
      </section>

      <section className="border-t border-line bg-fg text-bg">
        <div className="wrap flex flex-col gap-8 py-16 sm:flex-row sm:items-center sm:justify-between">
          <Reveal as="h2" className="max-w-md text-3xl font-semibold sm:text-4xl">
            Run your first audit in a couple of minutes.
          </Reveal>
          <Reveal delay={0.1}>
            <ButtonLink to={startTo} variant="secondary" size="lg">
              {user ? 'Start an audit' : 'Create a free account'}
            </ButtonLink>
          </Reveal>
        </div>
      </section>
    </>
  );
}