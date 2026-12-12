import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  Filter,
  UserPlus,
  Trash2,
  ShieldCheck,
  Stethoscope,
  User as UserIcon,
  X,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  getAdminUsers,
  createAdminUser,
  registerAdminAccount,
  toggleAdminUserStatus,
  deleteAdminUser,
} from '../../services/api';
import { exportToCsv } from '../../utils/exportCsv';

const initialCreateForm = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  role: 'PATIENT',
  specialization: 'General Medicine',
  qualifications: 'MBBS',
  clinicAddress: '',
  consultationFeeClinic: 500,
  consultationFeeHome: 800,
  bio: '',
  experienceYears: 5,
  acceptsHomeVisits: false,
  gender: 'MALE',
  bloodGroup: 'O+',
  address: '',
};

export default function AdminUsers() {
  const [searchParams] = useSearchParams();
  const actionParam = searchParams.get('action');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(
    actionParam === 'create' || actionParam === 'register-admin'
  );
  const [deletingUser, setDeletingUser] = useState(null);

  const [createForm, setCreateForm] = useState(() => ({
    ...initialCreateForm,
    role: actionParam === 'register-admin' ? 'ADMIN' : 'PATIENT',
  }));
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params = {};
      if (roleFilter) params.role = roleFilter;
      if (statusFilter !== '') params.active = statusFilter === 'true';
      if (searchTerm) params.search = searchTerm;

      const res = await getAdminUsers(params);
      setUsers(res.data.data || []);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    if (actionParam === 'register-admin') {
      setCreateForm({ ...initialCreateForm, role: 'ADMIN' });
      setIsCreateOpen(true);
    } else if (actionParam === 'create') {
      setCreateForm({ ...initialCreateForm, role: 'PATIENT' });
      setIsCreateOpen(true);
    }
  }, [actionParam]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers();
  };

  const handleToggleStatus = async (u) => {
    try {
      const res = await toggleAdminUserStatus(u.id);
      toast.success(`User ${u.fullName} ${res.data.data.active ? 'activated' : 'deactivated'}`);
      setUsers((prev) => prev.map((item) => (item.id === u.id ? res.data.data : item)));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (createForm.role === 'ADMIN' && (createForm.password || '').length < 8) {
      toast.error('Administrator password must be at least 8 characters');
      return;
    }

    setSaving(true);
    try {
      if (createForm.role === 'ADMIN') {
        await registerAdminAccount({
          fullName: createForm.fullName,
          email: createForm.email,
          password: createForm.password,
          phone: createForm.phone,
        });
        toast.success('Administrator registered via protected endpoint');
      } else {
        await createAdminUser(createForm);
        toast.success('Account created successfully!');
      }
      setIsCreateOpen(false);
      setCreateForm(initialCreateForm);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create account');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingUser) return;
    try {
      await deleteAdminUser(deletingUser.id);
      toast.success(`User ${deletingUser.fullName} removed.`);
      setDeletingUser(null);
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'ADMIN':
        return (
          <span
            style={{
              background: 'rgba(246, 236, 226, 0.14)',
              border: '1px solid rgba(246, 236, 226, 0.38)',
              color: '#fbeee3',
              fontWeight: 600,
              fontSize: '0.72rem',
              padding: '3px 10px',
              borderRadius: 99,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <ShieldCheck size={12} style={{ color: '#f1b98a' }} /> Admin
          </span>
        );
      case 'DOCTOR':
        return (
          <span
            style={{
              background: 'rgba(241, 185, 138, 0.16)',
              border: '1px solid rgba(241, 185, 138, 0.36)',
              color: '#f1b98a',
              fontWeight: 600,
              fontSize: '0.72rem',
              padding: '3px 10px',
              borderRadius: 99,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Stethoscope size={12} /> Doctor
          </span>
        );
      default:
        return (
          <span
            style={{
              background: 'rgba(52, 211, 153, 0.14)',
              border: '1px solid rgba(52, 211, 153, 0.3)',
              color: '#6ee7b7',
              fontWeight: 600,
              fontSize: '0.72rem',
              padding: '3px 10px',
              borderRadius: 99,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <UserIcon size={12} /> Patient
          </span>
        );
    }
  };

  const handleExportCsv = () => {
    if (!users.length) {
      toast.error('No users to export');
      return;
    }

    const columns = [
      { key: 'id', label: 'User ID' },
      { key: 'fullName', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'role', label: 'Role' },
      { key: 'active', label: 'Active' },
      { key: 'specialization', label: 'Doctor Specialization' },
      { key: 'consultationFeeClinic', label: 'Clinic Fee' },
      { key: 'gender', label: 'Patient Gender' },
      { key: 'bloodGroup', label: 'Patient Blood Group' },
    ];

    exportToCsv(
      `mydoctor_users_directory_${new Date().toISOString().slice(0, 10)}`,
      columns,
      users
    );
    toast.success('User directory CSV downloaded');
  };

  const openCreateModal = (defaultRole = 'PATIENT') => {
    setCreateForm({ ...initialCreateForm, role: defaultRole });
    setIsCreateOpen(true);
  };

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Users &amp; Account Directory</div>
          <div className="topbar-subtitle">
            Manage platform authentication, accounts, roles &amp; administrator onboarding
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('ADMIN')}
            className="btn btn-secondary"
            style={{ borderColor: 'rgba(241, 185, 138, 0.42)', color: '#f1b98a' }}
          >
            <ShieldCheck size={15} />
            <span>Register Admin</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('PATIENT')}
            className="btn btn-primary"
          >
            <UserPlus size={15} />
            <span>Add New Account</span>
          </button>
        </div>
      </div>

      <div className="page">
        {/* Search & Filter Bar */}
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
                placeholder="Search by name, email, or phone number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-secondary" style={{ height: 40 }}>
              Search
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Filter size={15} style={{ color: '#f1b98a' }} />
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>Role:</span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', width: 140 }}
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="">All Roles</option>
                <option value="PATIENT">Patients</option>
                <option value="DOCTOR">Doctors</option>
                <option value="ADMIN">Admins</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ fontSize: '0.82rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                Status:
              </span>
              <select
                className="form-select"
                style={{ height: 38, padding: '0 12px', fontSize: '0.84rem', width: 140 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Suspended</option>
              </select>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="card">
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 260 }}>
              <div className="spinner spinner-dark" style={{ width: 32, height: 32 }} />
            </div>
          ) : users.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Contact Info</th>
                    <th>Profile Particulars</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const initials = u.fullName
                      ? u.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()
                          .slice(0, 2)
                      : '?';

                    return (
                      <tr key={u.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div
                              style={{
                                width: 38,
                                height: 38,
                                borderRadius: 11,
                                background:
                                  u.role === 'ADMIN'
                                    ? 'linear-gradient(135deg, #f6ece2, #f1b98a)'
                                    : u.role === 'DOCTOR'
                                    ? 'linear-gradient(135deg, #f1b98a, #c14f09)'
                                    : 'rgba(241, 185, 138, 0.16)',
                                border: '1px solid rgba(251, 238, 227, 0.25)',
                                color: u.role === 'PATIENT' ? '#fbeee3' : '#150a05',
                                fontFamily: '"Inter Tight", sans-serif',
                                fontWeight: 700,
                                fontSize: '0.8rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                              }}
                            >
                              {initials}
                            </div>
                            <div>
                              <div style={{ fontWeight: 500, color: '#fbeee3' }}>{u.fullName}</div>
                              <div style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.45)' }}>
                                ID: #{u.id}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>{getRoleBadge(u.role)}</td>

                        <td>
                          <div style={{ color: '#fbeee3', fontWeight: 400 }}>{u.email}</div>
                          <div style={{ fontSize: '0.76rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                            {u.phone}
                          </div>
                        </td>

                        <td>
                          {u.role === 'DOCTOR' && (
                            <div>
                              <span style={{ fontWeight: 500, color: '#f1b98a' }}>
                                {u.specialization}
                              </span>
                              <div style={{ fontSize: '0.75rem', color: 'rgba(251, 238, 227, 0.55)' }}>
                                Fee: ₹{u.consultationFeeClinic || 0} · {u.appointmentCount || 0}{' '}
                                appts
                              </div>
                            </div>
                          )}
                          {u.role === 'PATIENT' && (
                            <div style={{ fontSize: '0.8rem', color: 'rgba(251, 238, 227, 0.65)' }}>
                              Blood: {u.bloodGroup || 'N/A'} · Gender: {u.gender || 'N/A'}
                            </div>
                          )}
                          {u.role === 'ADMIN' && (
                            <span style={{ fontSize: '0.8rem', color: 'rgba(251, 238, 227, 0.58)' }}>
                              Full System Clearance
                            </span>
                          )}
                        </td>

                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(u)}
                            style={{
                              border: `1px solid ${
                                u.active
                                  ? 'rgba(52, 211, 153, 0.35)'
                                  : 'rgba(244, 63, 94, 0.35)'
                              }`,
                              background: u.active
                                ? 'rgba(52, 211, 153, 0.14)'
                                : 'rgba(244, 63, 94, 0.15)',
                              color: u.active ? '#6ee7b7' : '#fda4af',
                              padding: '4px 11px',
                              borderRadius: 99,
                              fontWeight: 600,
                              fontSize: '0.75rem',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                            title="Click to toggle status"
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: u.active ? '#6ee7b7' : '#fda4af',
                              }}
                            />
                            {u.active ? 'Active' : 'Suspended'}
                          </button>
                        </td>

                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => setDeletingUser(u)}
                            className="btn btn-sm btn-danger"
                            title="Delete user"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <Users size={42} />
              <h3>No accounts match your filters</h3>
              <p>Try clearing search keywords or switching the role filter.</p>
            </div>
          )}
        </div>
      </div>

      {/* CREATE USER / REGISTER ADMIN MODAL */}
      <AnimatePresence>
        {isCreateOpen && (
          <motion.div
            className="modal-overlay"
            onClick={() => setIsCreateOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 28 }}
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
            >
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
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
                {createForm.role === 'ADMIN'
                  ? 'Register Platform Administrator'
                  : 'Create New Platform Account'}
              </h2>
              <p style={{ color: 'rgba(251, 238, 227, 0.6)', fontSize: '0.84rem', marginBottom: 20 }}>
                {createForm.role === 'ADMIN'
                  ? 'Provisions a verified ADMIN via protected /api/admin/register-admin with audit logging.'
                  : 'Provision a patient, certified practitioner, or system administrator account.'}
              </p>

              <form onSubmit={handleCreateSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                    <label className="form-label">Account Role</label>
                    <select
                      className="form-select"
                      value={createForm.role}
                      onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                    >
                      <option value="PATIENT">Patient</option>
                      <option value="DOCTOR">Doctor</option>
                      <option value="ADMIN">Administrator (Protected Endpoint)</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                    <label className="form-label">Full Name</label>
                    <input
                      className="form-input"
                      required
                      placeholder={
                        createForm.role === 'DOCTOR' ? 'e.g. Dr. Priya Sharma' : 'e.g. Nitin Verma'
                      }
                      value={createForm.fullName}
                      onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Email Address</label>
                    <input
                      className="form-input"
                      type="email"
                      required
                      placeholder="email@mydoctor.com"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Phone Number</label>
                    <input
                      className="form-input"
                      required
                      placeholder="+91 98765 43210"
                      value={createForm.phone}
                      onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                    <label className="form-label">
                      Password {createForm.role === 'ADMIN' ? '(min 8 characters)' : '(min 6 characters)'}
                    </label>
                    <input
                      className="form-input"
                      type="password"
                      required
                      minLength={createForm.role === 'ADMIN' ? 8 : 6}
                      placeholder={
                        createForm.role === 'ADMIN'
                          ? 'Strong password (8+ characters)'
                          : 'Min 6 characters'
                      }
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    />
                  </div>

                  {createForm.role === 'DOCTOR' && (
                    <>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Specialization</label>
                        <input
                          className="form-input"
                          placeholder="e.g. Cardiology"
                          value={createForm.specialization}
                          onChange={(e) =>
                            setCreateForm({ ...createForm, specialization: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Qualifications</label>
                        <input
                          className="form-input"
                          placeholder="e.g. MBBS, MD"
                          value={createForm.qualifications}
                          onChange={(e) =>
                            setCreateForm({ ...createForm, qualifications: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Clinic Fee (₹)</label>
                        <input
                          type="number"
                          className="form-input"
                          value={createForm.consultationFeeClinic}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              consultationFeeClinic: parseInt(e.target.value, 10) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Home Visit Fee (₹)</label>
                        <input
                          type="number"
                          className="form-input"
                          value={createForm.consultationFeeHome}
                          onChange={(e) =>
                            setCreateForm({
                              ...createForm,
                              consultationFeeHome: parseInt(e.target.value, 10) || 0,
                            })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                        <label className="form-label">Clinic Address</label>
                        <input
                          className="form-input"
                          placeholder="Street, City, Pin"
                          value={createForm.clinicAddress}
                          onChange={(e) =>
                            setCreateForm({ ...createForm, clinicAddress: e.target.value })
                          }
                        />
                      </div>
                      <div className="form-group" style={{ gridColumn: 'span 2', marginBottom: 0 }}>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 9,
                            fontSize: '0.85rem',
                            color: '#fbeee3',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={createForm.acceptsHomeVisits}
                            onChange={(e) =>
                              setCreateForm({ ...createForm, acceptsHomeVisits: e.target.checked })
                            }
                            style={{ accentColor: '#f1b98a' }}
                          />
                          Accepts Home Visits for Patients
                        </label>
                      </div>
                    </>
                  )}

                  {createForm.role === 'PATIENT' && (
                    <>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Blood Group</label>
                        <select
                          className="form-select"
                          value={createForm.bloodGroup}
                          onChange={(e) =>
                            setCreateForm({ ...createForm, bloodGroup: e.target.value })
                          }
                        >
                          {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                            <option key={bg} value={bg}>
                              {bg}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">Gender</label>
                        <select
                          className="form-select"
                          value={createForm.gender}
                          onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value })}
                        >
                          <option value="MALE">Male</option>
                          <option value="FEMALE">Female</option>
                          <option value="OTHER">Other</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving
                      ? 'Creating...'
                      : createForm.role === 'ADMIN'
                      ? 'Register Administrator'
                      : 'Create Account'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {deletingUser && (
          <motion.div
            className="modal-overlay"
            onClick={() => setDeletingUser(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal"
              style={{ maxWidth: 420, padding: 28, textAlign: 'center' }}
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
                <AlertTriangle size={24} />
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
                Delete User Account?
              </h3>
              <p
                style={{
                  color: 'rgba(251, 238, 227, 0.62)',
                  fontSize: '0.86rem',
                  marginBottom: 22,
                  lineHeight: 1.55,
                }}
              >
                Are you sure you want to permanently remove{' '}
                <strong style={{ color: '#fbeee3' }}>{deletingUser.fullName}</strong> (
                {deletingUser.email})? This action cannot be undone.
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => setDeletingUser(null)}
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
                  Delete User
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
