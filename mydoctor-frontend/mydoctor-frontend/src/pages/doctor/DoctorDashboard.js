import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  getDoctorDash,
  getPendingAppts,
  getDoctorProfile,
} from '../../services/api';
import {
  Clock,
  CheckCircle,
  Users,
  Award,
  ArrowRight,
  Stethoscope,
  CalendarClock,
  Calendar,
  UserCheck,
  Star,
} from 'lucide-react';
import { motion } from 'framer-motion';
import CountUp from 'react-countup';
import { SOLVANE_ASSETS, EASE_OUT } from '../../components/landing/constants';

function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  return (
    <span
      className={`badge badge-${s}`}
      style={{
        animation: s === 'pending' ? 'pulse 2s ease-in-out infinite' : undefined,
      }}
    >
      {s === 'pending' && (
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: '50%',
            background: 'currentColor',
            display: 'inline-block',
            marginRight: 5,
          }}
        />
      )}
      {status}
    </span>
  );
}

function UpRightArrow({ stroke = '#1d110a' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6 14 14 6M7 6h7v7"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dash, setDash] = useState(null);
  const [pending, setPending] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      getDoctorDash()
        .then((r) => setDash(r.data.data))
        .catch(() => {}),
      getPendingAppts()
        .then((r) => setPending(r.data.data?.slice(0, 5) || []))
        .catch(() => {}),
      getDoctorProfile()
        .then((r) => setProfile(r.data.data))
        .catch(() => {}),
    ]).finally(() => setLoaded(true));
  }, []);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const rawName = (user?.fullName || '').replace(/^Dr\.?\s*/i, '').trim();
  const docShortName = rawName ? rawName.split(' ').slice(-1)[0] : 'Doctor';

  const pendingCount = dash?.pendingAppointments ?? 0;

  const stats = [
    {
      label: 'TOTAL VISITS',
      desc: 'All-time patient bookings',
      value: dash?.totalAppointments ?? 0,
      icon: Users,
    },
    {
      label: 'PENDING QUEUE',
      desc: 'Awaiting your confirmation',
      value: pendingCount,
      icon: Clock,
    },
    {
      label: 'CONFIRMED',
      desc: 'Upcoming scheduled sessions',
      value: dash?.confirmedAppointments ?? 0,
      icon: CheckCircle,
    },
    {
      label: 'COMPLETED',
      desc: 'Consultations delivered',
      value: dash?.completedAppointments ?? 0,
      icon: Award,
    },
  ];

  const pillars = [
    {
      icon: CalendarClock,
      title: 'Patient Appointment Queue',
      sub: 'Confirm, complete with notes, or manage visits',
      to: '/doctor/appointments',
    },
    {
      icon: Calendar,
      title: 'Slot & Bulk Generator',
      sub: 'Publish single or multi-day clinical availability',
      to: '/doctor/slots',
    },
    {
      icon: UserCheck,
      title: 'Practice Fees & Home Visits',
      sub: 'Configure clinic address, bio & consultation fees',
      to: '/doctor/profile',
    },
  ];

  const totalRatings = Number(profile?.totalRatings || 0);
  const hasRatings = totalRatings > 0 && profile?.averageRating != null;

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Practice Dashboard</div>
          <div className="topbar-subtitle">
            {greeting}, Dr. {docShortName}
            {profile?.specialization ? ` · ${profile.specialization}` : ''}
          </div>
        </div>
        <button
          type="button"
          className="pd-cta-btn"
          onClick={() => navigate('/doctor/slots')}
        >
          <span>Manage Slots</span>
          <span className="pd-cta-sq">
            <UpRightArrow />
          </span>
        </button>
      </div>

      <div className="page">
        {/* Pending / Rejected Admin Verification Notice for Unverified Doctors */}
        {loaded && profile && !profile.verified && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background:
                profile.verificationStatus === 'REJECTED'
                  ? 'linear-gradient(135deg, rgba(244, 63, 94, 0.16) 0%, rgba(136, 19, 55, 0.18) 100%)'
                  : 'linear-gradient(135deg, rgba(241, 185, 138, 0.16) 0%, rgba(193, 79, 9, 0.14) 100%)',
              border: `1px solid ${
                profile.verificationStatus === 'REJECTED'
                  ? 'rgba(244, 63, 94, 0.38)'
                  : 'rgba(241, 185, 138, 0.42)'
              }`,
              backdropFilter: 'blur(18px)',
              borderRadius: 18,
              padding: '15px 20px',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
              <Clock
                size={19}
                style={{
                  color: profile.verificationStatus === 'REJECTED' ? '#fda4af' : '#f1b98a',
                  flexShrink: 0,
                }}
              />
              <div>
                <div
                  style={{
                    fontFamily: '"Inter Tight", sans-serif',
                    fontSize: '0.98rem',
                    fontWeight: 500,
                    color: '#fbeee3',
                  }}
                >
                  {profile.verificationStatus === 'REJECTED'
                    ? 'Verification Declined by Administrator'
                    : 'Administrative Verification Pending'}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'rgba(251, 238, 227, 0.68)' }}>
                  {profile.verificationStatus === 'REJECTED'
                    ? 'Your profile is currently hidden from patients. Update your credentials in My Profile for administrative review.'
                    : 'Your profile is hidden from patient search and bookings until an administrator verifies your credentials.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => navigate('/doctor/profile')}
            >
              Review Credentials
            </button>
          </motion.div>
        )}

        {/* Hero Stage Banner */}
        <motion.div
          className="pd-hero"
          style={{ backgroundImage: `url("${SOLVANE_ASSETS.posterUrl}")` }}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
        >
          <div className="pd-hero-veil" />

          <div className="pd-hero-inner">
            <div>
              <div className="pd-eyebrow">
                <span className="pd-eyebrow-dot" />
                <span>Doctor Practice Console</span>
              </div>
              <h2 className="pd-hero-title">
                {greeting}, <span>Dr. {docShortName}.</span>
              </h2>
              <p className="pd-hero-sub">
                Review incoming patient requests, record post-visit clinical
                prescriptions, and manage your daily clinic and home-visit
                availability.
              </p>

              <div className="pd-hero-actions">
                <button
                  type="button"
                  className="pd-cta-btn"
                  onClick={() => navigate('/doctor/appointments')}
                >
                  <span>Review Appointments</span>
                  <span className="pd-cta-sq">
                    <UpRightArrow />
                  </span>
                </button>

                <button
                  type="button"
                  className="pd-glass-pill-btn"
                  onClick={() => navigate('/doctor/slots')}
                >
                  <Stethoscope size={16} style={{ color: '#f1b98a' }} />
                  <span>Publish Availability</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div className="pd-hero-badge">
                <span
                  className="pd-hero-badge-dot"
                  style={{
                    background: pendingCount > 0 ? '#f1b98a' : '#34d399',
                    boxShadow:
                      pendingCount > 0
                        ? '0 0 10px rgba(241,185,138,0.85)'
                        : '0 0 10px rgba(52,211,153,0.8)',
                  }}
                />
                <div>
                  <div className="pd-hero-badge-num">
                    {loaded ? pendingCount : '—'}
                  </div>
                  <div className="pd-hero-badge-txt">Pending Requests</div>
                </div>
              </div>

              {loaded && (
                <div className="pd-hero-badge">
                  <Star
                    size={16}
                    style={{
                      color: '#f1b98a',
                      fill: hasRatings ? '#f1b98a' : 'none',
                    }}
                  />
                  <div>
                    <div className="pd-hero-badge-num">
                      {hasRatings
                        ? Number(profile.averageRating).toFixed(1)
                        : '—'}
                    </div>
                    <div className="pd-hero-badge-txt">
                      {hasRatings
                        ? `${totalRatings} ${
                            totalRatings === 1 ? 'Rating' : 'Ratings'
                          }`
                        : 'No Ratings Yet'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* 4-Column Editorial Inter-Tight Glass Stats */}
        <div className="dd-stats-row">
          {stats.map((s, i) => (
            <motion.div
              className="pd-stat-card"
              key={s.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.08 + i * 0.07,
                duration: 0.6,
                ease: EASE_OUT,
              }}
            >
              <div>
                <div className="pd-stat-num">
                  {loaded ? (
                    <CountUp
                      end={typeof s.value === 'number' ? s.value : 0}
                      duration={1.4}
                    />
                  ) : (
                    '—'
                  )}
                </div>
                <div className="pd-stat-label">{s.label}</div>
                <div className="pd-stat-desc">{s.desc}</div>
              </div>
              <div className="pd-stat-icon">
                <s.icon size={19} />
              </div>
            </motion.div>
          ))}
        </div>

        {/* Practice Quick Pillars */}
        <motion.div
          className="pd-pillars"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25, duration: 0.6, ease: EASE_OUT }}
        >
          {pillars.map((item) => (
            <div
              key={item.title}
              className="pd-pillar"
              onClick={() => navigate(item.to)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate(item.to);
                }
              }}
            >
              <div className="pd-pillar-icon">
                <item.icon size={18} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="pd-pillar-title">{item.title}</div>
                <div className="pd-pillar-sub">{item.sub}</div>
              </div>
              <ArrowRight
                size={15}
                style={{ color: 'rgba(251,238,227,0.45)' }}
              />
            </div>
          ))}
        </motion.div>

        {/* Pending Requests Frosted Glass Table */}
        <motion.div
          className="card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.6, ease: EASE_OUT }}
        >
          <div className="card-header">
            <span className="card-title">Pending Appointment Queue</span>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => navigate('/doctor/appointments')}
            >
              View all <ArrowRight size={14} />
            </button>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {!loaded ? (
              <div style={{ textAlign: 'center', padding: 50 }}>
                <div className="spinner spinner-dark" />
              </div>
            ) : pending.length === 0 ? (
              <div className="empty-state">
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{
                    duration: 3,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  <Clock size={40} />
                </motion.div>
                <h3>No pending requests</h3>
                <p>You are all caught up on incoming patient bookings.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Visit Type</th>
                      <th>Reason / Symptoms</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((a, i) => (
                      <motion.tr
                        key={a.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        onClick={() => navigate('/doctor/appointments')}
                        style={{ cursor: 'pointer' }}
                      >
                        <td>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 11,
                            }}
                          >
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 10,
                                background:
                                  'linear-gradient(135deg, rgba(241,185,138,0.24), rgba(193,79,9,0.32))',
                                border: '1px solid rgba(241,185,138,0.38)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#fbeee3',
                                fontSize: '.76rem',
                                fontWeight: 600,
                                flexShrink: 0,
                              }}
                            >
                              {a.patientName
                                ?.split(' ')
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <div>
                              <strong
                                style={{
                                  fontSize: '.89rem',
                                  color: '#fbeee3',
                                  fontWeight: 500,
                                }}
                              >
                                {a.patientName}
                              </strong>
                              <div
                                style={{
                                  fontSize: '.74rem',
                                  color: 'rgba(251,238,227,0.55)',
                                }}
                              >
                                {a.patientPhone}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: '.75rem',
                              fontWeight: 500,
                              padding: '4px 10px',
                              borderRadius: 8,
                              background: 'rgba(251,238,227,0.07)',
                              border: '1px solid rgba(251,238,227,0.14)',
                              color: '#fbeee3',
                            }}
                          >
                            {a.appointmentType?.replace('_', ' ')}
                          </span>
                        </td>
                        <td
                          style={{
                            maxWidth: 260,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            color: 'rgba(251,238,227,0.78)',
                          }}
                        >
                          {a.reasonForVisit || a.symptoms || '—'}
                        </td>
                        <td>
                          <StatusBadge status={a.status} />
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </>
  );
}
