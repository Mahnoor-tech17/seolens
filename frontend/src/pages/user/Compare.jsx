import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Minus } from 'lucide-react';
import Reveal from '../../components/common/Reveal.jsx';
import { Button, ButtonLink } from '../../components/common/Button.jsx';
import { EmptyState, ErrorState, PageLoader } from '../../components/common/States.jsx';
import SeverityBadge from '../../components/user/SeverityBadge.jsx';
import { auditsApi, getErrorMessage } from '../../services/api.js';
import { CATEGORY_LABELS, formatDate, hostOf } from '../../lib/format.js';

const selectCls = 'h-11 w-full rounded-sm border border-line bg-bg px-3 text-sm focus:border-fg';

const stamp = (v) =>
  new Date(v).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

function Change({ value, className = '' }) {
  if (value === null || value === undefined) return <span className="text-muted">-</span>;
  if (value === 0) {
    return (
      <span className={`inline-flex items-center gap-1 text-muted ${className}`}>
        <Minus className="h-4 w-4" aria-hidden="true" />0
      </span>
    );
  }
  const up = value > 0;
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${up ? '' : 'text-muted'} ${className}`}>
      {up ? <ArrowUp className="h-4 w-4" aria-hidden="true" /> : <ArrowDown className="h-4 w-4" aria-hidden="true" />}
      {up ? '+' : ''}
      {value}
    </span>
  );
}

function Picker({ onCompare }) {
  const audits = useQuery({
    queryKey: ['audits', 'completed-for-compare'],
    queryFn: () => auditsApi.list({ limit: 50, sort: 'date', order: 'desc' }),
  });
  const [sel, setSel] = useState({});

  const sites = useMemo(() => {
    const map = new Map();
    for (const a of audits.data?.audits ?? []) {
      if (a.status !== 'COMPLETED' || !a.website) continue;
      const entry = map.get(a.website.id) || { id: a.website.id, name: a.website.name, url: a.website.url, audits: [] };
      entry.audits.push(a);
      map.set(a.website.id, entry);
    }
    return [...map.values()].filter((s) => s.audits.length >= 2);
  }, [audits.data]);

  if (audits.isLoading) return <PageLoader />;
  if (audits.isError) {
    return <ErrorState message={getErrorMessage(audits.error)} onRetry={() => audits.refetch()} />;
  }
  if (sites.length === 0) {
    return (
      <EmptyState title="Nothing to compare yet">
        <p>Comparing needs two completed audits of the same website. Run another audit after you make some fixes.</p>
        <ButtonLink to="/app/new" className="mt-6">
          New audit
        </ButtonLink>
      </EmptyState>
    );
  }

  const siteId = sel.site ?? sites[0].id;
  const site = sites.find((s) => s.id === Number(siteId)) || sites[0];
  const afterId = Number(sel.after ?? site.audits[0].id);
  const beforeId = Number(sel.before ?? site.audits[1].id);

  function go() {
    const [older, newer] = [beforeId, afterId]
      .map((id) => site.audits.find((a) => a.id === id))
      .sort((x, y) => new Date(x.startedAt) - new Date(y.startedAt));
    onCompare(older.id, newer.id);
  }

  const option = (a) => `${stamp(a.startedAt)}, score ${a.overallScore ?? '-'}`;

  return (
    <div className="max-w-2xl space-y-6">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Website</span>
        <select value={site.id} onChange={(e) => setSel({ site: e.target.value })} className={selectCls}>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || hostOf(s.url)} ({s.audits.length} audits)
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">First audit</span>
          <select value={beforeId} onChange={(e) => setSel({ ...sel, site: site.id, before: e.target.value })} className={selectCls}>
            {site.audits.map((a) => (
              <option key={a.id} value={a.id}>
                {option(a)}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Second audit</span>
          <select value={afterId} onChange={(e) => setSel({ ...sel, site: site.id, after: e.target.value })} className={selectCls}>
            {site.audits.map((a) => (
              <option key={a.id} value={a.id}>
                {option(a)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Button size="lg" disabled={beforeId === afterId} onClick={go}>
        Compare
      </Button>
      {beforeId === afterId && <p className="text-sm text-muted">Pick two different audits.</p>}
    </div>
  );
}

function IssueList({ title, issues, empty }) {
  return (
    <div>
      <h3 className="text-xl font-semibold">
        {title} <span className="text-muted">{issues.length}</span>
      </h3>
      {issues.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {issues.map((i) => (
            <li key={`${i.category}-${i.title}-${i.id}`} className="flex items-start gap-3 py-3">
              <SeverityBadge severity={i.severity} className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-medium">{i.title}</p>
                <p className="text-sm text-muted">{CATEGORY_LABELS[i.category] || i.category}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Result({ a, b, onReset }) {
  const query = useQuery({ queryKey: ['compare', a, b], queryFn: () => auditsApi.compare(a, b) });

  if (query.isLoading) return <PageLoader />;
  if (query.isError) {
    return (
      <div className="space-y-4">
        <ErrorState message={getErrorMessage(query.error)} />
        <Button variant="secondary" onClick={onReset}>
          Choose different audits
        </Button>
      </div>
    );
  }

  const d = query.data;
  const rows = Object.entries(d.categories);
  const verdict =
    d.overallChange > 0 ? 'Your score went up.' : d.overallChange < 0 ? 'Your score went down.' : 'Your score did not change.';

  return (
    <div className="space-y-12">
      <Reveal className="grid gap-px border border-line bg-line sm:grid-cols-3">
        <div className="bg-bg p-6">
          <p className="text-sm text-muted">
            <Link to={`/app/audits/${d.before.id}`} className="underline underline-offset-4 hover:text-fg">
              First audit
            </Link>
            , {formatDate(d.before.startedAt)}
          </p>
          <p className="mt-2 font-display text-6xl font-semibold tabular-nums">{d.before.overallScore ?? '-'}</p>
        </div>
        <div className="bg-bg p-6">
          <p className="text-sm text-muted">
            <Link to={`/app/audits/${d.after.id}`} className="underline underline-offset-4 hover:text-fg">
              Second audit
            </Link>
            , {formatDate(d.after.startedAt)}
          </p>
          <p className="mt-2 font-display text-6xl font-semibold tabular-nums">{d.after.overallScore ?? '-'}</p>
        </div>
        <div className="bg-surface p-6">
          <p className="text-sm text-muted">Change</p>
          <p className="mt-2 font-display text-6xl font-semibold">
            <Change value={d.overallChange} className="[&_svg]:h-8 [&_svg]:w-8" />
          </p>
          <p className="mt-2 text-sm text-muted">{verdict}</p>
        </div>
      </Reveal>

      <Reveal>
        <h2 className="text-2xl font-semibold">Score by area</h2>
        <div className="mt-4 divide-y divide-line border-y border-line">
          <div className="grid grid-cols-[1fr_4rem_4rem_5rem] gap-4 py-3 text-sm text-muted">
            <span>Area</span>
            <span className="text-right">First</span>
            <span className="text-right">Second</span>
            <span className="text-right">Change</span>
          </div>
          {rows.map(([key, row]) => (
            <div key={key} className="grid grid-cols-[1fr_4rem_4rem_5rem] items-center gap-4 py-4">
              <span className="font-medium">{CATEGORY_LABELS[key] || key}</span>
              <span className="text-right tabular-nums">{row.before ?? '-'}</span>
              <span className="text-right tabular-nums">{row.after ?? '-'}</span>
              <span className="text-right tabular-nums">
                <Change value={row.change} />
              </span>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal className="grid gap-10 lg:grid-cols-2">
        <IssueList title="Fixed" issues={d.resolvedIssues} empty="No issues from the first audit were fixed." />
        <IssueList title="New" issues={d.newIssues} empty="No new issues appeared." />
      </Reveal>

      <p className="text-sm text-muted">
        {d.unchangedCount} issue{d.unchangedCount === 1 ? '' : 's'} appear in both audits.
      </p>

      <Button variant="secondary" onClick={onReset}>
        Compare other audits
      </Button>
    </div>
  );
}

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const a = params.get('a');
  const b = params.get('b');

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">Compare</Reveal>
      <Reveal as="p" delay={0.06} className="mt-3 max-w-xl text-muted">
        See what changed between two audits of the same website, area by area.
      </Reveal>
      <div className="mt-10">
        {a && b ? (
          <Result a={a} b={b} onReset={() => setParams({})} />
        ) : (
          <Picker onCompare={(x, y) => setParams({ a: String(x), b: String(y) })} />
        )}
      </div>
    </section>
  );
}