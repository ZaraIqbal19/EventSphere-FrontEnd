import { Link } from 'react-router-dom';
import { FiGrid } from 'react-icons/fi';
import ThemeToggle from '../../components/common/ThemeToggle';

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand-row"><Link className="brand" to="/"><span className="brand-mark"><FiGrid /></span><span>EventSphere</span></Link><ThemeToggle /></div>
        <div className="auth-card">
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
        </div>
      </section>
      <aside className="auth-visual">
        <div className="auth-quote"><span className="auth-kicker">Built for better events</span><blockquote>One place to bring event teams and experiences together.</blockquote><b>Plan clearly. Bring people together.</b><small>Built for event teams, exhibitors, and attendees.</small></div>
        <div className="auth-shape shape-a" /><div className="auth-shape shape-b" />
      </aside>
    </main>
  );
}
