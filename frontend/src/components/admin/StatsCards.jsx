const CARDS = [
  ['users', 'Users'],
  ['blockedUsers', 'Blocked users'],
  ['websites', 'Websites'],
  ['audits', 'Audits'],
  ['completedAudits', 'Completed audits'],
  ['failedAudits', 'Failed audits'],
  ['issues', 'Issues found'],
];

export default function StatsCards({ stats }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {CARDS.map(([key, label]) => (
        <div key={key} className="border border-line p-4">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-2 font-display text-3xl font-semibold">{stats?.[key] ?? 0}</dd>
        </div>
      ))}
    </dl>
  );
}
