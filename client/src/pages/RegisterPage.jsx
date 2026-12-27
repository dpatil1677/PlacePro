import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import PlaceProLogo from '../components/PlaceProLogo';
import { authService } from '../services/authService';
import { passwordProblem } from '../utils/passwordPolicy';
import { BRANCHES, BRANCH_LABELS } from '../utils/branches';
import '../styles/auth.css';

// Subtle metallic click sound synthesized with Web Audio API
function playClickSound(isOn) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isOn ? 220 : 160, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isOn ? 80 : 50, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // Graceful fallback if audio context blocked
  }
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college: '',
    branch: '',
    gradYear: '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [shakeKey, setShakeKey] = useState(0);
  const [loading, setLoading] = useState(false);

  // Lamp state: starts OFF by default as requested
  const [isLampOn, setIsLampOn] = useState(false);

  const toggleLamp = () => {
    setIsLampOn(prev => {
      const next = !prev;
      playClickSound(next);
      return next;
    });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errors = {};
    if (!form.name.trim()) errors.name = 'Full name is required';
    const cleanEmail = form.email.trim();
    if (!cleanEmail) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Enter a valid email address';
    }
    if (!form.password) {
      errors.password = 'Password is required';
    } else if (passwordProblem(form.password)) {
      errors.password = passwordProblem(form.password);
    }
    if (!form.college.trim()) errors.college = 'College / University is required';
    if (!form.branch.trim()) errors.branch = 'Branch is required';
    if (!form.gradYear.trim()) errors.gradYear = 'Grad year is required';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the errors before proceeding');
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const data = await authService.register(form);
      authService.saveSession(data.token, data.user);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lamp-login-page">
      {/* =========================================================================
          LEFT SIDE (50%): Solid black background with static lamp & welcome text
          Hidden on mobile via CSS
          ========================================================================= */}
      <div className="lamp-left-panel">
        {/* Top Header: PlacePro Logo & Lamp Status */}
        <div className="lamp-left-header">
          <PlaceProLogo size="md" color="#FBBF24" dark variant="auth" />
          <div
            className={`lamp-status-indicator ${isLampOn ? 'on' : 'off'}`}
            onClick={toggleLamp}
            role="button"
            tabIndex={0}
            aria-label={isLampOn ? 'Turn lamp off' : 'Turn lamp on'}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleLamp();
              }
            }}
            title={isLampOn ? 'Click to turn OFF' : 'Click to turn ON'}
          >
            <span className="lamp-status-dot" />
            <span>{isLampOn ? 'LIGHT ON' : 'LIGHT OFF'}</span>
          </div>
        </div>

        {/* Central Stage - Static Position Invariant to ON/OFF state */}
        <div className="lamp-stage">
          <div className="lamp-assembly">
            {/* Hanging Ceiling Wire */}
            <div className="lamp-ceiling-mount" />
            <div className="lamp-suspension-wire" />

            {/* Static Lamp Fixture */}
            <div className="lamp-fixture-wrapper">
              {/* Lamp Shade & Inner Bulb */}
              <div
                className={`lamp-shade ${isLampOn ? 'on' : 'off'}`}
                onClick={toggleLamp}
                role="button"
                tabIndex={0}
                aria-label={isLampOn ? 'Turn lamp off' : 'Turn lamp on'}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleLamp();
                  }
                }}
                title={isLampOn ? 'Click to turn OFF' : 'Click to turn ON'}
              >
                {/* Subtle Inner Bulb (Only subtle glow directly around bulb when ON) */}
                <div className={`lamp-inner-bulb ${isLampOn ? 'on' : 'off'}`} />
              </div>
              <div className="lamp-shade-rim" />
            </div>

            {/* Welcome Text placed cleanly underneath the lamp */}
            <div className="lamp-welcome-wrapper">
              <AnimatePresence>
                {isLampOn && (
                  <motion.div
                    key="reg-welcome-text-active"
                    className="lamp-welcome-content"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="auth-label">GET STARTED</div>
                    <h1 className="auth-left-heading">
                      Your dream job<br />starts here.
                    </h1>
                    <p className="auth-left-desc">
                      Prepare for top product companies with PlacePro's aptitude,
                      coding, interview and resume tools in one place.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Left Side Footer */}
        <div className="lamp-left-footer">
          <div className="lamp-footer-text">
            <span>PlacePro Recruitment Portal</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          RIGHT SIDE (50%): Empty when Lamp is OFF, Smoothly reveals Form when ON
          On mobile replaced by .lamp-mobile-panel below
          ========================================================================= */}
      <div className={`lamp-right-panel lamp-right-desktop ${isLampOn ? 'lit' : 'dark'}`}>
        {!isLampOn && (
          <button type="button" className="lamp-hint" onClick={toggleLamp}>
            <span className="lamp-hint-dot" aria-hidden="true" />
            Turn on the lamp to create your account
          </button>
        )}
        <AnimatePresence>
          {isLampOn && (
            /* Lamp ON: The clean, modern PlacePro Register Form slides & fades in smoothly */
            <motion.div
              key="register-form-active"
              className="auth-form-container"
              style={{ maxWidth: '380px' }}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <h2 className="auth-form-heading" style={{ margin: 0 }}>Create account</h2>
                <span style={{ fontSize: 11.5, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                  <CheckCircle2 size={13} /> Lamp Active
                </span>
              </div>
              <p className="auth-form-subheading" style={{ marginBottom: 16 }}>
                Join your university's placement portal.
              </p>

              {error && (
                <div key={`reg-banner-${shakeKey}`} className="form-error-banner">
                  <XCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group" style={{ marginBottom: 11 }}>
                  <label className="form-label" htmlFor="reg-name" style={{ marginBottom: 4, fontSize: 12 }}>Full Name</label>
                  <div className="input-error-wrap">
                    <input key={`name-${shakeKey}`} id="reg-name" name="name" type="text" className={`form-input${fieldErrors.name ? ' is-invalid' : ''}`} placeholder="Arjun Sharma" value={form.name} onChange={handleChange} autoComplete="name" style={{ padding: '8px 12px', paddingRight: fieldErrors.name ? 34 : 12, fontSize: 13 }} />
                    {fieldErrors.name && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                  </div>
                  {fieldErrors.name && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.name}</span></div>}
                </div>
                <div className="form-group" style={{ marginBottom: 11 }}>
                  <label className="form-label" htmlFor="reg-email" style={{ marginBottom: 4, fontSize: 12 }}>Email</label>
                  <div className="input-error-wrap">
                    <input key={`email-${shakeKey}`} id="reg-email" name="email" type="email" className={`form-input${fieldErrors.email ? ' is-invalid' : ''}`} placeholder="name@university.edu" value={form.email} onChange={handleChange} autoComplete="email" style={{ padding: '8px 12px', paddingRight: fieldErrors.email ? 34 : 12, fontSize: 13 }} />
                    {fieldErrors.email && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                  </div>
                  {fieldErrors.email && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.email}</span></div>}
                </div>
                <div className="form-group" style={{ marginBottom: 11 }}>
                  <label className="form-label" htmlFor="reg-password" style={{ marginBottom: 4, fontSize: 12 }}>Password</label>
                  <div className="input-error-wrap">
                    <input key={`pass-${shakeKey}`} id="reg-password" name="password" type="password" className={`form-input${fieldErrors.password ? ' is-invalid' : ''}`} placeholder="10+ chars, A-Z, a-z, 0-9" value={form.password} onChange={handleChange} autoComplete="new-password" style={{ padding: '8px 12px', paddingRight: fieldErrors.password ? 34 : 12, fontSize: 13 }} />
                    {fieldErrors.password && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                  </div>
                  {fieldErrors.password && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.password}</span></div>}
                </div>
                <div className="form-group" style={{ marginBottom: 11 }}>
                  <label className="form-label" htmlFor="reg-college" style={{ marginBottom: 4, fontSize: 12 }}>College / University</label>
                  <div className="input-error-wrap">
                    <input key={`college-${shakeKey}`} id="reg-college" name="college" type="text" className={`form-input${fieldErrors.college ? ' is-invalid' : ''}`} placeholder="IIT Delhi" value={form.college} onChange={handleChange} style={{ padding: '8px 12px', paddingRight: fieldErrors.college ? 34 : 12, fontSize: 13 }} />
                    {fieldErrors.college && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                  </div>
                  {fieldErrors.college && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.college}</span></div>}
                </div>
                <div className="form-row" style={{ gap: 10, marginBottom: 12 }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="reg-branch" style={{ marginBottom: 4, fontSize: 12 }}>Branch</label>
                    <div className="input-error-wrap">
                      <select key={`branch-${shakeKey}`} id="reg-branch" name="branch" className={`form-input${fieldErrors.branch ? ' is-invalid' : ''}`} value={form.branch} onChange={handleChange} style={{ padding: '8px 12px', paddingRight: fieldErrors.branch ? 34 : 12, fontSize: 13 }}><option value="">Select branch</option>{BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABELS[b]}</option>)}</select>
                      {fieldErrors.branch && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                    </div>
                    {fieldErrors.branch && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.branch}</span></div>}
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="reg-gradYear" style={{ marginBottom: 4, fontSize: 12 }}>Grad Year</label>
                    <div className="input-error-wrap">
                      <input key={`grad-${shakeKey}`} id="reg-gradYear" name="gradYear" type="text" className={`form-input${fieldErrors.gradYear ? ' is-invalid' : ''}`} placeholder="2027" value={form.gradYear} onChange={handleChange} style={{ padding: '8px 12px', paddingRight: fieldErrors.gradYear ? 34 : 12, fontSize: 13 }} />
                      {fieldErrors.gradYear && <span className="input-error-icon" aria-hidden="true"><XCircle size={15} /></span>}
                    </div>
                    {fieldErrors.gradYear && <div className="field-error-msg"><AlertCircle size={12} /><span>{fieldErrors.gradYear}</span></div>}
                  </div>
                </div>
                <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 8 }}>
                  {loading ? 'Creating account...' : <>Create account <ArrowRight size={15} /></>}
                </button>
              </form>

              <p className="auth-footer-text">
                Already have an account?{' '}
                <Link to="/login" className="auth-footer-link">Sign In</Link>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* =========================================================================
          MOBILE PANEL: Always-visible form, no lamp interaction required
          Shown only on mobile (≤640px) via CSS; hidden on desktop
          ========================================================================= */}
      <div className="lamp-mobile-panel">
        <div className="lamp-mobile-logo">
          <PlaceProLogo size="md" color="#0062ff" variant="auth" />
        </div>

        <div className="auth-form-container" style={{ maxWidth: 440 }}>
          <h2 className="auth-form-heading">Create account</h2>
          <p className="auth-form-subheading">Join your university's placement portal.</p>

          {error && (
            <div key={`m-reg-banner-${shakeKey}`} className="form-error-banner">
              <XCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="m-reg-name">Full Name</label>
              <div className="input-error-wrap">
                <input key={`m-name-${shakeKey}`} id="m-reg-name" name="name" type="text" className={`form-input${fieldErrors.name ? ' is-invalid' : ''}`} placeholder="Arjun Sharma" value={form.name} onChange={handleChange} autoComplete="name" />
                {fieldErrors.name && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
              </div>
              {fieldErrors.name && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.name}</span></div>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="m-reg-email">Email</label>
              <div className="input-error-wrap">
                <input key={`m-email-${shakeKey}`} id="m-reg-email" name="email" type="email" className={`form-input${fieldErrors.email ? ' is-invalid' : ''}`} placeholder="name@university.edu" value={form.email} onChange={handleChange} autoComplete="email" />
                {fieldErrors.email && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
              </div>
              {fieldErrors.email && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.email}</span></div>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="m-reg-password">Password</label>
              <div className="input-error-wrap">
                <input key={`m-pass-${shakeKey}`} id="m-reg-password" name="password" type="password" className={`form-input${fieldErrors.password ? ' is-invalid' : ''}`} placeholder="10+ chars, A-Z, a-z, 0-9" value={form.password} onChange={handleChange} autoComplete="new-password" />
                {fieldErrors.password && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
              </div>
              {fieldErrors.password && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.password}</span></div>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="m-reg-college">College / University</label>
              <div className="input-error-wrap">
                <input key={`m-college-${shakeKey}`} id="m-reg-college" name="college" type="text" className={`form-input${fieldErrors.college ? ' is-invalid' : ''}`} placeholder="IIT Delhi" value={form.college} onChange={handleChange} />
                {fieldErrors.college && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
              </div>
              {fieldErrors.college && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.college}</span></div>}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="m-reg-branch">Branch</label>
                <div className="input-error-wrap">
                  <select key={`m-branch-${shakeKey}`} id="m-reg-branch" name="branch" className={`form-input${fieldErrors.branch ? ' is-invalid' : ''}`} value={form.branch} onChange={handleChange}><option value="">Select branch</option>{BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABELS[b]}</option>)}</select>
                  {fieldErrors.branch && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
                </div>
                {fieldErrors.branch && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.branch}</span></div>}
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="m-reg-gradYear">Grad Year</label>
                <div className="input-error-wrap">
                  <input key={`m-grad-${shakeKey}`} id="m-reg-gradYear" name="gradYear" type="text" className={`form-input${fieldErrors.gradYear ? ' is-invalid' : ''}`} placeholder="2027" value={form.gradYear} onChange={handleChange} />
                  {fieldErrors.gradYear && <span className="input-error-icon" aria-hidden="true"><XCircle size={16} /></span>}
                </div>
                {fieldErrors.gradYear && <div className="field-error-msg"><AlertCircle size={13} /><span>{fieldErrors.gradYear}</span></div>}
              </div>
            </div>
            <button type="submit" className="btn-primary" disabled={loading} style={{ marginTop: 8 }}>
              {loading ? 'Creating account...' : <>Create account <ArrowRight size={15} /></>}
            </button>
          </form>

          <p className="auth-footer-text">
            Already have an account?{' '}
            <Link to="/login" className="auth-footer-link">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/*
========================================================================================
  PREVIOUS REGISTER PAGE DESIGN (PRESERVED AS REQUESTED — UNCOMMENT TO REVERT TO OLD UI)
========================================================================================

export function OriginalRegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    college: '',
    branch: '',
    gradYear: '',
  });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [shakeKey, setShakeKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errors = {};
    if (!form.name.trim()) errors.name = 'Full name is required';
    const cleanEmail = form.email.trim();
    if (!cleanEmail) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Enter a valid email address';
    }
    if (!form.password) {
      errors.password = 'Password is required';
    } else if (passwordProblem(form.password)) {
      errors.password = passwordProblem(form.password);
    }
    if (!form.college.trim()) errors.college = 'College / University is required';
    if (!form.branch.trim()) errors.branch = 'Branch is required';
    if (!form.gradYear.trim()) errors.gradYear = 'Grad year is required';

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the errors before proceeding');
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const data = await authService.register(form);
      authService.saveSession(data.token, data.user);
      navigate('/student/dashboard');
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-left-logo">
          <PlaceProLogo size="md" color="#60a5fa" dark variant="auth" />
        </div>
        <div className="auth-left-content">
          <div className="auth-label">GET STARTED</div>
          <h1 className="auth-left-heading">
            Your dream job<br />starts here.
          </h1>
          <p className="auth-left-desc">
            Prepare for top product companies with PlacePro's aptitude,
            coding, interview and resume tools in one place.
          </p>
        </div>
        <div className="auth-left-watermark">PlacePro</div>
      </div>
      <div className="auth-right">
        <div className="auth-form-container" style={{ maxWidth: '420px' }}>
          <h2 className="auth-form-heading">Create account</h2>
          <p className="auth-form-subheading">
            Join your university's placement portal.
          </p>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="orig-reg-name">Full Name</label>
              <input
                id="orig-reg-name"
                name="name"
                type="text"
                className="form-input"
                placeholder="Arjun Sharma"
                value={form.name}
                onChange={handleChange}
                required
                autoComplete="name"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="orig-reg-email">Email</label>
              <input
                id="orig-reg-email"
                name="email"
                type="email"
                className="form-input"
                placeholder="name@university.edu"
                value={form.email}
                onChange={handleChange}
                required
                autoComplete="email"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="orig-reg-password">Password</label>
              <input
                id="orig-reg-password"
                name="password"
                type="password"
                className="form-input"
                placeholder="········"
                value={form.password}
                onChange={handleChange}
                required
                autoComplete="new-password"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="orig-reg-college">College / University</label>
              <input
                id="orig-reg-college"
                name="college"
                type="text"
                className="form-input"
                placeholder="IIT Delhi"
                value={form.college}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="orig-reg-branch">Branch</label>
                <select
                  id="orig-reg-branch"
                  name="branch"
                  className="form-input"
                  value={form.branch}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select branch</option>
                  {BRANCHES.map((b) => <option key={b} value={b}>{BRANCH_LABELS[b]}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="orig-reg-gradYear">Grad Year</label>
                <input
                  id="orig-reg-gradYear"
                  name="gradYear"
                  type="text"
                  className="form-input"
                  placeholder="2027"
                  value={form.gradYear}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{ marginTop: '20px' }}
            >
              {loading ? 'Creating account...' : <>Create account <ArrowRight size={16} /></>}
            </button>
          </form>
          <p className="auth-footer-text">
            Already have an account?{' '}
            <Link to="/login" className="auth-footer-link">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
========================================================================================
*/
