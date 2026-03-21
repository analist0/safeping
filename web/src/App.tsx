import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './components';
import { AlertBar } from './components/AlertBar';
import { LoginScreen } from './screens/LoginScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { AlertsScreen } from './screens/AlertsScreen';
import { ShelterScreen } from './screens/ShelterScreen';
import { LandingPage } from './screens/LandingPage';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{
          padding: 32, fontFamily: 'Heebo, sans-serif', minHeight: '100vh',
          background: 'var(--bg)', color: 'var(--text-1)', direction: 'rtl',
        }}>
          <div style={{
            maxWidth: 500, margin: '60px auto',
            background: 'var(--surface)', border: '1px solid var(--danger-border)',
            borderRadius: 12, padding: 24,
          }}>
            <h2 style={{ color: 'var(--danger)', marginBottom: 12, fontSize: 18 }}>{'\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05EA\u05E6\u05D5\u05D2\u05D4'}</h2>
            <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: 'var(--text-2)', fontSize: 13 }}>
              {this.state.error.message}
            </pre>
            <pre style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 12 }}>
              {this.state.error.stack}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 36, height: 36, border: '3px solid var(--surface-2)',
            borderTopColor: 'var(--brand)', borderRadius: '50%',
            animation: 'spin 0.8s linear infinite', margin: '0 auto 12px',
          }} />
          <p style={{ color: 'var(--text-2)', fontSize: 13 }}>{'\u05D8\u05D5\u05E2\u05DF...'}</p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" />;
}

function App() {
  return (
    <ErrorBoundary>
    <Router>
      <ToastProvider />
      <AlertBar />
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/register" element={<RegisterScreen />} />
          <Route path="/dashboard" element={<PrivateRoute><DashboardScreen /></PrivateRoute>} />
          <Route path="/alerts" element={<AlertsScreen />} />
          <Route path="/shelter/:familyId" element={<ShelterScreen />} />
          <Route path="/" element={<LandingPage />} />
        </Routes>
      </AuthProvider>
    </Router>
    </ErrorBoundary>
  );
}

export default App;
