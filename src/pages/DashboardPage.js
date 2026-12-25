import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FiActivity, FiBell, FiCalendar, FiChevronDown, FiGrid, FiHelpCircle, FiHome, FiInbox,
  FiLogOut, FiMap, FiMapPin, FiMenu, FiMessageCircle, FiSearch, FiUsers, FiBarChart2,
  FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiBookmark, FiBriefcase, FiSend, FiUpload, FiLayers,
  FiCheckCircle
} from 'react-icons/fi';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { expoApi } from '../api/expoApi';
import { boothApi } from '../api/boothApi';
import { exhibitorApi } from '../api/exhibitorApi';
import { attendeeApi } from '../api/attendeeApi';
import { scheduleApi } from '../api/scheduleApi';
import { notificationApi } from '../api/notificationApi';
import { feedbackApi } from '../api/feedbackApi';
import { analyticsApi } from '../api/analyticsApi';
import { bookingApi } from '../api/bookingApi';
import Toast from '../components/common/Toast';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ThemeToggle from '../components/common/ThemeToggle';
import AccountActions from '../components/account/AccountActions';
import BecomeExhibitorDialog from '../components/account/BecomeExhibitorDialog';
import ChangeEmailDialog from '../components/account/ChangeEmailDialog';
import { getTicketTypes } from '../utils/eventTickets';
import BoothManagement from '../components/booths/BoothManagement';
import AllocatedBooths from '../components/booths/AllocatedBooths';
import FloorManagement from '../components/booths/FloorManagement';
import ExhibitorPaymentHistory from '../components/booths/ExhibitorPaymentHistory';
import ExhibitorManagement from '../components/exhibitors/ExhibitorManagement';
import AttendeeAccountManagement from '../components/attendees/AttendeeAccountManagement';
import ExpoApplicationManagement from '../components/expos/ExpoApplicationManagement';
import OrganizerAnalytics from '../components/organizer/OrganizerAnalytics';
import OrganizerInbox from '../components/organizer/OrganizerInbox';
import SupportRequestManagement from '../components/organizer/SupportRequestManagement';

const organizerNav = [['Overview', 'overview', FiHome], ['Expos', 'expos', FiCalendar], ['Expo Applications', 'expo-applications', FiInbox], ['Attendees', 'attendees', FiUsers], ['Floors', 'floors', FiLayers], ['Booths', 'booths', FiMap], ['Allocated Booths', 'allocated-booths', FiCheckCircle], ['Exhibitors', 'exhibitors', FiUsers], ['Schedule', 'schedule', FiActivity], ['Analytics', 'analytics', FiBarChart2], ['Inbox', 'inbox', FiMessageCircle], ['Support requests', 'support-requests', FiHelpCircle], ['Announcements', 'communications', FiBell], ['Feedback', 'feedback', FiHelpCircle]];
const roleConfig = {
  organizer: { title: 'Organizer', nav: organizerNav },
  exhibitor: {
    title: 'Exhibitor',
    nav: [['Overview', 'overview', FiHome], ['My Expos', 'expos', FiCalendar], ['Booths', 'booths', FiMap], ['Payment History', 'payments', FiBriefcase], ['Company Profile', 'profile', FiBriefcase], ['Event updates', 'communications', FiBell], ['Feedback', 'feedback', FiHelpCircle]],
  },
  attendee: {
    title: 'Attendee',
    nav: [['Overview', 'overview', FiHome], ['Discover', 'discover', FiGrid], ['Exhibitors', 'directory', FiUsers], ['Schedule', 'schedule', FiCalendar], ['Bookmarks', 'bookmarks', FiBookmark], ['Notifications', 'notifications', FiBell], ['Feedback', 'feedback', FiHelpCircle]],
  }
};

const isOrganizer = role => role === 'organizer';
const isPublishedStatus = status => String(status || '').toLowerCase() === 'published';
const exhibitorStatusLabels = {
  none: 'Not submitted',
  pending: 'Pending organizer approval',
  approved: 'Approved',
  rejected: 'Rejected — you can submit a new application'
};
export const getDashboardModule = pathname => {
  const segments = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  if (segments[0] === 'organizer' && segments[1] === 'dashboard') return 'overview';
  return segments[1] || 'overview';
};

export const getOrganizerSummaryMetrics = summary => {
  const expos = summary?.Expos || {};
  const expoStatusData = Object.entries(expos).map(([status, count]) => ({
    name: `${status[0].toUpperCase()}${status.slice(1)}`,
    events: Number(count)
  }));
  const totalEvents = expoStatusData.reduce((total, expo) => total + expo.events, 0);

  return {
    totalEvents,
    activeExhibitors: summary?.ActiveExhibitors,
    pendingApplications: summary?.PendingExhibitorRequests,
    booths: summary?.Booths || {},
    upcomingSessions: summary?.UpcomingSessions,
    expoStatusData
  };
};

const formatCount = value => value == null ? '—' : Number(value).toLocaleString();
const toDateInputValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const validateExpoForm = (form, today, existingExpo = null) => {
  const isEditing = Boolean(existingExpo);
  if (![form.title, form.theme, form.location, form.description].every(value => value?.trim())) {
    return 'Complete all required event details.';
  }
  if (!form.date || !form.endDate) return 'Select both event dates.';
  if (form.date < today && form.date !== existingExpo?.date) return 'Start date cannot be in the past.';
  if (form.endDate < today && form.endDate !== existingExpo?.endDate) return 'End date cannot be in the past.';
  if (form.endDate < form.date) return 'End date cannot be before the start date.';
  const allowedStatuses = isEditing ? ['Planning', 'Published', 'Completed'] : ['Planning', 'Published'];
  if (!allowedStatuses.includes(form.status)) {
    return isEditing
      ? 'Choose Planning, Published, or Completed status.'
      : 'Choose Planning or Published status.';
  }

  if (isEditing) return '';

  const prices = [form.ticketPrice, form.standardTicketPrice, form.vipTicketPrice, form.premiumTicketPrice];
  if (prices.some(price => price === '' || !Number.isFinite(Number(price)) || Number(price) < 0)) {
    return 'Enter valid ticket prices in PKR.';
  }
  const capacities = [form.ticketCapacity, form.standardTicketCapacity, form.vipTicketCapacity, form.premiumTicketCapacity];
  if (capacities.some(capacity => !Number.isInteger(Number(capacity)) || Number(capacity) < 1)) {
    return 'Ticket capacity must be a whole number greater than zero.';
  }
  return '';
};

export default function DashboardPage() {
  const { user, logout, updateUser, getExhibitorStatus } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [module, setModule] = useState(getDashboardModule(location.pathname));
  const [toast, setToast] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [workspaceMessage, setWorkspaceMessage] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');
  const [exhibitorStatus, setExhibitorStatus] = useState(null);
  const [exhibitorStatusLoading, setExhibitorStatusLoading] = useState(false);
  const [exhibitorStatusError, setExhibitorStatusError] = useState('');
  const [exhibitorStatusAttempt, setExhibitorStatusAttempt] = useState(0);

  useEffect(() => {
    notificationApi.list().then(response => setNotifications(current => {
      const currentIds = new Set(current.map(item => item.id));
      return [...current, ...response.data.filter(item => !currentIds.has(item.id))];
    })).catch(() => setNotifications([]));
  }, []);

  useEffect(() => {
    if (user.role !== 'attendee') return undefined;
    let active = true;
    setExhibitorStatusLoading(true);
    setExhibitorStatusError('');
    getExhibitorStatus()
      .then(status => {
        if (active) setExhibitorStatus(status);
      })
      .catch(error => {
        if (active) setExhibitorStatusError(error.message || 'Unable to load exhibitor application status.');
      })
      .finally(() => {
        if (active) setExhibitorStatusLoading(false);
      });
    return () => { active = false; };
  }, [getExhibitorStatus, user.role, exhibitorStatusAttempt]);

  useEffect(() => {
    if (!isOrganizer(user.role)) return undefined;
    let active = true;
    analyticsApi.getAdminDashboard()
      .then(response => {
        if (active) setWorkspaceMessage(response.data?.Message || response.data?.message || '');
      })
      .catch(error => {
        if (active) setWorkspaceError(error.message || 'Organizer dashboard could not be loaded.');
      });
    return () => { active = false; };
  }, [user.role]);

  useEffect(() => {
    setModule(getDashboardModule(location.pathname));
  }, [location.pathname]);

  const selectModule = key => {
    setModule(key);
    navigate(`/${user.role}/${key}`);
    setSidebarOpen(false);
  };
  const unread = notifications.filter(item => item.unread).length;
  const config = roleConfig[user.role];

  const notify = message => {
    setToast(message);
    setTimeout(() => setToast(''), 3000);
  };

  const retryExhibitorStatus = () => {
    setExhibitorStatusError('');
    setExhibitorStatusLoading(true);
    setExhibitorStatusAttempt(attempt => attempt + 1);
  };

  return (
    <div className={`dashboard-shell role-${user.role}`}>
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className={`dashboard-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <button className="brand brand-button" onClick={() => selectModule('overview')}><span className="brand-mark"><FiGrid /></span><span>EventSphere</span></button>
        <div className="role-label">{config.title} workspace</div>
        <nav>
          {config.nav.map(([label, key, Icon]) => <button key={key} className={module === key ? 'active' : ''} onClick={() => selectModule(key)}><Icon /><span>{label}</span>{key === 'notifications' && unread > 0 && <b className="nav-badge">{unread}</b>}</button>)}
        </nav>
        <button className="sidebar-profile" aria-label={`Open ${user.name || 'account'}'s profile`} onClick={() => selectModule('profile')}><span className="profile-avatar">{(user.name?.slice(0, 2) || 'ES').toUpperCase()}</span><span><b>{user.name}</b><small>{user.email}</small></span><FiChevronDown /></button>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-header">
          <button className="mobile-toggle" aria-label="Open menu" onClick={() => setSidebarOpen(true)}><FiMenu /></button>
          <div className="header-actions">
            <ThemeToggle />
            {user.role === 'attendee' && <button className="header-exhibitor-cta" onClick={() => setUpgradeOpen(true)}><FiBriefcase /><span>Become an exhibitor</span></button>}
            <button className="icon-button" aria-label="Notifications" onClick={() => setNotificationsOpen(!notificationsOpen)}><FiBell />{unread > 0 && <span />}</button>
            {notificationsOpen && <NotificationPopover notifications={notifications} close={() => setNotificationsOpen(false)} markRead={async id => { await notificationApi.patch(id, { unread: false }); setNotifications(items => items.map(item => item.id === id ? { ...item, unread: false } : item)); }} />}
            <button className="logout-button" onClick={() => { logout(); navigate('/', { replace: true }); }}><FiLogOut /><span>Log out</span></button>
          </div>
        </header>
        {user.role === 'attendee' && (
          <section
            className={`attendee-exhibitor-status${exhibitorStatusError ? ' has-error' : ''}`}
            aria-label="Exhibitor application status"
          >
            <div>
              <strong>Exhibitor application status</strong>
              <span role={exhibitorStatusError ? 'alert' : 'status'}>
                {exhibitorStatusLoading
                  ? 'Checking status…'
                  : exhibitorStatusError || exhibitorStatusLabels[exhibitorStatus]}
              </span>
            </div>
            {exhibitorStatusError && (
              <button type="button" className="btn btn-outline-dark" onClick={retryExhibitorStatus}>Retry</button>
            )}
          </section>
        )}
        {workspaceError && <p className="events-status events-error" role="alert">{workspaceError}</p>}
        {workspaceMessage && <p className="events-status" role="status">{workspaceMessage}</p>}
        <main className="dashboard-content">
          {module === 'overview' && <Overview role={user.role} user={user} />}
          {module === 'expos' && <Expos role={user.role} notify={notify} />}
          {module === 'expo-applications' && isOrganizer(user.role) && <ExpoApplicationManagement notify={notify} />}
          {module === 'attendees' && isOrganizer(user.role) && <Attendees notify={notify} />}
          {module === 'floors' && isOrganizer(user.role) && <FloorManagement notify={notify} />}
          {module === 'booths' && <BoothManagement role={user.role} notify={notify} />}
          {module === 'allocated-booths' && isOrganizer(user.role) && <AllocatedBooths notify={notify} />}
          {module === 'payments' && user.role === 'exhibitor' && <ExhibitorPaymentHistory />}
          {module === 'exhibitors' && isOrganizer(user.role) && <ExhibitorManagement notify={notify} />}
          {module === 'schedule' && <Schedule role={user.role} notify={notify} />}
          {module === 'analytics' && (isOrganizer(user.role) ? <OrganizerAnalytics /> : <Analytics />)}
          {module === 'inbox' && isOrganizer(user.role) && <OrganizerInbox />}
          {module === 'support-requests' && isOrganizer(user.role) && <SupportRequestManagement notify={notify} />}
          {module === 'communications' && <Communication role={user.role} notify={notify} notifications={notifications} setNotifications={setNotifications} />}
          {module === 'profile' && <Profile user={user} updateUser={updateUser} notify={notify} />}
          {module === 'feedback' && <Feedback notify={notify} />}
          {module === 'notifications' && <NotificationsPage notifications={notifications} setNotifications={setNotifications} />}
          {module === 'discover' && <Discover notify={notify} />}
          {module === 'directory' && <ExhibitorDirectory notify={notify} />}
          {module === 'bookmarks' && <Bookmarks notify={notify} />}
        </main>
      </div>
      {upgradeOpen && (
        <BecomeExhibitorDialog
          onClose={() => setUpgradeOpen(false)}
          onStatusChange={setExhibitorStatus}
        />
      )}
      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}

function PageHeading({ eyebrow, title, action }) {
  return <div className="page-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1></div>{action}</div>;
}

function LoadingRows() {
  return <div className="loading-grid">{[1,2,3,4].map(i => <div className="skeleton" key={i} />)}</div>;
}

function NotificationPopover({ notifications, close, markRead }) {
  return <div className="notification-popover"><div className="popover-head"><b>Notifications</b><button onClick={close}>×</button></div>{notifications.slice(0,5).map(item => <button className={item.unread ? 'unread' : ''} key={item.id} onClick={() => markRead(item.id)}><span className="notification-icon"><FiBell /></span><span><b>{item.title}</b><small>{item.message}</small><em>{item.time}</em></span></button>)}</div>;
}

function Overview({ role, user }) {
  const { theme } = useTheme();
  const [analytics, setAnalytics] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    setError('');
    const request = isOrganizer(role)
      ? analyticsApi.getDashboardSummary().then(response => {
        const summaryData = response.data?.data || response.data;
        setSummary(summaryData.summary || summaryData);
      })
      : analyticsApi.getDashboard().then(response => setAnalytics(response.data));
    request
      .catch(requestError => setError(requestError.message || 'Unable to load dashboard data.'))
      .finally(() => setLoading(false));
  }, [role]);
  if (loading) return <LoadingRows />;
  if (error) return <p className="events-status events-error" role="alert">{error}</p>;
  const organizerMetrics = isOrganizer(role) ? getOrganizerSummaryMetrics(summary) : null;
  const cards = isOrganizer(role)
    ? [['Total events', formatCount(organizerMetrics.totalEvents), 'Across your portfolio', FiCalendar], ['Active exhibitors', formatCount(organizerMetrics.activeExhibitors), 'Partner organizations', FiUsers], ['Total booths', formatCount(organizerMetrics.booths.total), `${formatCount(organizerMetrics.booths.assigned)} assigned · ${formatCount(organizerMetrics.booths.available)} available`, FiMap], ['Pending applications', formatCount(organizerMetrics.pendingApplications), 'Needs review', FiInbox]]
    : role === 'exhibitor'
      ? [['Registered Expos', 3, '1 upcoming', FiCalendar], ['Application Status', 'Approved', 'All details complete', FiCheck], ['Assigned Booths', 1, 'A02 · Tech Expo', FiMap], ['New Messages', 4, 'Latest 12 min ago', FiMessageCircle]]
      : [['Registered Events', 4, '1 upcoming', FiCalendar], ['Upcoming Sessions', 8, 'Next at 9:30', FiActivity], ['Bookmarked Sessions', 3, 'Saved this week', FiBookmark], ['Notifications', 2, 'Unread updates', FiBell]];
  const firstName = user.name?.trim().split(/\s+/)[0] || 'there';
  const chartColors = theme === 'dark'
    ? { registration: '#bda7ff', attendance: '#64d8c4', grid: '#30394f', axis: '#a7aec1', surface: '#151e32' }
    : { registration: '#65518f', attendance: '#27847d', grid: '#e5e7ee', axis: '#737d90', surface: '#ffffff' };
  const heading = role === 'exhibitor'
    ? `Welcome, ${user.company || user.name || 'Exhibitor'}`
    : `Welcome back, ${firstName}`;
  const expoPerformance = analytics?.expoPerformance || [];
  return <>
    <PageHeading eyebrow={`${isOrganizer(role) ? 'Organizer' : role === 'exhibitor' ? 'Exhibitor' : 'Attendee'} workspace`} title={heading} />
    <div className="stat-grid">{cards.map(([title,value,note,Icon]) => <article className="stat-card" key={title}><div className="stat-icon"><Icon /></div><div><small>{title}</small><strong>{value}</strong><span>{note}</span></div></article>)}</div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><span>{isOrganizer(role) ? 'Events' : 'Performance'}</span><h3>{isOrganizer(role) ? 'Expos by status' : 'Expo engagement'}</h3></div>{!isOrganizer(role) && <select aria-label="Chart period"><option>Last 6 months</option><option>This year</option></select>}</div>
        {isOrganizer(role)
          ? <ResponsiveContainer width="100%" height={260}><BarChart data={organizerMetrics.expoStatusData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: chartColors.axis, fontSize: 12 }} tickLine={false} axisLine={{ stroke: chartColors.grid }} tickMargin={10} />
            <YAxis tick={{ fill: chartColors.axis, fontSize: 12 }} tickLine={false} axisLine={false} tickMargin={8} width={44} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="events" name="Events" fill={chartColors.registration} radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer>
          : <ResponsiveContainer width="100%" height={260}><AreaChart data={expoPerformance} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="registrationFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={chartColors.registration} stopOpacity={0.25} /><stop offset="100%" stopColor={chartColors.registration} stopOpacity={0.01} /></linearGradient>
            <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={chartColors.attendance} stopOpacity={0.16} /><stop offset="100%" stopColor={chartColors.attendance} stopOpacity={0.01} /></linearGradient>
          </defs>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: chartColors.axis, fontSize: 12 }} tickLine={false} axisLine={{ stroke: chartColors.grid }} tickMargin={10} />
          <YAxis tick={{ fill: chartColors.axis, fontSize: 12 }} tickLine={false} axisLine={false} tickMargin={8} width={44} tickFormatter={value => Number(value).toLocaleString()} />
          <Tooltip content={<EngagementTooltip />} cursor={{ stroke: chartColors.grid, strokeDasharray: '4 4' }} />
          <Legend verticalAlign="top" align="right" height={34} iconType="circle" wrapperStyle={{ fontSize: 12, color: chartColors.axis }} />
          <Area type="monotone" dataKey="registration" name="Registrations" stroke={chartColors.registration} strokeWidth={2.5} fill="url(#registrationFill)" dot={{ r: 3, fill: chartColors.surface, stroke: chartColors.registration, strokeWidth: 2 }} activeDot={{ r: 5, fill: chartColors.registration, stroke: chartColors.surface, strokeWidth: 2 }} />
          <Area type="monotone" dataKey="attendance" name="Attendance" stroke={chartColors.attendance} strokeWidth={2.5} fill="url(#attendanceFill)" dot={{ r: 3, fill: chartColors.surface, stroke: chartColors.attendance, strokeWidth: 2 }} activeDot={{ r: 5, fill: chartColors.attendance, stroke: chartColors.surface, strokeWidth: 2 }} />
        </AreaChart></ResponsiveContainer>}
      </section>
      <section className="panel activity-panel"><div className="panel-head"><div><span>{isOrganizer(role) ? 'Schedule' : 'Activity'}</span><h3>{isOrganizer(role) ? 'At a glance' : 'Recent updates'}</h3></div></div><div className="activity-list">{isOrganizer(role)
        ? [
          [`${formatCount(organizerMetrics.upcomingSessions)} upcoming sessions`, 'Across your scheduled events'],
          [`${formatCount(organizerMetrics.booths.assigned)} booths assigned`, `${formatCount(organizerMetrics.booths.available)} available`]
        ].map(([title, meta]) => <div key={title}><span><FiActivity /></span><div><b>{title}</b><small>{meta}</small></div></div>)
        : [
        ['Booth A02 was reserved', 'Nova Exhibitions · 12 min'],
        ['New exhibitor application', 'GreenTech Co. · 34 min'],
        ['Schedule was updated', 'AI in Live Experiences · 1 hr'],
        ['New attendee registration', 'Tech Expo 2026 · 2 hrs']
      ].map(([title,meta]) => <div key={title}><span><FiActivity /></span><div><b>{title}</b><small>{meta}</small></div></div>)}</div></section>
    </div>
  </>;
}

function EngagementTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <strong className="chart-tooltip-title">{label}</strong>
      {payload.map(({ name, value, color }) => (
        <div className="chart-tooltip-row" key={name}>
          <span><i style={{ backgroundColor: color }} />{name}</span>
          <b>{Number(value).toLocaleString()}</b>
        </div>
      ))}
    </div>
  );
}

function Expos({ role, notify }) {
  const [items,setItems]=useState([]); const [loading,setLoading]=useState(true);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('All statuses');
  const [editing,setEditing]=useState(null); const [remove,setRemove]=useState(null);
  const [saving,setSaving]=useState(false);
  const empty={title:'',date:'',endDate:'',startTime:'',location:'',theme:'',status:'Planning',description:'',ticketPrice:1000,ticketCapacity:5000,standardTicketPrice:2000,standardTicketCapacity:2500,vipTicketPrice:5000,vipTicketCapacity:500,premiumTicketPrice:8000,premiumTicketCapacity:250};
  const [form,setForm]=useState(empty);
  const today = toDateInputValue(new Date());
  const endDateMin = form.date && form.date > today ? form.date : today;
  const load=useCallback(()=>{
    setLoading(true);
    const request = isOrganizer(role)
      ? status === 'Published'
        ? expoApi.listPublishedManaged()
        : status === 'Planning'
          ? expoApi.listDraft()
          : expoApi.listManaged()
      : Promise.all([expoApi.list(), boothApi.list(), exhibitorApi.getMyApplication?.()])
          .then(([expoResponse, boothResponse, applicationResponse]) => {
            const company = applicationResponse?.data?.company || '';
            const assignedExpoIds = new Set(
              boothResponse.data
                .filter(booth => booth.exhibitor && (!company || booth.exhibitor.toLowerCase() === company.toLowerCase()))
                .map(booth => booth.expoId)
                .filter(Boolean)
            );
            return {
              data: expoResponse.data.filter(expo => assignedExpoIds.has(expo.id))
            };
          });
    return request
      .then(response=>setItems(response.data))
      .catch(error=>notify(error?.message||'Expos could not be loaded.'))
      .finally(()=>setLoading(false));
  // notify changes on every render; adding it would reload in a loop
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, status]);
  useEffect(()=>{load()},[load]);
  const open=async (item=null)=>{
    if (!item) {
      setEditing(false);
      setForm(empty);
      return;
    }
    let selected = item;
    try {
      if (isOrganizer(role)) {
        try {
          const response = await expoApi.getManaged(item.id);
          selected = response.data?.data || response.data;
        } catch (error) {
          if (error?.status !== 404 || error?.message !== 'Route not found') throw error;
        }
      } else {
        const response = await expoApi.get(item.id);
        selected = response.data?.data || response.data;
      }
    } catch (error) {
      notify(error?.message || 'Expo details could not be loaded.');
      return;
    }
    setEditing(selected);
    const tickets=Array.isArray(selected.ticketTypes) ? getTicketTypes(selected) : [];
    const selectedStatus = String(selected.status || '').toLowerCase();
    setForm({
      ...empty,
      ...selected,
      status: isPublishedStatus(selected.status)
        ? 'Published'
        : selectedStatus === 'completed' ? 'Completed' : 'Planning',
      ticketPrice:selected.ticketPrice ?? tickets.find(ticket=>ticket.id==='general-admission')?.price ?? empty.ticketPrice,
      ticketCapacity:selected.ticketCapacity ?? tickets.find(ticket=>ticket.id==='general-admission')?.capacity ?? empty.ticketCapacity,
      standardTicketPrice:selected.standardTicketPrice ?? tickets.find(ticket=>ticket.id==='standard')?.price ?? empty.standardTicketPrice,
      standardTicketCapacity:selected.standardTicketCapacity ?? tickets.find(ticket=>ticket.id==='standard')?.capacity ?? empty.standardTicketCapacity,
      vipTicketPrice:selected.vipTicketPrice ?? tickets.find(ticket=>ticket.id==='vip')?.price ?? empty.vipTicketPrice,
      vipTicketCapacity:selected.vipTicketCapacity ?? tickets.find(ticket=>ticket.id==='vip')?.capacity ?? empty.vipTicketCapacity,
      premiumTicketPrice:selected.premiumTicketPrice ?? tickets.find(ticket=>ticket.id==='premium')?.price ?? empty.premiumTicketPrice,
      premiumTicketCapacity:selected.premiumTicketCapacity ?? tickets.find(ticket=>ticket.id==='premium')?.capacity ?? empty.premiumTicketCapacity
    });
  };
  const save=async event=>{
    event.preventDefault();
    if (saving) return;
    const validationError = validateExpoForm(form, today, editing || null);
    if (validationError) {
      notify(validationError);
      return;
    }
    setSaving(true);
    const ticketSettings={
      ticketPrice:Number(form.ticketPrice),
      ticketCapacity:Number(form.ticketCapacity),
      standardTicketPrice:Number(form.standardTicketPrice),
      standardTicketCapacity:Number(form.standardTicketCapacity),
      vipTicketPrice:Number(form.vipTicketPrice),
      vipTicketCapacity:Number(form.vipTicketCapacity),
      premiumTicketPrice:Number(form.premiumTicketPrice),
      premiumTicketCapacity:Number(form.premiumTicketCapacity),
      ticketTypes:[
        {id:'general-admission',name:'General',price:Number(form.ticketPrice),capacity:Number(form.ticketCapacity),available:true},
        {id:'standard',name:'Standard',price:Number(form.standardTicketPrice),capacity:Number(form.standardTicketCapacity),available:true},
        {id:'vip',name:'VIP',price:Number(form.vipTicketPrice),capacity:Number(form.vipTicketCapacity),available:true},
        {id:'premium',name:'Premium',price:Number(form.premiumTicketPrice),capacity:Number(form.premiumTicketCapacity),available:true}
      ],
      currency:'PKR'
    };
    try {
      if(editing) {
        const expoUpdates = {...form,...ticketSettings,attendees:editing.attendees||0,exhibitors:editing.exhibitors||0};
        if (isOrganizer(role)) {
          const shouldPublish = form.status === 'Published' && !isPublishedStatus(editing.status);
          await expoApi.updateManaged(editing.id, {
            ...form,
            ...ticketSettings,
            attendees:editing.attendees||0,
            exhibitors:editing.exhibitors||0,
            ...(shouldPublish && { status: 'Planning' })
          });
          if (shouldPublish) await expoApi.publishManaged(editing.id);
        } else await expoApi.update(editing.id, expoUpdates);
      }
      else if (isOrganizer(role)) {
        const created = await expoApi.createManaged({...form,...ticketSettings,attendees:0,exhibitors:0});
        if (form.status === 'Published') await expoApi.publishManaged(created.data.id);
      } else await expoApi.create({...form,...ticketSettings,attendees:0,exhibitors:0});
      setEditing(null);await load();notify(editing?'Expo updated successfully':'Expo created successfully');
    } catch (error) {
      notify(error?.message || 'Expo could not be saved.');
    } finally {
      setSaving(false);
    }
  };
  const removeItem=async()=>{
    try {
      const response = isOrganizer(role)
        ? await expoApi.archiveManaged(remove.id)
        : await expoApi.remove(remove.id);
      const result = response.data?.data || response.data;
      setRemove(null);
      await load();
      notify(result?.archived ? 'Expo archived and cancelled successfully' : 'Expo deleted successfully');
    } catch (error) {
      setRemove(null);
      notify(error?.message || 'Expo could not be cancelled.');
    }
  };
  const filtered=items.filter(item=>(status==='All statuses'||item.status===status)&&`${item.title} ${item.theme} ${item.location}`.toLowerCase().includes(query.toLowerCase()));
  return <>
    <PageHeading eyebrow="Event portfolio" title={role==='exhibitor'?'My expos':'Event management'} action={isOrganizer(role)&&<button className="btn btn-dark" onClick={()=>open()}><FiPlus /> Create event</button>} />
    {loading?<LoadingRows/>:<div className="table-panel panel"><div className="table-toolbar"><div className="table-search"><FiSearch/><input aria-label="Search events" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search events" /></div><select aria-label="Filter events by status" value={status} onChange={event=>setStatus(event.target.value)}><option>All statuses</option><option>Published</option><option>Planning</option><option>Completed</option></select></div>
      <div className="table-responsive"><table><thead><tr><th>Event</th><th>Date</th><th>Location</th><th>Status</th><th>Exhibitors</th>{isOrganizer(role)&&<th>Actions</th>}</tr></thead><tbody>{filtered.map(item=><tr key={item.id}><td><b>{item.title}</b><small>{item.theme}</small></td><td>{item.date}</td><td>{item.location}</td><td><span className={`status ${item.status.toLowerCase()}`}>{item.status}</span></td><td>{item.exhibitors}</td>{isOrganizer(role)&&<td><div className="row-actions">{item.status?.toLowerCase() !== 'published' && <button aria-label={`Publish ${item.title}`} onClick={async()=>{try{await expoApi.publishManaged(item.id);await load();notify('Expo published successfully');}catch(error){notify(error?.message||'Expo could not be published.')}}}><FiCheck/></button>}<button aria-label={`Edit ${item.title}`} onClick={()=>open(item)}><FiEdit2/></button><button aria-label={`Delete ${item.title}`} onClick={()=>setRemove(item)}><FiTrash2/></button></div></td>}</tr>)}</tbody></table>{filtered.length===0&&<div className="empty-table">No events match your filters.</div>}</div></div>}
    {editing!==null&&<div className="dialog-backdrop" onMouseDown={e=>!saving&&e.target===e.currentTarget&&setEditing(null)}>
      <form className="form-dialog" noValidate onMouseDown={e=>e.stopPropagation()} onSubmit={save}>
        <div className="dialog-title"><h3>{editing?'Edit expo':'Create expo'}</h3><button type="button" disabled={saving} onClick={()=>setEditing(null)}>×</button></div>
        <div className="form-grid">
          <label>Event title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label>
          <label>Theme<input required value={form.theme} onChange={e=>setForm({...form,theme:e.target.value})}/></label>
          <label>Start date<input type="date" required min={today} value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label>
          <label>End date<input type="date" required min={endDateMin||undefined} value={form.endDate} onChange={e=>setForm({...form,endDate:e.target.value})}/></label>
          <label>Start time<input type="time" value={form.startTime||''} onChange={e=>setForm({...form,startTime:e.target.value})}/></label>
          <label>Location<input required value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></label>
          <label>Status<select required value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="Planning">Planning</option><option value="Published">Published</option>{editing&&<option value="Completed">Completed</option>}</select></label>
          <label>General admission price (PKR)<input type="number" min="0" step="0.01" required={!editing} value={form.ticketPrice} onChange={e=>setForm({...form,ticketPrice:e.target.value})}/></label>
          <label>General admission capacity<input type="number" min="1" step="1" required={!editing} value={form.ticketCapacity} onChange={e=>setForm({...form,ticketCapacity:e.target.value})}/></label>
          <label>Standard price (PKR)<input type="number" min="0" step="0.01" required={!editing} value={form.standardTicketPrice} onChange={e=>setForm({...form,standardTicketPrice:e.target.value})}/></label>
          <label>Standard capacity<input type="number" min="1" step="1" required={!editing} value={form.standardTicketCapacity} onChange={e=>setForm({...form,standardTicketCapacity:e.target.value})}/></label>
          <label>VIP price (PKR)<input type="number" min="0" step="0.01" required={!editing} value={form.vipTicketPrice} onChange={e=>setForm({...form,vipTicketPrice:e.target.value})}/></label>
          <label>VIP capacity<input type="number" min="1" step="1" required={!editing} value={form.vipTicketCapacity} onChange={e=>setForm({...form,vipTicketCapacity:e.target.value})}/></label>
          <label>Premium price (PKR)<input type="number" min="0" step="0.01" required={!editing} value={form.premiumTicketPrice} onChange={e=>setForm({...form,premiumTicketPrice:e.target.value})}/></label>
          <label>Premium capacity<input type="number" min="1" step="1" required={!editing} value={form.premiumTicketCapacity} onChange={e=>setForm({...form,premiumTicketCapacity:e.target.value})}/></label>
          <label className="full">Description<textarea required value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        </div>
        <div className="dialog-actions"><button type="button" className="btn btn-light" disabled={saving} onClick={()=>setEditing(null)}>Cancel</button><button className="btn btn-dark" disabled={saving}>{saving?'Saving…':'Save expo'}</button></div>
      </form>
    </div>}
    <ConfirmDialog open={!!remove} title={isOrganizer(role) ? 'Cancel expo' : 'Delete expo'} message={isOrganizer(role) ? `Cancel "${remove?.title}"? Expos with registrations or applications will be archived instead of permanently deleted.` : `Delete "${remove?.title}"? This action cannot be undone.`} onCancel={()=>setRemove(null)} onConfirm={removeItem}/>
  </>;
}

function Attendees({ notify }) {
  const [section, setSection] = useState('registrations');
  return (
    <>
      <PageHeading eyebrow="Guest operations" title="Attendee management" />
      <div className="attendee-management-tabs" role="tablist" aria-label="Attendee management sections">
        <button
          type="button"
          role="tab"
          aria-selected={section === 'registrations'}
          className={section === 'registrations' ? 'active' : ''}
          onClick={() => setSection('registrations')}
        >
          Ticket registrations
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'accounts'}
          className={section === 'accounts' ? 'active' : ''}
          onClick={() => setSection('accounts')}
        >
          Attendee accounts
        </button>
      </div>
      {section === 'accounts'
        ? <AttendeeAccountManagement notify={notify} />
        : <AttendeeRegistrations notify={notify} />}
    </>
  );
}

function AttendeeRegistrations({notify}) {
  const [items,setItems]=useState([]);
  const [bookings,setBookings]=useState([]);
  const [events,setEvents]=useState([]);
  const [loading,setLoading]=useState(true);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('All statuses');
  const [error,setError]=useState('');
  const load=()=>{
    setLoading(true);
    setError('');
    Promise.all([attendeeApi.list(),bookingApi.getOrganizerBookings(),expoApi.list()])
      .then(([attendeeResponse,bookingResponse,eventResponse])=>{
        setItems(attendeeResponse.data);
        setBookings(bookingResponse.data);
        setEvents(eventResponse.data);
      })
      .catch(loadError=>setError(loadError?.message||'Attendee ticket sales could not be loaded.'))
      .finally(()=>setLoading(false));
  };
  useEffect(()=>{load()},[]);
  const updateStatus=async(item,nextStatus)=>{
    if(item.verificationToken){
      const response=await bookingApi.checkInTicket(item.verificationToken);
      setBookings(all=>all.map(booking=>booking.id===item.bookingId?{
        ...booking,
        tickets:booking.tickets.map(ticket=>ticket.ticketId===item.ticketId
          ?{...ticket,checkedInAt:response.data.checkedInAt}
          :ticket)
      }:booking));
    }else{
      await attendeeApi.patch(item.id,{status:nextStatus});
      setItems(all=>all.map(attendee=>attendee.id===item.id?{...attendee,status:nextStatus}:attendee));
    }
    notify(nextStatus==='Checked in'?`${item.name} checked in`:`${item.name}'s registration cancelled`);
  };
  const bookingRows=bookings.flatMap(booking=>{
    if(booking.tickets?.length){
      return booking.tickets.map((ticket,index)=>({
        id:`${booking.id}:${ticket.ticketId}`,
        bookingId:booking.id,
        name:booking.fullName,
        email:booking.email,
        event:booking.eventTitle,
        ticketType:booking.ticketType,
        quantity:`${index+1} of ${booking.quantity}`,
        ticketId:ticket.ticketId,
        verificationToken:ticket.verificationToken,
        paymentStatus:booking.paymentStatus,
        registeredAt:booking.bookedAt?.slice(0,10)||'',
        status:ticket.checkedInAt?'Checked in':'Registered'
      }));
    }
    return [{
      id:booking.id,
      name:booking.fullName,
      email:booking.email,
      event:booking.eventTitle,
      ticketType:booking.ticketType,
      quantity:booking.quantity,
      paymentStatus:booking.paymentStatus||'Not recorded',
      registeredAt:booking.bookedAt?.slice(0,10)||'',
      status:booking.status==='Pending Payment'?'Pending payment':booking.status==='Confirmed'?'Unverified legacy booking':booking.status||'Unknown'
    }];
  });
  const registrations=[...items,...bookingRows];
  const filtered=registrations.filter(item=>(status==='All statuses'||item.status===status)&&`${item.name} ${item.email} ${item.event}`.toLowerCase().includes(query.toLowerCase()));
  const ticketSales=events.filter(event=>event.status?.toLowerCase()==='published').map(event=>{
    const sold=bookings.filter(booking=>booking.eventId===event.id&&booking.status==='Confirmed'&&booking.paymentStatus!=='Pending'&&booking.tickets?.length)
      .reduce((total,booking)=>total+Number(booking.quantity||0),0);
    const capacity=getTicketTypes(event).reduce((total,ticket)=>total+Number(ticket.capacity||0),0);
    return {event,sold,capacity,available:Math.max(0,capacity-sold)};
  });
  return <>
    <PageHeading eyebrow="Guest operations" title="Ticket sales & check-in" />
    <div className="attendee-summary" aria-label="Attendee registration summary">
      <span><b>{registrations.length}</b> visible registrations</span>
      <span><b>{registrations.filter(item=>item.status==='Checked in').length}</b> checked in</span>
      <span><b>{registrations.filter(item=>item.status==='Registered').length}</b> awaiting check-in</span>
    </div>
    <section className="organizer-ticket-capacity" aria-label="Event ticket capacity">
      {ticketSales.map(({event,sold,capacity,available})=><article className="panel" key={event.id}>
        <div><strong>{event.title}</strong><small>{sold} sold · {available} remaining</small></div>
        <progress value={Math.min(sold,capacity)} max={capacity||1} aria-label={`${event.title} ticket capacity`} />
        <span>{capacity} capacity</span>
      </article>)}
    </section>
    {error&&<p className="events-status events-error" role="alert">{error}<button className="btn btn-outline-dark" type="button" onClick={load}>Retry</button></p>}
    {loading?<LoadingRows/>:<div className="table-panel panel"><div className="table-toolbar"><div className="table-search"><FiSearch/><input aria-label="Search attendees" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search name, email or event" /></div><select aria-label="Filter attendees by status" value={status} onChange={event=>setStatus(event.target.value)}><option>All statuses</option><option>Registered</option><option>Checked in</option><option>Cancelled</option><option>Pending payment</option></select></div>
      <div className="table-responsive"><table><thead><tr><th>Attendee</th><th>Event</th><th>Ticket / Qty</th><th>Payment</th><th>Registered</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filtered.map(item=><tr key={item.id}><td><b>{item.name}</b><small>{item.email}</small></td><td>{item.event}</td><td>{item.ticketType}<small>{item.quantity ? `${item.quantity} ticket${Number(item.quantity)===1?'':'s'}` : item.ticketId}</small></td><td>{item.paymentStatus||'—'}</td><td>{item.registeredAt}</td><td><span className={`status ${item.status.toLowerCase().replace(/\s+/g,'-')}`}>{item.status}</span></td><td><div className="row-actions">{item.status==='Registered'&&<button aria-label={`Check in ${item.name}`} onClick={()=>updateStatus(item,'Checked in')}><FiCheck/></button>}{!item.verificationToken&&item.status!=='Cancelled'&&<button aria-label={`Cancel ${item.name}`} onClick={()=>updateStatus(item,'Cancelled')}><FiX/></button>}</div></td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-table">No attendees match your filters.</div>}</div></div>}
  </>;
}

function Schedule({role,notify}) {
  if (role === 'attendee') return <AttendeeSchedule notify={notify} />;
  return <ManagedSchedule role={role} notify={notify} />;
}

function AttendeeSchedule({ notify }) {
  const [expos, setExpos] = useState([]);
  const [selectedExpoId, setSelectedExpoId] = useState('');
  const [items, setItems] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [exposLoading, setExposLoading] = useState(true);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [expoError, setExpoError] = useState('');
  const [sessionsError, setSessionsError] = useState('');

  useEffect(() => {
    let active = true;
    expoApi.list()
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('The attendee expos response did not contain an expo list.');
        if (active) {
          setExpos(response.data);
          setSelectedExpoId(current => current || response.data[0]?.id || '');
        }
      })
      .catch(error => {
        if (active) setExpoError(error.message || 'Expos could not be loaded.');
      })
      .finally(() => {
        if (active) setExposLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setSessionsError('');
    if (!selectedExpoId) {
      setItems([]);
      setSessionsLoading(false);
      return () => { active = false; };
    }

    setItems([]);
    setSessionsLoading(true);
    scheduleApi.listAttendeeExpoSessions(selectedExpoId)
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('The attendee expo sessions response did not contain a session list.');
        if (active) setItems(response.data);
      })
      .catch(error => {
        if (active) setSessionsError(error.message || 'The expo schedule could not be loaded.');
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => { active = false; };
  }, [selectedExpoId]);

  const selectedExpo = expos.find(expo => expo.id === selectedExpoId);
  const dates = [...new Set(items.map(item => item.date).filter(Boolean))];
  const activeDate = selectedDate && dates.includes(selectedDate) ? selectedDate : dates[0] || '';
  const visibleItems = items.filter(item => !activeDate || item.date === activeDate);
  const toggleBookmark = item => {
    let bookmarks = [];
    try {
      bookmarks = JSON.parse(localStorage.getItem('eventsphere_session_bookmarks') || '[]');
    } catch {
      bookmarks = [];
    }
    const exists = bookmarks.some(bookmark => bookmark.id === item.id);
    const next = exists ? bookmarks.filter(bookmark => bookmark.id !== item.id) : [...bookmarks, item];
    localStorage.setItem('eventsphere_session_bookmarks', JSON.stringify(next));
    notify(exists ? 'Session bookmark removed' : 'Session bookmarked');
  };

  return (
    <>
      <PageHeading eyebrow="Agenda" title="Event schedule" />
      {expoError && <p role="alert">{expoError}</p>}
      {!expoError && (
        <div className="schedule-toolbar panel">
          <label>
            Expo
            <select
              aria-label="Select expo"
              value={selectedExpoId}
              onChange={event => { setSelectedExpoId(event.target.value); setSelectedDate(''); }}
              disabled={exposLoading || expos.length === 0}
            >
              {expos.length === 0 && <option value="">No expos available</option>}
              {expos.map(expo => <option key={expo.id} value={expo.id}>{expo.title}</option>)}
            </select>
          </label>
        </div>
      )}
      {exposLoading || sessionsLoading
        ? <p role="status">Loading schedule…</p>
        : sessionsError
          ? <p role="alert">{sessionsError}</p>
          : expos.length === 0
            ? <div className="empty-state panel">No expos are available.</div>
            : selectedExpoId
              ? <div className="schedule-layout">
                <aside className="date-list panel">
                  {dates.map(date => {
                    const dateValue = new Date(`${date}T12:00:00`);
                    return (
                      <button type="button" className={date === activeDate ? 'active' : ''} key={date} onClick={() => setSelectedDate(date)}>
                        <b>{Number.isNaN(dateValue.getTime()) ? date : String(dateValue.getDate()).padStart(2, '0')}</b>
                        <span>{Number.isNaN(dateValue.getTime()) ? '' : dateValue.toLocaleDateString(undefined, { month: 'short' })}<br />Day</span>
                      </button>
                    );
                  })}
                  {dates.length === 0 && <p className="empty-table">No sessions scheduled for {selectedExpo?.title || 'this expo'}.</p>}
                </aside>
                <div className="timeline panel">
                  {visibleItems.map(item => (
                    <article key={item.id}>
                      <time>{item.time}<small>{item.endTime}</small></time>
                      <span className={`timeline-dot ${item.type.toLowerCase()}`} />
                      <div><span className="session-type">{item.type}</span><h3>{item.title}</h3><p>{item.location} · {item.speaker}</p></div>
                      <button className="btn btn-outline-dark" type="button" onClick={() => toggleBookmark(item)}><FiBookmark /> Save</button>
                    </article>
                  ))}
                </div>
              </div>
              : <div className="empty-state panel">Select an expo to view its schedule.</div>}
    </>
  );
}

function ManagedSchedule({role,notify}) {
  const [items,setItems]=useState([]);
  const [expos,setExpos]=useState([]);
  const [selectedExpoId,setSelectedExpoId]=useState('');
  const [selectedDate,setSelectedDate]=useState('');
  const [loading,setLoading]=useState(true); const [editing,setEditing]=useState(null); const [remove,setRemove]=useState(null);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  const empty={title:'',date:'2026-10-18',time:'09:00',endTime:'10:00',location:'Main Stage',speaker:'',type:'Session'};
  const [form,setForm]=useState(empty);
  const load=useCallback(async()=>{
    setLoading(true);
    setError('');
    try {
      const [scheduleResponse,expoResponse]=await Promise.all([scheduleApi.list(),expoApi.list()]);
      const scheduleItems=scheduleResponse.data;
      const expoItems=expoResponse.data;
      if(!Array.isArray(scheduleItems)||!Array.isArray(expoItems))throw new Error('The schedule or expo response was invalid.');
      setItems(scheduleItems);
      setExpos(expoItems);
      const initialExpoId=selectedExpoId || scheduleItems[0]?.expoId || expoItems[0]?.id || '';
      setSelectedExpoId(initialExpoId);
    } catch(loadError) {
      setError(loadError.message||'The schedule could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [selectedExpoId]);
  useEffect(()=>{load()},[load]);
  const selectedExpo=expos.find(expo=>expo.id===selectedExpoId);
  const expoItems=items.filter(item=>item.expoId===selectedExpoId);
  const dates=[...new Set(expoItems.map(item=>item.date).filter(Boolean))];
  const activeDate=selectedDate && dates.includes(selectedDate)?selectedDate:(dates[0]||'');
  const visibleItems=expoItems.filter(item=>!activeDate||item.date===activeDate);
  const toggleBookmark=item=>{
    if(role!=='attendee'){notify('Only attendee accounts can save session bookmarks.');return;}
    let bookmarks=[];
    try { bookmarks=JSON.parse(localStorage.getItem('eventsphere_session_bookmarks')||'[]'); } catch { bookmarks=[]; }
    const exists=bookmarks.some(bookmark=>bookmark.id===item.id);
    const next=exists?bookmarks.filter(bookmark=>bookmark.id!==item.id):[...bookmarks,item];
    localStorage.setItem('eventsphere_session_bookmarks',JSON.stringify(next));
    notify(exists?'Session bookmark removed':'Session bookmarked');
  };
  const open=(item=null)=>{
    if(!selectedExpoId){notify('Select an expo before adding a session.');return;}
    setEditing(item||false);
    setForm(item ? {...item} : {...empty,expoId:selectedExpoId,date:activeDate||selectedExpo?.date||empty.date});
  };
  const save=async e=>{
    e.preventDefault();
    if(!selectedExpoId){notify('Select an expo before saving a session.');return;}
    setSaving(true);
    try {
      if(editing)await scheduleApi.update(editing.id,{...form,expoId:selectedExpoId});
      else await scheduleApi.create({...form,expoId:selectedExpoId});
      setEditing(null);setSelectedDate(form.date);await load();notify(editing?'Session updated':'Session created');
    } catch(saveError) {
      notify(saveError.message||'The session could not be saved.');
    } finally {
      setSaving(false);
    }
  };
  return <>
    <PageHeading eyebrow="Agenda" title="Event schedule" action={isOrganizer(role)&&<button className="btn btn-dark" onClick={()=>open()}><FiPlus/> Add session</button>} />
    {error&&<p className="events-status events-error" role="alert">{error}<button type="button" className="btn btn-light" onClick={load}>Retry</button></p>}
    {loading?<LoadingRows/>:<>
      <div className="schedule-toolbar panel">
        <label>Expo<select aria-label="Select expo" value={selectedExpoId} onChange={event=>{setSelectedExpoId(event.target.value);setSelectedDate('');}}><option value="">Select an expo</option>{expos.map(expo=><option key={expo.id} value={expo.id}>{expo.title}</option>)}</select></label>
      </div>
      {selectedExpoId?<div className="schedule-layout">
        <aside className="date-list panel">
          {dates.map(date=>{
            const dateValue=new Date(`${date}T12:00:00`);
            return <button type="button" className={date===activeDate?'active':''} key={date} onClick={()=>setSelectedDate(date)}>
              <b>{Number.isNaN(dateValue.getTime())?date:String(dateValue.getDate()).padStart(2,'0')}</b>
              <span>{Number.isNaN(dateValue.getTime())?'':dateValue.toLocaleDateString(undefined,{month:'short'})}<br/>Day</span>
            </button>;
          })}
          {dates.length===0&&<p className="empty-table">No sessions scheduled.</p>}
        </aside>
        <div className="timeline panel">{visibleItems.map(item=><article key={item.id}><time>{item.time}<small>{item.endTime}</small></time><span className={`timeline-dot ${item.type.toLowerCase()}`}/><div><span className="session-type">{item.type}</span><h3>{item.title}</h3><p>{item.location} · {item.speaker}</p></div>{role==='attendee'&&<button className="btn btn-outline-dark" onClick={()=>toggleBookmark(item)}><FiBookmark/> Save</button>}{isOrganizer(role)&&<div className="row-actions"><button aria-label={`Edit ${item.title}`} onClick={()=>open(item)}><FiEdit2/></button><button aria-label={`Delete ${item.title}`} onClick={()=>setRemove(item)}><FiTrash2/></button></div>}</article>)}</div>
      </div>:<div className="empty-state panel">Select an expo to view its schedule.</div>}
    </>}
    {editing!==null&&<div className="dialog-backdrop" onMouseDown={e=>!saving&&e.target===e.currentTarget&&setEditing(null)}><form className="form-dialog" onMouseDown={e=>e.stopPropagation()} onSubmit={save}><div className="dialog-title"><h3>{editing?'Edit session':'Create session'}</h3><button type="button" disabled={saving} onClick={()=>setEditing(null)}>×</button></div><div className="form-grid"><label className="full">Session title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/></label><label>Date<input type="date" required value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label>Type<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>Session</option><option>Workshop</option><option>Keynote</option><option>Panel</option></select></label><label>Start time<input type="time" required value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/></label><label>End time<input type="time" required value={form.endTime} onChange={e=>setForm({...form,endTime:e.target.value})}/></label><label>Location<input required value={form.location} onChange={e=>setForm({...form,location:e.target.value})}/></label><label>Speaker<input required value={form.speaker} onChange={e=>setForm({...form,speaker:e.target.value})}/></label></div><div className="dialog-actions"><button type="button" className="btn btn-light" disabled={saving} onClick={()=>setEditing(null)}>Cancel</button><button className="btn btn-dark" disabled={saving}>{saving?'Saving…':'Save session'}</button></div></form></div>}
    <ConfirmDialog open={!!remove} title="Delete session" message={`Delete "${remove?.title}"?`} onCancel={()=>setRemove(null)} onConfirm={async()=>{try{await scheduleApi.remove(remove.id,remove.expoId);setRemove(null);await load();notify('Session deleted')}catch(deleteError){notify(deleteError.message||'The session could not be deleted.')}}}/>
  </>;
}

function Analytics() {
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    analyticsApi.getDashboardSummary()
      .then(response=>{
        const summaryData = response.data?.data || response.data;
        setData(summaryData.summary || summaryData);
      })
      .catch(requestError=>setError(requestError.message || 'Unable to load analytics data.'));
  },[]);
  if(error)return <p className="events-status events-error" role="alert">{error}</p>;
  if(!data)return <LoadingRows />;
  const metrics = getOrganizerSummaryMetrics(data);
  const boothData = [
    { name: 'Assigned', booths: Number(metrics.booths.assigned || 0) },
    { name: 'Available', booths: Number(metrics.booths.available || 0) }
  ];
  return <>
    <PageHeading eyebrow="Reports" title="Analytics & reporting" />
    <div className="stat-grid">
      <article className="stat-card"><div className="stat-icon"><FiCalendar/></div><div><small>Total events</small><strong>{formatCount(metrics.totalEvents)}</strong><span>Across all statuses</span></div></article>
      <article className="stat-card"><div className="stat-icon"><FiUsers/></div><div><small>Active exhibitors</small><strong>{formatCount(metrics.activeExhibitors)}</strong><span>Partner organizations</span></div></article>
      <article className="stat-card"><div className="stat-icon"><FiInbox/></div><div><small>Pending applications</small><strong>{formatCount(metrics.pendingApplications)}</strong><span>Needs review</span></div></article>
      <article className="stat-card"><div className="stat-icon"><FiActivity/></div><div><small>Upcoming sessions</small><strong>{formatCount(metrics.upcomingSessions)}</strong><span>Across scheduled events</span></div></article>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-head"><div><span>Events</span><h3>Expos by status</h3></div></div><ResponsiveContainer width="100%" height={300}><BarChart data={metrics.expoStatusData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="events" name="Events" fill="#51436d" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section>
      <section className="panel chart-panel"><div className="panel-head"><div><span>Booths</span><h3>Availability</h3></div></div><ResponsiveContainer width="100%" height={300}><BarChart data={boothData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="booths" fill="#51436d" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section>
    </div>
  </>;
}

function Communication({role,notify,notifications,setNotifications}) {
  const [title,setTitle]=useState('');
  const [message,setMessage]=useState('');
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState('');
  const canPublish=isOrganizer(role);
  const publish=async event=>{
    event.preventDefault();
    const announcementTitle=title.trim();
    const announcementMessage=message.trim();
    if(!announcementTitle||!announcementMessage)return;
    setSubmitting(true);
    setError('');
    try {
      const response=await notificationApi.create({
        title:announcementTitle,
        message:announcementMessage,
        unread:true,
        type:'Announcement',
        time:'Just now'
      });
      setNotifications(current=>[response.data,...current]);
      setTitle('');
      setMessage('');
      notify('Announcement added to in-app updates');
    } catch (requestError) {
      setError(requestError.message||'The announcement could not be published. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };
  return <>
    <PageHeading eyebrow="Communication" title={canPublish?'Event updates & announcements':'Event updates'} />
    {canPublish&&<form className="panel announcement-form" onSubmit={publish}>
      <div><h2>Share an event update</h2><p>Demo announcements are saved to this browser’s in-app notifications. They do not send email or SMS.</p></div>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <label>Announcement title<input required maxLength={100} value={title} onChange={event=>setTitle(event.target.value)} placeholder="e.g. Venue access update"/></label>
      <label>Message<textarea required maxLength={1000} value={message} onChange={event=>setMessage(event.target.value)} placeholder="Write an update for your event participants..."/></label>
      <div className="announcement-actions"><small>{message.length}/1000 characters</small><button className="btn btn-dark" disabled={submitting||!title.trim()||!message.trim()}>{submitting?'Publishing…':'Publish announcement'}</button></div>
    </form>}
    <section className="panel announcement-list">
      <div className="panel-head"><div><span>Notifications</span><h3>Recent event updates</h3></div></div>
      {notifications.length?notifications.map(item=><article key={item.id}><span className="notification-icon"><FiBell/></span><div><b>{item.title}</b><p>{item.message}</p><small>{item.time}</small></div><span className="announcement-type">{item.type}</span></article>):<div className="empty-table">There are no event updates yet.</div>}
    </section>
  </>;
}

function Profile({user,updateUser,notify}) {
  const { refreshProfile } = useAuth();
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let active = true;
    setProfileLoading(true);
    setProfileError('');
    refreshProfile()
      .catch(error => {
        if (active) setProfileError(error?.message || 'Your profile could not be refreshed.');
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  return <>
    {profileLoading && <p role="status">Refreshing your profile…</p>}
    {profileError && <p role="alert">{profileError} Showing saved account details.</p>}
    {user.role === 'exhibitor'
      ? <ExhibitorProfile user={user} updateUser={updateUser} notify={notify} />
      : <AccountProfile user={user} notify={notify} />}
  </>;
}

function ExhibitorProfile({user,updateUser,notify}) {
  const [form,setForm]=useState({company:user.companyName||user.company||'',contact:user.name||'',email:user.email||'',description:user.description||'',products:user.products||''});
  const [logo,setLogo]=useState(user.logo||'');
  const [logoError,setLogoError]=useState('');
  const [readingLogo,setReadingLogo]=useState(false);
  const [savingProfile,setSavingProfile]=useState(false);
  const [profileError,setProfileError]=useState('');
  const [companyDetailsError,setCompanyDetailsError]=useState('');
  const [changeEmailOpen,setChangeEmailOpen]=useState(false);
  const logoInput=useRef(null);
  const companyDetailsLoaded=useRef(false);
  useEffect(() => {
    if (companyDetailsLoaded.current) {
      setForm(current => ({...current,email:user.email||current.email}));
      return;
    }
    setForm({
      company: user.companyName || user.company || '',
      contact: user.name || '',
      email: user.email || '',
      description: user.description || '',
      products: user.products || ''
    });
    setLogo(user.logo || '');
  }, [user.companyName, user.company, user.name, user.email, user.description, user.products, user.logo]);
  useEffect(() => {
    let active = true;
    exhibitorApi.getCompanyDetails()
      .then(({data}) => {
        const details = data?.CompanyDetails || data?.companyDetails || data?.data || data;
        if (!details || typeof details !== 'object' || Array.isArray(details)) {
          throw new Error('Company details response did not contain a company profile.');
        }
        if (!active) return;
        companyDetailsLoaded.current = true;
        setForm(current => ({
          company: details.companyName || details.CompanyName || details.company || current.company,
          contact: details.contactPerson || details.ContactPerson || details.name || current.contact,
          email: details.email || details.Email || current.email,
          description: details.description || details.Description || current.description,
          products: details.products || details.Products || current.products
        }));
      })
      .catch(error => {
        if (active) setCompanyDetailsError(error?.message || 'Company details could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, []);
  const initials=form.company.trim().slice(0,2).toUpperCase()||'CO';
  const uploadLogo=event=>{
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)){
      setLogoError('Choose a PNG, JPG or WebP image.');
      return;
    }
    if(file.size>2*1024*1024){
      setLogoError('The logo must be 2 MB or smaller.');
      return;
    }
    setLogoError('');
    setReadingLogo(true);
    const reader=new FileReader();
    reader.onload=()=>{
      if(typeof reader.result!=='string'){
        setLogoError('The selected image could not be read. Please choose another file.');
      }else{
        setLogo(reader.result);
        updateUser({logo:reader.result});
        notify('Company logo uploaded and saved');
      }
      setReadingLogo(false);
    };
    reader.onerror=()=>{
      setLogoError('The selected image could not be read. Please choose another file.');
      setReadingLogo(false);
    };
    try{
      reader.readAsDataURL(file);
    }catch(error){
      setLogoError(error.message||'The selected image could not be read. Please choose another file.');
      setReadingLogo(false);
    }
  };
  const save=async e=>{
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try{
      await exhibitorApi.updateCompanyDetails({
        company:form.company.trim(),
        name:form.contact.trim(),
        description:form.description.trim(),
        products:form.products.trim()
      });
      updateUser({
        company:form.company.trim(),
        companyName:form.company.trim(),
        name:form.contact.trim(),
        description:form.description.trim(),
        products:form.products.trim()
      });
      notify('Company profile updated');
    }catch(error){
      setProfileError(error?.message||'Company profile could not be updated.');
    }finally{
      setSavingProfile(false);
    }
  };
  return <>
    <PageHeading eyebrow="Exhibitor account" title="Company profile" />
    <form className="profile-layout" onSubmit={save}>
      <aside className="profile-card panel">
        <div className="profile-logo">{logo?<img src={logo} alt={`Logo for ${form.company}`}/>:initials}</div>
        <h3>{form.company}</h3>
        <p>Technology · Dubai</p>
        <input ref={logoInput} className="logo-file-input" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Company logo image" onChange={uploadLogo}/>
        <button type="button" className="btn btn-outline-dark w-100" disabled={readingLogo} onClick={()=>logoInput.current?.click()}><FiUpload/>{readingLogo?' Uploading…':' Upload logo'}</button>
        {logoError&&<p className="logo-upload-error" role="alert">{logoError}</p>}
      </aside>
      <section className="panel profile-form">
        <h3>Business information</h3>
        <div className="form-grid">
          <label>Company name<input value={form.company} onChange={e=>setForm({...form,company:e.target.value})}/></label>
          <label>Contact person<input value={form.contact} onChange={e=>setForm({...form,contact:e.target.value})}/></label>
          <label>Email address<input type="email" value={form.email || ''} readOnly/></label>
          <div className="full"><button type="button" className="btn btn-outline-dark" onClick={()=>setChangeEmailOpen(true)}>Change Email</button></div>
          <label>Products and services<input value={form.products} onChange={e=>setForm({...form,products:e.target.value})}/></label>
          <label className="full">Company description<textarea value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
        </div>
        {companyDetailsError&&<p role="alert">Company details could not be loaded: {companyDetailsError}</p>}
        {profileError&&<p role="alert">{profileError}</p>}
        <div className="dialog-actions">
          <button className="btn btn-dark" disabled={savingProfile}>{savingProfile?'Saving…':'Save changes'}</button>
        </div>
      </section>
    </form>
    {changeEmailOpen&&<ChangeEmailDialog currentEmail={user.email||''} onClose={()=>setChangeEmailOpen(false)}/>}
    <AccountActions />
  </>;
}

function AccountProfile({user,notify}) {
  const { updateProfile } = useAuth();
  const [form,setForm]=useState({
    name:user.name||'',
    email:user.email||'',
    organization:user.organization||user.company||''
  });
  const [savingProfile,setSavingProfile]=useState(false);
  const [profileError,setProfileError]=useState('');
  const [changeEmailOpen,setChangeEmailOpen]=useState(false);
  useEffect(() => {
    setForm({
      name: user.name || '',
      email: user.email || '',
      organization: user.organization || user.company || ''
    });
  }, [user.name, user.email, user.organization, user.company]);
  const roleTitle=user.role==='organizer'?'Organizer':user.role==='attendee'?'Attendee':'Exhibitor';
  const save=async event=>{
    event.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try{
      await updateProfile({
        name:form.name.trim(),
        organization:form.organization.trim()
      });
      notify('Profile updated');
    }catch(error){
      setProfileError(error?.message||'Your profile could not be updated.');
    }finally{
      setSavingProfile(false);
    }
  };
  return <>
    <PageHeading eyebrow="Account" title="My profile" />
    <div className="profile-layout">
      <aside className="profile-card panel">
        <div className="profile-logo">{(form.name.slice(0,2)||'ES').toUpperCase()}</div>
        <h3>{form.name||'Your name'}</h3>
        <p>{form.email}</p>
        <span className="profile-role">{roleTitle}</span>
        <dl className="profile-details">
          <div><dt>Account type</dt><dd>{roleTitle}</dd></div>
          {form.organization&&<div><dt>Organization</dt><dd>{form.organization}</dd></div>}
        </dl>
      </aside>
      <form className="panel profile-form" onSubmit={save}>
        <h3>Personal information</h3>
        <div className="form-grid">
          <label>Full name<input required value={form.name} onChange={event=>setForm({...form,name:event.target.value})}/></label>
          <label>Email address<input type="email" required value={form.email} readOnly/></label>
          <div className="full"><button type="button" className="btn btn-outline-dark" onClick={()=>setChangeEmailOpen(true)}>Change Email</button></div>
          <label className="full">Organization (optional)<input value={form.organization} onChange={event=>setForm({...form,organization:event.target.value})} placeholder="Your organization"/></label>
        </div>
        {profileError&&<p role="alert">{profileError}</p>}
        <div className="dialog-actions">
          <button className="btn btn-dark" disabled={savingProfile}>{savingProfile?'Saving…':'Save changes'}</button>
        </div>
      </form>
    </div>
    {changeEmailOpen&&<ChangeEmailDialog currentEmail={user.email||''} onClose={()=>setChangeEmailOpen(false)}/>}
    <AccountActions />
  </>;
}

function Feedback({notify}) {
  const [type,setType]=useState('Suggestion');
  const [message,setMessage]=useState('');
  const [history,setHistory]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const organizerView=JSON.parse(localStorage.getItem('eventsphere_user')||'null')?.role==='organizer';
  const load=useCallback(async()=>{
    setLoading(true);
    setError('');
    try{
      const response=await feedbackApi.list();
      if(!Array.isArray(response?.data))throw new Error('The feedback response did not contain a feedback list.');
      setHistory(response.data);
    }catch(loadError){
      setError(loadError.message||'Feedback could not be loaded.');
    }finally{
      setLoading(false);
    }
  },[]);
  useEffect(()=>{load();},[load]);
  const submit=async e=>{
    e.preventDefault();
    if(!message.trim())return;
    try{
      const response=await feedbackApi.create({type,message:message.trim(),status:'Submitted',date:'Today'});
      const created=response.data?.data||response.data;
      if(!created)throw new Error('The feedback response was invalid.');
      setHistory(items=>[created,...items]);
      setMessage('');
      notify('Feedback submitted');
    }catch(submitError){
      notify(submitError.message||'Feedback could not be submitted.');
    }
  };
  return <>
    <PageHeading eyebrow={organizerView?'Organizer feedback':'Support'} title={organizerView?'Feedback received':'Feedback & support'} />
    <div className="feedback-layout">
      {!organizerView&&<form className="panel feedback-form" onSubmit={submit}>
        <h3>How can we help?</h3>
        <div className="feedback-types">{['Suggestion','Issue','Support'].map(t=><button type="button" className={type===t?'active':''} key={t} onClick={()=>setType(t)}>{t}</button>)}</div>
        <label>Tell us more<textarea required value={message} onChange={e=>setMessage(e.target.value)} placeholder="Share details..."/></label>
        <button className="btn btn-dark">Submit feedback</button>
      </form>}
      <section className="panel feedback-history">
        <div className="panel-head"><h3>{organizerView?'Feedback from users':'Feedback history'}</h3><button type="button" className="btn btn-light" disabled={loading} onClick={load}>Refresh</button></div>
        {error&&<p className="events-status events-error" role="alert">{error}<button type="button" className="btn btn-light" onClick={load}>Retry</button></p>}
        {loading?<p role="status" className="empty-table">Loading feedback…</p>:history.length
          ?history.map((item,index)=><article key={item.id||index}><div><b>{item.type}</b><p>{item.message}</p></div><span>{item.status}</span><small>{item.date}</small></article>)
          :!error&&<p className="empty-table">No feedback received yet.</p>}
      </section>
    </div>
  </>;
}

function NotificationsPage({notifications,setNotifications}) {
  const markAll=async()=>{await Promise.all(notifications.map(n=>notificationApi.patch(n.id,{unread:false})));setNotifications(items=>items.map(item=>({...item,unread:false})))};
  return <>
    <PageHeading eyebrow="Updates" title="Notifications" action={<button className="btn btn-outline-dark" onClick={markAll}>Mark all as read</button>} />
    <section className="notifications-page panel">{notifications.map(item=><article className={item.unread?'unread':''} key={item.id}><span className="notification-icon"><FiBell/></span><div><b>{item.title}</b><p>{item.message}</p><small>{item.time}</small></div>{item.unread&&<button onClick={()=>notificationApi.patch(item.id,{unread:false}).then(()=>setNotifications(items=>items.map(i=>i.id===item.id?{...i,unread:false}:i)))}>Mark read</button>}</article>)}</section>
  </>;
}

function Discover({notify}) {
  const [expos,setExpos]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');
  const navigate=useNavigate();
  useEffect(()=>{
    let active=true;
    expoApi.listUpcoming()
      .then(response=>{
        if(!Array.isArray(response.data))throw new Error('Upcoming events could not be loaded.');
        if(active)setExpos(response.data);
      })
      .catch(loadError=>{if(active)setError(loadError?.message||'Upcoming events could not be loaded.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[]);
  return <>
    <PageHeading eyebrow="Explore" title="Discover events" />
    {loading?<LoadingRows/>:error?<p role="alert">{error}</p>:<div className="event-grid dashboard-events">{expos.map((expo,i)=><article className="event-card" key={expo.id}><div className="event-cover" style={{background:['#bfe6ef','#ded8fa','#f3dbc4'][i%3]}}><span className="event-label">{expo.theme}</span><div className="event-art"><span/><span/><span/></div></div><div className="event-body"><small>{expo.date}</small><h3>{expo.title}</h3><p><FiMapPin/> {expo.location}</p><button className="btn btn-dark w-100" disabled={expo.status?.toLowerCase()!=='published'} onClick={()=>navigate(`/events/${encodeURIComponent(expo.id)}/book`)}>{expo.status?.toLowerCase()==='published'?'Register for event':'Not open for registration'}</button></div></article>)}</div>}
  </>;
}

const unwrapAttendeeResponse = response => response?.data?.data || response?.data || response;

const getAttendeeResponseList = (response, keys, errorMessage) => {
  const data = unwrapAttendeeResponse(response);
  const items = Array.isArray(data) ? data : keys.map(key => data?.[key]).find(Array.isArray);
  if (!Array.isArray(items)) throw new Error(errorMessage);
  return items;
};

const getAttendeeBoothId = exhibitor => {
  const booth = exhibitor?.Booth || exhibitor?.booth || exhibitor?.Booths?.[0] || exhibitor?.booths?.[0];
  return exhibitor?.boothId
    || exhibitor?.BoothId
    || booth?._id
    || booth?.id
    || booth?.boothId
    || booth?.BoothId;
};

const toDirectoryExhibitor = (item, fallback = {}) => {
  const source = { ...fallback, ...item };
  const id = source._id ?? source.id ?? source.exhibitorId ?? source.ExhibitorId ?? source.userId ?? source.UserId ?? fallback.id;
  if (id == null || !String(id).trim()) throw new Error('An exhibitor record is missing its ID.');
  const booth = source.Booth || source.booth || source.Booths?.[0] || source.booths?.[0];
  const products = source.products ?? source.Products ?? '';
  return {
    ...source,
    id: String(id),
    company: String(source.companyName || source.CompanyName || source.company || source.name || source.Name || 'Exhibitor'),
    category: String(source.category || source.Category || 'General'),
    products: Array.isArray(products) ? products.join(', ') : String(products),
    description: String(source.description || source.Description || 'Profile details are not available.'),
    email: String(source.email || source.Email || ''),
    booth: String(source.boothNumber || source.BoothNumber || (typeof booth === 'string' ? booth : booth?.boothNumber || booth?.BoothNumber || '')),
    boothId: getAttendeeBoothId(source)
  };
};

function ExhibitorDirectory({ notify }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const segments = pathname.split('/').filter(Boolean);
  const expoSegment = segments.indexOf('expo');
  const exhibitorSegment = segments.indexOf('exhibitor');
  const expoId = expoSegment >= 0 ? decodeURIComponent(segments[expoSegment + 1] || '') : '';
  const exhibitorId = exhibitorSegment >= 0 ? decodeURIComponent(segments[exhibitorSegment + 1] || '') : '';

  if (!expoId) return <AttendeeExposForExhibitors />;
  if (!exhibitorId) {
    return (
      <AttendeeExpoExhibitors
        expoId={expoId}
        notify={notify}
        openProfile={id => navigate(`/attendee/directory/expo/${encodeURIComponent(expoId)}/exhibitor/${encodeURIComponent(id)}`)}
        goBack={() => navigate('/attendee/directory')}
      />
    );
  }
  return (
    <AttendeeExhibitorProfile
      exhibitorId={exhibitorId}
      goBack={() => navigate(`/attendee/directory/expo/${encodeURIComponent(expoId)}`)}
    />
  );
}

function AttendeeExposForExhibitors() {
  const [expos, setExpos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    expoApi.list()
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('The attendee expos response did not contain an expo list.');
        if (active) setExpos(response.data);
      })
      .catch(loadError => {
        if (active) setError(loadError.message || 'Expos could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageHeading eyebrow="Marketplace" title="View exhibitors participating in an expo" />
      {loading && <p role="status">Loading expos…</p>}
      {!loading && error && <p role="alert">{error}</p>}
      {!loading && !error && expos.length === 0 && (
        <div className="empty-state"><h3>No expos available</h3><p>Published expos will appear here.</p></div>
      )}
      {!loading && !error && expos.length > 0 && (
        <div className="event-grid dashboard-events">
          {expos.map((expo, index) => (
            <article className="event-card" key={expo.id}>
              <div className="event-cover" style={{ background: ['#bfe6ef', '#ded8fa', '#f3dbc4'][index % 3] }}>
                <span className="event-label">{expo.theme}</span>
                <div className="event-art"><span /><span /><span /></div>
              </div>
              <div className="event-body">
                <small>{expo.date}</small>
                <h3>{expo.title}</h3>
                <p><FiMapPin /> {expo.location || 'Location to be announced'}</p>
                <button
                  type="button"
                  className="btn btn-dark w-100"
                  onClick={() => navigate(`/attendee/directory/expo/${encodeURIComponent(expo.id)}`)}
                >
                  View exhibitors
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function AttendeeExpoExhibitors({ expoId, notify, openProfile, goBack }) {
  const [expo, setExpo] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([expoApi.get(expoId), attendeeApi.getExpoExhibitors(expoId)])
      .then(([expoResponse, exhibitorResponse]) => {
        const exhibitors = getAttendeeResponseList(
          exhibitorResponse,
          ['Exhibitors', 'exhibitors', 'ExpoExhibitors', 'expoExhibitors'],
          'The expo exhibitors response did not contain an exhibitor list.'
        );
        const normalized = exhibitors.map(item => toDirectoryExhibitor(item));
        if (active) {
          setExpo(expoResponse.data);
          setItems(normalized);
        }
      })
      .catch(loadError => {
        if (active) setError(loadError.message || 'Expo exhibitors could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [expoId]);

  const categories = [...new Set(items.map(item => item.category).filter(Boolean))];
  const filtered = items.filter(item => (
    (category === 'All' || item.category === category)
    && `${item.company} ${item.products}`.toLowerCase().includes(query.trim().toLowerCase())
  ));

  return (
    <>
      <button type="button" className="btn btn-outline-dark" onClick={goBack}>Back to expos</button>
      <PageHeading eyebrow="Expo exhibitors" title={expo ? `Exhibitors in ${expo.title}` : 'Expo exhibitors'} />
      {loading && <p role="status">Loading exhibitors…</p>}
      {!loading && error && <p role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <div className="empty-state"><h3>No exhibitors listed</h3><p>There are no participating exhibitors for this expo yet.</p></div>
      )}
      {!loading && !error && items.length > 0 && (
        <>
          <div className="directory-toolbar panel">
            <div className="table-search"><FiSearch /><input aria-label="Search company or products" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search company or products" /></div>
            <label>
              <span className="sr-only">Filter exhibitors by category</span>
              <select aria-label="Filter exhibitors by category" value={category} onChange={event => setCategory(event.target.value)}>
                <option>All</option>
                {categories.map(value => <option key={value}>{value}</option>)}
              </select>
            </label>
          </div>
          {filtered.length === 0
            ? <div className="empty-state"><h3>No matching exhibitors</h3><p>Try changing your search or category filter.</p></div>
            : <div className="exhibitor-directory">
              {filtered.map(item => (
                <article className="panel" key={item.id}>
                  <div className="company-logo">{item.company.slice(0, 2).toUpperCase()}</div>
                  <span className="directory-category">{item.category}</span>
                  <h3>{item.company}</h3>
                  <p>{item.description}</p>
                  <small><FiMap /> Booth {item.booth || 'TBA'}</small>
                  <div>
                    <button className="btn btn-outline-dark" type="button" onClick={() => openProfile(item.id)}>View public profile</button>
                    {item.email && <a className="btn btn-outline-dark" href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`EventSphere inquiry for ${item.company}`)}`}><FiSend /> Contact</a>}
                    <button className="btn btn-dark" type="button" onClick={() => notify(`Live chat is not connected for ${item.company}. Use Contact to send an email instead.`)}><FiMessageCircle /> Chat</button>
                  </div>
                </article>
              ))}
            </div>}
        </>
      )}
    </>
  );
}

function AttendeeExhibitorProfile({ exhibitorId, goBack }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [booth, setBooth] = useState(null);
  const [boothLoading, setBoothLoading] = useState(false);
  const [boothError, setBoothError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    attendeeApi.getExhibitorProfile(exhibitorId)
      .then(response => {
        const data = unwrapAttendeeResponse(response);
        const exhibitor = data?.ExhibitorProfile || data?.exhibitorProfile || data?.Exhibitor || data?.exhibitor || data?.Profile || data?.profile || data;
        if (!exhibitor || typeof exhibitor !== 'object') throw new Error('The exhibitor profile response was invalid.');
        if (active) setProfile(toDirectoryExhibitor(exhibitor, { id: exhibitorId }));
      })
      .catch(loadError => {
        if (active) setError(loadError.message || 'Exhibitor profile could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [exhibitorId]);

  const loadBooth = async () => {
    const boothId = getAttendeeBoothId(profile);
    if (!boothId) {
      setBoothError('No booth is assigned to this exhibitor.');
      return;
    }
    setBoothLoading(true);
    setBoothError('');
    setBooth(null);
    try {
      const response = await attendeeApi.getBoothDetails(boothId);
      const data = unwrapAttendeeResponse(response);
      const details = data?.Booth || data?.booth || data?.BoothDetails || data?.boothDetails || data;
      if (!details || typeof details !== 'object') throw new Error('The booth details response was invalid.');
      setBooth(details);
    } catch (loadError) {
      setBoothError(loadError.message || 'Booth details could not be loaded.');
    } finally {
      setBoothLoading(false);
    }
  };

  return (
    <>
      <button type="button" className="btn btn-outline-dark" onClick={goBack}>Back to exhibitors</button>
      <PageHeading eyebrow="Public exhibitor profile" title={profile?.company || 'Exhibitor profile'} />
      {loading && <p role="status">Loading exhibitor profile…</p>}
      {!loading && error && <p role="alert">{error}</p>}
      {!loading && !error && profile && (
        <section className="panel" aria-label={`${profile.company} profile`}>
          <div className="company-logo">{profile.company.slice(0, 2).toUpperCase()}</div>
          <span className="directory-category">{profile.category}</span>
          <h2>{profile.company}</h2>
          <p>{profile.description}</p>
          <dl className="registration-facts">
            <div><dt>Products and services</dt><dd>{profile.products || 'Not listed'}</dd></div>
            <div><dt>Contact email</dt><dd>{profile.email || 'Not available'}</dd></div>
            <div><dt>Booth</dt><dd>{profile.booth || 'Not assigned'}</dd></div>
          </dl>
          {profile.email && <a className="btn btn-outline-dark" href={`mailto:${encodeURIComponent(profile.email)}?subject=${encodeURIComponent(`EventSphere inquiry for ${profile.company}`)}`}><FiSend /> Contact exhibitor</a>}
          {getAttendeeBoothId(profile) && (
            <button type="button" className="btn btn-dark" onClick={loadBooth} disabled={boothLoading}>
              {boothLoading ? 'Loading booth details…' : 'View booth details'}
            </button>
          )}
          {boothError && <p role="alert">{boothError}</p>}
          {booth && (
            <section aria-label="Booth details">
              <h3>Booth details</h3>
              <dl className="registration-facts">
                <div><dt>Booth number</dt><dd>{booth.boothNumber || booth.BoothNumber || booth.name || booth.Name || 'Not specified'}</dd></div>
                <div><dt>Location</dt><dd>{booth.location || booth.Location || 'Not specified'}</dd></div>
                <div><dt>Description</dt><dd>{booth.description || booth.Description || 'Not available'}</dd></div>
              </dl>
            </section>
          )}
        </section>
      )}
    </>
  );
}

function Bookmarks({notify}) {
  const [bookmarks,setBookmarks]=useState(()=>{
    try {
      const stored=JSON.parse(localStorage.getItem('eventsphere_session_bookmarks')||'[]');
      return Array.isArray(stored)?stored:[];
    } catch {
      return [];
    }
  });
  useEffect(()=>{scheduleApi.list().then(response=>{
    const sessions=response.data||[];
    setBookmarks(current=>{
      if(current.length) return current;
      const saved=sessions.filter(session=>session.title==='AI in Live Experiences');
      return saved;
    });
  }).catch(()=>{});},[]);
  const removeBookmark=item=>{
    setBookmarks(current=>{
      const next=current.filter(bookmark=>bookmark.id!==item.id);
      localStorage.setItem('eventsphere_session_bookmarks',JSON.stringify(next));
      return next;
    });
    notify('Bookmark removed');
  };
  return <>
    <PageHeading eyebrow="My agenda" title="Bookmarked sessions" />
    {bookmarks.length?<div className="timeline panel">{bookmarks.map(item=><article key={item.id}><time>{item.time}</time><span className="timeline-dot workshop"/><div><span className="session-type">{item.type||'Session'}</span><h3>{item.title}</h3><p>{item.location} · {item.speaker}</p></div><button className="btn btn-outline-dark" onClick={()=>removeBookmark(item)}><FiBookmark/> Remove</button></article>)}</div>:<section className="empty-state panel"><FiBookmark/><h3>No bookmarked sessions</h3><p>Open the event schedule and save sessions to find them here.</p></section>}
  </>;
}