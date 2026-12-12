import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Stethoscope,
  Search,
  Filter,
  Power,
  Eye,
  MapPin,
  Clock,
  Building2,
  CheckCircle,
  XCircle,
  X,
  Phone,
  Mail,
  Download,
  ShieldCheck,
  FileCheck,
  Star,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  getAdminDoctors,
  toggleAdminDoctorStatus,
  verifyAdminDoctor,
} from '../../services/api';
import { exportToCsv } from '../../utils/exportCsv';

export default function AdminDoctors() {
  const [searchParams] = useSearchParams();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState(
    searchParams.get('verification') || ''
  );

  // Modals
  const [selectedDoctor, setSelectedDoctor] = useState(null);

  // Verification modal
  const [verifyingDoctor, setVerifyingDoctor] = useState(null);
  const [verificationAction, setVerificationAction] = useState('APPROVED');
  const [verificationReason, setVerificationReason] = useState('');
  const [verifying, setVerifying] = useState(false);

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchTerm) params.search = searchTerm;
      if (specializationFilter) params.specialization = specializationFilter;

      const res = await getAdminDoctors(params);
      let list = res.data.data || [];

      if (verificationFilter) {
        list = list.filter(
          (d) => (d.verificationStatus || (d.verified ? 'APPROVED' : 'PENDING')) === verificationFilter
        );
      }

      setDoctors(list);
    } catch {
      toast.error('Failed to load doctors list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, [specializationFilter, verificationFilter]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    fetchDoctors();
  };

  const handleExportCsv = () => {
    if (!doctors.length) {
      toast.error('No doctors available to export');
      return;
    }

    const columns = [
      { key: 'doctorProfileId', label: 'Doctor ID' },
      { key: 'fullName', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'specialization', label: 'Specialization' },
      { key: 'qualifications', label: 'Qualifications' },
      { key: 'medicalLicenseNumber', label: 'Medical License #' },
      { key: 'verificationStatus', label: 'Verification Status' },
      { key: 'consultationFeeClinic', label: 'Clinic Fee (INR)' },
      { key: 'consultationFeeHome', label: 'Home Fee (INR)' },
      { key: 'experienceYears', label: 'Experience (Years)' },
      { key: 'acceptsHomeVisits', label: 'Accepts Home Visits' },
      { key: 'clinicAddress', label: 'Clinic Address' },
    ];

    exportToCsv(
      `mydoctor_practitioners_roster_${new Date().toISOString().slice(0, 10)}`,
      columns,
      doctors
    );
    toast.success('Doctor roster CSV downloaded');
  };

  const handleToggleStatus = async (doctor) => {
    try {
      await toggleAdminDoctorStatus(doctor.doctorProfileId);
      toast.success('Doctor account status toggled');
      fetchDoctors();
    } catch {
      toast.error('Failed to toggle doctor status');
    }
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    setVerifying(true);
    try {
      await verifyAdminDoctor(verifyingDoctor.doctorProfileId, {
        status: verificationAction,
        reason: verificationReason,
      });
      toast.success(`Doctor marked as ${verificationAction}`);
      setVerifyingDoctor(null);
      setVerificationReason('');
      fetchDoctors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification update failed');
    } finally {
      setVerifying(false);
    }
  };

  const uniqueSpecializations = Array.from(
    new Set(doctors.map((d) => d.specialization).filter(Boolean))
  );

  const getVerificationBadge = (doc) => {
    const status = doc.verificationStatus || (doc.verified ? 'APPROVED' : 'PENDING');
    switch (status) {
      case 'APPROVED':
        return (
          <span className="badge badge-confirmed">
            <CheckCircle size={12} style={{ marginRight: 4 }} /> Verified
          </span>
        );
      case 'PENDING':
        return (
          <span className="badge badge-pending">
            <Clock size={12} style={{ marginRight: 4 }} /> Needs Verification
          </span>
        );
      case 'REJECTED':
        return (
          <span className="badge badge-rejected">
            <XCircle size={12} style={{ marginRight: 4 }} /> Rejected
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="fd-page-shell">
      {/* 3D Clinical Scene Backdrop under Frosted Glass Doctor Cards */}
      <div className="fd-bg-stage" aria-hidden="true">
        <div
          className="fd-bg-image"
          style={{
            backgroundImage: `url("${
              process.env.PUBLIC_URL || ''
            }/doctor-treating-3d.jpg")`,
            opacity: 0.45,
          }}
        />
        <div className="fd-bg-veil" />
      </div>

      {/* Sticky Frosted Topbar */}
      <div className="topbar fd-glass-topbar">
        <div>
          <div className="topbar-title">Practitioners &amp; Medical Specialists</div>
          <div className="topbar-subtitle">
            Verify medical licenses, audit fee schedules, specializations &amp; home visits
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '0.8rem',
              color: '#fbeee3',
              background: 'rgba(241, 185, 138, 0.14)',
              border: '1px solid rgba(241, 185, 138, 0.34)',
              padding: '7px 14px',
              borderRadius: 99,
            }}
          >
            Rostered: <strong style={{ color: '#f1b98a' }}>{doctors.length}</strong>
          </span>

          <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
            <Download size={15} />
            <span>Export Roster</span>
          </button>
        </div>
      </div>

      <div className="page fd-foreground">
        {/* Frosted-Glass Filter & Search Bar */}
        <div
          className="card fd-glass-search"
          style={{
            padding: '16px 20px',
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <form
            onSubmit={handleSearchSubmit}
            style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 280 }}
          >
            <div style={{ position: 'relative', width: '100%' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 13,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#f1b98a',
                }}
              />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: 38, height: 40 }}
                placeholder="Search by doctor name, specialization, or clinic..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ height: 40 }}>
              Search
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileCheck size={15} style={{ color: '#f1b98a' }} />
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                Verification:
              </span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', minWidth: 150 }}
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
              >
                <option value="">All Verification</option>
                <option value="APPROVED">Approved / Verified</option>
                <option value="PENDING">Pending Review</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Filter size={15} style={{ color: '#f1b98a' }} />
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                Specialty:
              </span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', minWidth: 150 }}
                value={specializationFilter}
                onChange={(e) => setSpecializationFilter(e.target.value)}
              >
                <option value="">All Specialties</option>
                {uniqueSpecializations.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Optical Frosted-Glass Doctor Cards Grid */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 260 }}>
            <div className="spinner spinner-dark" style={{ width: 32, height: 32 }} />
          </div>
        ) : doctors.length > 0 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
              gap: 20,
            }}
          >
            {doctors.map((doc) => {
              const cleanName = (doc.fullName || '').replace(/^Dr\.?\s*/i, '');
              const initials =
                cleanName
                  .split(' ')
                  .map((n) => n[0])
                  .filter(Boolean)
                  .join('')
                  .toUpperCase()
                  .slice(0, 2) || 'DR';

              const status = doc.verificationStatus || (doc.verified ? 'APPROVED' : 'PENDING');
              const totalRatings = Number(doc.totalRatings || 0);
              const hasRatings = totalRatings > 0 && doc.averageRating != null;

              return (
                <motion.div
                  key={doc.doctorProfileId}
                  className="doctor-card fd-glass-card"
                  whileHover={{ y: -4 }}
                  style={{
                    borderRadius: 20,
                    padding: 22,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderColor:
                      status === 'PENDING' ? 'rgba(241, 185, 138, 0.55)' : undefined,
                  }}
                >
                  <div>
                    {/* Header */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div className="doctor-avatar" style={{ width: 50, height: 50, borderRadius: 14 }}>
                          {initials}
                        </div>
                        <div>
                          <h3
                            className="doctor-name"
                            style={{ fontSize: '1.08rem', fontWeight: 500, lineHeight: 1.2 }}
                          >
                            Dr. {cleanName || doc.fullName}
                          </h3>
                          <div
                            className="doctor-spec"
                            style={{
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              textTransform: 'uppercase',
                              letterSpacing: '0.06em',
                              marginTop: 3,
                            }}
                          >
                            {doc.specialization}
                          </div>
                          <div
                            style={{
                              fontSize: '0.76rem',
                              color: 'rgba(251, 238, 227, 0.58)',
                              marginTop: 2,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <span>{doc.qualifications || 'MBBS'}</span>
                            <span>·</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <Star
                                size={11}
                                style={{
                                  color: '#f1b98a',
                                  fill: hasRatings ? '#f1b98a' : 'none',
                                }}
                              />
                              {hasRatings
                                ? `${Number(doc.averageRating).toFixed(1)} (${totalRatings})`
                                : 'No ratings yet'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 5,
                        }}
                      >
                        {getVerificationBadge(doc)}
                        <span style={{ fontSize: '0.72rem', color: 'rgba(251, 238, 227, 0.5)' }}>
                          {doc.experienceYears || 0} yrs exp
                        </span>
                      </div>
                    </div>

                    {/* License Review Required Strip */}
                    {status === 'PENDING' && (
                      <div
                        style={{
                          padding: '9px 12px',
                          background: 'rgba(241, 185, 138, 0.14)',
                          border: '1px solid rgba(241, 185, 138, 0.35)',
                          borderRadius: 11,
                          fontSize: '0.76rem',
                          color: '#f1b98a',
                          fontWeight: 500,
                          marginBottom: 14,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>License Review Required</span>
                        <button
                          type="button"
                          onClick={() => setVerifyingDoctor(doc)}
                          className="btn btn-primary btn-sm"
                          style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                        >
                          Verify Now
                        </button>
                      </div>
                    )}

                    {/* Contact Details */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        fontSize: '0.82rem',
                        color: 'rgba(251, 238, 227, 0.72)',
                        marginBottom: 16,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Mail size={13} style={{ color: '#f1b98a', flexShrink: 0 }} />
                        <span
                          style={{
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {doc.email}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Phone size={13} style={{ color: '#f1b98a', flexShrink: 0 }} />
                        <span>{doc.phone || 'Not provided'}</span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <MapPin size={13} style={{ color: '#f1b98a', flexShrink: 0 }} />
                        <span
                          style={{
                            textOverflow: 'ellipsis',
                            overflow: 'hidden',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {doc.clinicAddress || 'Address not specified'}
                        </span>
                      </div>
                    </div>

                    {/* Fees Row */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr 1fr',
                        gap: 8,
                        marginBottom: 16,
                      }}
                    >
                      <div className="fee-badge" style={{ padding: '8px 10px', borderRadius: 11 }}>
                        <span className="fee-label" style={{ fontSize: '0.68rem', display: 'block' }}>
                          CLINIC
                        </span>
                        <strong className="fee-value" style={{ fontSize: '0.95rem' }}>
                          ₹{doc.consultationFeeClinic ?? 0}
                        </strong>
                      </div>

                      <div className="fee-badge" style={{ padding: '8px 10px', borderRadius: 11 }}>
                        <span className="fee-label" style={{ fontSize: '0.68rem', display: 'block' }}>
                          HOME VISIT
                        </span>
                        {doc.acceptsHomeVisits ? (
                          <strong
                            className="fee-value"
                            style={{ fontSize: '0.95rem', color: '#6ee7b7' }}
                          >
                            ₹{doc.consultationFeeHome ?? 0}
                          </strong>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.4)' }}>
                            N/A
                          </span>
                        )}
                      </div>

                      <div className="fee-badge" style={{ padding: '8px 10px', borderRadius: 11 }}>
                        <span className="fee-label" style={{ fontSize: '0.68rem', display: 'block' }}>
                          MODALITY
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: '0.76rem',
                            fontWeight: 500,
                            color: '#f1b98a',
                          }}
                        >
                          <Building2 size={11} />
                          {doc.acceptsHomeVisits ? '+ Home' : 'Clinic'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      paddingTop: 14,
                      borderTop: '1px solid rgba(251, 238, 227, 0.14)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDoctor(doc)}
                      className="btn btn-sm btn-secondary"
                      style={{ flex: 1, justifyContent: 'center' }}
                    >
                      <Eye size={13} /> Profile
                    </button>

                    <button
                      type="button"
                      onClick={() => setVerifyingDoctor(doc)}
                      className="btn btn-sm btn-secondary"
                      style={{ flex: 1, justifyContent: 'center', color: '#6ee7b7' }}
                    >
                      <ShieldCheck size={13} /> Verify
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(doc)}
                      className="btn btn-sm btn-secondary"
                      title="Toggle doctor active status"
                    >
                      <Power size={13} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="empty-state fd-glass-empty">
            <Stethoscope size={44} />
            <h3>No practitioners match your filters</h3>
            <p>Adjust search terms, verification status, or specialty selection.</p>
          </div>
        )}
      </div>

      {/* VERIFY DOCTOR LICENSE MODAL */}
      <AnimatePresence>
        {verifyingDoctor && (
          <motion.div
            className="modal-overlay"
            onClick={() => setVerifyingDoctor(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 460, padding: 28 }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <button
                type="button"
                onClick={() => setVerifyingDoctor(null)}
                style={{
                  position: 'absolute',
                  right: 20,
                  top: 20,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'rgba(251, 238, 227, 0.55)',
                }}
              >
                <X size={20} />
              </button>

              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: 'rgba(52, 211, 153, 0.14)',
                  border: '1px solid rgba(52, 211, 153, 0.32)',
                  color: '#6ee7b7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <ShieldCheck size={22} />
              </div>

              <h2
                style={{
                  fontFamily: '"Inter Tight", sans-serif',
                  fontSize: '1.3rem',
                  fontWeight: 500,
                  color: '#fbeee3',
                  marginBottom: 6,
                }}
              >
                License &amp; Credentials Verification
              </h2>
              <p style={{ color: 'rgba(251, 238, 227, 0.62)', fontSize: '0.84rem', marginBottom: 18 }}>
                Review practice eligibility for{' '}
                <strong style={{ color: '#fbeee3' }}>{verifyingDoctor.fullName}</strong> (
                {verifyingDoctor.specialization}).
              </p>

              <div
                style={{
                  padding: '12px 14px',
                  background: 'rgba(13, 6, 3, 0.5)',
                  border: '1px solid rgba(251, 238, 227, 0.14)',
                  borderRadius: 12,
                  fontSize: '0.82rem',
                  color: 'rgba(251, 238, 227, 0.8)',
                  marginBottom: 16,
                }}
              >
                <div>
                  <strong style={{ color: '#f1b98a' }}>Qualifications:</strong>{' '}
                  {verifyingDoctor.qualifications || 'MBBS'}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong style={{ color: '#f1b98a' }}>License #:</strong>{' '}
                  {verifyingDoctor.medicalLicenseNumber || 'Not provided'}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong style={{ color: '#f1b98a' }}>Current State:</strong>{' '}
                  {verifyingDoctor.verificationStatus ||
                    (verifyingDoctor.verified ? 'APPROVED' : 'PENDING')}
                </div>
              </div>

              <form onSubmit={handleVerifySubmit}>
                <div className="form-group">
                  <label className="form-label">Administrative Action</label>
                  <select
                    className="form-select"
                    value={verificationAction}
                    onChange={(e) => setVerificationAction(e.target.value)}
                  >
                    <option value="APPROVED">APPROVE (Verify doctor &amp; list publicly)</option>
                    <option value="REJECTED">REJECT (Deny license application)</option>
                    <option value="PENDING">PENDING (Keep under review)</option>
                  </select>
                </div>

                {verificationAction === 'REJECTED' && (
                  <div className="form-group">
                    <label className="form-label">Rejection Reason</label>
                    <textarea
                      className="form-textarea"
                      rows={2}
                      placeholder="e.g. Incomplete credentials, invalid registration..."
                      value={verificationReason}
                      onChange={(e) => setVerificationReason(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
                  <button
                    type="button"
                    onClick={() => setVerifyingDoctor(null)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={verifying}>
                    {verifying ? 'Updating...' : 'Save Verification State'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* VIEW DOCTOR DETAILS MODAL */}
      <AnimatePresence>
        {selectedDoctor && (
          <motion.div
            className="modal-overlay"
            onClick={() => setSelectedDoctor(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 520, padding: 28 }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <button
                type="button"
                onClick={() => setSelectedDoctor(null)}
                style={{
                  position: 'absolute',
                  right: 20,
                  top: 20,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'rgba(251, 238, 227, 0.55)',
                }}
              >
                <X size={20} />
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
                <div className="profile-avatar-lg" style={{ width: 56, height: 56, fontSize: '1.15rem' }}>
                  {(selectedDoctor.fullName || 'DR')
                    .replace(/^Dr\.?\s*/i, '')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <h2
                    style={{
                      fontFamily: '"Inter Tight", sans-serif',
                      fontSize: '1.3rem',
                      fontWeight: 500,
                      color: '#fbeee3',
                    }}
                  >
                    {selectedDoctor.fullName}
                  </h2>
                  <div style={{ color: '#f1b98a', fontWeight: 500, fontSize: '0.88rem' }}>
                    {selectedDoctor.specialization}
                  </div>
                  <div style={{ color: 'rgba(251, 238, 227, 0.5)', fontSize: '0.76rem' }}>
                    Profile ID: #{selectedDoctor.doctorProfileId} · User ID: #{selectedDoctor.userId}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  fontSize: '0.86rem',
                  color: '#fbeee3',
                  marginBottom: 24,
                }}
              >
                <div
                  style={{
                    padding: '11px 14px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <strong
                    style={{
                      color: '#f1b98a',
                      display: 'block',
                      fontSize: '0.72rem',
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      marginBottom: 3,
                    }}
                  >
                    Qualifications
                  </strong>
                  {selectedDoctor.qualifications || 'MBBS'} ({selectedDoctor.experienceYears || 0}{' '}
                  Years Clinical Practice)
                </div>

                <div
                  style={{
                    padding: '11px 14px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <strong
                    style={{
                      color: '#f1b98a',
                      display: 'block',
                      fontSize: '0.72rem',
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      marginBottom: 3,
                    }}
                  >
                    Clinic Address
                  </strong>
                  {selectedDoctor.clinicAddress || 'Not specified'}
                </div>

                <div
                  style={{
                    padding: '11px 14px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <strong
                    style={{
                      color: '#f1b98a',
                      display: 'block',
                      fontSize: '0.72rem',
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      marginBottom: 3,
                    }}
                  >
                    Bio &amp; Background
                  </strong>
                  <span style={{ color: 'rgba(251, 238, 227, 0.78)' }}>
                    {selectedDoctor.bio ||
                      'Experienced practitioner registered on the MyDoctor healthcare network.'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div
                    style={{
                      padding: '11px 14px',
                      background: 'rgba(241, 185, 138, 0.1)',
                      border: '1px solid rgba(241, 185, 138, 0.25)',
                      borderRadius: 12,
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: '#f1b98a' }}>Clinic Consultation</div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.2rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      ₹{selectedDoctor.consultationFeeClinic ?? 0}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '11px 14px',
                      background: 'rgba(52, 211, 153, 0.1)',
                      border: '1px solid rgba(52, 211, 153, 0.25)',
                      borderRadius: 12,
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: '#6ee7b7' }}>
                      Home Visit Consultation
                    </div>
                    <div
                      style={{
                        fontFamily: '"Inter Tight", sans-serif',
                        fontSize: '1.2rem',
                        fontWeight: 500,
                        color: '#fbeee3',
                      }}
                    >
                      {selectedDoctor.acceptsHomeVisits
                        ? `₹${selectedDoctor.consultationFeeHome ?? 0}`
                        : 'Unavailable'}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setSelectedDoctor(null)}
                  className="btn btn-primary"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
