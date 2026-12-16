export const FINAL_STATUSES = ['COMPLETED', 'FAILED'];

export const STATUS_LABELS = {
  QUEUED: 'Queued',
  CRAWLING: 'Crawling',
  ANALYZING: 'Analyzing',
  GENERATING_REPORT: 'Writing report',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};

export const CATEGORY_LABELS = {
  seo: 'SEO',
  performance: 'Performance',
  accessibility: 'Accessibility',
  content: 'Content',
  mobile: 'Mobile',
  security: 'Security',
};

export const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export const SEVERITY_LABELS = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export function isFinal(status) {
  return FINAL_STATUSES.includes(status);
}

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function hostOf(url) {
  try {
    return new URL(url).host;
  } catch {
    return url || '';
  }
}

export function formatMs(ms) {
  if (ms === null || ms === undefined) return '-';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
}

export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return '-';
  const mb = bytes / 1048576;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}