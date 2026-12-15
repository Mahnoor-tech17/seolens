import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import Reveal from '../components/common/Reveal.jsx';
import Field from '../components/common/Field.jsx';
import { Button } from '../components/common/Button.jsx';
import { Spinner } from '../components/common/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../services/api.js';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/app';

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="wrap py-16 sm:py-24">
      <div className="mx-auto max-w-md">
        <Reveal as="h1" className="text-4xl font-semibold">Sign in</Reveal>
        <Reveal as="p" delay={0.05} className="mt-3 text-muted">
          Welcome back. Your audits are where you left them.
        </Reveal>

        <Reveal as="form" delay={0.1} onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={set('email')}
            required
          />
          <Field
            label="Password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={set('password')}
            required
          />
          {error && (
            <p className="border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy || !form.email || !form.password}>
            {busy ? <Spinner className="h-4 w-4" /> : 'Sign in'}
          </Button>
        </Reveal>

        <p className="mt-8 text-sm text-muted">
          New to SEOLens?{' '}
          <Link to="/signup" className="font-medium text-fg underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
    </section>
  );
}