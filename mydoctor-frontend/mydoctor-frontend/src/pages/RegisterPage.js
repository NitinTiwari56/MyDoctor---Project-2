import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { register as registerApi } from '../services/api';
import { User, Stethoscope, Eye, EyeOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import AuthGlassLayout from '../components/auth/AuthGlassLayout';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('PATIENT');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    qualifications: '',
    clinicAddress: '',
    consultationFeeClinic: 500,
    consultationFeeHome: 800,
    experienceYears: 0,
    acceptsHomeVisits: false,
    bio: '',
  });

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = { ...form, role };
      const res = await registerApi(payload);
      const { token, ...userData } = res.data.data;
      login(userData, token);
      toast.success(
        role === 'DOCTOR'
          ? 'Doctor account created. Pending admin verification before appearing to patients.'
          : 'Account created successfully!'
      );
      navigate(role === 'DOCTOR' ? '/doctor' : '/patient');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Registration failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthGlassLayout mode="register" wide={true}>
      <div className="ag-header">
        <h2>
          Create <span>account.</span>
        </h2>
        <p>Join MyDoctor as a patient or specialist</p>
      </div>

      {/* Patient / Doctor Role Switcher */}
      <div className="ag-role-toggle" role="radiogroup" aria-label="Account role">
        <button
          type="button"
          className={`ag-role-btn ${role === 'PATIENT' ? 'active' : ''}`.trim()}
          onClick={() => setRole('PATIENT')}
        >
          <User size={16} />
          <span>Patient</span>
        </button>
        <button
          type="button"
          className={`ag-role-btn ${role === 'DOCTOR' ? 'active' : ''}`.trim()}
          onClick={() => setRole('DOCTOR')}
        >
          <Stethoscope size={16} />
          <span>Doctor</span>
        </button>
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
        <div className="ag-grid">
          <div className="ag-field">
            <label className="ag-label" htmlFor="reg-name">
              Full Name
            </label>
            <input
              id="reg-name"
              className="ag-input"
              placeholder="John Doe"
              value={form.fullName}
              onChange={(e) => set('fullName', e.target.value)}
              required
            />
          </div>
          <div className="ag-field">
            <label className="ag-label" htmlFor="reg-phone">
              Phone
            </label>
            <input
              id="reg-phone"
              className="ag-input"
              placeholder="9876543210"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="ag-field">
          <label className="ag-label" htmlFor="reg-email">
            Email address
          </label>
          <input
            id="reg-email"
            className="ag-input"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            required
          />
        </div>

        <div className="ag-field">
          <label className="ag-label" htmlFor="reg-password">
            Password
          </label>
          <div className="ag-input-wrap">
            <input
              id="reg-password"
              className="ag-input"
              type={showPw ? 'text' : 'password'}
              placeholder="Min. 6 characters"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              required
              minLength={6}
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

        <AnimatePresence initial={false}>
          {role === 'DOCTOR' && (
            <motion.div
              key="doctor-fields"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
              style={{ overflow: 'hidden' }}
            >
              <div className="ag-divider" />
              <p className="ag-section-tag">
                <Stethoscope size={13} />
                <span>Doctor Details</span>
              </p>

              <div className="ag-grid">
                <div className="ag-field">
                  <label className="ag-label" htmlFor="reg-spec">
                    Specialization
                  </label>
                  <input
                    id="reg-spec"
                    className="ag-input"
                    placeholder="Cardiology"
                    value={form.specialization}
                    onChange={(e) => set('specialization', e.target.value)}
                    required={role === 'DOCTOR'}
                  />
                </div>
                <div className="ag-field">
                  <label className="ag-label" htmlFor="reg-exp">
                    Experience (years)
                  </label>
                  <input
                    id="reg-exp"
                    className="ag-input"
                    type="number"
                    min="0"
                    value={form.experienceYears}
                    onChange={(e) => set('experienceYears', +e.target.value)}
                  />
                </div>
              </div>

              <div className="ag-field">
                <label className="ag-label" htmlFor="reg-qual">
                  Qualifications
                </label>
                <input
                  id="reg-qual"
                  className="ag-input"
                  placeholder="MBBS, MD"
                  value={form.qualifications}
                  onChange={(e) => set('qualifications', e.target.value)}
                />
              </div>

              <div className="ag-field">
                <label className="ag-label" htmlFor="reg-addr">
                  Clinic Address
                </label>
                <input
                  id="reg-addr"
                  className="ag-input"
                  placeholder="123 Main St, City"
                  value={form.clinicAddress}
                  onChange={(e) => set('clinicAddress', e.target.value)}
                />
              </div>

              <div className="ag-grid">
                <div className="ag-field">
                  <label className="ag-label" htmlFor="reg-fee-clinic">
                    Clinic Fee (₹)
                  </label>
                  <input
                    id="reg-fee-clinic"
                    className="ag-input"
                    type="number"
                    value={form.consultationFeeClinic}
                    onChange={(e) =>
                      set('consultationFeeClinic', +e.target.value)
                    }
                  />
                </div>
                <div className="ag-field">
                  <label className="ag-label" htmlFor="reg-fee-home">
                    Home Visit Fee (₹)
                  </label>
                  <input
                    id="reg-fee-home"
                    className="ag-input"
                    type="number"
                    value={form.consultationFeeHome}
                    onChange={(e) =>
                      set('consultationFeeHome', +e.target.value)
                    }
                  />
                </div>
              </div>

              <div
                className={`ag-switch-row ${
                  form.acceptsHomeVisits ? 'on' : ''
                }`.trim()}
                onClick={() =>
                  set('acceptsHomeVisits', !form.acceptsHomeVisits)
                }
                role="switch"
                aria-checked={form.acceptsHomeVisits}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    set('acceptsHomeVisits', !form.acceptsHomeVisits);
                  }
                }}
              >
                <div className="ag-switch-track">
                  <div className="ag-switch-thumb" />
                </div>
                <span className="ag-switch-label">Accept home visits</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button className="ag-submit" type="submit" disabled={loading}>
          {loading ? (
            <span className="ag-spinner" />
          ) : (
            <>
              <span>Create Account</span>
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
        Already have an account?
        <Link to="/login">Sign in</Link>
      </div>
    </AuthGlassLayout>
  );
}
