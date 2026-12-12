import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getPatientDash, getPatientAppts } from '../../services/api';
import {
  CalendarCheck,
  Clock,
  CheckCircle,
  XCircle,
  ArrowRight,
  Bot,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { format } from 'date-fns';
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

export default function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [dash, setDash] = useState(null);
  const [appts, setAppts] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([
      getPatientDash()
        .then((r) => setDash(r.data.data))
        .catch(() => {}),
      getPatientAppts()
        .then((r) => setAppts(r.data.data?.slice(0, 5) || []))
        .catch(() => {}),
    ]).finally(() => setLoaded(true));
  }, []);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.fullName?.split(' ')[0] || 'Patient';

  const upcomingCount = dash?.upcomingAppointments ?? 0;

  const stats = [
    {
      label: 'UPCOMING VISITS',
      desc: 'Confirmed & pending slots',
      value: upcomingCount,
      icon: Clock,
    },
    {
      label: 'COMPLETED CARE',
      desc: 'Past doctor consultations',
      value: dash?.completedAppointments ?? 0,
      icon: CheckCircle,
    },
    {
      label: 'CANCELLED',
      desc: 'Cancelled reservations',
      value: dash?.cancelledAppointments ?? 0,
      icon: XCircle,
    },
  ];

  const pillars = [
    {
      icon: Bot,
      title: 'AI Clinical Triage',
      sub: 'Instant symptom check & doctor matching',
      to: '/patient/assistant',
    },
    {
      icon: Stethoscope,
      title: 'Clinic & Home Visits',
      sub: 'Book verified specialists near you',
      to: '/patient/doctors',
    },
    {
      icon: UserCheck,
      title: 'Health & Allergy Profile',
      sub: 'Keep blood group & medical notes ready',
      to: '/patient/profile',
    },
  ];

  return (
    <>
      {/* Frosted Topbar */}
      <div className="topbar">
        <div>
          <div className="topbar-title">Dashboard</div>
          <div className="topbar-subtitle">
            {greeting}, {firstName}
          </div>
        </div>
        <button
          type="button"
          className="pd-cta-btn"
          onClick={() => navigate('/patient/doctors')}
        >
          <span>Book Appointment</span>
          <span className="pd-cta-sq">
            <UpRightArrow />
          </span>
        </button>
      </div>

      <div className="page">
        {/* Hero Stage Card (matches Landing Page stage & typography) */}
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
                <span>Patient Health Portal</span>
              </div>
              <h2 className="pd-hero-title">
                {greeting}, <span>{firstName}.</span>
              </h2>
              <p className="pd-hero-sub">
                Schedule verified specialist consultations, request doorstep
                home visits, or run an AI-guided clinical symptom assessment.
              </p>

              <div className="pd-hero-actions">
                <button
                  type="button"
                  className="pd-cta-btn"
                  onClick={() => navigate('/patient/doctors')}
                >
                  <span>Find Specialists</span>
                  <span className="pd-cta-sq">
                    <UpRightArrow />
                  </span>
                </button>

                <button
                  type="button"
                  className="pd-glass-pill-btn"
                  onClick={() => navigate('/patient/assistant')}
                >
                  <Bot size={16} style={{ color: '#f1b98a' }} />
                  <span>AI Health Assistant</span>
                </button>
              </div>
            </div>

            <div className="pd-hero-badge">
              <span className="pd-hero-badge-dot" />
              <div>
                <div className="pd-hero-badge-num">
                  {loaded ? upcomingCount : '—'}
                </div>
                <div className="pd-hero-badge-txt">Upcoming Visits</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Editorial Inter-Tight Glass Stats */}
        <div className="pd-stats-row">
          {stats.map((s, i) => (
            <motion.div
              className="pd-stat-card"
              key={s.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.08 + i * 0.08,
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

        {/* Quick Care Pillars */}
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
              <ArrowRight size={15} style={{ color: 'rgba(251,238,227,0.45)' }} />
            </div>
          ))}
        </motion.div>

        {/* Recent Appointments Frosted Glass Panel */}
        <motion.div
          className="card"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.6, ease: EASE_OUT }}
        >
          <div className="card-header">
            <span className="card-title">Recent Appointments</span>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => navigate('/patient/appointments')}
            >
              View all <ArrowRight size={14} />
            </button>
          </div>

          <div className="card-body" style={{ padding: 0 }}>
            {!loaded ? (
              <div style={{ textAlign: 'center', padding: 50 }}>
                <div className="spinner spinner-dark" />
              </div>
            ) : appts.length === 0 ? (
              <div className="empty-state">
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <CalendarCheck size={40} />
                </motion.div>
                <h3>No appointments yet</h3>
                <p>Book your first specialist consultation to get started.</p>
                <div style={{ marginTop: 16 }}>
                  <button
                    type="button"
                    className="pd-cta-btn"
                    onClick={() => navigate('/patient/doctors')}
                  >
                    <span>Find Doctors</span>
                    <span className="pd-cta-sq">
                      <UpRightArrow />
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Doctor</th>
                      <th>Date &amp; Time</th>
                      <th>Type</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appts.map((a, i) => (
                      <motion.tr
                        key={a.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate('/patient/appointments')}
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
                              {a.doctorName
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
                                Dr. {a.doctorName}
                              </strong>
                              <div
                                style={{
                                  fontSize: '.74rem',
                                  color: '#f1b98a',
                                  fontWeight: 500,
                                }}
                              >
                                {a.doctorSpecialization}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, color: '#fbeee3' }}>
                            {a.appointmentDate
                              ? format(new Date(a.appointmentDate), 'dd MMM yyyy')
                              : '—'}
                          </div>
                          <span
                            style={{
                              fontSize: '.75rem',
                              color: 'rgba(251,238,227,0.55)',
                            }}
                          >
                            {a.startTime ? a.startTime.slice(0, 5) : '—'}
                          </span>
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
