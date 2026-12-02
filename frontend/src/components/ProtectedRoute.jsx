import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorBanner, LoadingSpinner } from './StatusViews';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { currentUser, loading, authError } = useAuth();

  if (loading) return <LoadingSpinner label="Checking your session…" />;
  if (authError) {
    return (
      <div className="max-w-xl mx-auto p-6">
        <ErrorBanner message={authError} onRetry={() => window.location.reload()} />
      </div>
    );
  }
  if (!currentUser) {
    return <Navigate to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to="/" />;
  }

  return children;
};

export default ProtectedRoute;
