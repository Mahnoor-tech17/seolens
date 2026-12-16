import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import AdminNav from '../../components/admin/AdminNav.jsx';
import StatusLabel from '../../components/user/StatusLabel.jsx';
import { ErrorState, PageLoader } from '../../components/common/States.jsx';
import { adminApi, getErrorMessage } from '../../services/api.js';
import { formatDateTime, hostOf } from '../../lib/format.js';

function Section({ title, empty, children, isEmpty }) {
  return (
    <div className="mt-12">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="mt-4">
        {isEmpty ? (
          <p className="border border-dashed border-line px-6 py-8 text-center text-sm text-muted">{empty}</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">{children}</ul>
        )}
      </div>
    </div>
  );
}

export default function Activity() {
  const activity = useQuery({
    queryKey: ['admin', 'activity'],
    queryFn: adminApi.activity,
    refetchInterval: 15000,
  });

  const logs = activity.data?.logs ?? [];
  const audits = activity.data?.recentAudits ?? [];
  const errors = activity.data?.errors ?? [];

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
        Activity
      </Reveal>
      <div className="mt-8">
        <AdminNav />
      </div>

      {activity.isLoading ? (
        <PageLoader />
      ) : activity.isError ? (
        <div className="mt-10">
          <ErrorState message={getErrorMessage(activity.error)} onRetry={() => activity.refetch()} />
        </div>
      ) : (
        <>
          <Section title="Recent audits" empty="No audits have run yet." isEmpty={audits.length === 0}>
            {audits.map((a) => (
              <li key={a.id} className="grid gap-x-6 gap-y-1 px-1 py-4 text-sm sm:px-3 md:grid-cols-[1fr_9rem_9rem]">
                <Link to={`/app/audits/${a.id}`} className="min-w-0 truncate font-medium underline-offset-4 hover:underline">
                  {hostOf(a.website?.url)}
                </Link>
                <StatusLabel status={a.status} />
                <p className="text-muted">{formatDateTime(a.startedAt)}</p>
              </li>
            ))}
          </Section>

          <Section title="Errors" empty="No failed audits." isEmpty={errors.length === 0}>
            {errors.map((a) => (
              <li key={a.id} className="px-1 py-4 text-sm sm:px-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link to={`/app/audits/${a.id}`} className="font-medium underline-offset-4 hover:underline">
                    {hostOf(a.website?.url)}
                  </Link>
                  <span className="text-muted">{formatDateTime(a.finishedAt || a.startedAt)}</span>
                </div>
                <p className="mt-1 break-words text-muted">{a.error || 'No error message was saved.'}</p>
              </li>
            ))}
          </Section>

          <Section title="Account and site activity" empty="Nothing logged yet." isEmpty={logs.length === 0}>
            {logs.map((l) => (
              <li key={l.id} className="grid gap-x-6 gap-y-1 px-1 py-4 text-sm sm:px-3 md:grid-cols-[10rem_1fr_9rem]">
                <p className="font-medium">{l.action}</p>
                <p className="min-w-0 break-words text-muted">
                  {l.user?.email ? `${l.user.email}. ` : ''}
                  {l.details || ''}
                </p>
                <p className="text-muted">{formatDateTime(l.createdAt)}</p>
              </li>
            ))}
          </Section>
        </>
      )}
    </section>
  );
}