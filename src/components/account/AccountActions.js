import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../common/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/authApi';

export default function AccountActions() {
  const { logout, logoutAll, deactivateAccount } = useAuth();
  const navigate = useNavigate();
  const [deactivationOpen, setDeactivationOpen] = useState(false);
  const [deactivationLoading, setDeactivationLoading] = useState(false);
  const [deactivationError, setDeactivationError] = useState('');
  const [deletionOpen, setDeletionOpen] = useState(false);
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletionLoading, setDeletionLoading] = useState(false);
  const [deletionError, setDeletionError] = useState('');
  const [authStatus, setAuthStatus] = useState(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(false);
  const [authStatusError, setAuthStatusError] = useState('');
  const [passwordFields, setPasswordFields] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
  const [passwordChangeError, setPasswordChangeError] = useState('');

  const confirmDeactivation = async () => {
    setDeactivationError('');
    setDeactivationLoading(true);
    try {
      await deactivateAccount();
      navigate('/', { replace: true });
    } catch (error) {
      setDeactivationError(error?.message || 'Your account could not be deactivated.');
    } finally {
      setDeactivationLoading(false);
    }
  };

  const checkAuthStatus = async () => {
    setAuthStatus(null);
    setAuthStatusError('');
    setAuthStatusLoading(true);
    try {
      const response = await authApi.getAuthStatus();
      setAuthStatus(response.data);
    } catch (error) {
      setAuthStatusError(error?.message || 'The login status could not be checked.');
    } finally {
      setAuthStatusLoading(false);
    }
  };

  const submitPasswordChange = async event => {
    event.preventDefault();
    setPasswordChangeError('');
    const { currentPassword, newPassword, confirmPassword } = passwordFields;

    if (newPassword !== confirmPassword) {
      setPasswordChangeError('The new passwords do not match.');
      return;
    }
    if (
      newPassword.length < 8 ||
      newPassword.length > 72 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      setPasswordChangeError('Use 8-72 characters with uppercase and lowercase letters, a number, and a special character.');
      return;
    }

    setPasswordChangeLoading(true);
    try {
      const response = await authApi.changePassword({ currentPassword, newPassword });
      logout();
      navigate('/login', { replace: true, state: { notice: response.data.message } });
    } catch (error) {
      setPasswordChangeError(error?.message || 'The password could not be changed.');
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const deleteAccount = async event => {
    event.preventDefault();
    setDeletionError('');
    setDeletionLoading(true);
    try {
      const response = await authApi.deleteProfile({ password: deletionPassword });
      logout();
      navigate('/login', { replace: true, state: { notice: response.data.message } });
    } catch (error) {
      setDeletionError(error?.message || 'The account could not be deleted.');
    } finally {
      setDeletionLoading(false);
    }
  };

  return (
    <div className="account-actions">
      <section className="panel">
        <h3>Sessions</h3>
        <p>Sign out this account on every device, including this one.</p>
        <button
          className="btn btn-outline-dark"
          type="button"
          onClick={() => {
            logoutAll();
            navigate('/', { replace: true });
          }}
        >
          Log out all devices
        </button>
      </section>
      <section className="panel">
        <h3>Login status</h3>
        <p>Check whether this account is currently authenticated.</p>
        {authStatus && (
          <p role="status">Authenticated as {authStatus.role}.</p>
        )}
        {authStatusError && <p className="form-error" role="alert">{authStatusError}</p>}
        <button
          className="btn btn-outline-dark"
          type="button"
          onClick={checkAuthStatus}
          disabled={authStatusLoading}
        >
          {authStatusLoading ? 'Checking…' : 'Check login status'}
        </button>
      </section>
      <section className="panel">
        <h3>Change password</h3>
        <p>Use at least 8 characters with upper and lower case letters, a number, and a special character. You’ll be signed out after changing it.</p>
        <form className="auth-form" onSubmit={submitPasswordChange}>
          <label htmlFor="current-password">
            Current password
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              maxLength={72}
              required
              value={passwordFields.currentPassword}
              onChange={event => setPasswordFields({ ...passwordFields, currentPassword: event.target.value })}
            />
          </label>
          <label htmlFor="new-password">
            New password
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              value={passwordFields.newPassword}
              onChange={event => setPasswordFields({ ...passwordFields, newPassword: event.target.value })}
            />
          </label>
          <label htmlFor="confirm-new-password">
            Confirm new password
            <input
              id="confirm-new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
              value={passwordFields.confirmPassword}
              onChange={event => setPasswordFields({ ...passwordFields, confirmPassword: event.target.value })}
            />
          </label>
          {passwordChangeError && <p className="form-error" role="alert">{passwordChangeError}</p>}
          <button className="btn btn-dark" type="submit" disabled={passwordChangeLoading}>
            {passwordChangeLoading ? 'Changing password…' : 'Change password'}
          </button>
        </form>
      </section>
      <section className="panel account-deactivation-panel">
        <h3>Deactivate account</h3>
        <p>Temporarily deactivate your account. You’ll need to reactivate it before signing in again.</p>
        {deactivationError && <p className="form-error" role="alert">{deactivationError}</p>}
        <button className="btn btn-danger" type="button" onClick={() => setDeactivationOpen(true)}>
          Deactivate account
        </button>
      </section>
      <section className="panel account-deactivation-panel">
        <h3>Delete account</h3>
        <p>Permanently delete your account and its sessions. This cannot be undone.</p>
        <button
          className="btn btn-danger"
          type="button"
          onClick={() => {
            setDeletionPassword('');
            setDeletionError('');
            setDeletionOpen(true);
          }}
        >
          Delete account permanently
        </button>
      </section>
      <ConfirmDialog
        open={deactivationOpen}
        title="Deactivate your account?"
        message="You’ll be signed out, and you must reactivate the account before you can sign in again."
        confirmLabel={deactivationLoading ? 'Deactivating…' : 'Deactivate account'}
        confirmDisabled={deactivationLoading}
        onCancel={() => setDeactivationOpen(false)}
        onConfirm={confirmDeactivation}
      />
      {deletionOpen && (
        <div
          className="dialog-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !deletionLoading) setDeletionOpen(false);
          }}
        >
          <form
            className="form-dialog compact"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            onSubmit={deleteAccount}
            onMouseDown={event => event.stopPropagation()}
          >
            <div className="dialog-title">
              <h3 id="delete-account-title">Permanently delete your account?</h3>
              <button type="button" aria-label="Close delete account dialog" onClick={() => setDeletionOpen(false)} disabled={deletionLoading}>×</button>
            </div>
            <p>This action cannot be undone. Enter your current password to confirm.</p>
            <label htmlFor="delete-account-password">
              Current password
              <input
                id="delete-account-password"
                type="password"
                autoComplete="current-password"
                maxLength={72}
                required
                value={deletionPassword}
                onChange={event => setDeletionPassword(event.target.value)}
              />
            </label>
            {deletionError && <p className="form-error" role="alert">{deletionError}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={deletionLoading} onClick={() => setDeletionOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={deletionLoading}>
                {deletionLoading ? 'Deleting…' : 'Delete account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
