import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, ChevronDown, Search } from 'lucide-react';
import SeverityBadge from './SeverityBadge.jsx';
import { EmptyState } from '../common/States.jsx';
import { CATEGORY_LABELS, SEVERITIES, SEVERITY_LABELS } from '../../lib/format.js';

const MAX_LINKS = 10;

function IssueRow({ issue, open, onToggle, onAskAI }) {
  const urls = Array.isArray(issue.affectedUrls) ? issue.affectedUrls : [];
  return (
    <li>
      <div className="flex items-start">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-start gap-4 px-1 py-4 text-left transition-colors hover:bg-surface sm:px-3"
        >
          <SeverityBadge severity={issue.severity} className="mt-0.5 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{issue.title}</span>
            <span className="block text-sm text-muted">
              {CATEGORY_LABELS[issue.category] || issue.category}
              {urls.length > 0 && `, ${urls.length} page${urls.length === 1 ? '' : 's'}`}
            </span>
          </span>
          <ChevronDown
            className={`mt-1 h-4 w-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        {onAskAI && (
          <button
            type="button"
            onClick={() => onAskAI(issue)}
            aria-label={`Ask AI about: ${issue.title}`}
            title="Ask AI about this issue"
            className="my-3 ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-fg hover:bg-fg hover:text-bg"
          >
            <Bot className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-5 px-1 pb-6 pt-1 sm:px-3">
              {issue.description && <p className="max-w-3xl text-muted">{issue.description}</p>}

              {issue.aiExplanation && (
                <div>
                  <p className="text-sm font-medium">Explained simply</p>
                  <p className="mt-1 max-w-3xl">{issue.aiExplanation}</p>
                </div>
              )}

              {issue.evidence && (
                <div>
                  <p className="text-sm font-medium">Evidence from your pages</p>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words bg-surface px-4 py-3 font-mono text-xs leading-relaxed">
                    {issue.evidence}
                  </pre>
                </div>
              )}

              {urls.length > 0 && (
                <div>
                  <p className="text-sm font-medium">Affected pages</p>
                  <ul className="mt-2 space-y-1">
                    {urls.slice(0, MAX_LINKS).map((u) => (
                      <li key={u} className="truncate">
                        <a
                          href={u}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-xs text-muted underline underline-offset-4 hover:text-fg"
                        >
                          {u}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {urls.length > MAX_LINKS && (
                    <p className="mt-2 text-xs text-muted">and {urls.length - MAX_LINKS} more</p>
                  )}
                </div>
              )}

              {issue.recommendation && (
                <div className="border-l-2 border-fg pl-4">
                  <p className="text-sm font-medium">Recommended fix</p>
                  <p className="mt-1 max-w-3xl">{issue.recommendation}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export default function IssueTable({ issues, onAskAI }) {
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [openId, setOpenId] = useState(null);

  const counts = useMemo(() => {
    const c = {};
    for (const i of issues) c[i.severity] = (c[i.severity] || 0) + 1;
    return c;
  }, [issues]);

  const categories = useMemo(() => [...new Set(issues.map((i) => i.category))], [issues]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return issues.filter(
      (i) =>
        (severity === 'ALL' || i.severity === severity) &&
        (category === 'ALL' || i.category === category) &&
        (!q || [i.title, i.description, i.evidence].some((t) => (t || '').toLowerCase().includes(q)))
    );
  }, [issues, query, severity, category]);

  if (issues.length === 0) {
    return (
      <EmptyState title="No issues found">
        <p>None of the checks that ran found a problem on the pages we read.</p>
      </EmptyState>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by severity">
          {['ALL', ...SEVERITIES].map((s) => {
            const n = s === 'ALL' ? issues.length : counts[s] || 0;
            const active = severity === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setSeverity(s)}
                className={`h-9 rounded-sm border px-3 text-sm transition-colors ${
                  active ? 'border-fg bg-fg text-bg' : 'border-line hover:bg-surface'
                }`}
              >
                {s === 'ALL' ? 'All' : SEVERITY_LABELS[s]}{' '}
                <span className={active ? '' : 'text-muted'}>{n}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search issues"
              aria-label="Search issues"
              className="h-9 w-full rounded-sm border border-line bg-bg pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-fg sm:w-56"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by area"
            className="h-9 rounded-sm border border-line bg-bg px-3 text-sm focus:border-fg"
          >
            <option value="ALL">All areas</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c] || c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-6 border border-dashed border-line px-6 py-10 text-center text-sm text-muted">
          No issues match these filters.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {filtered.map((issue) => (
            <IssueRow
              key={issue.id}
              issue={issue}
              open={openId === issue.id}
              onToggle={() => setOpenId(openId === issue.id ? null : issue.id)}
              onAskAI={onAskAI}
            />
          ))}
        </ul>
      )}
    </div>
  );
}