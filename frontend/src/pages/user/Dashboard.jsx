import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Reveal from '../../components/common/Reveal.jsx';
import { ButtonLink } from '../../components/common/Button.jsx';
import { EmptyState, ErrorState, PageLoader } from '../../components/common/States.jsx';
import StatusLabel from '../../components/user/StatusLabel.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { auditsApi, getErrorMessage, websitesApi } from '../../services/api.js';
import { formatDate, hostOf, isFinal } from '../../lib/format.js';

function Stat({ label, value }) {
  return (
    <div className="py-5 sm:px-8 sm:first:pl-0">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-4xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function AuditRow({ audit, index }) {
  const running = !isFinal(audit.status);
  const hasScore = audit.overallScore !== null && audit.overallScore !== undefined;
  return (
    <Reveal delay={index * 0.04} y={12}>
      <Link
        to={`/app/audits/${audit.id}`}
        className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 px-1 py-5 transition-colors hover:bg-surface sm:grid-cols-[1fr_10rem_4rem_7rem] sm:px-3"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{audit.website?.name || hostOf(audit.website?.url)}</p>
          <p className="truncate font-mono text-xs text-muted">{audit.website?.url}</p>
        </div>
        <div className="order-3 col-span-2 sm:order-none sm:col-span-1">
          <StatusLabel status={audit.status} />
          {running && (
            <div className="mt-2 h-px w-full bg-line">
              <motion.div
                className="h-px bg-fg"
                initial={false}
                animate={{ width: `${audit.progress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          )}
          {audit.status === 'FAILED' && audit.error && (
            <p className="mt-1 text-xs text-muted">{audit.error}</p>
          )}
        </div>
        <p className="text-right font-display text-3xl font-semibold tabular-nums sm:text-2xl">
          {hasScore ? audit.overallScore : <span className="text-muted">-</span>}
        </p>
        <p className="hidden text-right text-sm text-muted sm:block">{formatDate(audit.startedAt)}</p>
      </Link>
    </Reveal>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  const audits = useQuery({
    queryKey: ['audits', 'recent'],
    queryFn: () => auditsApi.list({ limit: 8 }),
    refetchInterval: (query) =>
      query.state.data?.audits?.some((a) => !isFinal(a.status)) ? 3000 : false,
  });
  const websites = useQuery({ queryKey: ['websites'], queryFn: websitesApi.list });

  const list = audits.data?.audits ?? [];
  const latest = list.find((a) => a.overallScore !== null && a.overallScore !== undefined);
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <section className="wrap py-12 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
          Welcome back, {firstName}.
        </Reveal>
        <Reveal delay={0.08}>
          <ButtonLink to="/app/new" size="lg">
            New audit
          </ButtonLink>
        </Reveal>
      </div>

      <Reveal
        delay={0.12}
        className="mt-10 grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <Stat label="Audits run" value={audits.data ? audits.data.total : '-'} />
        <Stat label="Latest score" value={latest ? latest.overallScore : '-'} />
        <Stat label="Websites saved" value={websites.data ? websites.data.websites.length : '-'} />
      </Reveal>

      <div className="mt-14">
        <div className="flex items-baseline justify-between"><h2 className="text-2xl font-semibold">Recent audits</h2><Link to="/app/history" className="text-sm text-muted underline underline-offset-4 hover:text-fg">View all</Link></div>

        <div className="mt-4">
          {audits.isLoading ? (
            <PageLoader />
          ) : audits.isError ? (
            <ErrorState message={getErrorMessage(audits.error)} onRetry={() => audits.refetch()} />
          ) : list.length === 0 ? (
            <EmptyState title="No audits yet">
              <p>Enter a website address and SEOLens will crawl it, check it and score it.</p>
              <ButtonLink to="/app/new" className="mt-6">
                Run your first audit
              </ButtonLink>
            </EmptyState>
          ) : (
            <div className="divide-y divide-line border-y border-line">
              {list.map((a, i) => (
                <AuditRow key={a.id} audit={a} index={i} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}