import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Stethoscope,
  CalendarCheck,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RefreshCw,
  Home,
  Building2,
  Shield,
  Eye,
  UserPlus,
  BarChart3,
  Award,
  Download,
} from 'lucide-react';
import { motion } from 'framer-motion';
import CountUp from 'react-countup';
import { format, subDays, subMonths } from 'date-fns';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import {
  getAdminStats,
  getAdminAppointments,
  getAdminPayments,
  getAdminDoctors,
} from '../../services/api';
import { exportToCsv } from '../../utils/exportCsv';
import { SOLVANE_ASSETS, EASE_OUT } from '../../components/landing/constants';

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

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [realTrends, setRealTrends] = useState({
    monthlyRevenue: [],
    dailyBookings: [],
    computedRevenue: null,
  });
  const [loading, setLoading] = useState(true);
  const [hoveredMonth, setHoveredMonth] = useState(null);
  const [hoveredDay, setHoveredDay] = useState(null);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const [statsRes, apptsRes, paymentsRes, doctorsRes] = await Promise.all([
        getAdminStats(),
        getAdminAppointments().catch(() => ({ data: { data: [] } })),
        getAdminPayments().catch(() => ({ data: { data: [] } })),
        getAdminDoctors().catch(() => ({ data: { data: [] } })),
      ]);

      const statsData = statsRes.data.data;
      const allAppts = apptsRes.data?.data || [];
      const allPayments = paymentsRes.data?.data || [];
      const allDoctors = doctorsRes.data?.data || [];

      // Map doctors by profile ID for exact clinic / home-visit fee lookup
      const doctorById = {};
      allDoctors.forEach((doc) => {
        if (doc.doctorProfileId != null) {
          doctorById[doc.doctorProfileId] = doc;
        }
      });

      // All PAID Razorpay payments are the authoritative settled revenue source.
      // Match by appointmentId OR razorpayPaymentId so older pre-linked rows are never double-counted.
      const paidPaymentList = allPayments.filter(
        (p) => p.status === 'PAID' && p.amount != null
      );
      const matchedPaymentIds = new Set();

      const paidByApptId = {};
      const paidByRzpPaymentId = {};
      paidPaymentList.forEach((p) => {
        const inr = Math.round(Number(p.amount) / 100);
        if (p.appointmentId != null) {
          paidByApptId[p.appointmentId] = (paidByApptId[p.appointmentId] || 0) + inr;
        }
        if (p.razorpayPaymentId) {
          paidByRzpPaymentId[p.razorpayPaymentId] = inr;
        }
      });

      const getRealApptRevenue = (appt) => {
        if (appt.id != null && paidByApptId[appt.id] != null) {
          paidPaymentList.forEach((p) => {
            if (p.appointmentId === appt.id) matchedPaymentIds.add(p.id);
          });
          return paidByApptId[appt.id];
        }
        if (appt.razorpayPaymentId && paidByRzpPaymentId[appt.razorpayPaymentId] != null) {
          paidPaymentList.forEach((p) => {
            if (p.razorpayPaymentId === appt.razorpayPaymentId) matchedPaymentIds.add(p.id);
          });
          return paidByRzpPaymentId[appt.razorpayPaymentId];
        }
        // Only fall back to doctor fee if the appointment was COMPLETED without a Razorpay PAID record
        if (
          appt.status === 'COMPLETED' &&
          appt.paymentStatus !== 'PAID' &&
          !appt.razorpayPaymentId
        ) {
          const doc = doctorById[appt.doctorId];
          if (doc) {
            return appt.appointmentType === 'HOME_VISIT'
              ? Number(doc.consultationFeeHome || 0)
              : Number(doc.consultationFeeClinic || 0);
          }
        }
        return 0;
      };

      // Pre-evaluate appointment revenues first so matchedPaymentIds is populated
      const apptRevenueMap = new Map();
      allAppts.forEach((a) => {
        apptRevenueMap.set(a.id, getRealApptRevenue(a));
      });

      const standalonePaidPayments = paidPaymentList
        .filter((p) => !matchedPaymentIds.has(p.id))
        .map((p) => ({
          inr: Math.round(Number(p.amount) / 100),
          dateStr: (p.createdAt || '').slice(0, 10),
        }));

      const getApptRecordedDate = (appt) => {
        if (appt.createdAt && String(appt.createdAt).length >= 10) {
          return String(appt.createdAt).slice(0, 10);
        }
        if (appt.appointmentDate && String(appt.appointmentDate).length >= 10) {
          return String(appt.appointmentDate).slice(0, 10);
        }
        return '';
      };

      const now = new Date();

      // Build 100% real last-6-months revenue series directly from DB records
      const monthlyRevenue = [];
      for (let i = 5; i >= 0; i -= 1) {
        const mDate = subMonths(now, i);
        const ymPrefix = format(mDate, 'yyyy-MM');
        const label = format(mDate, 'MMM yyyy');

        let monthSum = 0;
        allAppts.forEach((a) => {
          const dStr = getApptRecordedDate(a);
          if (dStr.startsWith(ymPrefix)) {
            monthSum += apptRevenueMap.get(a.id) || 0;
          }
        });
        standalonePaidPayments.forEach((sp) => {
          if (sp.dateStr.startsWith(ymPrefix)) {
            monthSum += sp.inr;
          }
        });

        monthlyRevenue.push([label, monthSum]);
      }

      // Build 100% real last-7-days booking count series directly from DB records
      const dailyBookings = [];
      for (let i = 6; i >= 0; i -= 1) {
        const dDate = subDays(now, i);
        const ymd = format(dDate, 'yyyy-MM-dd');
        const label = format(dDate, 'EEE d');

        const count = allAppts.filter((a) => getApptRecordedDate(a) === ymd).length;
        dailyBookings.push([label, count]);
      }

      const computedRevenue =
        allAppts.reduce((sum, a) => sum + (apptRevenueMap.get(a.id) || 0), 0) +
        standalonePaidPayments.reduce((sum, sp) => sum + sp.inr, 0);

      setStats(statsData);
      setRealTrends({
        monthlyRevenue,
        dailyBookings,
        computedRevenue,
      });
    } catch {
      toast.error('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleExportSummary = () => {
    if (!stats) return;
    const summaryRows = [
      { metric: 'Total Platform Users', value: stats.totalUsers },
      { metric: 'Registered Patients', value: stats.totalPatients },
      { metric: 'Registered Doctors', value: stats.totalDoctors },
      { metric: 'Active Practitioners', value: stats.activeDoctors },
      { metric: 'Pending Doctor Verifications', value: stats.pendingDoctorVerifications || 0 },
      { metric: 'Total Appointments', value: stats.totalAppointments },
      { metric: 'Confirmed Appointments', value: stats.confirmedAppointments },
      { metric: 'Completed Appointments', value: stats.completedAppointments },
      { metric: 'Pending Appointments', value: stats.pendingAppointments },
      {
        metric: 'Cancelled/Rejected Appointments',
        value: (stats.cancelledAppointments || 0) + (stats.rejectedAppointments || 0),
      },
      {
        metric: 'Gross Settled Revenue (INR)',
        value: `₹${(stats.totalRevenue || 0).toLocaleString()}`,
      },
    ];

    exportToCsv(
      `mydoctor_executive_summary_${new Date().toISOString().slice(0, 10)}`,
      [
        { key: 'metric', label: 'Platform Metric' },
        { key: 'value', label: 'Recorded Value' },
      ],
      summaryRows
    );
    toast.success('Executive summary CSV downloaded');
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'CONFIRMED':
        return (
          <span className="badge badge-confirmed">
            <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Confirmed
          </span>
        );
      case 'PENDING':
        return (
          <span className="badge badge-pending">
            <Clock size={12} style={{ marginRight: 4 }} /> Pending
          </span>
        );
      case 'COMPLETED':
        return (
          <span className="badge badge-completed">
            <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Completed
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="badge badge-cancelled">
            <XCircle size={12} style={{ marginRight: 4 }} /> Cancelled
          </span>
        );
      case 'REJECTED':
        return (
          <span className="badge badge-rejected">
            <XCircle size={12} style={{ marginRight: 4 }} /> Rejected
          </span>
        );
      default:
        return <span className="badge badge-completed">{status}</span>;
    }
  };

  if (loading && !stats) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="spinner spinner-dark" style={{ width: 34, height: 34 }} />
      </div>
    );
  }

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const adminFirstName = (user?.fullName || 'Administrator').split(' ')[0];

  const totalAppts = Math.max(stats?.totalAppointments || 0, 1);
  const confirmedPct = Math.round(((stats?.confirmedAppointments || 0) / totalAppts) * 100);
  const pendingPct   = Math.round(((stats?.pendingAppointments || 0) / totalAppts) * 100);
  const completedPct = Math.round(((stats?.completedAppointments || 0) / totalAppts) * 100);
  const cancelledPct = Math.round(
    (((stats?.cancelledAppointments || 0) + (stats?.rejectedAppointments || 0)) / totalAppts) * 100
  );

  const revenueEntries = realTrends.monthlyRevenue;
  const maxRevenue = Math.max(...revenueEntries.map(([, v]) => Number(v) || 0), 1);

  const appointmentEntries = realTrends.dailyBookings;
  const maxDailyAppts = Math.max(...appointmentEntries.map(([, v]) => Number(v) || 0), 1);

  const liveTotalRevenue =
    realTrends.computedRevenue != null ? realTrends.computedRevenue : stats?.totalRevenue || 0;

  return (
    <>
      {/* Sticky Frosted Topbar */}
      <div className="topbar">
        <div>
          <div className="topbar-title">Platform Executive Control</div>
          <div className="topbar-subtitle">
            {greeting}, {adminFirstName} · Real-time telemetry, license verification &amp; financial auditing
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleExportSummary}
            className="btn btn-secondary"
            title="Download executive KPI report"
          >
            <Download size={15} />
            <span>Export KPIs</span>
          </button>

          <button
            type="button"
            onClick={fetchStats}
            className="btn btn-secondary"
            title="Refresh statistics"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="pd-cta-btn"
            onClick={() => navigate('/admin/users?action=register-admin')}
          >
            <span>Register Admin</span>
            <span className="pd-cta-sq">
              <UpRightArrow />
            </span>
          </button>
        </div>
      </div>

      <div className="page">
        {/* Signature Dark-Ember Hero Stage */}
        <motion.div
          className="pd-hero"
          style={{ backgroundImage: `url("${SOLVANE_ASSETS.poster}")` }}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
        >
          <div className="pd-hero-veil" />
          <div className="pd-hero-inner">
            <div className="pd-eyebrow">
              <span className="pd-eyebrow-dot" />
              <Shield size={12} style={{ color: '#f1b98a' }} />
              <span>ROOT ADMINISTRATOR · SYSTEM GOVERNANCE</span>
            </div>

            <h2 className="pd-hero-title">
              Command clinical operations{' '}
              <span className="apricot">across the network.</span>
            </h2>

            <p className="pd-hero-sub">
              Oversee patient onboarding, verify specialist credentials, audit appointment flows,
              and track settled Razorpay consultation volume from one unified console.
            </p>

            <div className="pd-hero-actions">
              <button
                type="button"
                className="pd-cta-btn"
                onClick={() => navigate('/admin/users?action=create')}
              >
                <UserPlus size={15} />
                <span>Create Platform User</span>
                <span className="pd-cta-sq">
                  <UpRightArrow />
                </span>
              </button>

              <button
                type="button"
                className="pd-glass-pill-btn"
                onClick={() => navigate('/admin/doctors')}
              >
                <Stethoscope size={15} style={{ color: '#f1b98a' }} />
                <span>Practitioners Roster</span>
              </button>

              <button
                type="button"
                className="pd-glass-pill-btn"
                onClick={() => navigate('/admin/payments')}
              >
                <TrendingUp size={15} style={{ color: '#6ee7b7' }} />
                <span>Financial Ledger</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Pending Doctor Verification Notice Banner */}
        {stats?.pendingDoctorVerifications > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background:
                'linear-gradient(135deg, rgba(241, 185, 138, 0.16) 0%, rgba(193, 79, 9, 0.14) 100%)',
              border: '1px solid rgba(241, 185, 138, 0.42)',
              backdropFilter: 'blur(18px)',
              borderRadius: 18,
              padding: '16px 22px',
              marginBottom: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'rgba(241, 185, 138, 0.2)',
                  border: '1px solid rgba(241, 185, 138, 0.45)',
                  color: '#f1b98a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Award size={20} />
              </div>
              <div>
                <div
                  style={{
                    fontFamily: '"Inter Tight", sans-serif',
                    fontSize: '1rem',
                    fontWeight: 500,
                    color: '#fbeee3',
                  }}
                >
                  {stats.pendingDoctorVerifications}{' '}
                  {stats.pendingDoctorVerifications === 1
                    ? 'Doctor License'
                    : 'Doctor Licenses'}{' '}
                  Pending Administrative Verification
                </div>
                <div style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                  Review credentials so approved specialists can serve patients across public search.
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/admin/doctors?verification=PENDING')}
              className="btn btn-primary btn-sm"
            >
              Review Applications →
            </button>
          </motion.div>
        )}

        {/* 4-Column Frosted Glass KPI Strip */}
        <div className="dd-stats-row">
          <motion.div
            className="pd-stat-card ad-stat-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06, duration: 0.5, ease: EASE_OUT }}
          >
            <div className="ad-stat-top">
              <span className="pd-stat-icon">
                <Users size={18} />
              </span>
              <span
                className="ad-stat-pill"
                style={{
                  color: '#6ee7b7',
                  background: 'rgba(52, 211, 153, 0.14)',
                  border: '1px solid rgba(52, 211, 153, 0.3)',
                }}
              >
                Active Platform
              </span>
            </div>
            <div className="ad-stat-body">
              <div className="pd-stat-num">
                <CountUp end={stats?.totalUsers || 0} duration={1} />
              </div>
              <div className="pd-stat-label">TOTAL REGISTERED USERS</div>
            </div>
            <div className="ad-stat-foot">
              <span>
                Patients: <strong style={{ color: '#fbeee3' }}>{stats?.totalPatients || 0}</strong>
              </span>
              <span>
                Doctors: <strong style={{ color: '#f1b98a' }}>{stats?.totalDoctors || 0}</strong>
              </span>
            </div>
          </motion.div>

          <motion.div
            className="pd-stat-card ad-stat-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.5, ease: EASE_OUT }}
          >
            <div className="ad-stat-top">
              <span className="pd-stat-icon">
                <Stethoscope size={18} />
              </span>
              <span
                className="ad-stat-pill"
                style={{
                  color: '#f1b98a',
                  background: 'rgba(241, 185, 138, 0.15)',
                  border: '1px solid rgba(241, 185, 138, 0.35)',
                }}
              >
                Specialists
              </span>
            </div>
            <div className="ad-stat-body">
              <div className="pd-stat-num">
                <CountUp end={stats?.activeDoctors || 0} duration={1} />
              </div>
              <div className="pd-stat-label">ACTIVE PRACTITIONERS</div>
            </div>
            <div className="ad-stat-foot">
              <span>
                Rostered: <strong style={{ color: '#fbeee3' }}>{stats?.totalDoctors || 0}</strong>
              </span>
              <Link
                to="/admin/doctors"
                style={{ color: '#f1b98a', fontWeight: 500, textDecoration: 'none' }}
              >
                View All →
              </Link>
            </div>
          </motion.div>

          <motion.div
            className="pd-stat-card ad-stat-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.5, ease: EASE_OUT }}
          >
            <div className="ad-stat-top">
              <span className="pd-stat-icon">
                <CalendarCheck size={18} />
              </span>
              {stats?.pendingAppointments > 0 ? (
                <span
                  className="ad-stat-pill"
                  style={{
                    color: '#f1b98a',
                    background: 'rgba(241, 185, 138, 0.15)',
                    border: '1px solid rgba(241, 185, 138, 0.35)',
                  }}
                >
                  {stats.pendingAppointments} Pending
                </span>
              ) : (
                <span
                  className="ad-stat-pill"
                  style={{
                    color: '#6ee7b7',
                    background: 'rgba(52, 211, 153, 0.14)',
                    border: '1px solid rgba(52, 211, 153, 0.3)',
                  }}
                >
                  All Clear
                </span>
              )}
            </div>
            <div className="ad-stat-body">
              <div className="pd-stat-num">
                <CountUp end={stats?.totalAppointments || 0} duration={1} />
              </div>
              <div className="pd-stat-label">TOTAL APPOINTMENTS</div>
            </div>
            <div className="ad-stat-foot">
              <span>
                Confirmed:{' '}
                <strong style={{ color: '#6ee7b7' }}>{stats?.confirmedAppointments || 0}</strong>
              </span>
              <span>
                Completed:{' '}
                <strong style={{ color: '#fbeee3' }}>{stats?.completedAppointments || 0}</strong>
              </span>
            </div>
          </motion.div>

          <motion.div
            className="pd-stat-card ad-stat-card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24, duration: 0.5, ease: EASE_OUT }}
          >
            <div className="ad-stat-top">
              <span className="pd-stat-icon">
                <TrendingUp size={18} />
              </span>
              <span
                className="ad-stat-pill"
                style={{
                  color: '#fbeee3',
                  background: 'rgba(251, 238, 227, 0.1)',
                  border: '1px solid rgba(251, 238, 227, 0.22)',
                }}
              >
                INR
              </span>
            </div>
            <div className="ad-stat-body">
              <div className="pd-stat-num">
                ₹<CountUp end={liveTotalRevenue} duration={1.2} separator="," />
              </div>
              <div className="pd-stat-label">PLATFORM VOLUME</div>
            </div>
            <div className="ad-stat-foot">
              <span>Settled &amp; Completed</span>
              <Link
                to="/admin/payments"
                style={{ color: '#f1b98a', fontWeight: 500, textDecoration: 'none' }}
              >
                Audit →
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Interactive Charts Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 20,
            marginBottom: 24,
          }}
        >
          {/* Monthly Revenue Growth */}
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <TrendingUp size={17} style={{ color: '#f1b98a' }} />
                <span className="card-title">Monthly Revenue Growth</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                Last 6 Months (INR)
              </span>
            </div>
            <div className="card-body">
              <p style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.58)', marginBottom: 20 }}>
                Completed consultations &amp; direct gateway collections
              </p>

              <div
                style={{
                  height: 185,
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 14,
                  paddingTop: 24,
                  paddingBottom: 8,
                }}
              >
                {revenueEntries.map(([month, rawVal], idx) => {
                  const val = Number(rawVal) || 0;
                  const heightPct = val > 0 ? Math.max(8, Math.round((val / maxRevenue) * 100)) : 0;
                  const isHovered = hoveredMonth === month;

                  return (
                    <div
                      key={month}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        height: '100%',
                        justifyContent: 'flex-end',
                        cursor: 'pointer',
                        position: 'relative',
                      }}
                      onMouseEnter={() => setHoveredMonth(month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                    >
                      {isHovered && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          style={{
                            position: 'absolute',
                            top: -34,
                            background: '#150a05',
                            border: '1px solid rgba(241, 185, 138, 0.45)',
                            color: '#fbeee3',
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: '0.73rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            zIndex: 10,
                            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.5)',
                          }}
                        >
                          ₹{val.toLocaleString()}
                        </motion.div>
                      )}

                      <div
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: val > 0 ? 600 : 400,
                          color: val > 0 ? '#f1b98a' : 'rgba(251, 238, 227, 0.32)',
                          marginBottom: 6,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ₹{val.toLocaleString()}
                      </div>

                      {val > 0 ? (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{ duration: 0.75, delay: idx * 0.08, ease: EASE_OUT }}
                          style={{
                            width: '100%',
                            maxWidth: 42,
                            borderRadius: '10px 10px 3px 3px',
                            background: isHovered
                              ? 'linear-gradient(180deg, #ffffff 0%, #f1b98a 55%, #c14f09 100%)'
                              : 'linear-gradient(180deg, #f1b98a 0%, rgba(193, 79, 9, 0.72) 100%)',
                            boxShadow: isHovered
                              ? '0 8px 24px rgba(241, 185, 138, 0.35)'
                              : 'inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                            transition: 'background 0.25s, box-shadow 0.25s',
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            maxWidth: 42,
                            height: 2,
                            borderRadius: 2,
                            background: 'rgba(251, 238, 227, 0.16)',
                          }}
                        />
                      )}

                      <div
                        style={{
                          marginTop: 10,
                          fontSize: '0.74rem',
                          color: isHovered ? '#f1b98a' : 'rgba(251, 238, 227, 0.55)',
                          fontWeight: isHovered ? 600 : 400,
                        }}
                      >
                        {month.split(' ')[0]}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Weekly Booking Velocity */}
          <div className="card">
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BarChart3 size={17} style={{ color: '#f1b98a' }} />
                <span className="card-title">Weekly Booking Velocity</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                Last 7 Days
              </span>
            </div>
            <div className="card-body">
              <p style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.58)', marginBottom: 20 }}>
                Scheduled consultations across all medical departments
              </p>

              <div
                style={{
                  height: 185,
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 12,
                  paddingTop: 24,
                  paddingBottom: 8,
                }}
              >
                {appointmentEntries.map(([day, rawCount], idx) => {
                  const count = Number(rawCount) || 0;
                  const heightPct = count > 0 ? Math.max(8, Math.round((count / maxDailyAppts) * 100)) : 0;
                  const isHovered = hoveredDay === day;

                  return (
                    <div
                      key={day}
                      style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        height: '100%',
                        justifyContent: 'flex-end',
                        cursor: 'pointer',
                        position: 'relative',
                      }}
                      onMouseEnter={() => setHoveredDay(day)}
                      onMouseLeave={() => setHoveredDay(null)}
                    >
                      {isHovered && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          style={{
                            position: 'absolute',
                            top: -34,
                            background: '#150a05',
                            border: '1px solid rgba(251, 238, 227, 0.35)',
                            color: '#fbeee3',
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: '0.73rem',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            zIndex: 10,
                            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.5)',
                          }}
                        >
                          {count} {count === 1 ? 'Booking' : 'Bookings'}
                        </motion.div>
                      )}

                      <div
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: count > 0 ? 600 : 400,
                          color: count > 0 ? '#fbeee3' : 'rgba(251, 238, 227, 0.32)',
                          marginBottom: 6,
                        }}
                      >
                        {count}
                      </div>

                      {count > 0 ? (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{ duration: 0.75, delay: idx * 0.08, ease: EASE_OUT }}
                          style={{
                            width: '100%',
                            maxWidth: 36,
                            borderRadius: '10px 10px 3px 3px',
                            background: isHovered
                              ? 'linear-gradient(180deg, #ffffff 0%, #fbeee3 55%, #f1b98a 100%)'
                              : 'linear-gradient(180deg, rgba(251, 238, 227, 0.88) 0%, rgba(241, 185, 138, 0.45) 100%)',
                            boxShadow: isHovered
                              ? '0 8px 24px rgba(251, 238, 227, 0.28)'
                              : 'inset 0 1px 0 rgba(255, 255, 255, 0.3)',
                            transition: 'background 0.25s, box-shadow 0.25s',
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '100%',
                            maxWidth: 36,
                            height: 2,
                            borderRadius: 2,
                            background: 'rgba(251, 238, 227, 0.16)',
                          }}
                        />
                      )}

                      <div
                        style={{
                          marginTop: 10,
                          fontSize: '0.72rem',
                          color: isHovered ? '#fbeee3' : 'rgba(251, 238, 227, 0.55)',
                          fontWeight: isHovered ? 600 : 400,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {day.replace(/[()]/g, '')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Status Pipeline & Top Specializations */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 20,
            marginBottom: 24,
          }}
        >
          {/* Appointment Status Pipeline */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Appointment Status Pipeline</span>
            </div>
            <div className="card-body">
              <p style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.58)', marginBottom: 20 }}>
                Real-time distribution across all platform bookings
              </p>

              <div
                style={{
                  height: 10,
                  borderRadius: 99,
                  background: 'rgba(251, 238, 227, 0.08)',
                  display: 'flex',
                  overflow: 'hidden',
                  marginBottom: 22,
                }}
              >
                <div
                  style={{ width: `${confirmedPct}%`, background: '#6ee7b7' }}
                  title={`Confirmed: ${confirmedPct}%`}
                />
                <div
                  style={{ width: `${completedPct}%`, background: '#fbeee3' }}
                  title={`Completed: ${completedPct}%`}
                />
                <div
                  style={{ width: `${pendingPct}%`, background: '#f1b98a' }}
                  title={`Pending: ${pendingPct}%`}
                />
                <div
                  style={{ width: `${cancelledPct}%`, background: '#fb7185' }}
                  title={`Cancelled/Rejected: ${cancelledPct}%`}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: '#6ee7b7',
                      boxShadow: '0 0 8px rgba(110, 231, 183, 0.5)',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Confirmed
                    </div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      {stats?.confirmedAppointments || 0} ({confirmedPct}%)
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: '#fbeee3',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Completed
                    </div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      {stats?.completedAppointments || 0} ({completedPct}%)
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: '#f1b98a',
                      boxShadow: '0 0 8px rgba(241, 185, 138, 0.5)',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Pending Review
                    </div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      {stats?.pendingAppointments || 0} ({pendingPct}%)
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: '#fb7185',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Cancelled / Rejected
                    </div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      {(stats?.cancelledAppointments || 0) + (stats?.rejectedAppointments || 0)} (
                      {cancelledPct}%)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top Doctor Specializations */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Top Doctor Specializations</span>
            </div>
            <div className="card-body">
              <p style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.58)', marginBottom: 16 }}>
                Specialist distribution across clinical departments
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {stats?.specializationStats && Object.keys(stats.specializationStats).length > 0 ? (
                  Object.entries(stats.specializationStats)
                    .slice(0, 5)
                    .map(([spec, count]) => (
                      <div
                        key={spec}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '11px 14px',
                          background: 'rgba(13, 6, 3, 0.45)',
                          border: '1px solid rgba(251, 238, 227, 0.14)',
                          borderRadius: 12,
                        }}
                      >
                        <span style={{ fontSize: '0.86rem', fontWeight: 500, color: '#fbeee3' }}>
                          {spec}
                        </span>
                        <span
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            color: '#f1b98a',
                            background: 'rgba(241, 185, 138, 0.14)',
                            border: '1px solid rgba(241, 185, 138, 0.32)',
                            padding: '2px 10px',
                            borderRadius: 99,
                          }}
                        >
                          {count} {count === 1 ? 'Doctor' : 'Doctors'}
                        </span>
                      </div>
                    ))
                ) : (
                  <p style={{ color: 'rgba(251, 238, 227, 0.45)', fontSize: '0.85rem' }}>
                    No doctors registered yet.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Appointments Audit Feed */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Recent Appointments Audit</div>
              <div style={{ fontSize: '0.78rem', color: 'rgba(251, 238, 227, 0.55)', marginTop: 2 }}>
                Latest bookings submitted by patients across the platform
              </div>
            </div>
            <Link
              to="/admin/appointments"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.84rem',
                fontWeight: 500,
                color: '#f1b98a',
                textDecoration: 'none',
              }}
            >
              Full Appointments Manager <ArrowRight size={15} />
            </Link>
          </div>

          <div className="card-body" style={{ paddingTop: 0 }}>
            {stats?.recentAppointments && stats.recentAppointments.length > 0 ? (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Appt #</th>
                      <th>Patient</th>
                      <th>Doctor</th>
                      <th>Date &amp; Time</th>
                      <th>Type</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentAppointments.map((appt) => (
                      <tr key={appt.id}>
                        <td style={{ fontWeight: 600, color: '#f1b98a' }}>#{appt.id}</td>
                        <td>
                          <div style={{ fontWeight: 500, color: '#fbeee3' }}>
                            {appt.patientName || 'Unknown Patient'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.5)' }}>
                            {appt.patientPhone || 'No phone'}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, color: '#fbeee3' }}>
                            {appt.doctorName || 'Doctor'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#f1b98a' }}>
                            {appt.doctorSpecialization}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, color: '#fbeee3' }}>
                            {appt.appointmentDate || 'Not scheduled'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.5)' }}>
                            {appt.startTime ? `${appt.startTime} - ${appt.endTime}` : 'Flexible'}
                          </div>
                        </td>
                        <td>
                          {appt.appointmentType === 'HOME_VISIT' ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: '0.78rem',
                                color: '#6ee7b7',
                                fontWeight: 500,
                              }}
                            >
                              <Home size={13} /> Home Visit
                            </span>
                          ) : (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: '0.78rem',
                                color: '#f1b98a',
                                fontWeight: 500,
                              }}
                            >
                              <Building2 size={13} /> Clinic
                            </span>
                          )}
                        </td>
                        <td>{getStatusBadge(appt.status)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/appointments?selected=${appt.id}`)}
                            className="btn btn-sm btn-secondary"
                          >
                            <Eye size={13} /> Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">
                <CalendarCheck size={42} />
                <h3>No appointments recorded yet</h3>
                <p>Patient bookings will appear here in real time.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
