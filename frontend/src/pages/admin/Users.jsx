import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import { Button } from '../../components/common/Button.jsx';
import AdminNav from '../../components/admin/AdminNav.jsx';
import UsersTable from '../../components/admin/UsersTable.jsx';
import { EmptyState, ErrorState, PageLoader } from '../../components/common/States.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { adminApi, getErrorMessage } from '../../services/api.js';

const LIMIT = 15;

export default function Users() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Har key dabane par request na jaye, is liye thora ruk kar search lagti hai
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const users = useQuery({
    queryKey: ['admin', 'users', term, page],
    queryFn: () => adminApi.users({ search: term || undefined, page, limit: LIMIT }),
    placeholderData: keepPreviousData,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
  };

  const block = useMutation({
    mutationFn: (u) => adminApi.setBlocked(u.id, !u.isBlocked),
    onMutate: (u) => setBusyId(u.id),
    onSuccess: refresh,
    onError: (err) => setActionError(getErrorMessage(err)),
    onSettled: () => setBusyId(null),
  });

  const remove = useMutation({
    mutationFn: (u) => adminApi.removeUser(u.id),
    onMutate: (u) => setBusyId(u.id),
    onSuccess: refresh,
    onError: (err) => setActionError(getErrorMessage(err)),
    onSettled: () => setBusyId(null),
  });

  const list = users.data?.users ?? [];
  const total = users.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
        Users
      </Reveal>
      <div className="mt-8">
        <AdminNav />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email"
          aria-label="Search users"
          className="h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm placeholder:text-muted/70 focus:border-fg sm:w-72"
        />
        {users.data && (
          <p className="text-sm text-muted">
            {total} user{total === 1 ? '' : 's'}
          </p>
        )}
      </div>

      {actionError && (
        <p className="mt-6 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
          {actionError}
        </p>
      )}

      <div className="mt-6">
        {users.isLoading ? (
          <PageLoader />
        ) : users.isError ? (
          <ErrorState message={getErrorMessage(users.error)} onRetry={() => users.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="No users found">
            <p>{term ? 'No one matches that search.' : 'Nobody has signed up yet.'}</p>
          </EmptyState>
        ) : (
          <>
            <UsersTable
              users={list}
              currentUserId={me?.id}
              busyId={busyId}
              onToggleBlock={(u) => {
                setActionError('');
                block.mutate(u);
              }}
              onDelete={(u) => {
                setActionError('');
                remove.mutate(u);
              }}
            />
            {pages > 1 && (
              <div className="mt-6 flex items-center justify-between">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <p className="text-sm text-muted">
                  Page {page} of {pages}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}