import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Search,
  CheckCircle2,
  TrendingUp,
  RefreshCw,
  Download,
} from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { getAdminPayments } from '../../services/api';
import { exportToCsv } from '../../utils/exportCsv';
import { EASE_OUT } from '../../components/landing/constants';

export default function AdminPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await getAdminPayments();
      // Only retain completed, captured PAID transactions
      const settledOnly = (res.data.data || []).filter((p) => p.status === 'PAID');
      setPayments(settledOnly);
    } catch {
      toast.error('Failed to load transaction audit records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const totalVolume = payments.reduce(
    (sum, p) => sum + (p.amount ? p.amount / 100 : 0),
    0
  );
  const completedCount = payments.length;
  const averageFee = completedCount > 0 ? Math.round(totalVolume / completedCount) : 0;

  const filteredPayments = payments.filter((p) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.razorpayOrderId && p.razorpayOrderId.toLowerCase().includes(q)) ||
      (p.razorpayPaymentId && p.razorpayPaymentId.toLowerCase().includes(q)) ||
      (p.patientName && p.patientName.toLowerCase().includes(q)) ||
      (p.doctorName && p.doctorName.toLowerCase().includes(q))
    );
  });

  const handleExportCsv = () => {
    if (!filteredPayments.length) {
      toast.error('No completed transactions available to export');
      return;
    }

    const columns = [
      { key: 'id', label: 'Transaction ID' },
      { key: 'razorpayOrderId', label: 'Razorpay Order ID' },
      { key: 'razorpayPaymentId', label: 'Razorpay Payment ID' },
      { key: 'amount', label: 'Amount (Paise)' },
      { key: 'status', label: 'Status' },
      { key: 'currency', label: 'Currency' },
      { key: 'createdAt', label: 'Settled At' },
    ];

    exportToCsv(
      `mydoctor_settled_transactions_${new Date().toISOString().slice(0, 10)}`,
      columns,
      filteredPayments
    );
    toast.success('Financial ledger CSV downloaded');
  };

  const kpis = [
    {
      label: 'GROSS SETTLED VOLUME',
      value: `₹${totalVolume.toLocaleString()}`,
      desc: 'Verified Razorpay collections',
      icon: TrendingUp,
      accent: '#6ee7b7',
    },
    {
      label: 'COMPLETED TRANSACTIONS',
      value: completedCount,
      desc: 'Captured & signature verified',
      icon: CheckCircle2,
      accent: '#f1b98a',
    },
    {
      label: 'AVERAGE CONSULTATION VALUE',
      value: `₹${averageFee.toLocaleString()}`,
      desc: 'Mean settled amount per booking',
      icon: CreditCard,
      accent: '#fbeee3',
    },
  ];

  return (
    <>
      <div className="topbar">
        <div>
          <div className="topbar-title">Payments &amp; Financial Audits</div>
          <div className="topbar-subtitle">
            Verified ledger of completed Razorpay settlements &amp; booked consultation payments
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportCsv} className="btn btn-secondary">
            <Download size={15} />
            <span>Export CSV</span>
          </button>

          <button type="button" onClick={fetchPayments} className="btn btn-primary">
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh Ledger</span>
          </button>
        </div>
      </div>

      <div className="page">
        {/* 3-Column Settled Financial KPI Strip */}
        <div className="pd-stats-row">
          {kpis.map((k, idx) => {
            const Icon = k.icon;
            return (
              <motion.div
                key={k.label}
                className="pd-stat-card ad-stat-card"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.45, ease: EASE_OUT }}
              >
                <div className="ad-stat-top">
                  <span className="pd-stat-icon" style={{ color: k.accent }}>
                    <Icon size={18} />
                  </span>
                </div>
                <div className="ad-stat-body">
                  <div className="pd-stat-num">{k.value}</div>
                  <div className="pd-stat-label">{k.label}</div>
                  <div className="pd-stat-desc">{k.desc}</div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Search Bar */}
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
          <div style={{ position: 'relative', flex: 1, minWidth: 280 }}>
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
              placeholder="Search settled transactions by Razorpay Order ID or Payment ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Completed Transactions Table */}
        <div className="card">
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 240 }}>
              <div className="spinner spinner-dark" style={{ width: 32, height: 32 }} />
            </div>
          ) : filteredPayments.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Tx ID</th>
                    <th>Razorpay Order ID</th>
                    <th>Payment Reference ID</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Settled Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 600, color: '#f1b98a' }}>#{p.id}</td>

                      <td
                        style={{
                          fontFamily: 'monospace',
                          fontSize: '0.82rem',
                          color: '#fbeee3',
                        }}
                      >
                        {p.razorpayOrderId}
                      </td>

                      <td
                        style={{
                          fontFamily: 'monospace',
                          fontSize: '0.82rem',
                          color: '#f1b98a',
                        }}
                      >
                        {p.razorpayPaymentId}
                      </td>

                      <td
                        style={{
                          fontFamily: '"Inter Tight", sans-serif',
                          fontSize: '0.98rem',
                          fontWeight: 500,
                          color: '#fbeee3',
                        }}
                      >
                        ₹{p.amount ? (p.amount / 100).toLocaleString() : 0}
                      </td>

                      <td>
                        <span className="badge badge-confirmed">
                          <CheckCircle2 size={12} style={{ marginRight: 4 }} /> Captured
                        </span>
                      </td>

                      <td style={{ color: 'rgba(251, 238, 227, 0.58)', fontSize: '0.8rem' }}>
                        {p.createdAt ? new Date(p.createdAt).toLocaleString() : 'Recent'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <CreditCard size={42} />
              <h3>No completed transactions found</h3>
              <p>Verified Razorpay payments from booked appointments will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
