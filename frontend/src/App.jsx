import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import { LoadingSpinner } from './components/StatusViews';
import Home from './pages/Home';

const AiChatWidget = lazy(() => import('./components/AiChatWidget'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Upload = lazy(() => import('./pages/Upload'));
const Library = lazy(() => import('./pages/Library'));
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));
const BranchList = lazy(() => import('./pages/BranchList'));
const CategoryList = lazy(() => import('./pages/CategoryList'));
const ResourceList = lazy(() => import('./pages/ResourceList'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const FacultyDashboard = lazy(() => import('./pages/FacultyDashboard'));
const MockTests = lazy(() => import('./pages/MockTests'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Discussion = lazy(() => import('./pages/Discussion'));
const Planner = lazy(() => import('./pages/Planner'));
const EmailVerification = lazy(() => import('./pages/EmailVerification'));

function AccountNotice() {
  const { currentUser, authError } = useAuth();
  if (authError) {
    return (
      <p role="alert" className="p-4 text-center text-red-300 bg-red-950/50 border-b border-red-500/30">
        {authError}{' '}
        <button type="button" className="underline font-semibold ml-2" onClick={() => window.location.reload()}>
          Retry
        </button>
      </p>
    );
  }
  if (currentUser && !currentUser.emailVerified) {
    return (
      <p className="p-4 text-center bg-blue-950 text-blue-100">
        Verify your email to upload, rate materials and use AI.{' '}
        <Link to="/verify-email" className="underline font-semibold">Verify email</Link>
      </p>
    );
  }
  return null;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="min-h-screen flex flex-col font-sans selection:bg-purple-500/30">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:font-semibold"
            >
              Skip to main content
            </a>
            <Navbar />
            <AccountNotice />
            <main id="main-content" className="flex-grow">
              <Suspense fallback={<LoadingSpinner label="Loading page…" />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/branches" element={<BranchList />} />
                  <Route path="/categories/:branchId" element={<CategoryList />} />
                  <Route path="/resources/:branchId/:typeId" element={<ResourceList />} />
                  <Route path="/resource/:id" element={<ResourceDetail />} />
                  <Route path="/verify-email" element={<EmailVerification />} />

                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/upload"
                    element={
                      <ProtectedRoute allowedRoles={['Faculty', 'Admin']}>
                        <Upload />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/mock-tests"
                    element={
                      <ProtectedRoute>
                        <MockTests />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/leaderboard"
                    element={
                      <ProtectedRoute>
                        <Leaderboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/discussion"
                    element={
                      <ProtectedRoute>
                        <Discussion />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/planner"
                    element={
                      <ProtectedRoute>
                        <Planner />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin-dashboard"
                    element={
                      <ProtectedRoute allowedRoles={['Admin']}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/faculty-dashboard"
                    element={
                      <ProtectedRoute allowedRoles={['Faculty', 'Admin']}>
                        <FacultyDashboard />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </Suspense>
            </main>
            <Footer />
            <Suspense fallback={null}>
              <AiChatWidget />
            </Suspense>
          </div>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
