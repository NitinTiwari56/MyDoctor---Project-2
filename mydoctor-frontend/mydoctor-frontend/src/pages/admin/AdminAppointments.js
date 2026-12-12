import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  XCircle,
  Home,
  Building2,
  Eye,
  Trash2,
  X,
  User,
  Stethoscope,
  MapPin,
  Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  getAdminAppointments,
  updateAdminApptStatus,
  deleteAdminAppt,
} from '../../services/api';
import { exportToCsv } from '../../utils/exportCsv';

export default function AdminAppointments() {
  const [searchParams] = useSearchParams();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [typeFilter, setTypeFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [statusModalAppt, setStatusModalAppt] = useState(null);
  const [newStatus, setNewStatus] = useState('CONFIRMED');
  const [doctorNotes, setDoctorNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [deletingAppt, setDeletingAppt] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      if (searchTerm) params.search = searchTerm;

      const res = await getAdminAppointments(params);
      const list = res.data.data || [];
      setAppointments(list);

      const targetId = searchParams.get('selected');
      if (targetId) {
        const found = list.find((a) => a.id === parseInt(targetId, 10));
        if (found) setSelectedAppt(found);
      }
    } catch {
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [statusFilter, typeFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchAppointments();
  };

  const handleOpenStatusModal = (appt) => {
    setStatusModalAppt(appt);
    setNewStatus(appt.status);
    setDoctorNotes(appt.doctorNotes || '');
    setRejectionReason(appt.rejectionReason || '');
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await updateAdminApptStatus(statusModalAppt.id, {
        status: newStatus,
        doctorNotes,
        rejectionReason,
      });
      toast.success(`Appointment #${statusModalAppt.id} marked as ${newStatus}`);
      setStatusModalAppt(null);
      if (selectedAppt?.id === statusModalAppt.id) {
        setSelectedAppt(res.data.data);
      }
      fetchAppointments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingAppt) return;
    try {
      await deleteAdminAppt(deletingAppt.id);
      toast.success(`Appointment #${deletingAppt.id} deleted.`);
      setDeletingAppt(null);
      if (selectedAppt?.id === deletingAppt.id) setSelectedAppt(null);
      fetchAppointments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete appointment');
    }
  };

  const handleExportCsv = () => {
    if (!appointments.length) {
      toast.error('No appointments to export');
      return;
    }

    const columns = [
      { key: 'id', label: 'Appointment ID' },
      { key: 'patientName', label: 'Patient Name' },
      { key: 'patientPhone', label: 'Patient Phone' },
      { key: 'doctorName', label: 'Doctor Name' },
      { key: 'doctorSpecialization', label: 'Doctor Specialization' },
      { key: 'appointmentDate', label: 'Date' },
      { key: 'startTime', label: 'Start Time' },
      { key: 'endTime', label: 'End Time' },
      { key: 'appointmentType', label: 'Modality' },
      { key: 'status', label: 'Status' },
      { key: 'paymentStatus', label: 'Payment' },
      { key: 'reasonForVisit', label: 'Reason' },
      { key: 'symptoms', label: 'Symptoms' },
      { key: 'patientAddress', label: 'Home Address' },
      { key: 'doctorNotes', label: 'Doctor Notes' },
    ];

    exportToCsv(
      `mydoctor_appointments_audit_${new Date().toISOString().slice(0, 10)}`,
      columns,
      appointments
    );
    toast.success('Appointments audit CSV downloaded');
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

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Appointments Platform Control</div>
          <div className="topbar-subtitle">
            Comprehensive management of clinic visits, home doctor dispatches &amp; schedule states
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
            Total Bookings: <strong style={{ color: '#f1b98a' }}>{appointments.length}</strong>
          </span>

          <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="page">
        {/* Filter and Search Bar */}
        <div
          className="card"
          style={{
            padding: '16px 20px',
            marginBottom: 20,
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
                placeholder="Search by patient, doctor, reason, symptoms..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-secondary" style={{ height: 40 }}>
              Search
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Filter size={15} style={{ color: '#f1b98a' }} />
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                Status:
              </span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', minWidth: 145 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>Type:</span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', minWidth: 140 }}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">All Modalities</option>
                <option value="CLINIC">Clinic Visit</option>
                <option value="HOME_VISIT">Home Visit</option>
              </select>
            </div>
          </div>
        </div>

        {/* Appointments Table */}
        <div className="card">
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 260 }}>
              <div className="spinner spinner-dark" style={{ width: 32, height: 32 }} />
            </div>
          ) : appointments.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Appt #</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Schedule</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((appt) => (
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
                          {appt.appointmentDate || 'Not set'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.5)' }}>
                          {appt.startTime ? `${appt.startTime} - ${appt.endTime}` : 'No slot'}
                        </div>
                      </td>

                      <td>
                        {appt.appointmentType === 'HOME_VISIT' ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '0.77rem',
                              color: '#6ee7b7',
                              fontWeight: 500,
                            }}
                          >
                            <Home size={12} /> Home Visit
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: '0.77rem',
                              color: '#f1b98a',
                              fontWeight: 500,
                            }}
                          >
                            <Building2 size={12} /> Clinic
                          </span>
                        )}
                      </td>

                      <td>{getStatusBadge(appt.status)}</td>

                      <td>
                        {appt.paymentStatus === 'PAID' ? (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              color: '#6ee7b7',
                              fontWeight: 600,
                              background: 'rgba(52, 211, 153, 0.14)',
                              border: '1px solid rgba(52, 211, 153, 0.3)',
                              padding: '2px 8px',
                              borderRadius: 99,
                            }}
                          >
                            PAID
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              color: 'rgba(251, 238, 227, 0.55)',
                              background: 'rgba(251, 238, 227, 0.08)',
                              border: '1px solid rgba(251, 238, 227, 0.16)',
                              padding: '2px 8px',
                              borderRadius: 99,
                            }}
                          >
                            {appt.paymentStatus || 'UNPAID'}
                          </span>
                        )}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => setSelectedAppt(appt)}
                            className="btn btn-sm btn-secondary"
                            title="View Details"
                          >
                            <Eye size={13} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenStatusModal(appt)}
                            className="btn btn-sm btn-primary"
                            title="Update Status"
                          >
                            Status
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingAppt(appt)}
                            className="btn btn-sm btn-danger"
                            title="Delete appointment"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <CalendarCheck size={42} />
              <h3>No appointments match the selected filters</h3>
              <p>Try resetting the status, modality, or search query.</p>
            </div>
          )}
        </div>
      </div>

      {/* VIEW FULL DETAILS MODAL */}
      <AnimatePresence>
        {selectedAppt && (
          <motion.div
            className="modal-overlay"
            onClick={() => setSelectedAppt(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 580, maxHeight: '90vh', overflowY: 'auto', padding: 28 }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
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

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    color: '#f1b98a',
                    background: 'rgba(241, 185, 138, 0.14)',
                    border: '1px solid rgba(241, 185, 138, 0.3)',
                    padding: '3px 10px',
                    borderRadius: 99,
                  }}
                >
                  Appointment #{selectedAppt.id}
                </span>
                {getStatusBadge(selectedAppt.status)}
              </div>

              <h2
                style={{
                  fontFamily: '"Inter Tight", sans-serif',
                  fontSize: '1.35rem',
                  fontWeight: 500,
                  color: '#fbeee3',
                  marginBottom: 18,
                }}
              >
                Appointment Full Record
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: '0.86rem' }}>
                <div
                  style={{
                    padding: '13px 16px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      color: '#f1b98a',
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    <User size={15} /> Patient Information
                  </div>
                  <div style={{ color: '#fbeee3', fontWeight: 500 }}>
                    {selectedAppt.patientName}
                  </div>
                  <div style={{ color: 'rgba(251, 238, 227, 0.6)', fontSize: '0.8rem' }}>
                    Contact: {selectedAppt.patientPhone || 'N/A'}
                  </div>
                  {selectedAppt.patientAddress && (
                    <div
                      style={{
                        color: 'rgba(251, 238, 227, 0.72)',
                        fontSize: '0.8rem',
                        marginTop: 4,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <MapPin size={13} style={{ color: '#f1b98a' }} /> Address:{' '}
                      {selectedAppt.patientAddress}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: '13px 16px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      color: '#6ee7b7',
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    <Stethoscope size={15} /> Healthcare Specialist
                  </div>
                  <div style={{ color: '#fbeee3', fontWeight: 500 }}>
                    {selectedAppt.doctorName}
                  </div>
                  <div style={{ color: '#f1b98a', fontSize: '0.8rem' }}>
                    {selectedAppt.doctorSpecialization}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div
                    style={{
                      padding: '11px 14px',
                      background: 'rgba(13, 6, 3, 0.45)',
                      border: '1px solid rgba(251, 238, 227, 0.14)',
                      borderRadius: 12,
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Date &amp; Slot
                    </div>
                    <div style={{ fontWeight: 500, color: '#fbeee3', marginTop: 2 }}>
                      {selectedAppt.appointmentDate || 'Not set'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#f1b98a' }}>
                      {selectedAppt.startTime} - {selectedAppt.endTime}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '11px 14px',
                      background: 'rgba(13, 6, 3, 0.45)',
                      border: '1px solid rgba(251, 238, 227, 0.14)',
                      borderRadius: 12,
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                      Consultation Mode
                    </div>
                    <div style={{ fontWeight: 500, color: '#fbeee3', marginTop: 2 }}>
                      {selectedAppt.appointmentType}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#6ee7b7' }}>
                      Payment: {selectedAppt.paymentStatus || 'UNPAID'}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    padding: '13px 16px',
                    background: 'rgba(13, 6, 3, 0.45)',
                    border: '1px solid rgba(251, 238, 227, 0.14)',
                    borderRadius: 12,
                  }}
                >
                  <div style={{ fontWeight: 600, color: '#f1b98a', marginBottom: 4 }}>
                    Reason for Visit:
                  </div>
                  <div style={{ color: 'rgba(251, 238, 227, 0.82)', marginBottom: 10 }}>
                    {selectedAppt.reasonForVisit || 'None noted'}
                  </div>

                  <div style={{ fontWeight: 600, color: '#f1b98a', marginBottom: 4 }}>
                    Symptoms:
                  </div>
                  <div style={{ color: 'rgba(251, 238, 227, 0.82)' }}>
                    {selectedAppt.symptoms || 'None noted'}
                  </div>
                </div>

                {selectedAppt.doctorNotes && (
                  <div
                    style={{
                      padding: '13px 16px',
                      background: 'rgba(241, 185, 138, 0.1)',
                      borderRadius: 12,
                      border: '1px solid rgba(241, 185, 138, 0.3)',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#f1b98a', marginBottom: 4 }}>
                      Doctor Clinical Notes:
                    </div>
                    <div style={{ color: '#fbeee3' }}>{selectedAppt.doctorNotes}</div>
                  </div>
                )}

                {selectedAppt.rejectionReason && (
                  <div
                    style={{
                      padding: '13px 16px',
                      background: 'rgba(244, 63, 94, 0.12)',
                      borderRadius: 12,
                      border: '1px solid rgba(244, 63, 94, 0.3)',
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#fda4af', marginBottom: 4 }}>
                      Cancellation / Rejection Reason:
                    </div>
                    <div style={{ color: '#fbeee3' }}>{selectedAppt.rejectionReason}</div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
                <button
                  type="button"
                  onClick={() => setSelectedAppt(null)}
                  className="btn btn-secondary"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const a = selectedAppt;
                    setSelectedAppt(null);
                    handleOpenStatusModal(a);
                  }}
                  className="btn btn-primary"
                >
                  Change Status
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UPDATE STATUS MODAL */}
      <AnimatePresence>
        {statusModalAppt && (
          <motion.div
            className="modal-overlay"
            onClick={() => setStatusModalAppt(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 480, padding: 28 }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <button
                type="button"
                onClick={() => setStatusModalAppt(null)}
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

              <h2
                style={{
                  fontFamily: '"Inter Tight", sans-serif',
                  fontSize: '1.35rem',
                  fontWeight: 500,
                  color: '#fbeee3',
                  marginBottom: 6,
                }}
              >
                Override Appointment Status
              </h2>
              <p style={{ color: 'rgba(251, 238, 227, 0.6)', fontSize: '0.84rem', marginBottom: 20 }}>
                Updating booking #{statusModalAppt.id} ({statusModalAppt.patientName} with{' '}
                {statusModalAppt.doctorName})
              </p>

              <form onSubmit={handleStatusSubmit}>
                <div className="form-group">
                  <label className="form-label">New Status</label>
                  <select
                    className="form-select"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                  >
                    <option value="CONFIRMED">CONFIRMED (Approve slot)</option>
                    <option value="COMPLETED">COMPLETED (Finished visit)</option>
                    <option value="CANCELLED">CANCELLED (Free up slot)</option>
                    <option value="REJECTED">REJECTED (Decline booking)</option>
                    <option value="PENDING">PENDING (Awaiting response)</option>
                  </select>
                </div>

                {newStatus === 'COMPLETED' && (
                  <div className="form-group">
                    <label className="form-label">Doctor / Clinical Notes</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder="Add summary notes or prescribed guidance..."
                      value={doctorNotes}
                      onChange={(e) => setDoctorNotes(e.target.value)}
                    />
                  </div>
                )}

                {(newStatus === 'CANCELLED' || newStatus === 'REJECTED') && (
                  <div className="form-group">
                    <label className="form-label">Reason for Cancellation / Rejection</label>
                    <textarea
                      className="form-textarea"
                      rows={3}
                      placeholder="Specify reason to inform patient & doctor..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
                  <button
                    type="button"
                    onClick={() => setStatusModalAppt(null)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={updating}>
                    {updating ? 'Saving...' : 'Apply Status Override'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DELETE APPOINTMENT CONFIRMATION */}
      <AnimatePresence>
        {deletingAppt && (
          <motion.div
            className="modal-overlay"
            onClick={() => setDeletingAppt(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 400, padding: 28, textAlign: 'center' }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: 'rgba(244, 63, 94, 0.14)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  color: '#fb7185',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px',
                }}
              >
                <Trash2 size={23} />
              </div>

              <h3
                style={{
                  fontFamily: '"Inter Tight", sans-serif',
                  fontSize: '1.22rem',
                  fontWeight: 500,
                  color: '#fbeee3',
                  marginBottom: 8,
                }}
              >
                Delete Appointment #{deletingAppt.id}?
              </h3>
              <p
                style={{
                  color: 'rgba(251, 238, 227, 0.62)',
                  fontSize: '0.86rem',
                  marginBottom: 22,
                  lineHeight: 1.55,
                }}
              >
                This record will be permanently deleted and the associated time slot restored to
                Available.
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => setDeletingAppt(null)}
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  className="btn btn-danger"
                  style={{ flex: 1 }}
                >
                  Delete Record
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
