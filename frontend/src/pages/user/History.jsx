import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import Reveal from '../../components/common/Reveal.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState, ErrorState, PageLoader } from '../../components/common/States.jsx';
import StatusLabel from '../../components/user/StatusLabel.jsx';
import { auditsApi, getErrorMessage } from '../../services/api.js';
import {
  CATEGORY_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  formatDate,
  hostOf,
  isFinal,
} from '../../lib/format.js';

const PAGE_SIZE = 10;
const inputCls = 'h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm focus:border-fg';

const startOfDay = (d) => new Date(`${d}T00:00:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59`).toISOString();

function Control({ label, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

function Row({ audit, checked, onToggle }) {
  const running = !isFinal(audit.status);
  const hasScore = audit.overallScore !== null && audit.overallScore !== undefined;
  const canSelect = audit.status === 'COMPLETED';
  const issueCount = audit._count?.issues ?? 0;

  return (
    <li className="flex items-stretch">
      <label className="flex w-10 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          disabled={!canSelect}
          checked={checked}
          onChange={onToggle}
          aria-label={`Select the audit of ${hostOf(audit.website?.url)} for comparison`}
          className="h-4 w-4 accent-[var(--fg)] disabled:opacity-30"
        />
      </label>
      <Link
        to={`/app/audits/${audit.id}`}
        className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-5 pr-1 transition-colors hover:bg-surface sm:grid-cols-[1fr_10rem_4rem_8rem] sm:pr-3"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{audit.website?.name || hostOf(audit.website?.url)}</p>
          <p className="truncate font-mono text-xs text-muted">{audit.website?.url}</p>
        </div>
        <div className="order-3 col-span-2 sm:order-none sm:col-span-1">
          <StatusLabel status={audit.status} />
          {running && <p className="mt-1 text-xs text-muted">{audit.progress}% done</p>}
          {audit.status === 'FAILED' && audit.error && (
            <p className="mt-1 text-xs text-muted">{audit.error}</p>
          )}
        </div>
        <p className="text-right font-display text-3xl font-semibold tabular-nums sm:text-2xl">
          {hasScore ? audit.overallScore : <span className="text-muted">-</span>}
        </p>
        <div className="hidden text-right sm:block">
          <p className="text-sm">{formatDate(audit.startedAt)}</p>
          {audit.status === 'COMPLETED' && (
            <p className="text-xs text-muted">
              {issueCount} issue{issueCount === 1 ? '' : 's'}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}

export default function History() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const search = params.get('search') || '';
  const severity = params.get('severity') || '';
  const category = params.get('category') || '';
  const from = params.get('from') || '';
  const to = params.get('to') || '';
  const sort = params.get('sort') || 'date';
  const order = params.get('order') || 'desc';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [searchText, setSearchText] = useState(search);
  const [selected, setSelected] = useState([]);

  function update(changes, keepPage = false) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (!keepPage) next.delete('page');
        return next;
      },
      { replace: true }
    );
  }

  // Search box mein likhte waqt har harf par request na jaye
  useEffect(() => {
    if (searchText.trim() === search) return;
    const t = setTimeout(() => update({ search: searchText.trim() }), 350);
    return () => clearTimeout(t);
  }, [searchText]); // eslint-disable-line react-hooks/exhaustive-deps

  const queryParams = {
    page,
    limit: PAGE_SIZE,
    sort,
    order,
    ...(search && { search }),
    ...(severity && { severity }),
    ...(category && { category }),
    ...(from && { from: startOfDay(from) }),
    ...(to && { to: endOfDay(to) }),
  };

  const query = useQuery({
    queryKey: ['audits', 'history', queryParams],
    queryFn: () => auditsApi.list(queryParams),
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.audits?.some((a) => !isFinal(a.status)) ? 3000 : false),
  });

  const audits = query.data?.audits ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(search || severity || category || from || to);

  function toggle(audit) {
    setSelected((prev) => {
      if (prev.some((a) => a.id === audit.id)) return prev.filter((a) => a.id !== audit.id);
      return prev.length >= 2 ? [prev[1], audit] : [...prev, audit];
    });
  }

  const sameSite = selected.length === 2 && selected[0].website?.id === selected[1].website?.id;

  function goCompare() {
    const [older, newer] = [...selected].sort((x, y) => new Date(x.startedAt) - new Date(y.startedAt));
    navigate(`/app/compare?a=${older.id}&b=${newer.id}`);
  }

  function clearFilters() {
    setSearchText('');
    setParams({}, { replace: true });
  }

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">History</Reveal>
      <Reveal as="p" delay={0.06} className="mt-3 max-w-xl text-muted">
        Every audit you have run. Tick two audits of the same website to see what changed between them.
      </Reveal>

      <Reveal delay={0.1} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <Control label="Website" className="lg:col-span-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search by name or address"
              className={`${inputCls} pl-9`}
            />
          </div>
        </Control>
        <Control label="Severity found">
          <select value={severity} onChange={(e) => update({ severity: e.target.value })} className={inputCls}>
            <option value="">Any</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {SEVERITY_LABELS[s]}
              </option>
            ))}
          </select>
        </Control>
        <Control label="Area">
          <select value={category} onChange={(e) => update({ category: e.target.value })} className={inputCls}>
            <option value="">Any</option>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Control>
        <Control label="From">
          <input type="date" value={from} max={to || undefined} onChange={(e) => update({ from: e.target.value })} className={inputCls} />
        </Control>
        <Control label="To">
          <input type="date" value={to} min={from || undefined} onChange={(e) => update({ to: e.target.value })} className={inputCls} />
        </Control>
      </Reveal>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-2">
          <Control label="Sort by">
            <select value={sort} onChange={(e) => update({ sort: e.target.value })} className={`${inputCls} w-36`}>
              <option value="date">Date</option>
              <option value="score">Score</option>
            </select>
          </Control>
          <button
            type="button"
            onClick={() => update({ order: order === 'desc' ? 'asc' : 'desc' })}
            aria-label={order === 'desc' ? 'Sorted high to low. Switch to low to high' : 'Sorted low to high. Switch to high to low'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line hover:bg-surface"
          >
            {order === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted">
          <span>
            {total} audit{total === 1 ? '' : 's'}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="underline underline-offset-4 hover:text-fg">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {selected.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border border-fg px-4 py-3" role="status">
          <p className="text-sm">
            {selected.length === 1
              ? '1 audit selected. Pick one more of the same website.'
              : sameSite
                ? '2 audits selected.'
                : 'These two are from different websites. Pick two audits of the same website.'}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
              Clear
            </Button>
            <Button size="sm" disabled={!sameSite} onClick={goCompare}>
              Compare
            </Button>
          </div>
        </div>
      )}

      <div className="mt-6">
        {query.isLoading ? (
          <PageLoader />
        ) : query.isError ? (
          <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
        ) : audits.length === 0 ? (
          <EmptyState title={hasFilters ? 'No audits match these filters' : 'No audits yet'}>
            <p>
              {hasFilters
                ? 'Try removing a filter or widening the dates.'
                : 'Run your first audit and it will show up here.'}
            </p>
          </EmptyState>
        ) : (
          <ul className={`divide-y divide-line border-y border-line transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}>
            {audits.map((a) => (
              <Row
                key={a.id}
                audit={a}
                checked={selected.some((s) => s.id === a.id)}
                onToggle={() => toggle(a)}
              />
            ))}
          </ul>
        )}
      </div>

      {total > PAGE_SIZE && (
        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => update({ page: String(page - 1) }, true)}
          >
            Previous
          </Button>
          <p className="text-sm text-muted">
            Page {page} of {totalPages}
          </p>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => update({ page: String(page + 1) }, true)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}