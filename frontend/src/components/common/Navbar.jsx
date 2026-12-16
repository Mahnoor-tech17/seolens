import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { Button, ButtonLink } from './Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const userLinks = [
  { to: '/app', label: 'Overview', end: true },
  { to: '/app/new', label: 'New audit' },
  { to: '/app/websites', label: 'Websites' },
  { to: '/app/history', label: 'History' },
  { to: '/app/compare', label: 'Compare' },
];

const linkClass = ({ isActive }) =>
  `text-sm transition-colors ${isActive ? 'font-medium text-fg' : 'text-muted hover:text-fg'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  async function signOut() {
    close();
    await logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      <div className="wrap flex h-16 items-center justify-between">
        <div className="flex items-center gap-10">
          <Logo />
          {user && (
            <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
              {userLinks.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={linkClass}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {user ? (
            <>
              <NavLink
                to="/app/profile"
                className={({ isActive }) =>
                  `rounded-sm px-2 py-1 text-sm transition-colors hover:bg-surface ${
                    isActive ? 'font-medium text-fg' : 'text-muted hover:text-fg'
                  }`
                }
              >
                {user.name}
              </NavLink>
              <Button variant="secondary" size="sm" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink to="/signup" size="sm">
                Create account
              </ButtonLink>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm hover:bg-surface"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-line md:hidden"
          >
            <div className="wrap flex flex-col gap-1 py-4">
              {user ? (
                <>
                  {[...userLinks, { to: '/app/profile', label: 'Profile' }].map((l) => (
                    <NavLink
                      key={l.to}
                      to={l.to}
                      end={l.end}
                      onClick={close}
                      className={({ isActive }) =>
                        `rounded-sm px-2 py-2.5 text-sm ${isActive ? 'bg-surface font-medium' : 'text-muted'}`
                      }
                    >
                      {l.label}
                    </NavLink>
                  ))}
                  <div className="mt-3 flex items-center justify-between border-t border-line px-2 pt-4">
                    <span className="text-sm text-muted">{user.name}</span>
                    <Button variant="secondary" size="sm" onClick={signOut}>
                      Sign out
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex gap-2 pt-1">
                  <ButtonLink to="/login" variant="secondary" className="flex-1" onClick={close}>
                    Sign in
                  </ButtonLink>
                  <ButtonLink to="/signup" className="flex-1" onClick={close}>
                    Create account
                  </ButtonLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}