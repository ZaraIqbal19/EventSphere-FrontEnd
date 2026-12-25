import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiChevronDown, FiGrid, FiLogOut, FiMenu, FiUser } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import BecomeExhibitorDialog from '../account/BecomeExhibitorDialog';
import ThemeToggle from './ThemeToggle';

export default function PublicNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [applicationOpen, setApplicationOpen] = useState(false);
  const { user, logout, logoutAll } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const from = { pathname: location.pathname, search: location.search, hash: location.hash };

  const closeMenu = () => setMenuOpen(false);
  const closeProfile = () => setProfileOpen(false);
  const handleLogout = () => {
    logout();
    closeMenu();
    closeProfile();
    navigate('/', { replace: true });
  };
  const handleLogoutAll = () => {
    logoutAll();
    closeMenu();
    closeProfile();
    navigate('/', { replace: true });
  };
  const handleBecomeExhibitor = () => {
    closeMenu();
    closeProfile();
    if (!user) {
      navigate('/login', { state: { from }, replace: true });
      return;
    }
    if (user.role === 'attendee') setApplicationOpen(true);
  };
  const initials = user?.name
    ?.split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();
  const rolePath = { attendee: '/attendee', organizer: '/organizer', exhibitor: '/exhibitor' }[user?.role];

  return (
    <>
    <nav className="public-nav" aria-label="Main navigation">
      <Link className="brand" to="/" aria-label="EventSphere home" onClick={closeMenu}>
        <span className="brand-mark"><FiGrid /></span><span>EventSphere</span>
      </Link>
      <button
        className="mobile-menu"
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
        aria-controls="public-navigation"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <FiMenu />
      </button>
      <div className={`nav-links ${menuOpen ? 'open' : ''}`} id="public-navigation">
        <Link to="/" onClick={closeMenu}>Home</Link>
        <Link to="/events" onClick={closeMenu}>Explore Events</Link>
        <Link to="/about" onClick={closeMenu}>About Us</Link>
        <Link to="/help-support" onClick={closeMenu}>Contact</Link>
        {(!user || user.role === 'attendee') && (
          <button className="btn btn-outline-dark btn-sm" type="button" onClick={handleBecomeExhibitor}>
            Become an exhibitor
          </button>
        )}
        <ThemeToggle />
        {user?.role === 'attendee' && (
          <div className="nav-profile">
            <button
              className="nav-profile-trigger"
              type="button"
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label={`Open ${user.name}'s profile menu`}
              onClick={() => setProfileOpen(open => !open)}
            >
              <span className="nav-avatar" aria-hidden="true">{initials || <FiUser />}</span>
              <span className="nav-profile-name">{user.name}</span>
              <FiChevronDown aria-hidden="true" />
            </button>
            {profileOpen && (
              <div className="nav-profile-dropdown" role="menu">
                <div className="nav-profile-summary">
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                </div>
                <Link role="menuitem" to="/account/profile" onClick={() => { closeProfile(); closeMenu(); }}>My Profile</Link>
                <Link role="menuitem" to="/account/bookings" onClick={() => { closeProfile(); closeMenu(); }}>My Bookings</Link>
                <Link role="menuitem" to="/account/registrations" onClick={() => { closeProfile(); closeMenu(); }}>My Registrations</Link>
                <Link role="menuitem" to="/account/tickets" onClick={() => { closeProfile(); closeMenu(); }}>My Tickets</Link>
                <button role="menuitem" type="button" onClick={handleLogout}><FiLogOut /> Logout</button>
                <button role="menuitem" type="button" onClick={handleLogoutAll}><FiLogOut /> Log out all devices</button>
              </div>
            )}
          </div>
        )}
        {user && user.role !== 'attendee' && (
          <>
            <Link className="btn btn-outline-dark btn-sm" to={rolePath || '/'} onClick={closeMenu}>Workspace</Link>
            <button className="nav-logout" type="button" onClick={handleLogout}>Logout</button>
          </>
        )}
        {!user && (
          <>
            <Link className="btn btn-outline-dark btn-sm" to="/login" state={{ from }} onClick={closeMenu}>Login</Link>
            <Link className="btn btn-dark btn-sm" to="/register" state={{ from }} onClick={closeMenu}>Register</Link>
          </>
        )}
      </div>
    </nav>
      {applicationOpen && <BecomeExhibitorDialog onClose={() => setApplicationOpen(false)} />}
    </>
  );
}
