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
            <Route path="/app/history" element={<History />} />
            <Route path="/app/compare" element={<Compare />} />
            <Route path="/app/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}