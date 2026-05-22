import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';


import { FancySpinner } from "@/components/FancySpinner";
interface ProtectedRouteProps {
  children: React.ReactNode;
  requireSuperAdmin?: boolean;
  requireAdmin?: boolean;
  requireTenantAdmin?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  requireSuperAdmin = false,
  requireAdmin = false,
  requireTenantAdmin = false,
}) => {
  const { user, loading, isSuperAdmin, isAdmin, userRole } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <FancySpinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Tenant admin scope
  if (userRole === 'tenant_admin') {
    if (requireTenantAdmin) return <>{children}</>;
    return <Navigate to="/tenant" replace />;
  }

  if (requireTenantAdmin && userRole !== 'tenant_admin') {
    return <Navigate to="/admin" replace />;
  }

  // Block external/invalid role accounts from accessing internal club pages
  if (!userRole || userRole === 'external') {
    return <Navigate to="/?from=space" replace />;
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/admin" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
