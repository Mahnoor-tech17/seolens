import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router';
import Layout from './components/common/Layout.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import NotFound from './pages/NotFound.jsx';
import Dashboard from './pages/user/Dashboard.jsx';
import NewAudit from './pages/user/NewAudit.jsx';
import Report from './pages/user/Report.jsx';
import History from './pages/user/History.jsx';
import Compare from './pages/user/Compare.jsx';
import Profile from './pages/user/Profile.jsx';
import Websites from './pages/user/Websites.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminUsers from './pages/admin/Users.jsx';
import AdminJobs from './pages/admin/Jobs.jsx';
import AdminActivity from './pages/admin/Activity.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<Dashboard />} />
            <Route path="/app/new" element={<NewAudit />} />
            <Route path="/app/audits/:id" element={<Report />} />
            <Route path="/app/websites" element={<Websites />} />
            <Route path="/app/history" element={<History />} />
            <Route path="/app/compare" element={<Compare />} />
            <Route path="/app/profile" element={<Profile />} />
          </Route>
          <Route element={<ProtectedRoute role="admin" />}>
            <Route path="/app/admin" element={<AdminDashboard />} />
            <Route path="/app/admin/users" element={<AdminUsers />} />
            <Route path="/app/admin/jobs" element={<AdminJobs />} />
            <Route path="/app/admin/activity" element={<AdminActivity />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}