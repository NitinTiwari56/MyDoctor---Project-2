import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getPatientProfile,
  updatePatientProfile,
  getPatientAppts,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Save,
  CheckCircle,
  Plus,
  X,
  Check,
  ArrowUpRight,
  Stethoscope,
} from 'lucide-react';
import { format, differenceInYears } from 'date-fns';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { EASE_OUT } from '../../components/landing/constants';

const COMMON_CONDITIONS = [
  'Migraine',
  'Hypertension',
  'Asthma',
  'Diabetes',
  'Thyroid',
  'Seasonal Allergy',
  'Gastritis',
];

const SYSTEM_DAILY_HABITS = [
  {
    id: 'water',
    num: '01',
    title: 'Drink 2.5 – 3 litres of water daily',
    detail:
      'Maintains cellular hydration, kidney filtration, and healthy blood circulation throughout the day.',
  },
  {
    id: 'sleep',
    num: '02',
    title: 'Get 7 – 8 hours of consistent restorative sleep',
    detail:
      'Supports immune repair, hormone balance, and nervous-system recovery every night.',
  },
  {
    id: 'movement',
    num: '03',
    title: 'Complete 30 minutes of brisk walking or movement',
    detail:
      'Strengthens cardiovascular endurance, joint mobility, and metabolic health.',
  },
  {
    id: 'nutrition',
    num: '04',
    title: 'Eat balanced whole-food meals & limit refined sugar',
    detail:
      'Stabilizes blood glucose levels, gut health, and long-term inflammatory markers.',
  },
  {
    id: 'posture',
    num: '05',
    title: 'Take mindful breathing & screen-rest intervals',
    detail:
      '5 minutes of deep breathing and eye rest every hour lowers cortisol and neck strain.',
  },
  {
    id: 'preventive',
    num: '06',
    title: 'Follow prescribed medications & log symptoms early',
    detail:
      'Consistent adherence prevents flare-ups and gives your doctors accurate clinical context.',
  },
];

function parseCsvList(str) {
  if (!str || typeof str !== 'string') return [];
  return str
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.toLowerCase() !== 'none');
}

export default function PatientProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({});
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newCondition, setNewCondition] = useState('');
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  // Persist daily habit checkoffs per user + date (resets automatically each new day)
  const todayKey = useMemo(() => {
    const day = format(new Date(), 'yyyy-MM-dd');
    return `md_habits_${user?.userId || user?.email || 'patient'}_${day}`;
  }, [user]);

  const [completedHabits, setCompletedHabits] = useState({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(todayKey);
      if (raw) setCompletedHabits(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }
  }, [todayKey]);

  const toggleHabit = (habitId) => {
    setCompletedHabits((prev) => {
      const next = { ...prev, [habitId]: !prev[habitId] };
      try {
        localStorage.setItem(todayKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    Promise.all([
      getPatientProfile()
        .then((r) => setForm(r.data.data || {}))
        .catch(() => {}),
      getPatientAppts()
        .then((r) => setAppts(r.data.data || []))
        .catch(() => setAppts([])),
    ]).finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Past diseases list stored in form.pastDiseases as comma-separated string
  const diseaseList = useMemo(
    () => parseCsvList(form.pastDiseases),
    [form.pastDiseases]
  );

  const addDisease = (name) => {
    const clean = (name || '').trim();
    if (!clean) return;
    if (diseaseList.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      setNewCondition('');
      return;
    }
    const updated = [...diseaseList, clean];
    set('pastDiseases', updated.join(', '));
    setNewCondition('');
  };

  const removeDisease = (name) => {
    const updated = diseaseList.filter((d) => d !== name);
    set('pastDiseases', updated.join(', '));
  };

  // Build adaptive personalized system habit if patient has specific past conditions
  const personalizedHabits = useMemo(() => {
    const joined = `${form.pastDiseases || ''} ${
      form.medicalHistory || ''
    }`.toLowerCase();
    const extra = [];
    if (joined.includes('hypertension') || joined.includes('bp')) {
      extra.push({
        id: 'bp-care',
        num: '07',
        title: 'Monitor blood pressure & moderate daily sodium intake',
        detail:
          'System recommendation based on your recorded hypertension history.',
      });
    } else if (joined.includes('diabetes') || joined.includes('sugar')) {
      extra.push({
        id: 'glucose-care',
        num: '07',
        title: 'Keep consistent meal timings & post-meal 15-min walks',
        detail:
          'System recommendation tailored to support steady glycemic control.',
      });
    } else if (joined.includes('migraine') || joined.includes('headache')) {
      extra.push({
        id: 'migraine-care',
        num: '07',
        title: 'Avoid skipped meals, harsh screen glare & morning dehydration',
        detail:
          'System recommendation tailored to reduce migraine trigger frequency.',
      });
    } else if (joined.includes('asthma')) {
      extra.push({
        id: 'asthma-care',
        num: '07',
        title: 'Track air quality & keep rescue inhaler accessible',
        detail:
          'System recommendation tailored to your respiratory history.',
      });
    }
    return [...SYSTEM_DAILY_HABITS, ...extra];
  }, [form.pastDiseases, form.medicalHistory]);

  const doneHabitCount = personalizedHabits.filter(
    (h) => completedHabits[h.id]
  ).length;

  // Aggregate unique doctors consulted & clinical visit history from real appointments
  const consultedDoctors = useMemo(() => {
    const map = new Map();
    appts
      .filter((a) => a.status !== 'CANCELLED' && a.status !== 'REJECTED')
      .forEach((a) => {
        const key = a.doctorId || a.doctorName;
        if (!key) return;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, {
            doctorId: a.doctorId,
            doctorName: a.doctorName,
            specialization: a.doctorSpecialization,
            visitCount: 1,
            lastDate: a.appointmentDate,
            lastStatus: a.status,
            lastReason: a.reasonForVisit || a.symptoms,
            lastNotes: a.doctorNotes,
            rating: a.patientRating,
          });
        } else {
          existing.visitCount += 1;
          if (!existing.lastNotes && a.doctorNotes) {
            existing.lastNotes = a.doctorNotes;
          }
          if (!existing.lastReason && (a.reasonForVisit || a.symptoms)) {
            existing.lastReason = a.reasonForVisit || a.symptoms;
          }
        }
      });
    return Array.from(map.values());
  }, [appts]);

  // Symptoms / reasons previously reported in appointments
  const pastVisitSymptoms = useMemo(() => {
    const items = new Set();
    appts.forEach((a) => {
      if (a.symptoms && a.symptoms.trim()) items.add(a.symptoms.trim());
      else if (a.reasonForVisit && a.reasonForVisit.trim())
        items.add(a.reasonForVisit.trim());
    });
    return Array.from(items).slice(0, 5);
  }, [appts]);

  // Computed vitals: Age & BMI
  const age = useMemo(() => {
    if (!form.dateOfBirth) return null;
    try {
      const yrs = differenceInYears(new Date(), new Date(form.dateOfBirth));
      return Number.isFinite(yrs) && yrs >= 0 ? yrs : null;
    } catch {
      return null;
    }
  }, [form.dateOfBirth]);

  const bmiInfo = useMemo(() => {
    const h = Number(form.heightCm);
    const w = Number(form.weightKg);
    if (!h || !w || h < 50 || w < 10) return null;
    const bmi = w / Math.pow(h / 100, 2);
    let status = 'Healthy';
    if (bmi < 18.5) status = 'Underweight';
    else if (bmi >= 25 && bmi < 30) status = 'Overweight';
    else if (bmi >= 30) status = 'Obese';
    return { value: bmi.toFixed(1), status };
  }, [form.heightCm, form.weightKg]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updatePatientProfile(form);
      toast.success('Health profile updated!');
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch {
      toast.error('Could not save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleMouseMove = (e) => {
    const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * -12;
    const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * -8;
    setParallax({ x: nx, y: ny });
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
        <div className="spinner spinner-dark" style={{ width: 28, height: 28 }} />
      </div>
    );
  }

  const initials =
    form.fullName
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?';

  return (
    <div className="pp-shell" onMouseMove={handleMouseMove}>
      {/* Fixed 3D Human Vitality & Holistic Wellness Background */}
      <div className="pp-bg-stage" aria-hidden="true">
        <div
          className="pp-bg-image"
          style={{
            backgroundImage: `url("${
              process.env.PUBLIC_URL || ''
            }/patient-profile-bg.jpg")`,
            transform: `scale(1.04) translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
          }}
        />
        <div className="pp-bg-veil" />
      </div>

      <div className="topbar fd-glass-topbar">
        <div>
          <div className="topbar-title">My Profile &amp; Health Record</div>
          <div className="topbar-subtitle">
            Personal medical history, consulted specialists &amp; daily wellness
            protocol
          </div>
        </div>
      </div>

      <div className="page pp-foreground">
        {/* ── Top Patient Identity & Live Vitals Strip ── */}
        <motion.section
          className="pp-identity-strip"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="pp-identity-main">
            <div className="pp-avatar">{initials}</div>
            <div>
              <h2 className="pp-name">{form.fullName || user?.fullName}</h2>
              <div className="pp-contact-line">
                <span>{user?.email}</span>
                {form.phone && <span>· {form.phone}</span>}
                {form.address && <span>· {form.address}</span>}
              </div>
            </div>
          </div>

          <div className="pp-vitals-bar">
            <div className="pp-vital-item">
              <span className="pp-vital-val">{form.bloodGroup || '—'}</span>
              <span className="pp-vital-lbl">Blood Group</span>
            </div>
            <div className="pp-vital-sep" />
            <div className="pp-vital-item">
              <span className="pp-vital-val">
                {age !== null ? `${age} yrs` : '—'}
              </span>
              <span className="pp-vital-lbl">{form.gender || 'Age / Sex'}</span>
            </div>
            <div className="pp-vital-sep" />
            <div className="pp-vital-item">
              <span className="pp-vital-val">
                {bmiInfo ? bmiInfo.value : '—'}
              </span>
              <span className="pp-vital-lbl">
                {bmiInfo ? `BMI · ${bmiInfo.status}` : 'BMI Index'}
              </span>
            </div>
            <div className="pp-vital-sep" />
            <div className="pp-vital-item">
              <span className="pp-vital-val">{consultedDoctors.length}</span>
              <span className="pp-vital-lbl">Doctors Consulted</span>
            </div>
          </div>
        </motion.section>

        {/* ── Main Two-Column Patient Health Dossier ── */}
        <div className="pp-layout">
          {/* LEFT: Editable Clinical & Personal Record */}
          <motion.div
            className="pp-glass-panel"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.55, ease: EASE_OUT }}
          >
            <form onSubmit={handleSave}>
              {/* 1. Past Diseases & Chronic Conditions */}
              <div className="pp-sec-head">
                <span className="pp-sec-bar" />
                <span>Past Diseases &amp; Conditions</span>
              </div>

              <p className="pp-helper-text">
                Record past illnesses, chronic conditions, or recurring health
                issues so doctors and AI triage have accurate context.
              </p>

              {/* Active Disease Tags */}
              <div className="pp-tag-area">
                {diseaseList.length === 0 ? (
                  <span className="pp-no-tags">
                    No past diseases recorded yet
                  </span>
                ) : (
                  diseaseList.map((d) => (
                    <span key={d} className="pp-disease-tag">
                      <span>{d}</span>
                      <button
                        type="button"
                        onClick={() => removeDisease(d)}
                        aria-label={`Remove ${d}`}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))
                )}
              </div>

              {/* Add condition input + quick presets */}
              <div className="pp-add-condition-row">
                <input
                  className="form-input"
                  placeholder="Add a past illness or condition (e.g. Typhoid, Migraine)..."
                  value={newCondition}
                  onChange={(e) => setNewCondition(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDisease(newCondition);
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => addDisease(newCondition)}
                >
                  <Plus size={15} /> Add
                </button>
              </div>

              <div className="pp-preset-strip">
                {COMMON_CONDITIONS.filter(
                  (c) =>
                    !diseaseList.some(
                      (d) => d.toLowerCase() === c.toLowerCase()
                    )
                ).map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="pp-preset-chip"
                    onClick={() => addDisease(c)}
                  >
                    + {c}
                  </button>
                ))}
              </div>

              {pastVisitSymptoms.length > 0 && (
                <div className="pp-visit-symptoms-line">
                  <span className="pp-visit-sym-label">
                    Previously reported in visits:
                  </span>{' '}
                  {pastVisitSymptoms.join(' · ')}
                </div>
              )}

              <div className="divider" />

              {/* 2. Medical History, Allergies & Medications */}
              <div className="pp-sec-head">
                <span
                  className="pp-sec-bar"
                  style={{ background: '#c14f09' }}
                />
                <span>Clinical Details, Allergies &amp; Vitals</span>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Blood Group</label>
                  <select
                    className="form-select"
                    value={form.bloodGroup || ''}
                    onChange={(e) => set('bloodGroup', e.target.value)}
                  >
                    <option value="">Select</option>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(
                      (b) => (
                        <option key={b}>{b}</option>
                      )
                    )}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Known Allergies</label>
                  <input
                    className="form-input"
                    placeholder="e.g. Penicillin, Peanuts, Dust, or None"
                    value={form.allergies || ''}
                    onChange={(e) => set('allergies', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Height (cm)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="40"
                    max="260"
                    placeholder="e.g. 172"
                    value={form.heightCm || ''}
                    onChange={(e) =>
                      set(
                        'heightCm',
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Weight (kg)</label>
                  <input
                    className="form-input"
                    type="number"
                    min="5"
                    max="350"
                    step="0.1"
                    placeholder="e.g. 68"
                    value={form.weightKg || ''}
                    onChange={(e) =>
                      set(
                        'weightKg',
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Ongoing Medications / Supplements
                </label>
                <input
                  className="form-input"
                  placeholder="e.g. Vitamin D3, Cetirizine 10mg, or None"
                  value={form.currentMedications || ''}
                  onChange={(e) => set('currentMedications', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Surgical &amp; Family Medical Notes
                </label>
                <textarea
                  className="form-textarea"
                  placeholder="Surgeries, hospitalizations, or family health history..."
                  value={form.medicalHistory || ''}
                  onChange={(e) => set('medicalHistory', e.target.value)}
                  style={{ minHeight: 74 }}
                />
              </div>

              <div className="divider" />

              {/* 3. Personal & Emergency Contact */}
              <div className="pp-sec-head">
                <span className="pp-sec-bar" />
                <span>Personal &amp; Emergency Contact</span>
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

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Date of Birth</label>
                  <input
                    className="form-input"
                    type="date"
                    value={form.dateOfBirth || ''}
                    onChange={(e) => set('dateOfBirth', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select
                    className="form-select"
                    value={form.gender || ''}
                    onChange={(e) => set('gender', e.target.value)}
                  >
                    <option value="">Select</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Residential Address</label>
                <textarea
                  className="form-textarea"
                  value={form.address || ''}
                  onChange={(e) => set('address', e.target.value)}
                  style={{ minHeight: 62 }}
                />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">Emergency Contact Name</label>
                  <input
                    className="form-input"
                    value={form.emergencyContactName || ''}
                    onChange={(e) =>
                      set('emergencyContactName', e.target.value)
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Emergency Contact Phone</label>
                  <input
                    className="form-input"
                    value={form.emergencyContactPhone || ''}
                    onChange={(e) =>
                      set('emergencyContactPhone', e.target.value)
                    }
                  />
                </div>
              </div>

              <motion.button
                className="btn btn-primary btn-lg"
                type="submit"
                disabled={saving}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                style={{ marginTop: 8 }}
              >
                {saving ? (
                  <span className="spinner" />
                ) : saved ? (
                  <>
                    <CheckCircle size={17} /> Saved!
                  </>
                ) : (
                  <>
                    <Save size={17} /> Save Health Profile
                  </>
                )}
              </motion.button>
            </form>
          </motion.div>

          {/* RIGHT: Consulted Doctors History + Open Editorial System Habits (NO CARDS!) */}
          <div className="pp-right-col">
            {/* 1. Doctors Consulted Ledger */}
            <motion.section
              className="pp-consulted-section"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.14, duration: 0.55, ease: EASE_OUT }}
            >
              <div className="pp-editorial-header">
                <div>
                  <span className="pp-eyebrow">CLINICAL CARE HISTORY</span>
                  <h3 className="pp-editorial-title">Doctors Consulted</h3>
                </div>
                <button
                  type="button"
                  className="pp-inline-link"
                  onClick={() => navigate('/patient/doctors')}
                >
                  Find Doctors <ArrowUpRight size={14} />
                </button>
              </div>

              {consultedDoctors.length === 0 ? (
                <div className="pp-empty-line">
                  <Stethoscope size={17} style={{ color: '#f1b98a' }} />
                  <span>
                    You haven&apos;t consulted any doctors on MyDoctor yet.
                  </span>
                </div>
              ) : (
                <div className="pp-doctor-ledger">
                  {consultedDoctors.map((doc, idx) => (
                    <div
                      key={doc.doctorId || idx}
                      className="pp-doctor-row"
                    >
                      <div className="pp-doc-monogram">
                        {doc.doctorName
                          ?.split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase() || 'DR'}
                      </div>
                      <div className="pp-doc-main">
                        <div className="pp-doc-top">
                          <span className="pp-doc-name">
                            Dr. {doc.doctorName}
                          </span>
                          <span className="pp-doc-visits">
                            {doc.visitCount}{' '}
                            {doc.visitCount === 1 ? 'visit' : 'visits'}
                          </span>
                        </div>
                        <div className="pp-doc-spec">
                          {doc.specialization}
                          {doc.lastDate
                            ? ` · Last visit ${format(
                                new Date(doc.lastDate),
                                'dd MMM yyyy'
                              )}`
                            : ''}
                        </div>
                        {doc.lastReason && (
                          <div className="pp-doc-note">
                            Consulted for: {doc.lastReason}
                          </div>
                        )}
                        {doc.lastNotes && (
                          <div className="pp-doc-rx">
                            Dr. Note: {doc.lastNotes}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        className="pp-followup-btn"
                        onClick={() =>
                          navigate(
                            `/patient/doctors?search=${encodeURIComponent(
                              doc.doctorName || doc.specialization
                            )}`
                          )
                        }
                      >
                        Follow-up <ArrowUpRight size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </motion.section>

            {/* 2. System Daily Health Habits — Open Frameless Editorial List (NOT CARDS!) */}
            <motion.section
              className="pp-habits-editorial"
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22, duration: 0.55, ease: EASE_OUT }}
            >
              <div className="pp-editorial-header">
                <div>
                  <span className="pp-eyebrow">SYSTEM WELLNESS PROTOCOL</span>
                  <h3 className="pp-editorial-title">Daily Health Habits</h3>
                </div>
                <span className="pp-habit-counter">
                  {doneHabitCount} / {personalizedHabits.length} today
                </span>
              </div>

              {/* Razor-thin hairline progress rule */}
              <div className="pp-habit-progress-track">
                <div
                  className="pp-habit-progress-fill"
                  style={{
                    width: `${
                      (doneHabitCount / Math.max(personalizedHabits.length, 1)) *
                      100
                    }%`,
                  }}
                />
              </div>

              <ul className="pp-habit-stream">
                {personalizedHabits.map((h) => {
                  const isDone = Boolean(completedHabits[h.id]);
                  return (
                    <li
                      key={h.id}
                      className={`pp-habit-line ${isDone ? 'done' : ''}`.trim()}
                      onClick={() => toggleHabit(h.id)}
                    >
                      <span className="pp-habit-num">{h.num}</span>
                      <div className="pp-habit-copy">
                        <div className="pp-habit-title">{h.title}</div>
                        <div className="pp-habit-detail">{h.detail}</div>
                      </div>
                      <span
                        className={`pp-habit-check ${isDone ? 'done' : ''}`.trim()}
                        role="checkbox"
                        aria-checked={isDone}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleHabit(h.id);
                          }
                        }}
                      >
                        {isDone && <Check size={12} strokeWidth={2.6} />}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </motion.section>
          </div>
        </div>
      </div>
    </div>
  );
}
