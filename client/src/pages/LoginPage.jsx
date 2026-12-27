import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import PlaceProLogo from '../components/PlaceProLogo';
import { authService } from '../services/authService';
import '../styles/auth.css';
import PasswordField from '../components/PasswordField';

// Subtle metallic pull-chain click sound synthesized with Web Audio API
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

export default function LoginPage() {
  const navigate = useNavigate();
  const [rememberMe, setRememberMe] = useState(() => {
    return localStorage.getItem('pp_remember_me') === 'true';
  });
  const [email, setEmail] = useState(() => {
    return localStorage.getItem('pp_remembered_email') || '';
  });
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).has('expired') ? 'Your session has expired. Please sign in again.' : ''
  );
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errors = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the errors before proceeding');
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const data = await authService.login(email, password);
      authService.saveSession(data.token, data.user, rememberMe);

      if (rememberMe) {
        localStorage.setItem('pp_remember_me', 'true');
        localStorage.setItem('pp_remembered_email', email);
      } else {
        localStorage.removeItem('pp_remember_me');
        localStorage.removeItem('pp_remembered_email');
      }

      if (data.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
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

            {/* Static Lamp Fixture & Pull String */}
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
                    key="welcome-text-active"
                    className="lamp-welcome-content"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <div className="auth-label">WELCOME BACK</div>
                    <h1 className="auth-left-heading">
                      Your placement<br />journey continues.
                    </h1>
                    <p className="auth-left-desc">
                      Pick up right where you left off — your progress, scores, and upcoming
                      drives are waiting.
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
          RIGHT SIDE (50%): Empty when Lamp is OFF, Smoothly reveals Login Form when ON
          On mobile this panel is replaced by .lamp-mobile-panel below
          ========================================================================= */}
      <div className={`lamp-right-panel lamp-right-desktop ${isLampOn ? 'lit' : 'dark'}`}>
        {!isLampOn && (
          <button type="button" className="lamp-hint" onClick={toggleLamp}>
            <span className="lamp-hint-dot" aria-hidden="true" />
            Turn on the lamp to sign in
          </button>
        )}
        <AnimatePresence>
          {isLampOn && (
            /* Lamp ON: The clean, modern PlacePro Login Form slides & fades in smoothly */
            <motion.div
              key="login-form-active"
              className="auth-form-container"
              initial={{ opacity: 0, y: 22, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <h2 className="auth-form-heading" style={{ margin: 0 }}>Sign in</h2>
                <span style={{ fontSize: 11.5, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                  <CheckCircle2 size={13} /> Lamp Active
                </span>
              </div>
              <p className="auth-form-subheading">
                Enter your credentials to access your account.
              </p>

              {error && (
                <div key={`banner-${shakeKey}`} className="form-error-banner">
                  <XCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group">
                  <label className="form-label" htmlFor="login-email">Email</label>
                  <div className="input-error-wrap">
                    <input
                      key={`email-${shakeKey}`}
                      id="login-email"
                      type="email"
                      className={`form-input${fieldErrors.email ? ' is-invalid' : ''}`}
                      placeholder="name@university.edu"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      autoComplete="email"
                    />
                    {fieldErrors.email && (
                      <span className="input-error-icon" aria-hidden="true">
                        <XCircle size={16} />
                      </span>
                    )}
                  </div>
                  {fieldErrors.email && (
                    <div className="field-error-msg">
                      <AlertCircle size={13} />
                      <span>{fieldErrors.email}</span>
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="login-password">Password</label>
                  <div className="input-error-wrap">
                    <PasswordField
                      key={`pass-${shakeKey}`}
                      id="login-password"
                     
                      className={`form-input${fieldErrors.password ? ' is-invalid' : ''}`}
                      placeholder="········"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      autoComplete="current-password"
                    />
                    {fieldErrors.password && (
                      <span className="input-error-icon" aria-hidden="true">
                        <XCircle size={16} />
                      </span>
                    )}
                  </div>
                  {fieldErrors.password && (
                    <div className="field-error-msg">
                      <AlertCircle size={13} />
                      <span>{fieldErrors.password}</span>
                    </div>
                  )}
                </div>

                <div className="auth-options-row">
                  <label className="auth-remember-label" htmlFor="login-remember">
                    <input
                      id="login-remember"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="auth-remember-checkbox"
                    />
                    <span>Remember me</span>
                  </label>
                  <Link to="/forgot-password" className="auth-forgot-link">
                    Forgot password?
                  </Link>
                </div>

                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}
                >
                  {loading ? 'Signing in...' : <>Sign in <ArrowRight size={16} /></>}
                </button>
              </form>

              <p className="auth-footer-text">
                Don't have an account?{' '}
                <Link to="/register" className="auth-footer-link">Create one</Link>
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

        <div className="auth-form-container" style={{ maxWidth: 420 }}>
          <h2 className="auth-form-heading">Sign in</h2>
          <p className="auth-form-subheading">
            Enter your credentials to access your account.
          </p>

          {error && (
            <div key={`m-banner-${shakeKey}`} className="form-error-banner">
              <XCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="m-login-email">Email</label>
              <div className="input-error-wrap">
                <input
                  key={`m-email-${shakeKey}`}
                  id="m-login-email"
                  type="email"
                  className={`form-input${fieldErrors.email ? ' is-invalid' : ''}`}
                  placeholder="name@university.edu"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  autoComplete="email"
                />
                {fieldErrors.email && (
                  <span className="input-error-icon" aria-hidden="true">
                    <XCircle size={16} />
                  </span>
                )}
              </div>
              {fieldErrors.email && (
                <div className="field-error-msg">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.email}</span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="m-login-password">Password</label>
              <div className="input-error-wrap">
                <PasswordField
                  key={`m-pass-${shakeKey}`}
                  id="m-login-password"
                 
                  className={`form-input${fieldErrors.password ? ' is-invalid' : ''}`}
                  placeholder="········"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  autoComplete="current-password"
                />
                {fieldErrors.password && (
                  <span className="input-error-icon" aria-hidden="true">
                    <XCircle size={16} />
                  </span>
                )}
              </div>
              {fieldErrors.password && (
                <div className="field-error-msg">
                  <AlertCircle size={13} />
                  <span>{fieldErrors.password}</span>
                </div>
              )}
            </div>

            <div className="auth-options-row">
              <label className="auth-remember-label" htmlFor="m-login-remember">
                <input
                  id="m-login-remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="auth-remember-checkbox"
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="auth-forgot-link">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading ? 'Signing in...' : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="auth-footer-text">
            Don't have an account?{' '}
            <Link to="/register" className="auth-footer-link">Create one</Link>
          </p>
          
        </div>
      </div>
    </div>
  );
}

/*
========================================================================================
  PREVIOUS LOGIN PAGE DESIGN (PRESERVED AS REQUESTED — UNCOMMENT TO REVERT TO OLD UI)
========================================================================================

export function OriginalLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() =>
    new URLSearchParams(window.location.search).has('expired') ? 'Your session has expired. Please sign in again.' : ''
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [shakeKey, setShakeKey] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const errors = {};
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Enter a valid email address';
    }
    if (!password) {
      errors.password = 'Password is required';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the errors before proceeding');
      setShakeKey((k) => k + 1);
      return;
    }

    setFieldErrors({});
    setLoading(true);

    try {
      const data = await authService.login(email, password);
      authService.saveSession(data.token, data.user);

      if (data.user.role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/ * Left Side * /}
      <div className="auth-left">
        <div className="auth-left-logo">
          <PlaceProLogo size="md" color="#60a5fa" dark variant="auth" />
        </div>

        <div className="auth-left-content">
          <div className="auth-label">WELCOME BACK</div>
          <h1 className="auth-left-heading">
            Your placement<br />journey continues.
          </h1>
          <p className="auth-left-desc">
            Pick up right where you left off — your progress, scores, and upcoming
            drives are waiting.
          </p>
        </div>

        <div className="auth-left-watermark">PlacePro</div>
      </div>

      {/ * Right Side * /}
      <div className="auth-right">
        <div className="auth-form-container">
          <h2 className="auth-form-heading">Sign in</h2>
          <p className="auth-form-subheading">
            Enter your credentials to access your account.
          </p>

          {error && <div className="form-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                className="form-input"
                placeholder="name@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <PasswordField
                id="login-password"
               
                className="form-input"
                placeholder="········"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
            >
              {loading ? 'Signing in...' : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <p className="auth-footer-text">
            Don't have an account?{' '}
            <Link to="/register" className="auth-footer-link">Create one</Link>
          </p>

          </div>
        </div>
      </div>
    </div>
  );
}
========================================================================================
*/
