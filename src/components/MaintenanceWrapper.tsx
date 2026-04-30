import { ReactNode, useState, useEffect } from "react";

import { useMaintenanceMode } from "@/hooks/useMaintenanceMode";
import { useAuth } from "@/contexts/AuthContext";
import MaintenancePage from "./MaintenancePage";

import { FancySpinner } from "@/components/FancySpinner";
interface MaintenanceWrapperProps {
  children: ReactNode;
}

const MaintenanceWrapper = ({ children }: MaintenanceWrapperProps) => {
  const { isMaintenanceMode, isLoading } = useMaintenanceMode();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const [bypassMaintenance, setBypassMaintenance] = useState(false);

  // Check if user already has admin access (logged in before maintenance)
  useEffect(() => {
    if (user && (isAdmin || isSuperAdmin)) {
      setBypassMaintenance(true);
    }
  }, [user, isAdmin, isSuperAdmin]);

  // Show loading state while resolving maintenance status
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <FancySpinner className="h-8 w-8 text-primary" />
      </div>
    );
  }

  // If maintenance mode is off, show normal content
  if (!isMaintenanceMode) {
    return <>{children}</>;
  }

  // If user has bypassed maintenance (admin/superadmin logged in)
  if (bypassMaintenance && user && (isAdmin || isSuperAdmin)) {
    return <>{children}</>;
  }

  // Show maintenance page
  return (
    <MaintenancePage 
      onAccessGranted={() => setBypassMaintenance(true)} 
    />
  );
};

export default MaintenanceWrapper;
