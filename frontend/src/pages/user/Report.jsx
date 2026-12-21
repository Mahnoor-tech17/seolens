import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Reveal from '../../components/common/Reveal.jsx';
import { Button, ButtonLink } from '../../components/common/Button.jsx';
import { ErrorState, PageLoader, Spinner } from '../../components/common/States.jsx';
import AuditProgress from '../../components/user/AuditProgress.jsx';
import ScoreGauge from '../../components/user/ScoreGauge.jsx';
import ScoreBar from '../../components/user/ScoreBar.jsx';
import SeverityBadge from '../../components/user/SeverityBadge.jsx';
import IssueTable from '../../components/user/IssueTable.jsx';
import ChatWidget from '../../components/user/ChatWidget.jsx';
import { CategoryRadar, IssuesByCategory } from '../../components/user/Charts.jsx';
import { auditsApi, getErrorMessage, reportsApi } from '../../services/api.js';
import { downloadBlob } from '../../lib/download.js';
import {
  CATEGORY_LABELS,
  SEVERITIES,
  formatBytes,
  formatDate,
  formatMs,
  hostOf,
  isFinal,
} from '../../lib/format.js';

const SKIPPED_LABELS = {
  performance: 'Speed checks (Lighthouse)',
  mobileRendering: 'Mobile rendering checks',
};

function Metric({ label, value }) {
  return (
    <div className="py-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export default function Report() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [chatOpen, setChatOpen] = useState(false);
  const [externalAsk, setExternalAsk] = useState(null);

  const query = useQuery({
    queryKey: ['audit', id],
    queryFn: () => auditsApi.get(id),
    refetchInterval: (q) => {
      const a = q.state.data?.audit;
      return a && !isFinal(a.status) ? 2500 : false;
    },
  });

  const audit = query.data?.audit;

  const again = useMutation({
    mutationFn: () => auditsApi.create({ websiteId: audit.websiteId }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['audits'] });
      navigate(`/app/audits/${data.audit.id}`);
    },
  });

  const exportPdf = useMutation({
    mutationFn: () => reportsApi.pdf(id),
    onSuccess: (blob) => {
      const date = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `seolens-${hostOf(audit?.website?.url) || 'report'}-${date}.pdf`);
    },
  });

  function askAboutIssue(issue) {
    const text = `Explain this issue in simple words and tell me how to fix it: ${issue.title} (${issue.category.toLowerCase()})`;
    setExternalAsk({ id: `${issue.id}-${Date.now()}`, text: text.slice(0, 500) });
    setChatOpen(true);
  }

  if (query.isLoading) return <PageLoader />;
  if (query.isError) {
    return (
      <section className="wrap py-16">
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => query.refetch()} />
      </section>
    );
  }
  if (!isFinal(audit.status)) return <AuditProgress audit={audit} />;

  if (audit.status === 'FAILED') {
    return (
      <section className="wrap py-16 sm:py-24">
        <div className="mx-auto max-w-xl">
          <Reveal as="h1" className="text-4xl font-semibold">This audit could not be completed.</Reveal>
          <Reveal as="p" delay={0.06} className="mt-4 text-muted">
            {audit.error || 'Something went wrong while auditing this website.'}
          </Reveal>
          {again.isError && <p className="mt-4 text-sm">{getErrorMessage(again.error)}</p>}
          <Reveal delay={0.12} className="mt-8 flex flex-wrap gap-3">
            <Button onClick={() => again.mutate()} disabled={again.isPending}>
              {again.isPending ? <Spinner className="h-4 w-4" /> : 'Try again'}
            </Button>
            <ButtonLink to="/app" variant="secondary">
              Back to overview
            </ButtonLink>
          </Reveal>
        </div>
      </section>
    );
  }

  const metrics = audit.metrics || {};
  const scores = audit.categoryScores || {};
  const issues = audit.issues || [];
  const counts = query.data.severityCounts || {};
  const perf = metrics.performance;
  const skipped = Object.entries(metrics.skipped || {});
  const suggestions = audit.suggestions?.title && audit.suggestions?.metaDescription ? audit.suggestions : null;
  const aiFailed = metrics.ai?.status === 'failed';

  return (
    <section className="wrap py-12 sm:py-16">
      <Link to="/app" className="text-sm text-muted transition-colors hover:text-fg">
        All audits
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <Reveal as="h1" className="break-words text-4xl font-semibold sm:text-5xl">
            {hostOf(audit.website?.url)}
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-3 text-sm text-muted">
            {formatDate(audit.finishedAt || audit.startedAt)}, {audit.pagesScanned} page
            {audit.pagesScanned === 1 ? '' : 's'} read
          </Reveal>
        </div>
        <Reveal delay={0.1} className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => exportPdf.mutate()} disabled={exportPdf.isPending}>
            {exportPdf.isPending ? <Spinner className="h-4 w-4" /> : 'Export PDF'}
          </Button>
          <Button variant="secondary" onClick={() => again.mutate()} disabled={again.isPending}>
            {again.isPending ? <Spinner className="h-4 w-4" /> : 'Audit again'}
          </Button>
        </Reveal>
      </div>

      {exportPdf.isError && (
        <p className="mt-6 border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
          {getErrorMessage(exportPdf.error)}
        </p>
      )}

      <div className="mt-10 grid gap-6 lg:grid-cols-12">
        <Reveal className="flex flex-col items-center border border-line p-8 lg:col-span-4">
          <ScoreGauge value={audit.overallScore ?? 0} />
          <p className="mt-5 text-center text-sm text-muted">
            Overall score, a weighted average of the areas checked.
          </p>
        </Reveal>
        <Reveal delay={0.08} className="border border-line p-8 lg:col-span-8">
          <h2 className="text-xl font-semibold">Score by area</h2>
          <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {Object.entries(scores).map(([key, value], i) => (
              <ScoreBar key={key} label={CATEGORY_LABELS[key] || key} value={value} delay={i * 0.06} />
            ))}
          </div>
        </Reveal>
      </div>

      {skipped.length > 0 && (
        <Reveal className="mt-6 border border-line bg-surface px-5 py-4 text-sm">
          <p className="font-medium">Some checks could not run</p>
          <ul className="mt-1 space-y-1 text-muted">
            {skipped.map(([key, reason]) => (
              <li key={key}>
                {SKIPPED_LABELS[key] || key}: {reason}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">These areas are left out of the overall score.</p>
        </Reveal>
      )}

      {aiFailed && (
        <Reveal className="mt-6 border border-line bg-surface px-5 py-4 text-sm">
          <p className="font-medium">Plain-language explanations are not available for this audit</p>
          <p className="mt-1 text-muted">
            The AI step did not finish. All scores and findings below are unaffected.
          </p>
        </Reveal>
      )}

      <Reveal className="mt-6 grid grid-cols-2 divide-x divide-y divide-line border border-line sm:grid-cols-4 sm:divide-y-0">
        {SEVERITIES.map((s) => (
          <div key={s} className="p-5">
            <SeverityBadge severity={s} />
            <p className="mt-3 font-display text-4xl font-semibold tabular-nums">{counts[s] || 0}</p>
          </div>
        ))}
      </Reveal>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Reveal className="border border-line p-6">
          <h2 className="text-xl font-semibold">Strengths and gaps</h2>
          <CategoryRadar scores={scores} />
        </Reveal>
        <Reveal delay={0.08} className="border border-line p-6">
          <h2 className="text-xl font-semibold">Where the issues are</h2>
          <div className="mt-4">
            <IssuesByCategory issues={issues} />
          </div>
        </Reveal>
      </div>

      {perf && (
        <Reveal className="mt-6 border border-line px-6 py-2">
          <h2 className="pt-4 text-xl font-semibold">Speed measurements</h2>
          <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-6">
            <Metric label="LCP" value={formatMs(perf.lcpMs)} />
            <Metric label="FCP" value={formatMs(perf.fcpMs)} />
            <Metric label="TBT" value={formatMs(perf.tbtMs)} />
            <Metric label="CLS" value={perf.cls === null || perf.cls === undefined ? '-' : perf.cls.toFixed(3)} />
            <Metric label="Speed Index" value={formatMs(perf.speedIndexMs)} />
            <Metric label="Page weight" value={formatBytes(perf.totalBytes)} />
          </dl>
          {perf.note && <p className="pb-4 text-xs text-muted">{perf.note}.</p>}
        </Reveal>
      )}

      {suggestions && (
        <Reveal className="mt-6 border border-line p-6">
          <h2 className="text-xl font-semibold">Suggested homepage title and description</h2>
          <dl className="mt-4 space-y-4">
            <div>
              <dt className="text-sm text-muted">Title ({suggestions.title.length} characters)</dt>
              <dd className="mt-1 font-medium">{suggestions.title}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">
                Meta description ({suggestions.metaDescription.length} characters)
              </dt>
              <dd className="mt-1 max-w-3xl">{suggestions.metaDescription}</dd>
            </div>
          </dl>
          {suggestions.reason && <p className="mt-4 text-sm text-muted">{suggestions.reason}</p>}
          <p className="mt-2 text-xs text-muted">
            Written by AI from your homepage content. Review before publishing.
          </p>
        </Reveal>
      )}

      <div className="mt-14">
        <h2 className="text-2xl font-semibold">Issues</h2>
        <div className="mt-6">
          <IssueTable issues={issues} onAskAI={askAboutIssue} />
        </div>
      </div>

      <ChatWidget
        auditId={audit.id}
        open={chatOpen}
        onOpenChange={setChatOpen}
        externalAsk={externalAsk}
      />
    </section>
  );
}