import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login as loginApi } from '../services/api';
import { Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import AuthGlassLayout from '../components/auth/AuthGlassLayout';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginApi(form);
      const { token, ...userData } = res.data.data;
      login(userData, token);
      toast.success(`Welcome back, ${userData.fullName}!`);
      if (userData.role === 'ADMIN') {
        navigate('/admin');
      } else if (userData.role === 'DOCTOR') {
        navigate('/doctor');
      } else {
        navigate('/patient');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthGlassLayout mode="login">
      <div className="ag-header">
        <h2>
          Welcome <span>back.</span>
        </h2>
        <p>Sign in to your MyDoctor account</p>
      </div>

      {error && (
        <motion.div
          className="ag-error"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <span>{error}</span>
        </motion.div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="ag-field">
          <label className="ag-label" htmlFor="login-email">
            Email address
          </label>
          <div className="ag-input-wrap">
            <input
              id="login-email"
              className="ag-input"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </div>
        </div>

        <div className="ag-field">
          <label className="ag-label" htmlFor="login-password">
            Password
          </label>
          <div className="ag-input-wrap">
            <input
              id="login-password"
              className="ag-input"
              type={showPw ? 'text' : 'password'}
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              style={{ paddingRight: 42 }}
            />
            <button
              type="button"
              className="ag-pw-btn"
              onClick={() => setShowPw(!showPw)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <button className="ag-submit" type="submit" disabled={loading}>
          {loading ? (
            <span className="ag-spinner" />
          ) : (
            <>
              <span>Sign In</span>
              <span className="ag-submit-sq" aria-hidden="true">
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M6 14 14 6M7 6h7v7"
                    stroke="#1d110a"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </>
          )}
        </button>
      </form>

      <div className="ag-footer">
        Don&apos;t have an account?
        <Link to="/register">Create one</Link>
      </div>
    </AuthGlassLayout>
  );
}
