import React, { useEffect, useState } from 'react';
import { getDoctorProfile, updateDoctorProfile } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Home,
  MapPin,
  Save,
  CheckCircle,
  Stethoscope,
  Star,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { EASE_OUT } from '../../components/landing/constants';

export default function DoctorProfile() {
  const { user } = useAuth();
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getDoctorProfile()
      .then((r) => setForm(r.data.data || {}))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      const res = await updateDoctorProfile(form);
      if (res?.data?.data) setForm(res.data.data);
      toast.success('Profile updated successfully!');
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      toast.error('Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '60vh',
        }}
      >
        <div
          className="spinner spinner-dark"
          style={{ width: 28, height: 28 }}
        />
      </div>
    );
  }

  const cleanName = (form.fullName || '').replace(/^Dr\.?\s*/i, '');
  const initials =
    cleanName
      .split(' ')
      .map((n) => n[0])
      .filter(Boolean)
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'DR';

  const totalRatings = Number(form.totalRatings || 0);
  const hasRatings = totalRatings > 0 && form.averageRating != null;

  return (
    <div className="fd-page-shell dp-fullbleed-shell">
      <div className="fd-bg-stage" aria-hidden="true">
        <div
          className="fd-bg-image"
          style={{
            backgroundImage: `url("${
              process.env.PUBLIC_URL || ''
            }/doctor-treating-3d.jpg")`,
            opacity: 0.58,
          }}
        />
        <div className="fd-bg-veil" />
      </div>

      <div className="topbar fd-glass-topbar">
        <div>
          <div className="topbar-title">Practice Profile</div>
          <div className="topbar-subtitle">
            Manage your clinical credentials, fees &amp; home-visit availability
          </div>
        </div>
      </div>

      <motion.div
        className="dp-fullbleed-surface"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
      >
        {/* Full-width edge-to-edge header banner */}
        <div className="profile-header dp-fullbleed-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div className="profile-avatar-lg">{initials}</div>
            <div className="profile-header-info">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>Dr. {cleanName || form.fullName}</span>
                {form.verified ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color: '#6ee7b7',
                      background: 'rgba(52, 211, 153, 0.14)',
                      border: '1px solid rgba(52, 211, 153, 0.32)',
                      padding: '2px 10px',
                      borderRadius: 99,
                    }}
                  >
                    <ShieldCheck size={13} /> Verified
                  </span>
                ) : (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color:
                        form.verificationStatus === 'REJECTED' ? '#fda4af' : '#f1b98a',
                      background:
                        form.verificationStatus === 'REJECTED'
                          ? 'rgba(244, 63, 94, 0.14)'
                          : 'rgba(241, 185, 138, 0.15)',
                      border: `1px solid ${
                        form.verificationStatus === 'REJECTED'
                          ? 'rgba(244, 63, 94, 0.34)'
                          : 'rgba(241, 185, 138, 0.35)'
                      }`,
                      padding: '2px 10px',
                      borderRadius: 99,
                    }}
                  >
                    {form.verificationStatus === 'REJECTED'
                      ? 'Verification Declined'
                      : 'Pending Admin Verification'}
                  </span>
                )}
              </h2>
              <p style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Stethoscope size={14} />
                <span>
                  {form.specialization || 'General Medicine'} ·{' '}
                  {form.experienceYears ?? 0} yrs experience
                </span>
              </p>
              <div
                style={{
                  fontSize: '.8rem',
                  color: 'rgba(251,238,227,0.65)',
                  marginTop: 4,
                }}
              >
                {user?.email}
              </div>
            </div>
          </div>

          {/* Real Patient Rating Pill */}
          <div
            style={{
              padding: '10px 16px',
              borderRadius: 14,
              background: 'rgba(13, 6, 3, 0.45)',
              border: '1px solid rgba(251, 238, 227, 0.18)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <Star
              size={18}
              style={{
                color: '#f1b98a',
                fill: hasRatings ? '#f1b98a' : 'none',
              }}
            />
            <div>
              <div
                style={{
                  fontFamily: '"Inter Tight", sans-serif',
                  fontSize: '1.15rem',
                  fontWeight: 500,
                  color: '#fbeee3',
                  lineHeight: 1.1,
                }}
              >
                {hasRatings
                  ? `${Number(form.averageRating).toFixed(1)} / 5.0`
                  : 'No ratings yet'}
              </div>
              <div
                style={{
                  fontSize: '.7rem',
                  color: 'rgba(251,238,227,0.55)',
                  marginTop: 2,
                }}
              >
                {hasRatings
                  ? `From ${totalRatings} verified ${
                      totalRatings === 1 ? 'patient' : 'patients'
                    }`
                  : 'Ratings appear after completed visits'}
              </div>
            </div>
          </div>
        </div>

        <div className="dp-fullbleed-body">
          <form onSubmit={handleSave}>
              {/* ── Personal Info ── */}
              <div className="pp-sec-head">
                <span className="pp-sec-bar" />
                <span>Personal Information</span>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="form-input"
                    value={form.fullName || ''}
                    onChange={(e) => set('fullName', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    className="form-input"
                    value={form.phone || ''}
                    onChange={(e) => set('phone', e.target.value)}
                  />
                </div>
              </div>

              <div className="divider" />

              {/* ── Professional Info ── */}
              <div className="pp-sec-head">
                <span
                  className="pp-sec-bar"
                  style={{ background: '#c14f09' }}
                />
                <span>Professional Credentials</span>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Specialization</label>
                  <input
                    className="form-input"
                    value={form.specialization || ''}
                    onChange={(e) => set('specialization', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Experience (years)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    value={form.experienceYears ?? 0}
                    onChange={(e) => set('experienceYears', +e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Qualifications</label>
                <input
                  className="form-input"
                  placeholder="e.g. MBBS, MD, DNB"
                  value={form.qualifications || ''}
                  onChange={(e) => set('qualifications', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Clinical Bio</label>
                <textarea
                  className="form-textarea"
                  placeholder="Write a short professional bio..."
                  value={form.bio || ''}
                  onChange={(e) => set('bio', e.target.value)}
                />
              </div>

              <div className="divider" />

              {/* ── Clinic & Fees ── */}
              <div className="pp-sec-head">
                <span className="pp-sec-bar" />
                <span>Clinic Location &amp; Consultation Fees</span>
              </div>

              <div className="form-group">
                <label
                  className="form-label"
                  style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                >
                  <MapPin size={13} style={{ color: '#f1b98a' }} />
                  <span>Clinic Address</span>
                </label>
                <input
                  className="form-input"
                  placeholder="123 Main St, City"
                  value={form.clinicAddress || ''}
                  onChange={(e) => set('clinicAddress', e.target.value)}
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">
                    Clinic Consultation Fee (₹)
                  </label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    value={form.consultationFeeClinic ?? 0}
                    onChange={(e) =>
                      set('consultationFeeClinic', +e.target.value)
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Home Visit Fee (₹)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="0"
                    value={form.consultationFeeHome ?? 0}
                    onChange={(e) =>
                      set('consultationFeeHome', +e.target.value)
                    }
                  />
                </div>
              </div>

              {/* ── Home Visits Toggle (Dark-Glass Apricot Switch) ── */}
              <div
                onClick={() => set('acceptsHomeVisits', !form.acceptsHomeVisits)}
                role="switch"
                aria-checked={Boolean(form.acceptsHomeVisits)}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    set('acceptsHomeVisits', !form.acceptsHomeVisits);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 18px',
                  borderRadius: 14,
                  background: form.acceptsHomeVisits
                    ? 'rgba(241, 185, 138, 0.12)'
                    : 'rgba(13, 6, 3, 0.42)',
                  border: `1px solid ${
                    form.acceptsHomeVisits
                      ? 'rgba(241, 185, 138, 0.42)'
                      : 'rgba(251, 238, 227, 0.16)'
                  }`,
                  marginBottom: 22,
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                }}
              >
                <Home
                  size={18}
                  style={{
                    color: form.acceptsHomeVisits
                      ? '#f1b98a'
                      : 'rgba(251,238,227,0.45)',
                  }}
                />
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      fontSize: '.88rem',
                      fontWeight: 500,
                      color: '#fbeee3',
                    }}
                  >
                    Accept Home Visits
                  </div>
                  <div
                    style={{
                      fontSize: '.76rem',
                      color: 'rgba(251,238,227,0.55)',
                    }}
                  >
                    Patients can book doorstep consultations at their address
                  </div>
                </div>
                <div
                  style={{
                    width: 42,
                    height: 23,
                    borderRadius: 99,
                    background: form.acceptsHomeVisits
                      ? '#f1b98a'
                      : 'rgba(251,238,227,0.2)',
                    position: 'relative',
                    transition: 'background 0.25s ease',
                    flexShrink: 0,
                  }}
                >
                  <motion.div
                    style={{
                      width: 17,
                      height: 17,
                      borderRadius: '50%',
                      background: form.acceptsHomeVisits
                        ? '#150a05'
                        : '#fbeee3',
                      position: 'absolute',
                      top: 3,
                    }}
                    animate={{ left: form.acceptsHomeVisits ? 22 : 3 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                </div>
              </div>

              <motion.button
                className="btn btn-primary btn-lg"
                type="submit"
                disabled={saving}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                {saving ? (
                  <span className="spinner" />
                ) : saved ? (
                  <>
                    <CheckCircle size={17} /> Saved!
                  </>
                ) : (
                  <>
                    <Save size={17} /> Save Changes
                  </>
                )}
              </motion.button>
            </form>
          </div>
      </motion.div>
    </div>
  );
}
