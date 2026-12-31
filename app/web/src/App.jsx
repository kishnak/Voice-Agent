import { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { ToastProvider, Spinner } from './components/ui.jsx';
import Layout from './components/Layout.jsx';

import Landing from './pages/Landing.jsx';
import FeaturesPage from './pages/FeaturesPage.jsx';
import PricingPage from './pages/PricingPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import HowItWorksPage from './pages/HowItWorksPage.jsx';
import CompliancePage from './pages/CompliancePage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import TermsOfService from './pages/TermsOfService.jsx';
import ShowcaseDemo from './pages/ShowcaseDemo.jsx';
import Auth from './pages/Auth.jsx';
import Onboarding from './pages/Onboarding.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Calls from './pages/Calls.jsx';
import CallDetail from './pages/CallDetail.jsx';
import TestCall from './pages/TestCall.jsx';
import Reception from './pages/Reception.jsx';
import Appointments from './pages/Appointments.jsx';
import Contacts from './pages/Contacts.jsx';
import Knowledge from './pages/Knowledge.jsx';
import Settings from './pages/Settings.jsx';
import Billing from './pages/Billing.jsx';
import Admin from './pages/Admin.jsx';

// Requires a logged-in user; sends users without a tenant to onboarding (unless admin).
function Protected({ children, allowNoTenant, adminOnly }) {
  const { user, tenant, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner label="Loading…" />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/app" replace />;
  if (user.role === 'admin') return children;
  if (!tenant && !allowNoTenant) return <Navigate to="/onboarding" replace />;
  return children;
}

export default function App() {
  const { user, tenant, loading } = useAuth();

  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={user ? <Navigate to="/app" replace /> : <Landing />} />
        <Route path="/demo" element={<ShowcaseDemo />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/compare/:slug" element={<ComparePage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/compliance" element={<CompliancePage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/test-3" element={<Navigate to="/demo" replace />} />
        <Route path="/login" element={user ? (user.role === 'admin' ? <Navigate to="/app/admin" replace /> : <Navigate to="/app" replace />) : <Auth mode="login" />} />
        <Route path="/admin-login" element={user ? (user.role === 'admin' ? <Navigate to="/app/admin" replace /> : <Navigate to="/app" replace />) : <Auth mode="admin" />} />
        <Route path="/signup" element={user ? (user.role === 'admin' ? <Navigate to="/app/admin" replace /> : <Navigate to="/app" replace />) : <Auth mode="signup" />} />

        <Route
          path="/onboarding"
          element={
            <Protected allowNoTenant>
              {tenant && !loading ? <Navigate to="/app" replace /> : <Onboarding />}
            </Protected>
          }
        />

        <Route path="/app" element={<Protected><Layout><Dashboard /></Layout></Protected>} />
        <Route path="/app/calls" element={<Protected><Layout><Calls /></Layout></Protected>} />
        <Route path="/app/calls/:id" element={<Protected><Layout><CallDetail /></Layout></Protected>} />
        {/* Customer Testing Portal: strictly authenticated; guests opening /app/test go cleanly to /demo */}
        <Route
          path="/app/test"
          element={
            user ? (
              <Protected>
                <Layout>
                  <TestCall />
                </Layout>
              </Protected>
            ) : loading ? (
              <Spinner label="Loading…" />
            ) : (
              <Navigate to="/demo" replace />
            )
          }
        />
        <Route path="/app/test-3" element={<Navigate to={user ? '/app/test' : '/demo'} replace />} />
        <Route path="/app/reception" element={<Protected><Layout><Reception /></Layout></Protected>} />
        <Route path="/app/appointments" element={<Protected><Layout><Appointments /></Layout></Protected>} />
        <Route path="/app/contacts" element={<Protected><Layout><Contacts /></Layout></Protected>} />
        <Route path="/app/knowledge" element={<Protected><Layout><Knowledge /></Layout></Protected>} />
        <Route path="/app/settings" element={<Protected><Layout><Settings /></Layout></Protected>} />
        <Route path="/app/billing" element={<Protected><Layout><Billing /></Layout></Protected>} />
        <Route path="/app/admin" element={<Protected adminOnly><Layout><Admin /></Layout></Protected>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
