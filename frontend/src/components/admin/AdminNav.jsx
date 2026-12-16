import { NavLink } from 'react-router';

const links = [
  { to: '/app/admin', label: 'Overview', end: true },
  { to: '/app/admin/users', label: 'Users' },
  { to: '/app/admin/jobs', label: 'Jobs' },
  { to: '/app/admin/activity', label: 'Activity' },
];

export default function AdminNav() {
  return (
    <nav className="flex gap-6 overflow-x-auto border-b border-line" aria-label="Admin sections">
      {links.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) =>
            `-mb-px whitespace-nowrap border-b-2 py-3 text-sm transition-colors ${
              isActive ? 'border-fg font-medium text-fg' : 'border-transparent text-muted hover:text-fg'
            }`
          }
        >
          {l.label}
        </NavLink>
      ))}
    </nav>
  );
}