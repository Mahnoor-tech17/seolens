import { ButtonLink } from '../components/common/Button.jsx';

export default function NotFound() {
  return (
    <section className="wrap py-24 sm:py-32">
      <p className="eyebrow">Error 404</p>
      <h1 className="mt-3 text-5xl font-semibold">This page does not exist.</h1>
      <p className="mt-4 max-w-md text-muted">
        The link may be wrong, or the page may not be built yet.
      </p>
      <ButtonLink to="/" variant="secondary" className="mt-8">
        Back to home
      </ButtonLink>
    </section>
  );
}