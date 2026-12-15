import { useState } from 'react';
import Reveal from '../../components/common/Reveal.jsx';
import Field from '../../components/common/Field.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Spinner } from '../../components/common/States.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { formatDate } from '../../lib/format.js';

function Notice({ state }) {
  if (!state) return null;
  return (
    <p className="border border-line bg-surface px-3 py-2.5 text-sm" role={state.error ? 'alert' : 'status'}>
      {state.text}
    </p>
  );
}

export default function Profile() {
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameNote, setNameNote] = useState(null);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwNote, setPwNote] = useState(null);

  async function saveName(e) {
    e.preventDefault();
    setNameBusy(true);
    setNameNote(null);
    try {
      await updateProfile({ name: name.trim() });
      setNameNote({ text: 'Your name has been updated.' });
    } catch (err) {
      setNameNote({ error: true, text: getErrorMessage(err) });
    } finally {
      setNameBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    setPwBusy(true);
    setPwNote(null);
    try {
      await updateProfile({ currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      setPwNote({ text: 'Your password has been changed.' });
    } catch (err) {
      setPwNote({ error: true, text: getErrorMessage(err) });
    } finally {
      setPwBusy(false);
    }
  }

  const setP = (key) => (e) => setPw((p) => ({ ...p, [key]: e.target.value }));
  const mismatch = pw.confirm.length > 0 && pw.next !== pw.confirm;
  const nameChanged = name.trim().length >= 2 && name.trim() !== user.name;
  const pwReady = pw.current && pw.next.length >= 8 && pw.next === pw.confirm;

  return (
    <section className="wrap py-12 sm:py-16">
      <Reveal as="h1" className="text-4xl font-semibold sm:text-5xl">Profile</Reveal>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <Reveal delay={0.06} className="lg:col-span-4">
          <h2 className="text-xl font-semibold">Account</h2>
          <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Email</dt>
              <dd className="break-all text-right">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Role</dt>
              <dd className="capitalize">{user.role}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Member since</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
          </dl>
        </Reveal>

        <div className="space-y-12 lg:col-span-8">
          <Reveal delay={0.1} as="form" onSubmit={saveName} className="max-w-md space-y-5" noValidate>
            <h2 className="text-xl font-semibold">Your name</h2>
            <Field label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            <Notice state={nameNote} />
            <Button type="submit" disabled={nameBusy || !nameChanged}>
              {nameBusy ? <Spinner className="h-4 w-4" /> : 'Save name'}
            </Button>
          </Reveal>

          <Reveal delay={0.14} as="form" onSubmit={savePassword} className="max-w-md space-y-5 border-t border-line pt-12" noValidate>
            <h2 className="text-xl font-semibold">Change password</h2>
            <Field
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={pw.current}
              onChange={setP('current')}
            />
            <Field
              label="New password"
              type="password"
              autoComplete="new-password"
              value={pw.next}
              onChange={setP('next')}
              hint="At least 8 characters."
            />
            <Field
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={pw.confirm}
              onChange={setP('confirm')}
              error={mismatch ? 'The two passwords do not match.' : undefined}
            />
            <Notice state={pwNote} />
            <Button type="submit" disabled={pwBusy || !pwReady}>
              {pwBusy ? <Spinner className="h-4 w-4" /> : 'Change password'}
            </Button>
          </Reveal>
        </div>
      </div>
    </section>
  );
}