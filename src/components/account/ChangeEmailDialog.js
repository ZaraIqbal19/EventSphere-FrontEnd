import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function ChangeEmailDialog({ currentEmail, onClose }) {
  const { user, changeEmail, verifyEmailChange, resendEmailChangeOtp } = useAuth();
  const [step, setStep] = useState(user?.pendingEmail ? 'verify' : 'request');
  const [newEmail, setNewEmail] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [pendingEmail, setPendingEmail] = useState(user?.pendingEmail || '');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const handleKeyDown = event => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  useEffect(() => {
    if (user?.pendingEmail && step === 'request') {
      setPendingEmail(user.pendingEmail);
      setStep('verify');
    }
  }, [step, user?.pendingEmail]);

  const requestChange = async event => {
    event.preventDefault();
    setError('');
    setMessage('');

    const normalizedEmail = newEmail.trim().toLowerCase();
    if (normalizedEmail === (currentEmail || '').trim().toLowerCase()) {
      setError('Enter an email address different from your current email.');
      return;
    }
    if (normalizedEmail !== confirmEmail.trim().toLowerCase()) {
      setError('The new email addresses do not match.');
      return;
    }

    setBusy(true);
    try {
      const result = await changeEmail({ newEmail: normalizedEmail });
      setPendingEmail(result.pendingEmail || normalizedEmail);
      setStep('verify');
      setMessage(result.message || `A verification code was sent to ${normalizedEmail}.`);
    } catch (requestError) {
      setError(requestError?.message || 'Your email change could not be started.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async event => {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setBusy(true);
    try {
      await verifyEmailChange({ email: pendingEmail, otp: otp.trim() });
      setStep('success');
      setMessage('Your email address has been updated.');
    } catch (verifyError) {
      setError(verifyError?.message || 'The verification code could not be confirmed.');
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const result = await resendEmailChangeOtp({ email: pendingEmail });
      setMessage(result?.Message || result?.message || `A new code was sent to ${pendingEmail}.`);
    } catch (resendError) {
      setError(resendError?.message || 'The verification code could not be resent.');
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section className="form-dialog compact" role="dialog" aria-modal="true" aria-labelledby="change-email-title">
        <div className="dialog-title">
          <h3 id="change-email-title">Change email</h3>
          <button type="button" aria-label="Close change email dialog" onClick={close} disabled={busy}>×</button>
        </div>

        {step === 'request' && (
          <form className="auth-form" onSubmit={requestChange}>
            <label>
              Current email
              <input type="email" value={currentEmail} readOnly />
            </label>
            <label>
              New email
              <input
                type="email"
                value={newEmail}
                onChange={event => setNewEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label>
              Confirm new email
              <input
                type="email"
                value={confirmEmail}
                onChange={event => setConfirmEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" onClick={close} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={busy}>
                {busy ? 'Sending…' : 'Update email'}
              </button>
            </div>
          </form>
        )}

        {step === 'verify' && (
          <form className="auth-form" onSubmit={verifyCode}>
            <p role="status">{message} Your current email remains active until verification.</p>
            <label>
              Verification code
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otp}
                onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="dialog-actions" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-light"
                disabled={busy}
                onClick={() => {
                  setStep('request');
                  setNewEmail('');
                  setConfirmEmail('');
                  setOtp('');
                  setError('');
                  setMessage('');
                }}
              >
                Use a different email
              </button>
              <button type="button" className="btn btn-outline-dark" onClick={resendCode} disabled={busy}>
                Resend code
              </button>
              <button type="submit" className="btn btn-dark" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify email'}
              </button>
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="auth-form success-message">
            <p role="status">{message}</p>
            <button type="button" className="btn btn-dark" onClick={close}>Done</button>
          </div>
        )}
      </section>
    </div>
  );
}
