import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';

import LandingPage  from './pages/LandingPage';
import LoginPage    from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PatientApp   from './pages/patient/PatientApp';
import DoctorApp    from './pages/doctor/DoctorApp';
import AdminApp     from './pages/admin/AdminApp';

function getRoleHome(userRole) {
  if (userRole === 'ADMIN') return '/admin';
  if (userRole === 'DOCTOR') return '/doctor';
  return '/patient';
}

function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      height: '100vh', gap: 16,
      background: '#150a05',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 14,
        background: 'linear-gradient(135deg, #f1b98a, #c14f09)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 8px 32px rgba(193, 79, 9, 0.38)',
        animation: 'float 2s ease-in-out infinite',
      }}>
        <div className="spinner" style={{ width: 22, height: 22 }} />
      </div>
      <p style={{
        color: 'rgba(251, 238, 227, 0.65)', fontSize: '.85rem', fontWeight: 500,
        fontFamily: '"Inter Tight", "Inter", system-ui, sans-serif',
        animation: 'pulse 2s ease-in-out infinite',
      }}>
        Loading MyDoctor...
      </p>
    </div>
  );

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={getRoleHome(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              fontFamily: 'Inter, sans-serif',
              fontSize: '0.86rem',
              borderRadius: '13px',
              background: 'rgba(26, 13, 7, 0.94)',
              color: '#fbeee3',
              backdropFilter: 'blur(18px)',
              boxShadow: '0 16px 44px rgba(0,0,0,.48)',
              border: '1px solid rgba(241, 185, 138, 0.28)',
              padding: '12px 16px',
              fontWeight: 500,
            },
            success: {
              iconTheme: { primary: '#f1b98a', secondary: '#150a05' },
            },
            error: {
              iconTheme: { primary: '#fb7185', secondary: '#150a05' },
            },
          }}
        />
        <Routes>
          <Route path="/"          element={<LandingPage />} />
          <Route path="/login"     element={<LoginPage />} />
          <Route path="/register"  element={<RegisterPage />} />
          <Route path="/patient/*" element={
            <ProtectedRoute role="PATIENT"><PatientApp /></ProtectedRoute>
          } />
          <Route path="/doctor/*" element={
            <ProtectedRoute role="DOCTOR"><DoctorApp /></ProtectedRoute>
          } />
          <Route path="/admin/*" element={
            <ProtectedRoute role="ADMIN"><AdminApp /></ProtectedRoute>
          } />
          <Route path="*"          element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
