import { Link, useLocation } from 'react-router-dom';
import { FiArrowRight, FiBarChart2, FiCalendar, FiMessageCircle, FiUsers } from 'react-icons/fi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';

const pillars = [
  {
    icon: <FiCalendar />,
    title: 'Plan with clarity',
    description: 'Keep event details and schedules organized in one place.'
  },
  {
    icon: <FiUsers />,
    title: 'Bring people together',
    description: 'Connect organizers, exhibitors, and attendees throughout an event.'
  },
  {
    icon: <FiBarChart2 />,
    title: 'Make informed decisions',
    description: 'Use event activity and feedback to understand what is working.'
  },
  {
    icon: <FiMessageCircle />,
    title: 'Keep communication moving',
    description: 'Give event teams and participants a shared place to stay in touch.'
  }
];

export default function AboutPage() {
  const location = useLocation();
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="content-section about-content">
        <header className="about-hero">
          <span className="eyebrow">About EventSphere</span>
          <h1>Events work better when everyone is connected.</h1>
          <p>
            EventSphere brings organizers, exhibitors, and attendees together
            to plan, manage, and experience events in one connected platform.
          </p>
          <div className="about-actions">
            <Link className="btn btn-dark" to="/register" state={{ from }}>Get started <FiArrowRight /></Link>
            <Link className="btn btn-outline-dark" to="/help-support">Contact us</Link>
          </div>
        </header>
        <section className="about-story" aria-labelledby="about-purpose-heading">
          <div className="about-story-copy">
            <span className="eyebrow">What we do</span>
            <h2 id="about-purpose-heading">One platform for every part of your event.</h2>
            <p>
              From event planning and schedules to exhibitor tools, attendee
              information, and analytics, EventSphere helps teams keep their
              work organized and their participants in sync.
            </p>
          </div>
          <div className="about-pillars">
            {pillars.map(({ icon, title, description }) => (
              <article className="feature-card" key={title}>
                <span className="feature-icon">{icon}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
