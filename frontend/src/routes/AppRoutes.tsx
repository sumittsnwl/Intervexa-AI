import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "../context/AuthContext";
import { ProtectedRoute } from "../components/common/ProtectedRoute";
import { Layout } from "../components/layout/Layout";
import { ErrorBoundary } from "../components/common/ErrorBoundary";

// Lazy-imported or direct import pages
import Auth from "../pages/Auth/Auth";
import Dashboard from "../pages/Dashboard/Dashboard";
import ResumeUpload from "../pages/ResumeUpload/ResumeUpload";
import InterviewSetup from "../pages/Interview/InterviewSetup";
import InterviewSession from "../pages/Interview/InterviewSession";
import Coding from "../pages/Coding/Coding";
import Analytics from "../pages/Analytics/Analytics";
import Admin from "../pages/Admin/Admin";

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public authentication view */}
          <Route
            path="/login"
            element={
              <ErrorBoundary>
                <Auth />
              </ErrorBoundary>
            }
          />

          {/* Protected routes wrapped in Layout frame */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/resume"
            element={
              <ProtectedRoute>
                <Layout>
                  <ResumeUpload />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/interview/setup"
            element={
              <ProtectedRoute>
                <Layout>
                  <InterviewSetup />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/interview/session"
            element={
              <ProtectedRoute>
                <Layout>
                  <InterviewSession />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/coding"
            element={
              <ProtectedRoute>
                <Layout>
                  <Coding />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Layout>
                  <Analytics />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin={true}>
                <Layout>
                  <Admin />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Default catch-all redirect handlers */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default AppRoutes;
