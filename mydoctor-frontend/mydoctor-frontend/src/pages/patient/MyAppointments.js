import React, { useEffect, useState } from 'react';
import { getPatientAppts, cancelAppointment, rateAppointment } from '../../services/api';
import { CalendarCheck, Clock, Home, MapPin, AlertTriangle, X, CreditCard, Star } from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

function StatusBadge({ status }) {
  const s = status.toLowerCase();
  return (
    <span
      className={`badge badge-${s}`}
      style={{
        animation: s === 'pending' ? 'pulse 2s ease-in-out infinite' : undefined,
      }}
    >
      {s === 'pending' && <span style={{
        width: 5, height: 5, borderRadius: '50%',
        background: 'currentColor', display: 'inline-block',
      }} />}
      {status}
    </span>
  );
}

/* ── Custom Confirmation Modal ── */
function ConfirmModal({ message, onConfirm, onClose, loading }) {
  return (
    <motion.div
      className="modal-overlay"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="modal"
        style={{ maxWidth: 400 }}
        onClick={e => e.stopPropagation()}
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 15, scale: 0.97 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        <div className="modal-body" style={{ textAlign: 'center', paddingTop: 32 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16,
            background: 'linear-gradient(135deg, rgba(244,63,94,.1), rgba(251,113,133,.06))',
            border: '1px solid rgba(244,63,94,.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 18px',
          }}>
            <AlertTriangle size={26} style={{ color: '#f43f5e' }} />
          </div>
          <h3 style={{
            fontFamily: '"Inter Tight", "Inter", sans-serif', fontSize: '1.25rem',
            color: '#fbeee3', marginBottom: 8,
          }}>
            Cancel Appointment?
          </h3>
          <p style={{ color: 'rgba(251,238,227,0.65)', fontSize: '.87rem', lineHeight: 1.5 }}>
            {message}
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
            <motion.button
              className="btn btn-secondary btn-full"
              onClick={onClose}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              Keep it
            </motion.button>
            <motion.button
              className="btn btn-danger btn-full"
              onClick={onConfirm}
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {loading ? <span className="spinner" /> : 'Yes, cancel'}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ── Rate Completed Consultation Modal ── */
function RateDoctorModal({ appointment, onClose, onSaved }) {
  const [rating, setRating] = useState(appointment.patientRating || 5);
  const [hovered, setHovered] = useState(0);
  const [review, setReview] = useState(appointment.patientReview || '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await rateAppointment(appointment.id, { rating, review });
      toast.success('Thank you for rating your consultation!');
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit rating');
    } finally {
      setSubmitting(false);
    }
  };

  const activeScore = hovered || rating;

  return (
    <motion.div
      className="modal-overlay"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="modal"
        style={{ maxWidth: 420 }}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 15, scale: 0.97 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      >
        <div className="modal-header">
          <div>
            <h3>Rate Consultation</h3>
            <p style={{ color: 'rgba(251,238,227,0.6)', fontSize: '.82rem', marginTop: 4 }}>
              Dr. {appointment.doctorName} ·{' '}
              <span style={{ color: '#f1b98a', fontWeight: 550 }}>
                {appointment.doctorSpecialization}
              </span>
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <div
                style={{
                  display: 'inline-flex',
                  gap: 8,
                  padding: '10px 16px',
                  borderRadius: 14,
                  background: 'rgba(13,6,3,0.45)',
                  border: '1px solid rgba(251,238,227,0.16)',
                }}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(star)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 2,
                      transform: activeScore >= star ? 'scale(1.12)' : 'scale(1)',
                      transition: 'transform 0.15s ease',
                    }}
                    aria-label={`Rate ${star} out of 5`}
                  >
                    <Star
                      size={26}
                      style={{
                        color:
                          activeScore >= star
                            ? '#f1b98a'
                            : 'rgba(251,238,227,0.22)',
                        fill: activeScore >= star ? '#f1b98a' : 'none',
                      }}
                    />
                  </button>
                ))}
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: '.8rem',
                  color: '#f1b98a',
                  fontWeight: 500,
                }}
              >
                {activeScore} out of 5 stars
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Feedback (optional)</label>
              <textarea
                className="form-textarea"
                placeholder="Share your experience with the doctor..."
                value={review}
                onChange={(e) => setReview(e.target.value)}
                style={{ minHeight: 82 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-secondary btn-full"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? <span className="spinner" /> : 'Submit Rating'}
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
}

const statusColors = {
  PENDING: '#f1b98a',
  CONFIRMED: '#34d399',
  COMPLETED: '#fbeee3',
  CANCELLED: 'rgba(251,238,227,0.35)',
  REJECTED: '#fb7185',
};

export default function MyAppointments() {
  const [appts, setAppts]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [filter, setFilter]     = useState('ALL');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling]     = useState(false);
  const [rateTarget, setRateTarget]     = useState(null);

  const load = () => {
    setLoading(true);
    getPatientAppts().then(r => setAppts(r.data.data || [])).catch(() => setAppts([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelAppointment(cancelTarget);
      toast.success('Appointment cancelled');
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel');
    } finally { setCancelling(false); }
  };

  const tabs = ['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED'];
  const filtered = filter === 'ALL' ? appts : appts.filter(a => a.status === filter);

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">My Appointments</div>
          <div className="topbar-subtitle">{appts.length} total appointments</div>
        </div>
      </div>

      <div className="page">
        {/* Tabs */}
        <div className="tabs">
          {tabs.map(t => (
            <button
              key={t}
              className={`tab-btn ${filter === t ? 'active' : ''}`}
              onClick={() => setFilter(t)}
            >
              {t}
              {t !== 'ALL' && (
                <span style={{
                  fontSize: '.68rem', fontWeight: 650,
                  background: filter === t ? 'rgba(241,185,138,.22)' : 'rgba(251,238,227,.08)',
                  color: filter === t ? '#f1b98a' : 'rgba(251,238,227,.55)',
                  padding: '1px 6px', borderRadius: 99, marginLeft: 5,
                  transition: 'all .2s',
                }}>
                  {appts.filter(a => a.status === t).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 70 }}>
            <div className="spinner spinner-dark" style={{ width: 28, height: 28 }} />
          </div>
        ) : filtered.length === 0 ? (
          <motion.div
            className="empty-state"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <CalendarCheck size={44} />
            <h3>No appointments</h3>
            <p>No {filter.toLowerCase()} appointments found.</p>
          </motion.div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <AnimatePresence>
              {filtered.map((a, i) => (
                <motion.div
                  className="card"
                  key={a.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ delay: i * 0.04, duration: 0.3 }}
                  layout
                  style={{
                    borderLeft: `3px solid ${statusColors[a.status] || '#94a3b8'}`,
                  }}
                >
                  <div className="card-body" style={{ padding: '20px 24px' }}>
                    <div style={{
                      display: 'flex', justifyContent: 'space-between',
                      alignItems: 'flex-start', flexWrap: 'wrap', gap: 14,
                    }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                        {/* Doctor Avatar */}
                        <div style={{
                          width: 46, height: 46, borderRadius: 11,
                          background: 'linear-gradient(135deg, rgba(241,185,138,.25), rgba(193,79,9,.35))',
                          border: '1px solid rgba(241,185,138,.4)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: '#fbeee3', fontFamily: '"Inter Tight", sans-serif',
                          fontWeight: 600, fontSize: '.92rem', flexShrink: 0,
                        }}>
                          {a.doctorName?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>

                        <div>
                          <div style={{
                            fontFamily: '"Inter Tight", "Inter", sans-serif',
                            fontWeight: 500, fontSize: '1.05rem', color: '#fbeee3',
                          }}>
                            Dr. {a.doctorName}
                          </div>
                          <div style={{
                            fontSize: '.74rem', color: '#f1b98a',
                            fontWeight: 600, textTransform: 'uppercase',
                            letterSpacing: '.06em',
                          }}>
                            {a.doctorSpecialization}
                          </div>

                          {/* Meta info */}
                          <div style={{
                            display: 'flex', gap: 14, marginTop: 10,
                            fontSize: '.8rem', color: 'rgba(251,238,227,0.65)', flexWrap: 'wrap',
                          }}>
                            {a.appointmentDate && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <CalendarCheck size={13} />
                                {format(new Date(a.appointmentDate), 'dd MMM yyyy')}
                              </span>
                            )}
                            {a.startTime && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <Clock size={13} />
                                {a.startTime.slice(0, 5)}
                              </span>
                            )}
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              {a.appointmentType === 'HOME_VISIT'
                                ? <><Home size={13} />Home Visit</>
                                : <><MapPin size={13} />Clinic Visit</>}
                            </span>
                          </div>

                          {a.reasonForVisit && (
                            <div style={{
                              marginTop: 10, fontSize: '.8rem', color: 'var(--gray-400)',
                              display: 'flex', alignItems: 'center', gap: 5,
                            }}>
                              Reason: {a.reasonForVisit}
                            </div>
                          )}

                          {a.doctorNotes && (
                            <motion.div
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              style={{
                                marginTop: 8, fontSize: '.8rem',
                                background: 'rgba(241,185,138,.1)',
                                color: '#f1b98a',
                                padding: '8px 12px', borderRadius: 8,
                                border: '1px solid rgba(241,185,138,.25)',
                              }}
                            >
                              Doctor notes: {a.doctorNotes}
                            </motion.div>
                          )}

                          {a.rejectionReason && (
                            <motion.div
                              initial={{ opacity: 0, y: 5 }}
                              animate={{ opacity: 1, y: 0 }}
                              style={{
                                marginTop: 8, fontSize: '.8rem',
                                background: 'linear-gradient(135deg, rgba(244,63,94,.06), rgba(251,113,133,.03))',
                                color: 'var(--red)',
                                padding: '8px 12px', borderRadius: 8,
                                border: '1px solid rgba(244,63,94,.1)',
                              }}
                            >
                              Rejected: {a.rejectionReason}
                            </motion.div>
                          )}

                          {a.patientReview && (
                            <div
                              style={{
                                marginTop: 8,
                                fontSize: '.78rem',
                                color: 'rgba(251,238,227,0.7)',
                                fontStyle: 'italic',
                              }}
                            >
                              &ldquo;{a.patientReview}&rdquo;
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right side: status + actions */}
                      <div style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'flex-end', gap: 10,
                      }}>
                        <StatusBadge status={a.status} />
                        {a.paymentStatus && (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            fontSize: '.68rem', fontWeight: 600,
                            padding: '3px 8px', borderRadius: 6,
                            background: a.paymentStatus === 'PAID'
                              ? 'rgba(16,185,129,.08)' : 'rgba(245,158,11,.08)',
                            color: a.paymentStatus === 'PAID' ? '#10b981' : '#f59e0b',
                            border: `1px solid ${a.paymentStatus === 'PAID'
                              ? 'rgba(16,185,129,.15)' : 'rgba(245,158,11,.15)'}`,
                          }}>
                            <CreditCard size={11} />
                            {a.paymentStatus === 'PAID' ? 'Paid' : 'Payment Pending'}
                          </span>
                        )}
                        {a.status === 'COMPLETED' && (
                          a.patientRating ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setRateTarget(a)}
                              title="Click to update your rating"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                            >
                              <Star size={12} style={{ color: '#f1b98a', fill: '#f1b98a' }} />
                              Rated {a.patientRating}/5
                            </button>
                          ) : (
                            <motion.button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setRateTarget(a)}
                              whileHover={{ scale: 1.04 }}
                              whileTap={{ scale: 0.96 }}
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            >
                              <Star size={13} /> Rate Doctor
                            </motion.button>
                          )
                        )}
                        {['PENDING', 'CONFIRMED'].includes(a.status) && (
                          <motion.button
                            className="btn btn-danger btn-sm"
                            onClick={() => setCancelTarget(a.id)}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                          >
                            <X size={13} /> Cancel
                          </motion.button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      <AnimatePresence>
        {cancelTarget && (
          <ConfirmModal
            message="This action cannot be undone. The appointment will be cancelled and your doctor will be notified."
            onConfirm={handleCancel}
            onClose={() => setCancelTarget(null)}
            loading={cancelling}
          />
        )}
      </AnimatePresence>

      {/* Rate Doctor Modal */}
      <AnimatePresence>
        {rateTarget && (
          <RateDoctorModal
            appointment={rateTarget}
            onClose={() => setRateTarget(null)}
            onSaved={() => {
              setRateTarget(null);
              load();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
