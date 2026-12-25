import { Link, useLocation } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiMapPin, FiUsers, FiGrid, FiMessageCircle, FiBarChart2 } from 'react-icons/fi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import EventOverview from '../components/landing/EventOverview';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();
  const location = useLocation();
  const isAttendee = user?.role === 'attendee';
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };
  const expos = [
    { title: 'Tech Expo 2026', date: '18–20 Oct 2026', place: 'Dubai World Trade Centre', label: 'Technology', color: '#bfe6ef', image: 'technology-expo.jpg', featured: true },
    { title: 'Global Business Summit', date: '12–14 Nov 2026', place: 'London Excel', label: 'Business', color: '#ded8fa', image: 'business-summit.jpg' },
    { title: 'Creative Industries Expo', date: '08–10 Sep 2026', place: 'Berlin Arena', label: 'Creative', color: '#f3dbc4', image: 'creative-expo.jpg' }
  ];

  return (
    <div className="landing-page">
      <PublicNav />

      <header className="hero">
        <div className="hero-copy">
          <span className="eyebrow">The future of event management</span>
          <h1>Every event.<br /><em>One connected place.</em></h1>
          <p>Bring organizers, exhibitors and attendees together with one beautifully simple event platform.</p>
          <div className="hero-actions">
            <Link className="btn btn-dark btn-lg" to={isAttendee ? '/events' : '/register'} state={isAttendee ? undefined : { from }}>{isAttendee ? 'Explore events' : 'Create free account'} <FiArrowRight /></Link>
            <a className="btn btn-link" href="#events">Explore events</a>
          </div>
          <div className="trust-row">
            <div className="avatar-stack"><span>OM</span><span>NC</span><span>AK</span></div>
            <div><strong>Trusted by 500+ organizers</strong><small>Across 35 countries</small></div>
          </div>
        </div>
        <EventOverview />
      </header>

      {isAttendee && (
        <section className="attendee-welcome" aria-labelledby="attendee-welcome-title">
          <div>
            <span className="eyebrow">Your next experience starts here</span>
            <h2 id="attendee-welcome-title">Welcome Back, {user.name}</h2>
            <p>Discover upcoming events, keep your plans together, and make room for something memorable.</p>
          </div>
          <div className="attendee-shortcuts">
            <Link to="/account/bookings"><FiCalendar /> My Bookings</Link>
            <Link to="/account/tickets"><FiArrowRight /> My Tickets</Link>
          </div>
        </section>
      )}

      <section className="logo-strip" id="about">
        <p>POWERING EXPERIENCES FOR</p>
        <div><span>Vertex</span><span>Northstar</span><span>Summit</span><span>GreenTech</span><span>Nova</span></div>
      </section>

      <section className="content-section" id="features">
        <div className="section-heading"><span className="eyebrow">Built for every role</span><h2>Everything your event needs</h2></div>
        <div className="feature-grid">
          {[
            [<FiGrid />, 'Expo management', 'Plan expos, manage registrations and coordinate every detail.'],
            [<FiUsers />, 'Exhibitor portal', 'Allocate booths, share documents and manage company profiles.'],
            [<FiCalendar />, 'Smart scheduling', 'Create sessions, assign speakers and keep everyone in sync.'],
            [<FiBarChart2 />, 'Live analytics', 'Understand attendance, engagement and booth performance.'],
            [<FiMapPin />, 'Interactive floor plans', 'Explore booths and simplify reservations in real time.'],
            [<FiMessageCircle />, 'Connected communication', 'Keep exhibitors, organizers and attendees connected.']
          ].map(([icon, title, text]) => <article className="feature-card" key={title}><span className="feature-icon">{icon}</span><h3>{title}</h3><p>{text}</p></article>)}
        </div>
      </section>

      <section className="content-section events-section" id="events">
        <div className="section-heading split"><div><span className="eyebrow">{isAttendee ? 'Recommended for you' : "Discover what's next"}</span><h2>Upcoming events</h2></div><Link className="btn btn-outline-dark" to="/events">View all events</Link></div>
        <div className="event-grid">
          {expos.map(expo => <article className="event-card" key={expo.title}>
            <div className="event-cover" style={{ background: expo.color }}>
              <img className="event-cover-image" src={`${process.env.PUBLIC_URL}/images/events/${expo.image}`} alt={`${expo.title} event`} loading="lazy" onError={eventError => { eventError.currentTarget.style.display = 'none'; }} />
              <span className="event-label">{expo.label}</span>
              {expo.featured && <span className="event-featured-badge">Featured</span>}
              <div className="event-art"><span /><span /><span /></div>
            </div>
            <div className="event-body"><small>{expo.date}</small><h3>{expo.title}</h3><p><FiMapPin /> {expo.place}</p><Link to="/events">Explore event <FiArrowRight /></Link></div>
          </article>)}
        </div>
      </section>

      <section className="cta-section">
        <div><span className="eyebrow">Ready when you are</span><h2>Make your next event<br />unforgettable.</h2></div>
        {isAttendee
          ? <Link className="btn btn-light btn-lg" to="/account/bookings">View my bookings <FiArrowRight /></Link>
          : <Link className="btn btn-light btn-lg" to="/register" state={{ from }}>Get started free <FiArrowRight /></Link>}
      </section>

      <PublicFooter />
    </div>
  );
}
