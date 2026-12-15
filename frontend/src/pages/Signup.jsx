import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Reveal from '../components/common/Reveal.jsx';
import Field from '../components/common/Field.jsx';
import { Button } from '../components/common/Button.jsx';
import { Spinner } from '../components/common/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../services/api.js';

export default function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const passwordTooShort = form.password.length > 0 && form.password.length < 8;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signup(form.name.trim(), form.email.trim(), form.password);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <section className="wrap py-16 sm:py-24">
      <div className="mx-auto max-w-md">
        <Reveal as="h1" className="text-4xl font-semibold">Create your account</Reveal>
        <Reveal as="p" delay={0.05} className="mt-3 text-muted">
          Save your websites and keep every audit in one place.
        </Reveal>

        <Reveal as="form" delay={0.1} onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          <Field label="Name" autoComplete="name" value={form.name} onChange={set('name')} required />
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
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
            hint="At least 8 characters."
            error={passwordTooShort ? 'Password must be at least 8 characters.' : undefined}
            required
          />
          {error && (
            <p className="border border-line bg-surface px-3 py-2.5 text-sm" role="alert">
              {error}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={busy || form.name.trim().length < 2 || !form.email || form.password.length < 8}
          >
            {busy ? <Spinner className="h-4 w-4" /> : 'Create account'}
          </Button>
        </Reveal>

        <p className="mt-8 text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-fg underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}