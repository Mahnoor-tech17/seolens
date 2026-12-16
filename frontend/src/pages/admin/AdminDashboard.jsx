import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import AdminNav from '../../components/admin/AdminNav.jsx';
import StatsCards from '../../components/admin/StatsCards.jsx';
import { ErrorState, PageLoader } from '../../components/common/States.jsx';
import { adminApi, getErrorMessage } from '../../services/api.js';

const SECTIONS = [
  { to: '/app/admin/users', title: 'Users', text: 'See everyone who signed up. Block or remove accounts.' },
  { to: '/app/admin/jobs', title: 'Jobs', text: 'Watch queued, running and failed audit jobs.' },
  { to: '/app/admin/activity', title: 'Activity', text: 'Recent actions, audits and errors across the site.' },
];

export default function AdminDashboard() {
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: adminApi.stats,
    refetchInterval: 10000,
  });

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
        Admin
      </Reveal>
      <div className="mt-8">
        <AdminNav />
      </div>

      <div className="mt-10">
        {stats.isLoading ? (
          <PageLoader />
        ) : stats.isError ? (
          <ErrorState message={getErrorMessage(stats.error)} onRetry={() => stats.refetch()} />
        ) : (
          <Reveal>
            <StatsCards stats={stats.data?.stats} />
          </Reveal>
        )}
      </div>

      <ul className="mt-12 divide-y divide-line border-y border-line">
        {SECTIONS.map((s, i) => (
          <Reveal as="li" key={s.to} delay={i * 0.05} y={12}>
            <Link to={s.to} className="block px-1 py-5 transition-colors hover:bg-surface sm:px-3">
              <p className="font-display text-xl font-semibold">{s.title}</p>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}