import { Link } from 'react-router';
import { formatDateTime } from '../../lib/format.js';

const STATE_LABELS = {
  created: 'Queued',
  retry: 'Queued',
  queued: 'Queued',
  active: 'Running',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
  expired: 'Expired',
};

export default function JobsTable({ jobs }) {
  return (
    <div>
      <div className="hidden grid-cols-[5rem_7rem_1fr_9rem_9rem] gap-x-6 px-3 pb-2 text-sm text-muted md:grid">
        <span>Audit</span>
        <span>State</span>
        <span>Detail</span>
        <span>Created</span>
        <span>Started</span>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {jobs.map((j) => (
          <li
            key={j.id}
            className="grid gap-x-6 gap-y-1 px-1 py-4 text-sm sm:px-3 md:grid-cols-[5rem_7rem_1fr_9rem_9rem] md:items-center"
          >
            <p className="font-mono">
              {j.auditId ? (
                <Link to={`/app/audits/${j.auditId}`} className="underline underline-offset-4">
                  #{j.auditId}
                </Link>
              ) : (
                '-'
              )}
            </p>
            <p className={j.state === 'failed' ? 'font-medium' : ''}>{STATE_LABELS[j.state] || j.state}</p>
            <p className="min-w-0 break-words text-muted">{j.error || ''}</p>
            <p className="text-muted">{formatDateTime(j.createdOn)}</p>
            <p className="text-muted">{formatDateTime(j.startedOn)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}