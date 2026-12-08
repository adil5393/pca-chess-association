import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";

export function RequireRole({ roles }: { roles: Role[] }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen bg-surface" />;
  if (!me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(me.role)) return <Navigate to={homeFor(me)} replace />;
  return <Outlet />;
}
