import { Link } from 'react-router-dom';
import { FiGrid } from 'react-icons/fi';
import ThemeToggle from '../../components/common/ThemeToggle';

export default function AuthLayout({ children, title, subtitle }) {
  return (
    <main className="auth-page">
      <section className="auth-panel">
        <div className="auth-brand-row"><Link className="brand" to="/"><span className="brand-mark"><FiGrid /></span><span>EventSphere</span></Link><ThemeToggle /></div>
        <div className="auth-card">
          <div className="auth-card-eyebrow">Secure workspace access</div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
        </div>
      </section>
      <aside className="auth-visual">
        <div className="auth-visual-grid" aria-hidden="true" />
        <div className="auth-quote">
          <span className="auth-kicker">Event operations, simplified</span>
          <blockquote>Bring every detail, team, and experience together.</blockquote>
          <b>Plan with clarity. Deliver with confidence.</b>
          <small>A connected workspace for event teams, exhibitors, and attendees.</small>
        </div>
        <div className="auth-shape shape-a" /><div className="auth-shape shape-b" />
      </aside>
    </main>
  );
}
