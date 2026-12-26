import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import AuthLayout from './AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { getPostAuthDestination } from '../../utils/returnLocation';
import { authApi } from '../../api/authApi';

export default function LoginPage() {
  const [form, setForm] = useState({ email: 'organizer@eventsphere.com', password: 'Organizer@123' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [reactivationOpen, setReactivationOpen] = useState(false);
  const [reactivationEmail, setReactivationEmail] = useState('');
  const [reactivationOtp, setReactivationOtp] = useState('');
  const [reactivationStep, setReactivationStep] = useState('email');
  const [reactivationPendingAction, setReactivationPendingAction] = useState('');
  const [reactivationFeedback, setReactivationFeedback] = useState(null);
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const submit = async event => {
    event.preventDefault();
    setError('');
    try {
      const user = await login(form);
      navigate(getPostAuthDestination(user, location.state?.from), { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to log in');
    }
  };

  const toggleReactivation = () => {
    if (!reactivationOpen) {
      setReactivationEmail(form.email);
      setReactivationOtp('');
      setReactivationStep('email');
      setReactivationFeedback(null);
    }
    setReactivationOpen(!reactivationOpen);
  };

  const submitReactivation = async event => {
    event.preventDefault();
    setReactivationPendingAction('request');
    setReactivationFeedback(null);
    try {
      const response = await authApi.reactivateAccount({ email: reactivationEmail });
      setReactivationStep('otp');
      setReactivationFeedback({ type: 'success', message: response.data.message });
    } catch (reactivationError) {
      setReactivationFeedback({
        type: 'error',
        message: reactivationError.message || 'Your account could not be reactivated.'
      });
    } finally {
      setReactivationPendingAction('');
    }
  };

  const resendReactivationOtp = async () => {
    setReactivationPendingAction('resend');
    setReactivationFeedback(null);
    try {
      const response = await authApi.resendReactivationOtp({ email: reactivationEmail });
      setReactivationOtp('');
      setReactivationFeedback({ type: 'success', message: response.data.message });
    } catch (resendError) {
      setReactivationFeedback({
        type: 'error',
        message: resendError.message || 'A new reactivation code could not be sent.'
      });
    } finally {
      setReactivationPendingAction('');
    }
  };

  const verifyReactivation = async event => {
    event.preventDefault();
    setReactivationPendingAction('verify');
    setReactivationFeedback(null);
    try {
      const response = await authApi.verifyReactivationOtp({
        email: reactivationEmail,
        otp: reactivationOtp
      });
      setReactivationStep('complete');
      setReactivationFeedback({ type: 'success', message: response.data.message });
    } catch (verificationError) {
      setReactivationFeedback({
        type: 'error',
        message: verificationError.message || 'The reactivation code could not be verified.'
      });
    } finally {
      setReactivationPendingAction('');
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Access your EventSphere workspace.">
      {typeof location.state?.notice === 'string' && (
        <p className="form-success" role="status">{location.state.notice}</p>
      )}
      <form className="auth-form" onSubmit={submit}>
        {error && <div className="form-error" role="alert">{error}</div>}
        <label htmlFor="login-email">Email address<input id="login-email" type="email" autoComplete="username" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
        <label htmlFor="login-password">Password<div className="password-field"><input id="login-password" type={show ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <FiEyeOff /> : <FiEye />}</button></div></label>
        <div className="auth-options"><span className="default-role-note">Default demo role: Organizer</span><Link to="/forgot-password">Forgot password?</Link></div>
        <button className="btn sign-in-button w-100" type="submit" disabled={loading}>{loading ? 'Signing you in…' : 'Sign in'}</button>
      </form>
      <button
        className="account-reactivation-toggle"
        type="button"
        aria-expanded={reactivationOpen}
        aria-controls="reactivation-form"
        onClick={toggleReactivation}
      >
        Deactivated your account? Reactivate it
      </button>
      {reactivationOpen && (
        <div id="reactivation-form" className="account-reactivation-panel">
          {reactivationStep === 'email' && (
            <form className="auth-form account-reactivation-form" onSubmit={submitReactivation}>
              <p className="account-reactivation-copy">Enter the email address associated with your account. We’ll send a verification code.</p>
              <label htmlFor="reactivation-email">
                Email address
                <input
                  id="reactivation-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={reactivationEmail}
                  onChange={event => setReactivationEmail(event.target.value)}
                  placeholder="name@example.com"
                />
              </label>
              {reactivationFeedback && (
                <p
                  className={reactivationFeedback.type === 'error' ? 'form-error' : 'account-reactivation-success'}
                  role={reactivationFeedback.type === 'error' ? 'alert' : 'status'}
                >
                  {reactivationFeedback.message}
                </p>
              )}
              <button className="btn sign-in-button w-100" type="submit" disabled={Boolean(reactivationPendingAction)}>
                {reactivationPendingAction === 'request' ? 'Sending code…' : 'Send reactivation code'}
              </button>
              <button
                className="account-reactivation-text-button"
                type="button"
                disabled={Boolean(reactivationPendingAction)}
                onClick={() => {
                  setReactivationStep('otp');
                  setReactivationFeedback(null);
                }}
              >
                Already have a verification code? Enter it
              </button>
            </form>
          )}
          {reactivationStep === 'otp' && (
            <form className="auth-form account-reactivation-form" onSubmit={verifyReactivation}>
              <p className="account-reactivation-copy">Enter the verification code sent to {reactivationEmail}.</p>
              {reactivationFeedback && (
                <p
                  className={reactivationFeedback.type === 'error' ? 'form-error' : 'account-reactivation-success'}
                  role={reactivationFeedback.type === 'error' ? 'alert' : 'status'}
                >
                  {reactivationFeedback.message}
                </p>
              )}
              <label htmlFor="reactivation-otp">
                Verification code
                <input
                  id="reactivation-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={reactivationOtp}
                  onChange={event => setReactivationOtp(event.target.value)}
                  placeholder="Enter your code"
                />
              </label>
              <div className="account-reactivation-actions">
                <button className="btn sign-in-button w-100" type="submit" disabled={Boolean(reactivationPendingAction)}>
                  {reactivationPendingAction === 'verify' ? 'Verifying…' : 'Verify code'}
                </button>
                <button
                  className="btn btn-outline-dark w-100"
                  type="button"
                  disabled={Boolean(reactivationPendingAction)}
                  onClick={resendReactivationOtp}
                >
                  {reactivationPendingAction === 'resend' ? 'Sending…' : 'Resend code'}
                </button>
              </div>
              <button
                className="account-reactivation-text-button"
                type="button"
                disabled={Boolean(reactivationPendingAction)}
                onClick={() => {
                  setReactivationStep('email');
                  setReactivationOtp('');
                  setReactivationFeedback(null);
                }}
              >
                Use a different email address
              </button>
            </form>
          )}
          {reactivationStep === 'complete' && reactivationFeedback && (
            <p
              className="account-reactivation-success"
              role="status"
            >
              {reactivationFeedback.message}
            </p>
          )}
        </div>
      )}
      <details className="demo-roles"><summary>Need attendee or exhibitor demo access?</summary><span>Attendee: attendee@eventsphere.com / Attendee@123</span><span>Exhibitor: exhibitor@eventsphere.com / Exhibitor@123</span></details>
      <p className="auth-switch">New to EventSphere? <Link to="/register" state={{ from: location.state?.from }}>Create an account</Link></p>
    </AuthLayout>
  );
}
