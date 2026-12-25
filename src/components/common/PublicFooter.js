import { Link, useLocation } from 'react-router-dom';
import { FiGrid } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export default function PublicFooter() {
  const location = useLocation();
  const { user } = useAuth();
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };
  const workspace = { attendee: '/attendee', organizer: '/organizer', exhibitor: '/exhibitor' }[user?.role];

  return (
    <footer>
      <div className="footer-brand">
        <Link className="brand" to="/">
          <span className="brand-mark"><FiGrid /></span><span>EventSphere</span>
        </Link>
        <p>One platform. Every event role.<br />A better experience for everyone.</p>
      </div>
      <div>
        <h4>Platform</h4>
        <Link to="/#features">Features</Link>
        <Link to="/events">Explore events</Link>
        {!user && <Link to="/login" state={{ from }}>Login</Link>}
        {user?.role === 'attendee' && <Link to="/account/bookings">My Bookings</Link>}
        {user && user.role !== 'attendee' && <Link to={workspace || '/'}>Workspace</Link>}
      </div>
      <div>
        <h4>Quick Links</h4>
        <Link to="/">Home</Link>
        <Link to="/about">About Us</Link>
        <Link to="/help-support">Help &amp; Support</Link>
        {!user && <Link to="/register" state={{ from }}>Register</Link>}
        {user?.role === 'attendee' && <Link to="/account/registrations">My Registrations</Link>}
        {user?.role === 'attendee' && <Link to="/account/tickets">My Tickets</Link>}
      </div>
      <div>
        <h4>Contact</h4>
        <a href="mailto:hello@eventsphere.com">hello@eventsphere.com</a>
        <a href="tel:+923000000000">+92 300 000 0000</a>
      </div>
    </footer>
  );
}
