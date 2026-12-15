import { Link } from 'react-router';

export function LogoMark({ className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="14" cy="14" r="9" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M21 21l7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <rect x="9" y="15" width="3" height="4" fill="currentColor" />
      <rect x="13" y="11" width="3" height="8" fill="currentColor" />
      <rect x="17" y="13" width="3" height="6" fill="currentColor" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="SEOLens home">
      <LogoMark />
      <span className="font-display text-lg font-semibold tracking-tight">SEOLens</span>
    </Link>
  );
}