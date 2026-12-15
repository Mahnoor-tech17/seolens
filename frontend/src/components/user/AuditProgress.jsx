import { motion } from 'framer-motion';
import { CircleCheck } from 'lucide-react';
import Reveal from '../common/Reveal.jsx';
import { hostOf } from '../../lib/format.js';

const STAGES = [
  ['QUEUED', 'Waiting in the queue'],
  ['CRAWLING', 'Crawling your pages'],
  ['ANALYZING', 'Running the checks'],
  ['GENERATING_REPORT', 'Building your report'],
];

export default function AuditProgress({ audit }) {
  const current = Math.max(0, STAGES.findIndex(([s]) => s === audit.status));
  const progress = audit.progress || 0;

  return (
    <section className="wrap py-16 sm:py-24">
      <div className="mx-auto max-w-xl">
        <Reveal as="h1" className="text-4xl font-semibold">
          Auditing {hostOf(audit.website?.url)}
        </Reveal>
        <Reveal as="p" delay={0.06} className="mt-3 text-muted">
          This usually takes one to three minutes. You can leave this page. The audit keeps running and will be
          waiting in your overview.
        </Reveal>

        <Reveal delay={0.12} className="mt-10">
          <div className="flex items-end justify-between">
            <span className="font-display text-6xl font-semibold leading-none tabular-nums">{progress}%</span>
            {audit.pagesScanned > 0 && (
              <span className="text-sm text-muted">
                {audit.pagesScanned} page{audit.pagesScanned === 1 ? '' : 's'} read
              </span>
            )}
          </div>
          <div className="mt-4 h-1 w-full bg-surface-2">
            <motion.div
              className="h-full bg-fg"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </Reveal>

        <ol className="mt-10 space-y-4">
          {STAGES.map(([key, label], i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={key} className={`flex items-center gap-3 ${done || active ? '' : 'text-muted'}`}>
                {done ? (
                  <CircleCheck className="h-5 w-5" aria-hidden="true" />
                ) : active ? (
                  <span className="relative flex h-5 w-5 items-center justify-center" aria-hidden="true">
                    <span className="absolute h-3.5 w-3.5 animate-ping rounded-full bg-fg opacity-30" />
                    <span className="h-2.5 w-2.5 rounded-full bg-fg" />
                  </span>
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full border border-line" />
                  </span>
                )}
                <span className={active ? 'font-medium' : ''}>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}