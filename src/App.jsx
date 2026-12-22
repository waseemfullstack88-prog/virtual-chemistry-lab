import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/auth/ProtectedRoute';
import ConnectionBanner from './components/common/ConnectionBanner';
import ErrorBoundary from './components/common/ErrorBoundary';
import './App.css';

/**
 * The Android hardware/gesture back button isn't wired to React Router by
 * default in a Capacitor app — without this, pressing back always closes
 * the app instead of navigating within it. Go back in-app history unless
 * we're already at the root, in which case exit like a normal Android app.
 */
function AndroidBackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    const listenerPromise = CapacitorApp.addListener('backButton', () => {
      if (location.pathname === '/') {
        CapacitorApp.exitApp();
      } else {
        navigate(-1);
      }
    });

    return () => {
      listenerPromise.then((listener) => listener.remove());
    };
  }, [navigate, location.pathname]);

  return null;
}

const Home = lazy(() => import('./pages/Home'));
const Lab = lazy(() => import('./pages/Lab'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Notebook = lazy(() => import('./pages/Notebook'));
const AuthPage = lazy(() => import('./pages/Auth'));
const Profile = lazy(() => import('./pages/Profile'));

const SynthesisLab = lazy(() => import('./pages/SynthesisLab'));

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <AndroidBackButton />
        <div className="flex flex-col h-[100dvh] overflow-hidden bg-brand-bg text-slate-100 antialiased">
          <a href="#main-content" className="sr-only focus:absolute focus:inset-0 focus:z-50 focus:bg-brand-accent focus:text-slate-100 focus:flex focus:items-center focus:justify-center">Skip to main content</a>
          <ConnectionBanner />
          <Navbar />
          <main id="main-content" className="flex-1 flex flex-col min-h-0 overflow-y-auto overflow-x-hidden relative">
            <Suspense fallback={
              <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-brand-accent border-t-transparent rounded-full animate-spin"></div>
                <div className="text-slate-400 font-medium tracking-widest text-sm uppercase">Loading...</div>
              </div>
            }>
              <Routes>
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/" element={<Home />} />
                <Route path="/lab" element={<ProtectedRoute><Lab /></ProtectedRoute>} />
                <Route path="/synthesis" element={<ProtectedRoute><SynthesisLab /></ProtectedRoute>} />
                <Route path="/quiz" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
                <Route path="/notebook" element={<ProtectedRoute><Notebook /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              </Routes>
            </Suspense>
          </main>
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
