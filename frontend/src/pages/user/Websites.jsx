import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import Field from '../../components/common/Field.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState, ErrorState, PageLoader, Spinner } from '../../components/common/States.jsx';
import { auditsApi, getErrorMessage, websitesApi } from '../../services/api.js';
import { formatDate, hostOf } from '../../lib/format.js';

function normalizeUrl(value) {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

function AddWebsite({ onDone }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: websitesApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['websites'] });
      onDone();
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  function onSubmit(e) {
    e.preventDefault();
    setError('');
    const address = normalizeUrl(url);
    create.mutate({ name: name.trim() || hostOf(address), url: address });
  }

  return (
    <form onSubmit={onSubmit} noValidate className="border-y border-line py-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
        <Field
          label="Name"
          placeholder="My shop"
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          hint="Optional. We use the address if you leave it empty."
        />
        <Field
          label="Website address"
          inputMode="url"
          placeholder="example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending || !url.trim()}>
            {create.isPending ? <Spinner className="h-4 w-4" /> : 'Save website'}
          </Button>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </div>
      {error && (
        <p className="mt-4 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function WebsiteRow({ website, index, auditDisabled, onAudit, onUpdate, onRemove }) {
  const [mode, setMode] = useState('view'); // view | edit | confirm
  const [name, setName] = useState(website.name);
  const [url, setUrl] = useState(website.url);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function startEdit() {
    setName(website.name);
    setUrl(website.url);
    setError('');
    setMode('edit');
  }

  async function save(e) {
    e.preventDefault();
    const body = {};
    if (name.trim() && name.trim() !== website.name) body.name = name.trim();
    const address = normalizeUrl(url);
    if (address && address !== website.url) body.url = address;

    if (Object.keys(body).length === 0) {
      setMode('view');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onUpdate(website.id, body);
      setMode('view');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    setError('');
    try {
      await onRemove(website.id);
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Reveal delay={index * 0.04} y={12} as="li" className="py-5">
      {mode === 'edit' ? (
        <form onSubmit={save} noValidate>
          <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
            <Field label="Name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            <Field
              label="Website address"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || !name.trim() || !url.trim()}>
                {busy ? <Spinner className="h-4 w-4" /> : 'Save changes'}
              </Button>
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setMode('view')}>
                Cancel
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{website.name || hostOf(website.url)}</p>
            <p className="truncate font-mono text-xs text-muted">{website.url}</p>
            <p className="mt-1 text-xs text-muted">Added {formatDate(website.createdAt)}</p>
          </div>

          {mode === 'confirm' ? (
            <div className="flex flex-wrap items-center gap-3" role="alertdialog" aria-label="Confirm delete">
              <p className="text-sm">Delete this website and all its audits?</p>
              <div className="flex gap-2">
                <Button size="sm" disabled={busy} onClick={confirmDelete}>
                  {busy ? <Spinner className="h-4 w-4" /> : 'Delete'}
                </Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => setMode('view')}>
                  Keep
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button size="sm" disabled={auditDisabled} onClick={() => onAudit(website.id)}>
                Audit now
              </Button>
              <Button size="sm" variant="secondary" onClick={startEdit}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setMode('confirm')}>
                Delete
              </Button>
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-4 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
          {error}
        </p>
      )}
    </Reveal>
  );
}

export default function Websites() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [auditError, setAuditError] = useState('');

  const websites = useQuery({ queryKey: ['websites'], queryFn: websitesApi.list });

  const update = useMutation({
    mutationFn: ({ id, body }) => websitesApi.update(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['websites'] }),
  });

  const remove = useMutation({
    mutationFn: (id) => websitesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['websites'] });
      queryClient.invalidateQueries({ queryKey: ['audits'] });
    },
  });

  const start = useMutation({
    mutationFn: (websiteId) => auditsApi.create({ websiteId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      navigate('/app');
    },
    onError: (err) => setAuditError(getErrorMessage(err)),
  });

  const list = websites.data?.websites ?? [];

  return (
    <section className="wrap py-12 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
            Your websites
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-4 text-muted">
            Sites you have audited are saved here automatically. Rename them, fix an address, or run a
            fresh audit in one click.
          </Reveal>
        </div>
        {!adding && (
          <Reveal delay={0.1}>
            <Button size="lg" onClick={() => setAdding(true)}>
              Add website
            </Button>
          </Reveal>
        )}
      </div>

      <AnimatePresence initial={false}>
        {adding && (
          <motion.div
            key="add"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-10 overflow-hidden"
          >
            <AddWebsite onDone={() => setAdding(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {auditError && (
        <p className="mt-8 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
          {auditError}
        </p>
      )}

      <div className="mt-10">
        {websites.isLoading ? (
          <PageLoader />
        ) : websites.isError ? (
          <ErrorState message={getErrorMessage(websites.error)} onRetry={() => websites.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="No saved websites yet">
            <p>Add a website here, or run an audit and it will be saved for you.</p>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {list.map((w, i) => (
              <WebsiteRow
                key={w.id}
                website={w}
                index={i}
                auditDisabled={start.isPending}
                onAudit={(id) => {
                  setAuditError('');
                  start.mutate(id);
                }}
                onUpdate={(id, body) => update.mutateAsync({ id, body })}
                onRemove={(id) => remove.mutateAsync(id)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}