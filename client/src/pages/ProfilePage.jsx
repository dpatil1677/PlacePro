import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Save, KeyRound, CheckCircle2, AlertCircle, Mail, GraduationCap, Building, CalendarDays, FileText, TrendingUp } from 'lucide-react';
import StudentLayout from '../components/StudentLayout';
import PasswordField from '../components/PasswordField';
import { profileApi } from '../services/studentService';
import { authService } from '../services/authService';
import { BRANCHES, BRANCH_LABELS } from '../utils/branches';
import { passwordProblem } from '../utils/passwordPolicy';
import '../styles/student.css';

const thisYear = new Date().getFullYear();
const BATCH_YEARS = Array.from({ length: 8 }, (_, i) => String(thisYear - 3 + i));

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'S';

function Notice({ kind, children }) {
  if (!children) return null;
  return (
    <div className={`profile-notice ${kind}`}>
      {kind === 'ok' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
      <span>{children}</span>
    </div>
  );
}

export default function ProfilePage() {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: '', college: '', branch: '', gradYear: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ kind: '', text: '' });

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState({ kind: '', text: '' });

  useEffect(() => {
    profileApi.get()
      .then((p) => {
        setProfile(p);
        setForm({ name: p.name || '', college: p.college || '', branch: p.branch || '', gradYear: p.gradYear || '' });
      })
      .catch((e) => setMsg({ kind: 'err', text: e.message }))
      .finally(() => setLoading(false));
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const changed = profile && ['name', 'college', 'branch', 'gradYear'].some((k) => (profile[k] || '') !== form[k]);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setMsg({ kind: 'err', text: 'Please enter your name.' }); return; }
    setSaving(true);
    setMsg({ kind: '', text: '' });
    try {
      const r = await profileApi.update(form);
      setProfile(r.profile);
      authService.updateUser({ name: r.profile.name, college: r.profile.college, branch: r.profile.branch, gradYear: r.profile.gradYear });
      setMsg({ kind: 'ok', text: 'Profile saved.' });
    } catch (ex) {
      setMsg({ kind: 'err', text: ex.message });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwMsg({ kind: '', text: '' });
    const problem = passwordProblem(pw.next);
    if (!pw.current) { setPwMsg({ kind: 'err', text: 'Enter your current password.' }); return; }
    if (problem) { setPwMsg({ kind: 'err', text: problem }); return; }
    if (pw.next !== pw.confirm) { setPwMsg({ kind: 'err', text: 'The new passwords do not match.' }); return; }
    setPwSaving(true);
    try {
      const r = await profileApi.changePassword(pw.current, pw.next);
      if (r.token) authService.replaceToken(r.token);
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ kind: 'ok', text: 'Password changed. You were signed out on your other devices.' });
    } catch (ex) {
      setPwMsg({ kind: 'err', text: ex.message });
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) return <StudentLayout><div className="sp-loading">Loading profile...</div></StudentLayout>;

  const joined = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  return (
    <StudentLayout>
      <div className="page-header-row">
        <div className="page-header-left">
          <div className="page-section-label">ACCOUNT</div>
          <h1 className="page-title">My Profile</h1>
          <p className="page-subtitle">Your details are used for drive eligibility and notifications.</p>
        </div>
      </div>

      <div className="profile-layout">
        {/* Summary card */}
        <aside className="profile-summary">
          <div className="profile-avatar">{initials(form.name || profile?.name)}</div>
          <div className="profile-name">{profile?.name}</div>
          <div className="profile-email"><Mail size={13} /> {profile?.email}</div>
          {profile?.placed && <span className="profile-badge">Placed{profile.package ? ` · ${profile.package}` : ''}</span>}
          <ul className="profile-facts">
            <li><Building size={14} /> <span>{profile?.college || 'College not added'}</span></li>
            <li><GraduationCap size={14} /> <span>{profile?.branch ? BRANCH_LABELS[profile.branch] || profile.branch : 'Branch not added'}</span></li>
            <li><CalendarDays size={14} /> <span>{profile?.gradYear ? `Batch of ${profile.gradYear}` : 'Batch not added'}</span></li>
          </ul>
          {joined && <div className="profile-joined">Member since {joined}</div>}
          <div className="profile-links">
            <Link to="/student/resume" className="btn-outline"><FileText size={14} /> Resume</Link>
            <Link to="/student/progress" className="btn-outline"><TrendingUp size={14} /> Progress</Link>
          </div>
        </aside>

        <div className="profile-main">
          {/* Details */}
          <form className="sp-card profile-card" onSubmit={saveProfile}>
            <div className="profile-card-head">
              <h2>Personal details</h2>
              <p>Email is your login and can't be changed here.</p>
            </div>
            <div className="profile-grid">
              <label className="profile-field">
                <span>Full name</span>
                <input className="form-input" value={form.name} onChange={set('name')} maxLength={80} autoComplete="name" />
              </label>
              <label className="profile-field">
                <span>Email</span>
                <input className="form-input" value={profile?.email || ''} disabled />
              </label>
              <label className="profile-field full">
                <span>College / University</span>
                <input className="form-input" value={form.college} onChange={set('college')} maxLength={120} placeholder="e.g. Demo Institute of Technology" />
              </label>
              <label className="profile-field">
                <span>Branch</span>
                <select className="form-input" value={form.branch} onChange={set('branch')}>
                  <option value="">Select branch</option>
                  {BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABELS[b]}</option>)}
                </select>
              </label>
              <label className="profile-field">
                <span>Batch (graduation year)</span>
                <select className="form-input" value={form.gradYear} onChange={set('gradYear')}>
                  <option value="">Select year</option>
                  {[...new Set([...BATCH_YEARS, form.gradYear].filter(Boolean))].sort().map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </label>
            </div>
            <Notice kind={msg.kind}>{msg.text}</Notice>
            <div className="profile-actions">
              <button type="submit" className="btn-primary" disabled={saving || !changed}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>

          {/* Password */}
          <form className="sp-card profile-card" onSubmit={changePassword}>
            <div className="profile-card-head">
              <h2>Change password</h2>
              <p>At least 10 characters with upper case, lower case and a number.</p>
            </div>
            <div className="profile-grid">
              <label className="profile-field full">
                <span>Current password</span>
                <PasswordField className="form-input" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} autoComplete="current-password" />
              </label>
              <label className="profile-field">
                <span>New password</span>
                <PasswordField className="form-input" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" />
              </label>
              <label className="profile-field">
                <span>Repeat new password</span>
                <PasswordField className="form-input" value={pw.confirm} onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" />
              </label>
            </div>
            <Notice kind={pwMsg.kind}>{pwMsg.text}</Notice>
            <div className="profile-actions">
              <button type="submit" className="btn-primary" disabled={pwSaving}>
                <KeyRound size={14} /> {pwSaving ? 'Changing...' : 'Change password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </StudentLayout>
  );
}
