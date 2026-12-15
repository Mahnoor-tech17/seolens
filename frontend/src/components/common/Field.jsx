import { useId } from 'react';

export default function Field({ label, hint, error, className = '', ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        className="h-11 w-full rounded-sm border border-line bg-bg px-3 text-sm placeholder:text-muted/70 focus:border-fg"
        {...props}
      />
      {error ? (
        <p className="mt-1.5 text-xs">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}