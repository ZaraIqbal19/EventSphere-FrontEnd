import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiMapPin, FiSearch, FiUsers } from 'react-icons/fi';
import { expoApi } from '../api/expoApi';
import PublicFooter from '../components/common/PublicFooter';
import PublicNav from '../components/common/PublicNav';
import { useAuth } from '../context/AuthContext';
import { getEventImageUrl } from '../utils/eventAssets';

function formatEventDate(startDate, endDate) {
  const start = new Date(`${startDate}T12:00:00`);
  const end = endDate ? new Date(`${endDate}T12:00:00`) : null;

  if (Number.isNaN(start.getTime())) return startDate;

  const startLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(start);
  if (!end || Number.isNaN(end.getTime()) || startDate === endDate) {
    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(start);
  }

  const endLabel = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(end);
  return `${startLabel} – ${endLabel}`;
}

export default function EventsPage() {
  const { user } = useAuth();
  const location = useLocation();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All events');
  const [reloadKey, setReloadKey] = useState(0);
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    expoApi.list()
      .then(response => {
        if (!Array.isArray(response.data)) {
          throw new Error('Events could not be loaded. Please try again.');
        }
        if (active) setEvents(response.data.filter(event => event.status?.toLowerCase() === 'published'));
      })
      .catch(loadError => {
        if (active) {
          setError(typeof loadError === 'string' ? loadError : loadError?.message || 'Events could not be loaded. Please try again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const categories = [...new Set(events.map(event => event.theme).filter(Boolean))];
  const normalizedSearch = search.trim().toLowerCase();
  const filteredEvents = events.filter(event => {
    const matchesCategory = category === 'All events' || event.theme === category;
    const searchableText = `${event.title} ${event.theme} ${event.location}`.toLowerCase();
    return matchesCategory && searchableText.includes(normalizedSearch);
  });

  return (
    <div className="landing-page">
      <PublicNav />
      <main className="events-page">
        <header className="events-hero">
          <div className="events-hero-copy">
            <span className="eyebrow">Discover what's next</span>
            <h1>Find your next big idea.</h1>
            <p>Meet the people, explore the ideas, and experience the events shaping what comes next.</p>
            {user?.role === 'attendee'
              ? <a className="btn btn-dark" href="#events-heading">Explore events <FiArrowRight /></a>
              : <Link className="btn btn-dark" to="/register" state={{ from }}>Find your place <FiArrowRight /></Link>}
          </div>
          <aside className="events-highlight" aria-label="Event listings">
            <span className="events-highlight-icon"><FiCalendar /></span>
            <strong>{events.length.toString().padStart(2, '0')}</strong>
            <h2>Events to explore</h2>
            <p>Thoughtfully curated experiences for curious minds and ambitious teams.</p>
            <div className="events-highlight-note"><FiUsers /> Built for every kind of attendee</div>
          </aside>
        </header>

        <section className="events-listing" aria-labelledby="events-heading">
          <div className="events-listing-heading">
            <div>
              <span className="eyebrow">Make it memorable</span>
              <h2 id="events-heading">Explore events</h2>
            </div>
            {!loading && !error && <span className="events-count">{filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}</span>}
          </div>

          <div className="events-toolbar">
            <label className="events-search">
              <FiSearch aria-hidden="true" />
              <input
                type="search"
                aria-label="Search events"
                placeholder="Search by event, topic, or location"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </label>
            <div className="events-filters" aria-label="Filter events by topic">
              {['All events', ...categories].map(item => (
                <button
                  type="button"
                  className={category === item ? 'active' : ''}
                  aria-pressed={category === item}
                  key={item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {loading && <p className="events-status" role="status">Finding events for you…</p>}
          {!loading && error && (
            <div className="events-status events-error" role="alert">
              <p>{error}</p>
              <button className="btn btn-outline-dark" type="button" onClick={() => setReloadKey(key => key + 1)}>Try again</button>
            </div>
          )}
          {!loading && !error && filteredEvents.length > 0 && (
            <div className="event-grid">
              {filteredEvents.map((event, index) => {
                const imageUrl = getEventImageUrl(event);
                return (
                  <article className="event-card" key={event.id}>
                    <div className={`event-cover events-cover-${index % 3}`}>
                      {imageUrl && (
                        <img
                          className="event-cover-image"
                          src={imageUrl}
                          alt={`${event.title} event`}
                          loading="lazy"
                          decoding="async"
                          onError={(eventError) => { eventError.currentTarget.style.display = 'none'; }}
                        />
                      )}
                      <span className="event-label">{event.theme}</span>
                      <div className="event-art" aria-hidden="true"><span /><span /><span /></div>
                    </div>
                    <div className="event-body events-card-body">
                      <small className="events-date"><FiCalendar /> {formatEventDate(event.date, event.endDate)}</small>
                      <h3>{event.title}</h3>
                      <p><FiMapPin /> {event.location}</p>
                      <p className="events-description">{event.description}</p>
                      <Link to={`/events/${event.id}`}>View event details <FiArrowRight /></Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {!loading && !error && filteredEvents.length === 0 && (
            <div className="events-status">
              <h3>No matching events</h3>
              <p>Try another search or choose a different topic.</p>
              <button type="button" className="btn btn-outline-dark" onClick={() => { setSearch(''); setCategory('All events'); }}>Clear filters</button>
            </div>
          )}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
