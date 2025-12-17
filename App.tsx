import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/AdminDashboard';
import ClientDashboard from './pages/ClientDashboard';

// Helper component to handle auto-login logic inside the Router context
const AuthHandler: React.FC = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const session = localStorage.getItem('kivoSessao');
    if (session) {
      try {
        const { type } = JSON.parse(session);
        if (type === 'admin') {
          navigate('/admin/dashboard', { replace: true });
        } else if (type === 'client') {
          navigate('/client/dashboard', { replace: true });
        }
      } catch (e) {
        console.error("Invalid session data", e);
        localStorage.removeItem('kivoSessao');
      }
    }
  }, [navigate]);

  return null;
};

const App: React.FC = () => {
  return (
    <HashRouter>
      <AuthHandler />
      <div className="min-h-screen w-full bg-slate-50 flex flex-col font-sans">
        <Routes>
          {/* Root now points directly to Login (Split Screen) */}
          <Route path="/" element={<Login />} />
          
          {/* Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          
          {/* Dashboards */}
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/client/dashboard" element={<ClientDashboard />} />
          
          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </HashRouter>
  );
};

export default App;