import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import Field from '../../components/common/Field.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Spinner } from '../../components/common/States.jsx';
import { auditsApi, getErrorMessage, websitesApi } from '../../services/api.js';
import { hostOf } from '../../lib/format.js';

function normalizeUrl(value) {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export default function NewAudit() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const websites = useQuery({ queryKey: ['websites'], queryFn: websitesApi.list });

  const start = useMutation({
    mutationFn: (payload) => auditsApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      queryClient.invalidateQueries({ queryKey: ['websites'] });
      navigate('/app');
    },
    onError: (err) => setError(getErrorMessage(err)),
  });

  function onSubmit(e) {
    e.preventDefault();
    setError('');
    start.mutate({ url: normalizeUrl(url) });
  }

  const saved = websites.data?.websites ?? [];

  return (
    <section className="wrap py-12 sm:py-16">
      <div className="max-w-2xl">
        <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">
          Which website should we look at?
        </Reveal>
        <Reveal as="p" delay={0.06} className="mt-4 text-muted">
          An audit usually takes one to three minutes. We only read public pages, and addresses on private
          networks are refused.
        </Reveal>

        <Reveal as="form" delay={0.12} onSubmit={onSubmit} className="mt-10" noValidate>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field
              className="flex-1"
              label="Website address"
              type="text"
              inputMode="url"
              autoComplete="url"
              placeholder="example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <Button type="submit" size="md" disabled={start.isPending || !url.trim()}>
              {start.isPending ? <Spinner className="h-4 w-4" /> : 'Start audit'}
            </Button>
          </div>
          {error && (
            <p className="mt-4 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
              {error}
            </p>
          )}
        </Reveal>

        {saved.length > 0 && (
          <Reveal delay={0.18} className="mt-14">
            <h2 className="text-2xl font-semibold">Saved websites</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {saved.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{w.name || hostOf(w.url)}</p>
                    <p className="truncate font-mono text-xs text-muted">{w.url}</p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={start.isPending}
                    onClick={() => {
                      setError('');
                      start.mutate({ websiteId: w.id });
                    }}
                  >
                    Audit again
                  </Button>
                </li>
              ))}
            </ul>
          </Reveal>
        )}
      </div>
    </section>
  );
}