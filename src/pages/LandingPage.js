import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiMapPin, FiUsers, FiGrid, FiMessageCircle, FiBarChart2 } from 'react-icons/fi';
import { expoApi } from '../api/expoApi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import EventOverview from '../components/landing/EventOverview';
import { useAuth } from '../context/AuthContext';
import { getEventImageUrl } from '../utils/eventAssets';
import './landingPage.css';

const formatEventDate = event => {
  if (!event.date) return 'Date to be announced';
  const start = new Date(`${event.date}T12:00:00`);
  const end = event.endDate ? new Date(`${event.endDate}T12:00:00`) : null;
  if (Number.isNaN(start.getTime())) return 'Date to be announced';

  const dateOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  const startLabel = new Intl.DateTimeFormat('en', dateOptions).format(start);
  if (!end || Number.isNaN(end.getTime()) || event.date === event.endDate) return startLabel;
  return `${startLabel} – ${new Intl.DateTimeFormat('en', dateOptions).format(end)}`;
};

const getToday = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
};

export default function LandingPage() {
  const { user } = useAuth();
  const location = useLocation();
  const isAttendee = user?.role === 'attendee';
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };
  const [expos, setExpos] = useState([]);
  const [loadingExpos, setLoadingExpos] = useState(true);
  const [expoError, setExpoError] = useState('');
  const [reloadExpos, setReloadExpos] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingExpos(true);
    setExpoError('');
    expoApi.list()
      .then(response => {
        if (!Array.isArray(response.data)) {
          throw new Error('Upcoming events could not be loaded. Please try again.');
        }
        const upcoming = response.data
          .filter(expo => {
            const lastDay = /^\d{4}-\d{2}-\d{2}$/.test(expo.endDate || '')
              ? expo.endDate
              : expo.date;
            return String(expo.status).toLowerCase() === 'published'
              && /^\d{4}-\d{2}-\d{2}$/.test(lastDay || '')
              && lastDay >= getToday();
          })
          .sort((left, right) => String(left.date).localeCompare(String(right.date)))
          .slice(0, 3);
        if (active) setExpos(upcoming);
      })
      .catch(error => {
        if (active) setExpoError(error?.message || 'Upcoming events could not be loaded. Please try again.');
      })
      .finally(() => {
        if (active) setLoadingExpos(false);
      });
    return () => { active = false; };
  }, [reloadExpos]);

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

      <section className="content-section events-section landing-upcoming" id="events">
        <div className="section-heading split landing-upcoming-heading">
          <div>
            <span className="eyebrow">{isAttendee ? 'Recommended for you' : "Discover what's next"}</span>
            <h2>Upcoming events</h2>
            <p>Experiences created by our organizer community.</p>
          </div>
          <Link className="btn btn-outline-dark" to="/events">View all events <FiArrowRight /></Link>
        </div>

        {loadingExpos && (
          <div className="landing-event-grid" role="status" aria-label="Loading upcoming events">
            {[0, 1, 2].map(item => <div className="landing-event-skeleton" key={item} />)}
          </div>
        )}
        {!loadingExpos && expoError && (
          <div className="landing-event-message" role="alert">
            <p>{expoError}</p>
            <button type="button" className="btn btn-outline-dark" onClick={() => setReloadExpos(value => value + 1)}>Try again</button>
          </div>
        )}
        {!loadingExpos && !expoError && expos.length === 0 && (
          <div className="landing-event-message">
            <span className="landing-event-empty-icon"><FiCalendar /></span>
            <h3>New experiences are on the way</h3>
            <p>Published events from organizers will appear here as soon as they are scheduled.</p>
            <Link to="/events">Browse all events <FiArrowRight /></Link>
          </div>
        )}
        {!loadingExpos && !expoError && expos.length > 0 && (
          <div className="landing-event-grid">
            {expos.map((expo, index) => {
              const imageUrl = getEventImageUrl(expo);
              return (
                <article className="landing-event-card" key={expo.id}>
                  <div className={`landing-event-cover landing-event-cover-${index % 3}`}>
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={eventError => { eventError.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <span className="landing-event-category">{expo.theme || 'Expo'}</span>
                    {index === 0 && <span className="landing-event-featured">Coming up</span>}
                    <div className="landing-event-cover-art" aria-hidden="true"><span /><span /><span /></div>
                  </div>
                  <div className="landing-event-content">
                    <span className="landing-event-date"><FiCalendar /> {formatEventDate(expo)}</span>
                    <h3>{expo.title}</h3>
                    <p className="landing-event-location"><FiMapPin /> {expo.location || 'Location to be announced'}</p>
                    {expo.description && <p className="landing-event-description">{expo.description}</p>}
                    <Link to="/events">Explore event <FiArrowRight /></Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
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
