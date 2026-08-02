import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requireAdmin = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-950 flex items-center justify-center">
        <div className="relative w-12 h-12">
          {/* Elegant rotating spinner */}
          <div className="absolute inset-0 rounded-full border-2 border-dark-800 border-t-brand-500 animate-spin"></div>
        </div>
      </div>
    );
  }

  if (!user) {
    // Redirect to login if user session is invalid
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user.role !== "admin") {
    // Redirect regular users to /dashboard if they attempt to access /admin directly
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
