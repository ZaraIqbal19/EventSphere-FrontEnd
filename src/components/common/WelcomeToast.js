import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export default function WelcomeToast() {
  const { welcomeNotice, clearWelcomeNotice, logoutWarning, clearLogoutWarning } = useAuth();
  const notice = logoutWarning || welcomeNotice;
  const clearNotice = logoutWarning ? clearLogoutWarning : clearWelcomeNotice;

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(clearNotice, 6000);
    return () => window.clearTimeout(timer);
  }, [notice, clearNotice]);

  if (!notice) return null;

  return (
    <aside className="welcome-toast" role="status" aria-live="polite">
      <span className="welcome-toast-icon" aria-hidden="true">✦</span>
      <div>
        <strong>{notice.title}</strong>
        <p>{notice.message}</p>
      </div>
      <button type="button" aria-label={logoutWarning ? 'Dismiss logout warning' : 'Dismiss welcome message'} onClick={clearNotice}>
        <FiX />
      </button>
    </aside>
  );
}
