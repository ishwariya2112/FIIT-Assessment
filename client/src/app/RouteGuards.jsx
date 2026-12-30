import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

function FullPageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FD]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-[#2F2D7D] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-[#667085]">Loading FIIT Portal...</p>
      </div>
    </div>
  );
}

export function getPostAuthRoute(user, onboarding) {
  if (!user) return '/login';
  if (user.role === 'admin') return '/admin';
  if (!onboarding?.termsAccepted) return '/terms';
  if (user.role !== 'trainer' && !onboarding?.profileCompleted) return '/profile';
  return '/dashboard';
}

export function RequireAuth({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function RequireOnboarded({ children }) {
  const { user, onboarding, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (!onboarding?.termsAccepted) return <Navigate to="/terms" replace />;
  if (user.role !== 'trainer' && !onboarding?.profileCompleted) return <Navigate to="/profile" replace />;
  return children;
}

export function RequireAdmin({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

export function RedirectIfAuthenticated({ children }) {
  const { user, onboarding, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  if (user) return <Navigate to={getPostAuthRoute(user, onboarding)} replace />;
  return children;
}
