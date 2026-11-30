import { Navigate } from 'react-router-dom';
import { Loader2 } from '@/lib/icons';
import { useAuth } from '@/contexts/AuthContext';

/** Only requires a signed-in user — modules are not gated by permission. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center min-vh-100">
        <span className="spinner-border spinner-border-lg text-success" role="status" />
        <Loader2 className="visually-hidden" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
