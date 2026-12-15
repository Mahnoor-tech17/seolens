import { Outlet } from 'react-router';
import Navbar from './Navbar.jsx';

export default function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <div className="wrap flex flex-col gap-2 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>SEOLens. Website audits that show their evidence.</p>
          <p>{new Date().getFullYear()}</p>
        </div>
      </footer>
    </div>
  );
}