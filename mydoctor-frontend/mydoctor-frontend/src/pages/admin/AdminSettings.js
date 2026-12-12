import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Server,
  Database,
  Lock,
  CreditCard,
  CheckCircle2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { EASE_OUT } from '../../components/landing/constants';

export default function AdminSettings() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const services = [
    { name: 'Spring Boot 3 Core API', status: 'Running', icon: Server, color: '#f1b98a' },
    { name: 'MySQL RDBMS Cluster', status: 'Connected', icon: Database, color: '#6ee7b7' },
    { name: 'JWT Auth & Admin Role Guard', status: 'Enforced', icon: Lock, color: '#f1b98a' },
    { name: 'Spring AI Clinical Assistant (Groq)', status: 'Active', icon: Sparkles, color: '#fbeee3' },
    { name: 'Razorpay Payment Gateway Node', status: 'Ready', icon: CreditCard, color: '#6ee7b7' },
  ];

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">System Infrastructure &amp; Settings</div>
          <div className="topbar-subtitle">
            Configuration status, service telemetry &amp; administrator security governance
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/admin/users?action=register-admin')}
        >
          <UserPlus size={15} />
          <span>Register New Admin</span>
        </button>
      </div>

      <div className="page">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 24,
          }}
        >
          {/* System Health Status */}
          <motion.div
            className="card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          >
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: 'rgba(52, 211, 153, 0.14)',
                    border: '1px solid rgba(52, 211, 153, 0.3)',
                    color: '#6ee7b7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Server size={19} />
                </div>
                <div>
                  <div className="card-title">System Health Status</div>
                  <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                    Core backend services operational state
                  </div>
                </div>
              </div>
            </div>

            <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {services.map((svc) => {
                const Icon = svc.icon;
                return (
                  <div
                    key={svc.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '13px 16px',
                      background: 'rgba(13, 6, 3, 0.46)',
                      border: '1px solid rgba(251, 238, 227, 0.14)',
                      borderRadius: 13,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                      <Icon size={16} style={{ color: svc.color }} />
                      <span style={{ fontSize: '0.86rem', fontWeight: 500, color: '#fbeee3' }}>
                        {svc.name}
                      </span>
                    </div>
                    <span className="badge badge-confirmed">
                      <CheckCircle2 size={12} style={{ marginRight: 4 }} /> {svc.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Administrator Security Profile */}
          <motion.div
            className="card"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.45, ease: EASE_OUT }}
          >
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: 'rgba(241, 185, 138, 0.15)',
                    border: '1px solid rgba(241, 185, 138, 0.35)',
                    color: '#f1b98a',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ShieldCheck size={19} />
                </div>
                <div>
                  <div className="card-title">Admin Security Profile</div>
                  <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                    Current authenticated administrator session
                  </div>
                </div>
              </div>
            </div>

            <div className="card-body">
              <div
                style={{
                  padding: '18px 20px',
                  background:
                    'linear-gradient(135deg, rgba(241, 185, 138, 0.14) 0%, rgba(193, 79, 9, 0.1) 100%)',
                  borderRadius: 15,
                  border: '1px solid rgba(241, 185, 138, 0.32)',
                }}
              >
                <div
                  style={{
                    fontFamily: '"Inter Tight", sans-serif',
                    fontSize: '1.25rem',
                    fontWeight: 500,
                    color: '#fbeee3',
                    marginBottom: 3,
                  }}
                >
                  {user?.fullName || 'Platform Administrator'}
                </div>
                <div style={{ fontSize: '0.84rem', color: '#f1b98a', marginBottom: 12 }}>
                  {user?.email}
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: '#f6ece2',
                    color: '#1d110a',
                    padding: '4px 12px',
                    borderRadius: 99,
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                  }}
                >
                  <ShieldCheck size={13} /> {user?.role || 'ADMIN'} ACCESS GRANTED
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </>
  );
}
