import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import AdminNav from '../../components/admin/AdminNav.jsx';
import JobsTable from '../../components/admin/JobsTable.jsx';
import { EmptyState, ErrorState, PageLoader } from '../../components/common/States.jsx';
import { adminApi, getErrorMessage } from '../../services/api.js';

const TABS = [
  { key: 'queued', label: 'Queued' },
  { key: 'running', label: 'Running' },
  { key: 'failed', label: 'Failed' },
];

export default function Jobs() {
  const [state, setState] = useState('queued');

  const jobs = useQuery({
    queryKey: ['admin', 'jobs', state],
    queryFn: () => adminApi.jobs({ state }),
    refetchInterval: 5000,
  });

  const counts = jobs.data?.counts || {};
  const list = jobs.data?.jobs ?? [];

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
        Jobs
      </Reveal>
      <div className="mt-8">
        <AdminNav />
      </div>

      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Filter jobs by state">
        {TABS.map((t) => {
          const active = state === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={active}
              onClick={() => setState(t.key)}
              className={`h-9 rounded-sm border px-3 text-sm transition-colors ${
                active ? 'border-fg bg-fg text-bg' : 'border-line hover:bg-surface'
              }`}
            >
              {t.label} <span className={active ? '' : 'text-muted'}>{counts[t.key] ?? '-'}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">This list refreshes every few seconds.</p>

      <div className="mt-6">
        {jobs.isLoading ? (
          <PageLoader />
        ) : jobs.isError ? (
          <ErrorState message={getErrorMessage(jobs.error)} onRetry={() => jobs.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title={`No ${state} jobs`}>
            <p>Nothing to show here right now.</p>
          </EmptyState>
        ) : (
          <JobsTable jobs={list} />
        )}
      </div>
    </section>
  );
}