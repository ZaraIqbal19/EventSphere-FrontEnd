import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../common/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';

export default function AccountActions() {
  const { logoutAll, deactivateAccount } = useAuth();
  const navigate = useNavigate();
  const [deactivationOpen, setDeactivationOpen] = useState(false);
  const [deactivationLoading, setDeactivationLoading] = useState(false);
  const [deactivationError, setDeactivationError] = useState('');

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
      <section className="panel account-deactivation-panel">
        <h3>Deactivate account</h3>
        <p>Temporarily deactivate your account. You’ll need to reactivate it before signing in again.</p>
        {deactivationError && <p className="form-error" role="alert">{deactivationError}</p>}
        <button className="btn btn-danger" type="button" onClick={() => setDeactivationOpen(true)}>
          Deactivate account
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
    </div>
  );
}
