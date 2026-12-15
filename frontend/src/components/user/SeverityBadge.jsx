import { CircleAlert, Info, OctagonAlert, TriangleAlert } from 'lucide-react';
import { SEVERITY_LABELS } from '../../lib/format.js';

const styles = {
  CRITICAL: { Icon: OctagonAlert, cls: 'border bg-fg text-bg border-fg' },
  HIGH: { Icon: TriangleAlert, cls: 'border-2 border-fg text-fg' },
  MEDIUM: { Icon: CircleAlert, cls: 'border border-muted text-fg' },
  LOW: { Icon: Info, cls: 'border border-line text-muted' },
};

export default function SeverityBadge({ severity, className = '' }) {
  const s = styles[severity] || styles.LOW;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-xs font-medium ${s.cls} ${className}`}
    >
      <s.Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {SEVERITY_LABELS[severity] || severity}
    </span>
  );
}