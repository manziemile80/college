import { Navigate } from 'react-router-dom';
import { Loader2 } from '@/lib/icons';
import { useAuth } from '@/contexts/AuthContext';
import { hasAnyPermission, type Permission } from '@/lib/permissions';

interface RequireAuthProps {
  children: React.ReactNode;
  /** Any one of these permissions grants access to the protected route. */
  permission?: Permission | Permission[];
}

/** Signed-in access plus an optional frontend permission boundary. */
export function RequireAuth({ children, permission }: RequireAuthProps) {
  const { user, permissions, loading } = useAuth();

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center min-vh-100">
        <span className="spinner-border spinner-border-lg text-success" role="status" />
        <Loader2 className="visually-hidden" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (permission) {
    const needed = Array.isArray(permission) ? permission : [permission];
    if (!hasAnyPermission(permissions, needed)) return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
