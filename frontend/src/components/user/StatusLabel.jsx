import { CircleCheck, CircleX } from 'lucide-react';
import { STATUS_LABELS, isFinal } from '../../lib/format.js';

export default function StatusLabel({ status }) {
  const running = !isFinal(status);
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      {running ? (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-fg opacity-40" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-fg" />
        </span>
      ) : status === 'FAILED' ? (
        <CircleX className="h-4 w-4 text-muted" aria-hidden="true" />
      ) : (
        <CircleCheck className="h-4 w-4" aria-hidden="true" />
      )}
      <span className={status === 'FAILED' ? 'text-muted' : ''}>{STATUS_LABELS[status] || status}</span>
    </span>
  );
}