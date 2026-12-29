import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { analyticsApi } from '../api/analyticsApi';
import { attendeeApi } from '../api/attendeeApi';
import { bookingApi } from '../api/bookingApi';
import { exhibitorApi } from '../api/exhibitorApi';
import { expoApi } from '../api/expoApi';
import { notificationApi } from '../api/notificationApi';
import { scheduleApi } from '../api/scheduleApi';
import { useAuth } from '../context/AuthContext';
import { BoothFloorProvider } from '../context/BoothFloorContext';
import { getDashboardModule, getOrganizerSummaryMetrics, validateExpoForm } from './DashboardPage';
import DashboardPage from './DashboardPage';

jest.mock('../api/analyticsApi', () => ({
  analyticsApi: {
    getAdminDashboard: jest.fn(),
    getDashboardSummary: jest.fn(),
    getDashboard: jest.fn(),
    getExpoPerformance: jest.fn()
  }
}));
jest.mock('../api/notificationApi', () => ({
  notificationApi: { list: jest.fn() }
}));
jest.mock('../api/expoApi', () => ({
  expoApi: {
    list: jest.fn(),
    get: jest.fn(),
    listManaged: jest.fn(),
    listDraft: jest.fn(),
    listPublishedManaged: jest.fn(),
    getManaged: jest.fn(),
    createManaged: jest.fn(),
    publishManaged: jest.fn(),
    updateManaged: jest.fn(),
    archiveManaged: jest.fn(),
    getExpoApplications: jest.fn(),
    getApprovedExpoApplications: jest.fn(),
    getRejectedExpoApplications: jest.fn(),
    getExpoApplication: jest.fn(),
    approveExpoApplication: jest.fn(),
    rejectExpoApplication: jest.fn(),
    getExpoApplicationDocuments: jest.fn(),
    getExpoApplicationDocumentUrl: jest.fn()
  }
}));
jest.mock('../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

beforeEach(() => {
  useAuth.mockReturnValue({
    user: { role: 'organizer', name: 'Test Organizer', email: 'organizer@example.com' },
    logout: jest.fn(),
    updateUser: jest.fn(),
    applyExhibitor: jest.fn(),
    getExhibitorStatus: jest.fn().mockResolvedValue('none'),
    isAuthenticated: true
  });
  notificationApi.list.mockResolvedValue({ data: [] });
  expoApi.listManaged.mockResolvedValue({ data: [] });
  analyticsApi.getAdminDashboard.mockResolvedValue({ data: { Message: 'Organizer dashboard loaded.' } });
  analyticsApi.getDashboardSummary.mockResolvedValue({
    data: {
      Expos: { draft: 1, published: 1, completed: 0, cancelled: 0 },
      PendingExhibitorRequests: 2,
      ActiveExhibitors: 3,
      Booths: { total: 8, assigned: 5, available: 3 },
      UpcomingSessions: 4
    }
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test.each([
  '/organizer/dashboard',
  '/organizer/dashboard/summary',
  '/organizer/dashboard/summary/'
])('opens the organizer overview for %s', pathname => {
  expect(getDashboardModule(pathname)).toBe('overview');
});

test('maps organizer summary API fields to dashboard metrics', () => {
  expect(getOrganizerSummaryMetrics({
    Expos: { draft: 1, published: 2, completed: 0, cancelled: 1 },
    PendingExhibitorRequests: 3,
    ActiveExhibitors: 4,
    Booths: { total: 10, assigned: 6, available: 4 },
    UpcomingSessions: 5
  })).toEqual({
    totalEvents: 4,
    activeExhibitors: 4,
    pendingApplications: 3,
    booths: { total: 10, assigned: 6, available: 4 },
    upcomingSessions: 5,
    expoStatusData: [
      { name: 'Draft', events: 1 },
      { name: 'Published', events: 2 },
      { name: 'Completed', events: 0 },
      { name: 'Cancelled', events: 1 }
    ]
  });
});

test('loads dashboard on organizer entry and summary metrics on the overview', async () => {
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(analyticsApi.getAdminDashboard).toHaveBeenCalledTimes(1);
    expect(analyticsApi.getDashboardSummary).toHaveBeenCalledTimes(1);
  });

  const totalEventsCard = await screen.findByText('Total events');
  expect(within(totalEventsCard.closest('article')).getByText('2')).toBeInTheDocument();
  expect(screen.queryByText('Organizer dashboard loaded.')).not.toBeInTheDocument();
});

test('opens floor management from the organizer sidebar', async () => {
  render(
    <BoothFloorProvider>
      <MemoryRouter
        initialEntries={['/organizer']}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <DashboardPage />
      </MemoryRouter>
    </BoothFloorProvider>
  );

  const navButtons = within(screen.getByRole('navigation')).getAllByRole('button')
    .map(button => button.textContent.trim());
  const attendeesIndex = navButtons.indexOf('Attendees');
  const boothsIndex = navButtons.indexOf('Booths');
  expect(navButtons.slice(attendeesIndex, attendeesIndex + 5)).toEqual([
    'Attendees',
    'Floors',
    'Booths',
    'Allocated Booths',
    'Exhibitors'
  ]);

  fireEvent.click(screen.getByRole('button', { name: /Floors/ }));
  expect(await screen.findByRole('heading', { name: 'Floor management' })).toBeInTheDocument();
  expect(await screen.findByText('Ground Floor')).toBeInTheDocument();
});

test('opens the organizer exhibitor management page from the sidebar', async () => {
  jest.spyOn(exhibitorApi, 'getApplications').mockResolvedValue({
    data: [{
      id: 'application-1',
      userId: 'user-1',
      company: 'Northstar Events',
      contact: 'Alex Carter',
      email: 'alex@example.com',
      status: 'Pending'
    }]
  });
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Exhibitors' }));
  expect(await screen.findByRole('heading', { name: 'Exhibitor management' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Northstar Events' })).toBeInTheDocument();
});

test('opens expo application management from the organizer sidebar', async () => {
  expoApi.getExpoApplications.mockResolvedValue({ data: [] });
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Expo Applications' }));

  expect(await screen.findByRole('heading', { name: 'Expo application management' })).toBeInTheDocument();
  expect(await screen.findByText('No expo applications match this view.')).toBeInTheDocument();
});

test('renders live ticket bookings instead of mock attendee rows', async () => {
  jest.spyOn(bookingApi, 'getOrganizerBookings').mockResolvedValue({
    data: [{
      id: 'booking-1',
      eventId: 'expo-1',
      fullName: 'Live Attendee',
      email: 'live@example.com',
      eventTitle: 'Live Expo',
      ticketType: 'Standard',
      quantity: 1,
      paymentStatus: 'Paid',
      status: 'Confirmed',
      bookedAt: '2026-08-20',
      tickets: [{ ticketId: 'ticket-1', checkedInAt: null }]
    }]
  });
  expoApi.list.mockResolvedValue({
    data: [{
      id: 'expo-1',
      title: 'Live Expo',
      status: 'Published',
      ticketTypes: [{ id: 'standard', name: 'Standard', price: 2000, capacity: 20 }]
    }]
  });
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Attendees' }));

  expect(await screen.findByText('Live Attendee')).toBeInTheDocument();
  expect(screen.getByText('1 booked · 19 remaining')).toBeInTheDocument();
  expect(screen.queryByText('Ava Thompson')).not.toBeInTheDocument();
});

test('loads ticket bookings and opens attendee account management', async () => {
  jest.spyOn(bookingApi, 'getOrganizerBookings').mockResolvedValue({ data: [] });
  jest.spyOn(attendeeApi, 'getOrganizerPendingAttendees').mockResolvedValue({ data: [] });
  jest.spyOn(attendeeApi, 'getOrganizerAttendeeSummary').mockResolvedValue({
    data: { TotalAttendees: 4, PendingAttendees: 1, ActiveAttendees: 3, SuspendedAttendees: 0 }
  });
  render(
    <MemoryRouter
      initialEntries={['/organizer']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole('button', { name: 'Attendees' }));
  expect(await screen.findByRole('heading', { name: 'Ticket bookings' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Attendee accounts' }));

  expect(await screen.findByText('4')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Attendee management' })).toBeInTheDocument();
});

test('shows exhibitor status on the attendee dashboard without opening the application dialog', async () => {
  const getExhibitorStatus = jest.fn().mockResolvedValue('pending');
  useAuth.mockReturnValue({
    user: { role: 'attendee', name: 'Alex Carter', email: 'alex@example.com' },
    logout: jest.fn(),
    updateUser: jest.fn(),
    getExhibitorStatus,
    isAuthenticated: true
  });

  render(
    <MemoryRouter
      initialEntries={['/attendee/notifications']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  expect(await screen.findByText('Pending organizer approval')).toBeInTheDocument();
  expect(getExhibitorStatus).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('loads expo exhibitors, opens their profiles, and loads their booth details for attendees', async () => {
  useAuth.mockReturnValue({
    user: { role: 'attendee', name: 'Alex Carter', email: 'alex@example.com' },
    logout: jest.fn(),
    updateUser: jest.fn(),
    getExhibitorStatus: jest.fn().mockResolvedValue('none'),
    isAuthenticated: true
  });
  expoApi.list.mockResolvedValue({ data: [{ id: 'expo-1', title: 'Technology Expo' }] });
  expoApi.get.mockResolvedValue({ data: { id: 'expo-1', title: 'Technology Expo' } });
  const getExpoExhibitors = jest.spyOn(attendeeApi, 'getExpoExhibitors').mockResolvedValue({
    data: { Exhibitors: [{ _id: 'exhibitor-1', companyName: 'Northstar Events', boothId: 'booth-1' }] }
  });
  const getExhibitorProfile = jest.spyOn(attendeeApi, 'getExhibitorProfile').mockResolvedValue({
    data: { Exhibitor: { _id: 'exhibitor-1', companyName: 'Northstar Events', description: 'Event production', boothId: 'booth-1' } }
  });
  const getBoothDetails = jest.spyOn(attendeeApi, 'getBoothDetails').mockResolvedValue({
    data: { Booth: { _id: 'booth-1', boothNumber: 'A12', location: 'Hall A' } }
  });

  render(
    <MemoryRouter
      initialEntries={['/attendee/directory']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'View exhibitors participating in an expo' })).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'View exhibitors' }));
  expect(await screen.findByRole('heading', { name: 'Exhibitors in Technology Expo' })).toBeInTheDocument();
  expect(getExpoExhibitors).toHaveBeenCalledWith('expo-1');
  fireEvent.click(await screen.findByRole('button', { name: 'View public profile' }));
  expect(await screen.findByRole('heading', { name: 'Northstar Events', level: 1 })).toBeInTheDocument();
  expect(await screen.findByText('Event production')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View booth details' }));
  expect(await screen.findByText('A12')).toBeInTheDocument();
  expect(getExhibitorProfile).toHaveBeenCalledWith('exhibitor-1');
  expect(getBoothDetails).toHaveBeenCalledWith('booth-1');
});

test('loads the attendee schedule per selected expo and saves a session bookmark', async () => {
  useAuth.mockReturnValue({
    user: { role: 'attendee', name: 'Alex Carter', email: 'alex@example.com' },
    logout: jest.fn(),
    updateUser: jest.fn(),
    getExhibitorStatus: jest.fn().mockResolvedValue('none'),
    isAuthenticated: true
  });
  expoApi.list.mockResolvedValue({
    data: [
      { id: 'expo-1', title: 'Technology Expo' },
      { id: 'expo-2', title: 'Design Expo' }
    ]
  });
  const listAttendeeExpoSessions = jest.spyOn(scheduleApi, 'listAttendeeExpoSessions')
    .mockImplementation(expoId => Promise.resolve({
      data: [{
        id: `session-${expoId}`,
        expoId,
        title: expoId === 'expo-1' ? 'Opening keynote' : 'Design keynote',
        type: 'Keynote',
        speaker: 'Jordan Lee',
        location: 'Main stage',
        date: '2027-03-15',
        time: '09:00',
        endTime: '10:00'
      }]
    }));
  const bookmarkSession = jest.spyOn(scheduleApi, 'bookmark').mockResolvedValue({ data: { Message: 'Bookmarked' } });
  const registerForSession = jest.spyOn(scheduleApi, 'register').mockResolvedValue({ data: { Message: 'Registered for the session' } });

  render(
    <MemoryRouter
      initialEntries={['/attendee/schedule']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Opening keynote' })).toBeInTheDocument();
  expect(listAttendeeExpoSessions).toHaveBeenCalledWith('expo-1');
  fireEvent.change(screen.getByLabelText('Select expo'), { target: { value: 'expo-2' } });
  expect(await screen.findByRole('heading', { name: 'Design keynote' })).toBeInTheDocument();
  expect(listAttendeeExpoSessions).toHaveBeenCalledWith('expo-2');
  fireEvent.click(screen.getByRole('button', { name: /Save/ }));
  await waitFor(() => expect(bookmarkSession).toHaveBeenCalledWith('session-expo-2'));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Register' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Register' }));
  await waitFor(() => expect(registerForSession).toHaveBeenCalledWith('session-expo-2'));
});

test('create expo form disables past dates, requires end date after start, and uses PKR statuses', async () => {
  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: /Create event/ }));

  const startDate = screen.getByLabelText('Start date');
  const endDate = screen.getByLabelText('End date');
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowValue = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  expect(startDate).toHaveAttribute('min', todayValue);
  expect(endDate).toHaveAttribute('min', todayValue);
  fireEvent.change(startDate, { target: { value: tomorrowValue } });
  expect(endDate).toHaveAttribute('min', tomorrowValue);

  expect(within(screen.getByLabelText('Status')).getAllByRole('option').map(option => option.textContent))
    .toEqual(['Planning', 'Published']);
  expect(screen.getByLabelText('General admission price (PKR)')).toBeInTheDocument();
  expect(screen.getByLabelText('Standard price (PKR)')).toBeInTheDocument();
  expect(screen.getByLabelText('VIP price (PKR)')).toBeInTheDocument();
  expect(screen.getByLabelText('Premium price (PKR)')).toBeInTheDocument();
});

test('validates event dates, status, PKR prices and ticket capacity before saving', () => {
  const validForm = {
    title: 'Tech Expo',
    theme: 'Technology',
    location: 'Karachi',
    description: 'A technology event',
    date: '2027-01-10',
    endDate: '2027-01-11',
    status: 'Planning',
    ticketPrice: '2500',
    ticketCapacity: '100',
    standardTicketPrice: '3500',
    standardTicketCapacity: '50',
    vipTicketPrice: '5000',
    vipTicketCapacity: '20',
    premiumTicketPrice: '8000',
    premiumTicketCapacity: '10'
  };

  expect(validateExpoForm({ ...validForm, date: '2026-12-24' }, '2026-12-25'))
    .toBe('Start date cannot be in the past.');
  expect(validateExpoForm({ ...validForm, date: '2026-12-24' }, '2026-12-25', true))
    .toBe('Start date cannot be in the past.');
  expect(validateExpoForm(
    { ...validForm, date: '2026-12-24' },
    '2026-12-25',
    { date: '2026-12-23', endDate: validForm.endDate }
  )).toBe('Start date cannot be in the past.');
  expect(validateExpoForm(
    { ...validForm, date: '2026-12-24', endDate: '2026-12-24', status: 'Completed' },
    '2026-12-25',
    { date: '2026-12-24', endDate: '2026-12-24' }
  )).toBe('');
  expect(validateExpoForm({ ...validForm, date: '2026-12-25', endDate: '2026-12-24' }, '2026-12-25'))
    .toBe('End date cannot be in the past.');
  expect(validateExpoForm({ ...validForm, endDate: '2027-01-09' }, '2026-12-25'))
    .toBe('End date cannot be before the start date.');
  expect(validateExpoForm({ ...validForm, status: 'Completed' }, '2026-12-25'))
    .toBe('Choose Planning or Published status.');
  expect(validateExpoForm({ ...validForm, status: 'Completed' }, '2026-12-25', true)).toBe('');
  expect(validateExpoForm({ ...validForm, ticketPrice: '-1' }, '2026-12-25'))
    .toBe('Enter valid ticket prices in PKR.');
  expect(validateExpoForm(validForm, '2026-12-25')).toBe('');
});

test('publishing a newly created expo uses the publish API and submits PKR ticket data', async () => {
  expoApi.createManaged.mockResolvedValue({ data: { id: 'new-expo' } });
  const imageFile = new File(['banner'], 'expo-banner.png', { type: 'image/png' });
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const dateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: /Create event/ }));
  fireEvent.change(screen.getByLabelText('Event title'), { target: { value: 'Tech Expo' } });
  fireEvent.change(screen.getByLabelText('Theme'), { target: { value: 'Technology' } });
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: dateValue(start) } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: dateValue(end) } });
  fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Karachi' } });
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'Published' } });
  fireEvent.change(screen.getByLabelText('General admission price (PKR)'), { target: { value: '2500' } });
  fireEvent.change(screen.getByLabelText('VIP price (PKR)'), { target: { value: '5000' } });
  fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'A technology event' } });
  fireEvent.change(screen.getByLabelText('Add cover image'), { target: { files: [imageFile] } });
  expect(await screen.findByAltText('Selected expo cover preview')).toBeInTheDocument();
  fireEvent.submit(screen.getByRole('button', { name: 'Save expo' }).closest('form'));

  await waitFor(() => {
    expect(expoApi.createManaged).toHaveBeenCalledWith(expect.objectContaining({
      status: 'Published',
      imageFile,
      currency: 'PKR',
      ticketPrice: 2500,
      standardTicketPrice: 2000,
      vipTicketPrice: 5000,
      premiumTicketPrice: 8000,
      ticketTypes: expect.arrayContaining([
        expect.objectContaining({ id: 'standard', name: 'Standard' }),
        expect.objectContaining({ id: 'premium', name: 'Premium' })
      ])
    }));
    expect(expoApi.publishManaged).toHaveBeenCalledWith('new-expo');
  });
});

test('validates expo image uploads and lets the organizer remove a selected image', async () => {
  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: /Create event/ }));
  const imageInput = screen.getByLabelText('Add cover image');
  fireEvent.change(imageInput, {
    target: { files: [new File(['image'], 'unsupported.gif', { type: 'image/gif' })] }
  });
  expect(await screen.findByText('Choose a PNG, JPG, or WebP image.')).toBeInTheDocument();

  fireEvent.change(imageInput, {
    target: {
      files: [new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'too-large.png', { type: 'image/png' })]
    }
  });
  expect(await screen.findByText('The image must be 5 MB or smaller.')).toBeInTheDocument();

  fireEvent.change(imageInput, {
    target: { files: [new File(['image'], 'expo.png', { type: 'image/png' })] }
  });
  expect(await screen.findByAltText('Selected expo cover preview')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove selected image' }));

  expect(screen.queryByAltText('Selected expo cover preview')).not.toBeInTheDocument();
  expect(imageInput.value).toBe('');
});

test('opens edit form from the expo list when the backend detail route is missing', async () => {
  const item = {
    id: 'expo-1',
    title: 'Existing Expo',
    theme: 'Technology',
    location: 'Karachi',
    description: 'An existing event',
    date: '2027-01-10',
    endDate: '2027-01-11',
    startTime: '09:00',
    status: 'Published'
  };
  expoApi.listManaged.mockResolvedValue({ data: [item] });
  expoApi.getManaged.mockRejectedValue(Object.assign(new Error('Route not found'), { status: 404 }));
  expoApi.updateManaged.mockResolvedValue({ data: { Message: 'Expo updated' } });

  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Existing Expo' }));

  expect(await screen.findByRole('heading', { name: 'Edit expo' })).toBeInTheDocument();
  expect(screen.getByLabelText('Event title')).toHaveValue('Existing Expo');
  expect(expoApi.getManaged).toHaveBeenCalledWith('expo-1');
});

test('loads and saves the exhibitor company profile using supported API fields', async () => {
  const updateUser = jest.fn();
  const getCompanyDetails = jest.spyOn(exhibitorApi, 'getCompanyDetails').mockResolvedValue({
    data: {
      companyName: 'Northstar Events',
      category: 'Event production',
      website: 'https://northstar.example',
      contactEmail: 'contact@northstar.example',
      contactPhone: '+1 555 123 4567',
      address: '100 Market Street',
      description: 'Event production',
    }
  });
  jest.spyOn(exhibitorApi, 'getProfileCompletion').mockResolvedValue({
    data: { percentage: 80, missingFields: ['website'] }
  });
  const updateCompanyDetails = jest.spyOn(exhibitorApi, 'updateCompanyDetails').mockResolvedValue({ data: {} });
  jest.spyOn(exhibitorApi, 'getProducts').mockResolvedValue({ data: [] });
  jest.spyOn(exhibitorApi, 'getStaff').mockResolvedValue({ data: [] });
  useAuth.mockReturnValue({
    user: { role: 'exhibitor', name: 'Alex Carter', email: 'alex@example.com' },
    logout: jest.fn(),
    updateUser,
    applyExhibitor: jest.fn(),
    isAuthenticated: true,
    refreshProfile: jest.fn().mockResolvedValue({})
  });

  render(
    <MemoryRouter
      initialEntries={['/exhibitor/profile']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  expect(await screen.findByDisplayValue('Northstar Events')).toBeInTheDocument();
  expect(await screen.findByRole('progressbar', { name: 'Profile 80% complete' })).toHaveValue(80);
  expect(getCompanyDetails).toHaveBeenCalledTimes(1);
  fireEvent.change(screen.getByLabelText('Company description'), { target: { value: 'Lighting systems for events' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Save changes' }).closest('form'));

  await waitFor(() => {
    expect(updateCompanyDetails).toHaveBeenCalledWith({
      companyName: 'Northstar Events',
      category: 'Event production',
      website: 'https://northstar.example',
      contactEmail: 'contact@northstar.example',
      contactPhone: '+1 555 123 4567',
      address: '100 Market Street',
      description: 'Lighting systems for events'
    });
  });
  expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({
    company: 'Northstar Events',
    description: 'Lighting systems for events',
    contactEmail: 'contact@northstar.example'
  }));
});

test('edit form disables past dates and preserves the Completed status option', async () => {
  const today = new Date();
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayValue = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  const item = {
    id: 'completed-expo',
    title: 'Completed Expo',
    theme: 'Technology',
    location: 'Karachi',
    description: 'A past event',
    date: yesterdayValue,
    endDate: yesterdayValue,
    status: 'completed'
  };
  expoApi.listManaged.mockResolvedValue({ data: [item] });
  expoApi.getManaged.mockRejectedValue(Object.assign(new Error('Route not found'), { status: 404 }));

  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Completed Expo' }));

  expect(await screen.findByLabelText('Start date')).toHaveAttribute('min', todayValue);
  expect(await screen.findByLabelText('End date')).toHaveAttribute('min', todayValue);
  expect(await screen.findByLabelText('Status')).toHaveValue('Completed');
  expect(within(await screen.findByLabelText('Status')).getAllByRole('option').map(option => option.textContent))
    .toEqual(['Planning', 'Published', 'Completed']);

  fireEvent.click(screen.getByRole('button', { name: 'Save expo' }));
  await waitFor(() => expect(expoApi.updateManaged).toHaveBeenCalledWith(
    'completed-expo',
    expect.objectContaining({
      date: yesterdayValue,
      endDate: yesterdayValue,
      status: 'Completed'
    })
  ));
  expect(await screen.findByText('Expo updated successfully')).toBeInTheDocument();
});

test('Save expo sends Completed status through the organizer update API', async () => {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const dateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const item = {
    id: 'completed-expo',
    title: 'Completed Expo',
    theme: 'Technology',
    location: 'Karachi',
    description: 'A completed event',
    date: dateValue(start),
    endDate: dateValue(end),
    startTime: '09:00',
    status: 'completed',
    ticketPrice: 2500,
    ticketCapacity: 100,
    vipTicketPrice: 5000,
    vipTicketCapacity: 20
  };
  expoApi.listManaged.mockResolvedValue({ data: [item] });
  expoApi.getManaged.mockRejectedValue(Object.assign(new Error('Route not found'), { status: 404 }));
  expoApi.updateManaged.mockResolvedValue({ data: { Message: 'Expo updated' } });

  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Completed Expo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Save expo' }));

  await waitFor(() => expect(expoApi.updateManaged).toHaveBeenCalledWith(
    'completed-expo',
    expect.objectContaining({ status: 'Completed' })
  ));
  expect(await screen.findByText('Expo updated successfully')).toBeInTheDocument();
});

test('Save expo sends edited details through the organizer update API', async () => {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const dateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const item = {
    id: 'expo-1',
    title: 'Updateable Expo',
    theme: 'Technology',
    location: 'Karachi',
    description: 'An existing event',
    date: dateValue(start),
    endDate: dateValue(end),
    startTime: '09:00',
    status: 'PUBLISHED',
    ticketPrice: 2500,
    ticketCapacity: 100,
    vipTicketPrice: 5000,
    vipTicketCapacity: 20
  };
  expoApi.listManaged.mockResolvedValue({ data: [item] });
  expoApi.getManaged.mockResolvedValue({ data: item });
  expoApi.updateManaged.mockResolvedValue({ data: { Message: 'Expo updated' } });

  render(
    <MemoryRouter
      initialEntries={['/organizer/expos']}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <DashboardPage />
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Edit Updateable Expo' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Save expo' }));

  await waitFor(() => {
    expect(expoApi.updateManaged).toHaveBeenCalledWith('expo-1', expect.objectContaining({
      title: 'Updateable Expo',
      status: 'Published',
      date: dateValue(start),
      endDate: dateValue(end)
    }));
  });
  expect(expoApi.publishManaged).not.toHaveBeenCalled();
  expect(await screen.findByText('Expo updated successfully')).toBeInTheDocument();
});
