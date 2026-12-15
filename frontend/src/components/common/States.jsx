import { Button } from './Button.jsx';

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.2" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-muted" role="status" aria-label="Loading">
      <Spinner className="h-6 w-6" />
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="border border-line px-6 py-10 text-center" role="alert">
      <p className="font-display text-lg font-semibold">Something went wrong</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="border border-dashed border-line px-6 py-14 text-center">
      <p className="font-display text-xl font-semibold">{title}</p>
      <div className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</div>
    </div>
  );
}