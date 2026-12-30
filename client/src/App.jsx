import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './app/AuthContext.jsx';
import {
  RedirectIfAuthenticated,
  RequireAdmin,
  RequireAuth,
  RequireOnboarded,
} from './app/RouteGuards.jsx';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { RegisterPage } from './features/auth/RegisterPage.jsx';
import { TermsPage } from './features/terms/TermsPage.jsx';
import { ProfilePage } from './features/profile/ProfilePage.jsx';
import { DashboardPage } from './features/dashboard/DashboardPage.jsx';
import { PreStartPage } from './features/proctoring/PreStartPage.jsx';
import { ResultPage } from './features/results/ResultPage.jsx';

const LiveAssessmentPage = lazy(() =>
  import('./features/assessment/LiveAssessmentPage.jsx').then((m) => ({
    default: m.LiveAssessmentPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import('./features/admin/AdminDashboardPage.jsx').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);

function RouteLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FD]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-[#2F2D7D] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[#667085]">Loading FIIT Portal...</p>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 15000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
            <Route
              path="/"
              element={
                <RedirectIfAuthenticated>
                  <LoginPage />
                </RedirectIfAuthenticated>
              }
            />
            <Route
              path="/login"
              element={
                <RedirectIfAuthenticated>
                  <LoginPage />
                </RedirectIfAuthenticated>
              }
            />
            <Route
              path="/register"
              element={
                <RedirectIfAuthenticated>
                  <RegisterPage />
                </RedirectIfAuthenticated>
              }
            />
            <Route
              path="/terms"
              element={
                <RequireAuth>
                  <TermsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireOnboarded>
                  <DashboardPage />
                </RequireOnboarded>
              }
            />
            <Route
              path="/assessments/:id/instructions"
              element={
                <RequireOnboarded>
                  <PreStartPage />
                </RequireOnboarded>
              }
            />
            <Route
              path="/attempt/:id"
              element={
                <RequireOnboarded>
                  <LiveAssessmentPage />
                </RequireOnboarded>
              }
            />
            <Route
              path="/results/:attemptId"
              element={
                <RequireAuth>
                  <ResultPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminDashboardPage />
                </RequireAdmin>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
