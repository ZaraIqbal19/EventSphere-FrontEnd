import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { authApi } from './api/authApi';
import { bookingApi } from './api/bookingApi';
import { attendeeApi } from './api/attendeeApi';
import { expoApi } from './api/expoApi';
import { chatbotApi } from './api/chatbotApi';
import { expos as mockExpos, users as mockUsers } from './mock-data/core';

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  localStorage.removeItem('eventsphere_theme');
  localStorage.removeItem('eventsphere_user');
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_attendees');
  localStorage.removeItem('eventsphere_bookings');
  localStorage.removeItem('eventsphere_expos');
  localStorage.removeItem('eventsphere_expo_catalog_version');
  localStorage.removeItem('eventsphere_notifications');
  const publishedExpos = mockExpos.filter(expo => expo.status === 'Published');
  jest.spyOn(expoApi, 'list').mockResolvedValue({ data: publishedExpos });
  jest.spyOn(expoApi, 'listUpcoming').mockResolvedValue({ data: publishedExpos });
  jest.spyOn(expoApi, 'get').mockImplementation(id => {
    const expo = publishedExpos.find(item => item.id === id);
    return Promise.resolve({ data: expo ? { ...expo, registered: false } : null });
  });
  jest.spyOn(authApi, 'login').mockImplementation(credentials => {
    const user = mockUsers.find(item =>
      item.email.toLowerCase() === String(credentials?.email || '').toLowerCase()
      && item.password === credentials?.password
    );
    if (!user) return Promise.reject(new Error('Invalid email or password.'));
    return Promise.resolve({
      data: {
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        token: `${user.role}-session`
      }
    });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  document.documentElement.removeAttribute('data-theme');
  localStorage.removeItem('eventsphere_attendees');
  localStorage.removeItem('eventsphere_bookings');
  localStorage.removeItem('eventsphere_expos');
  localStorage.removeItem('eventsphere_expo_catalog_version');
  localStorage.removeItem('eventsphere_notifications');
});

test('renders the public site, chatbot and theme toggle', async () => {
  jest.spyOn(chatbotApi, 'ask').mockResolvedValue({
    answer: 'I’m the EventSphere AI assistant, not a human representative.'
  });
  render(<App />);
  expect(screen.getByRole('heading', { name: /every event/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Quick Links' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Roles' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open AI assistant' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  fireEvent.click(screen.getByRole('button', { name: 'Open AI assistant' }));
  expect(screen.getByText(/demo assistant · not a human representative/i)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Ask the EventSphere AI assistant' }), { target: { value: 'help' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByText(/I’m the EventSphere AI assistant, not a human representative/i)).toBeInTheDocument();
});

test('public navigation lets visitors sign in before applying as exhibitors', async () => {
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Become an exhibitor' }));

  expect(await screen.findByLabelText('Email address')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
});

test('requests, resends and verifies an account reactivation code from sign-in', async () => {
  const reactivateAccount = jest.spyOn(authApi, 'reactivateAccount').mockResolvedValue({
    data: { message: 'A verification code has been sent.' }
  });
  const resendReactivationOtp = jest.spyOn(authApi, 'resendReactivationOtp').mockResolvedValue({
    data: { message: 'A new reactivation code has been sent.' }
  });
  const verifyReactivationOtp = jest.spyOn(authApi, 'verifyReactivationOtp').mockResolvedValue({
    data: { message: 'Account reactivated successfully.' }
  });
  window.history.replaceState({}, '', '/login');
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Deactivated your account? Reactivate it' }));
  const emailInput = screen.getByLabelText('Email address', { selector: '#reactivation-email' });
  fireEvent.change(emailInput, { target: { value: 'alex@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send reactivation code' }));

  expect(await screen.findByText('A verification code has been sent.')).toBeInTheDocument();
  expect(reactivateAccount).toHaveBeenCalledWith({ email: 'alex@example.com' });

  fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
  expect(await screen.findByText('A new reactivation code has been sent.')).toBeInTheDocument();
  expect(resendReactivationOtp).toHaveBeenCalledWith({ email: 'alex@example.com' });

  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Account reactivated successfully.');
  expect(verifyReactivationOtp).toHaveBeenCalledWith({
    email: 'alex@example.com',
    otp: '123456'
  });
});

test('allows entering an account reactivation code already received by email', async () => {
  const verifyReactivationOtp = jest.spyOn(authApi, 'verifyReactivationOtp').mockResolvedValue({
    data: { message: 'Account reactivated successfully.' }
  });
  window.history.replaceState({}, '', '/login');
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Deactivated your account? Reactivate it' }));
  fireEvent.change(screen.getByLabelText('Email address', { selector: '#reactivation-email' }), {
    target: { value: 'alex@example.com' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Already have a verification code? Enter it' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify code' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Account reactivated successfully.');
  expect(verifyReactivationOtp).toHaveBeenCalledWith({
    email: 'alex@example.com',
    otp: '123456'
  });
});

test('public navigation opens the exhibitor application for attendees', async () => {
  jest.spyOn(authApi, 'getExhibitorStatus').mockResolvedValue({
    data: { applicationStatus: 'none' }
  });
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Become an exhibitor' }));

  const dialog = await screen.findByRole('dialog', { name: 'Become an exhibitor' });
  expect(await within(dialog).findByLabelText('Company name')).toBeInTheDocument();
  expect(within(dialog).getByText('alex@example.com')).toBeInTheDocument();
  expect(authApi.getExhibitorStatus).toHaveBeenCalledTimes(1);
});

test('shows the pending exhibitor status without allowing a duplicate application', async () => {
  jest.spyOn(authApi, 'getExhibitorStatus').mockResolvedValue({
    data: { applicationStatus: 'pending' }
  });
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Become an exhibitor' }));

  const dialog = await screen.findByRole('dialog', { name: 'Become an exhibitor' });
  expect(await within(dialog).findByRole('status')).toHaveTextContent('pending organizer approval');
  expect(within(dialog).queryByLabelText('Company name')).not.toBeInTheDocument();
});

test('allows retrying the exhibitor status check after an API error', async () => {
  const getExhibitorStatus = jest.spyOn(authApi, 'getExhibitorStatus')
    .mockRejectedValueOnce(new Error('Status unavailable'))
    .mockResolvedValueOnce({ data: { applicationStatus: 'none' } });
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: 'Become an exhibitor' }));

  const dialog = await screen.findByRole('dialog', { name: 'Become an exhibitor' });
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Status unavailable');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retry status check' }));

  expect(await within(dialog).findByLabelText('Company name')).toBeInTheDocument();
  expect(getExhibitorStatus).toHaveBeenCalledTimes(2);
});

test('opens Help and Support from the Contact navbar link and footer', async () => {
  render(<App />);

  const navbarHelpLink = screen.getByRole('link', { name: 'Contact' });
  expect(screen.getByRole('link', { name: 'Help & Support' })).toBeInTheDocument();
  fireEvent.click(navbarHelpLink);

  expect(await screen.findByRole('heading', { name: 'Help & Support' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Frequently asked questions' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Send us a message' })).toBeInTheDocument();
  expect(screen.getByTitle('Map showing Karachi, Pakistan')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Contact' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Help & Support' })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'hello@eventsphere.com' })).toHaveLength(2);
  expect(screen.getAllByRole('link', { name: '+92 300 000 0000' })).toHaveLength(2);

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alex Carter' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'alex@example.com' } });
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Event question' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'I have a question about an event.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit message' }));
  expect(screen.getByRole('status')).toHaveTextContent(/this demo did not send your message/i);
});

test('redirects the old contact URL to Help and Support', async () => {
  window.history.replaceState({}, '', '/contact');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Help & Support' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/help-support');
});

test('opens the About page from the navbar and footer links', async () => {
  render(<App />);

  const aboutLinks = screen.getAllByRole('link', { name: 'About Us' });
  expect(aboutLinks).toHaveLength(2);
  aboutLinks.forEach(link => expect(link).toHaveAttribute('href', '/about'));
  fireEvent.click(aboutLinks[0]);

  expect(await screen.findByRole('heading', { name: /events work better when everyone is connected/i })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /one platform for every part of your event/i })).toBeInTheDocument();
});

test('opens the events page from the navbar and footer links', async () => {
  render(<App />);

  const eventsLinks = screen.getAllByRole('link', { name: /explore events/i })
    .filter(link => link.getAttribute('href') === '/events');
  expect(eventsLinks).toHaveLength(2);
  eventsLinks.forEach(link => expect(link).toHaveAttribute('href', '/events'));
  fireEvent.click(eventsLinks[0]);

  expect(await screen.findByRole('heading', { name: 'Explore events' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: 'Tech Expo 2026' })).toBeInTheDocument();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search events' }), { target: { value: 'Berlin' } });
  expect(await screen.findByRole('heading', { name: 'Creative Industries Expo' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Tech Expo 2026' })).not.toBeInTheDocument();
});

test('shows the expanded event catalog and filters it by category', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Explore Events' }));

  expect(await screen.findByText('22 events')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Cybersecurity Leadership Forum' })).toBeInTheDocument();
  const eventImages = Array.from(document.querySelectorAll('.events-page .event-cover-image'));
  expect(eventImages).toHaveLength(22);
  expect(new Set(eventImages.map(image => image.getAttribute('src'))).size).toBe(22);
  fireEvent.click(screen.getByRole('button', { name: 'Sustainability' }));

  expect(screen.getByRole('heading', { name: 'Green Horizons Sustainability Expo' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Cybersecurity Leadership Forum' })).not.toBeInTheDocument();
});

test('signs in with the default organizer account and opens attendee management', async () => {
  render(<App />);
  fireEvent.click(screen.getAllByRole('link', { name: 'Login' })[0]);
  expect(screen.queryByText(/admin@eventsphere\.com/i)).not.toBeInTheDocument();
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'organizer@eventsphere.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Organizer@123' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('heading', { name: /welcome back, olivia/i }, { timeout: 5000 })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('eventsphere_user')).role).toBe('organizer');

  fireEvent.click(screen.getByRole('button', { name: 'Expos' }));
  expect(screen.getByRole('button', { name: 'Create event' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Create event' }));
  expect(screen.getByRole('heading', { name: 'Create expo' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  fireEvent.click(screen.getByRole('button', { name: 'Attendees' }));
  expect(await screen.findByRole('heading', { name: 'Attendee management' })).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Check in Ava Thompson' }));
  const avaRow = await screen.findByRole('row', { name: /Ava Thompson/ });
  await waitFor(() => expect(within(avaRow).getByText('Checked in')).toBeInTheDocument());
}, 10000);

test('attendee sign-in stays on the public homepage and exposes attendee account links', async () => {
  render(<App />);
  fireEvent.click(screen.getAllByRole('link', { name: 'Login' })[0]);
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'attendee@eventsphere.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Attendee@123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('heading', { name: 'Welcome Back, Alex Carter' })).toBeInTheDocument();
  expect(screen.getByText('Featured')).toBeInTheDocument();
  const shortcuts = document.querySelector('.attendee-shortcuts');
  expect(within(shortcuts).getByRole('link', { name: 'My Bookings' })).toBeInTheDocument();
  expect(within(shortcuts).getByRole('link', { name: 'My Tickets' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: "Open Alex Carter's profile menu" })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Login' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Register' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: "Open Alex Carter's profile menu" }));
  expect(screen.getByRole('menuitem', { name: 'My Registrations' })).toHaveAttribute('href', '/account/registrations');
  expect(await screen.findByText('Welcome Back, Alex Carter! 🎉')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss welcome message' }));
  expect(screen.queryByText('Welcome Back, Alex Carter! 🎉')).not.toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('eventsphere_user')).role).toBe('attendee');
});

test('refreshes the signed-in attendee profile from the profile API', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Cached Name',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({
    data: {
      user: {
        id: 'attendee-test',
        name: 'Server Profile Name',
        email: 'alex@example.com',
        role: 'attendee'
      }
    }
  });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Server Profile Name' })).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText('Full name')).toHaveValue('Server Profile Name'));
});

test('updates the signed-in attendee profile through the profile API', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: {} });
  const updateProfile = jest.spyOn(authApi, 'updateProfile').mockResolvedValue({
    data: { message: 'Profile updated successfully' }
  });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  await waitFor(() => expect(screen.queryByText(/refreshing your profile/i)).not.toBeInTheDocument());
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alex Updated' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByText('Your profile has been updated.')).toBeInTheDocument();
  expect(updateProfile).toHaveBeenCalledWith({ name: 'Alex Updated' });
  expect(JSON.parse(localStorage.getItem('eventsphere_user')).name).toBe('Alex Updated');
});

test('deactivates an account from profile settings after confirmation', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: {} });
  const deactivateAccount = jest.spyOn(authApi, 'deactivateAccount').mockResolvedValue({
    data: { message: 'Account deactivated successfully' }
  });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Deactivate account' }));
  const dialog = await screen.findByRole('dialog', { name: 'Deactivate your account?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Deactivate account' }));

  await waitFor(() => expect(deactivateAccount).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(localStorage.getItem('eventsphere_token')).toBeNull());
  expect(localStorage.getItem('eventsphere_refresh_token')).toBeNull();
  expect(window.location.pathname).toBe('/');
});

test('checks authenticated login status from account security settings', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: {} });
  const getAuthStatus = jest.spyOn(authApi, 'getAuthStatus').mockResolvedValue({
    data: { authenticated: true, userId: user.id, role: user.role }
  });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Check login status' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Authenticated as attendee.');
  expect(getAuthStatus).toHaveBeenCalledTimes(1);
});

test('changes password from account security and signs out after success', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: {} });
  const changePassword = jest.spyOn(authApi, 'changePassword').mockResolvedValue({
    data: { message: 'Password changed. Please login again.' }
  });
  const logout = jest.spyOn(authApi, 'logout').mockResolvedValue({ data: { message: 'Logged out' } });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  fireEvent.change(await screen.findByLabelText('Current password'), { target: { value: 'Current!Password1' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Secure!Password123' } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Secure!Password12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('The new passwords do not match.');
  expect(changePassword).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Secure!Password123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Password changed. Please login again.');
  expect(changePassword).toHaveBeenCalledWith({
    currentPassword: 'Current!Password1',
    newPassword: 'Secure!Password123'
  });
  expect(logout).toHaveBeenCalledWith('attendee-session');
  expect(localStorage.getItem('eventsphere_token')).toBeNull();
  expect(window.location.pathname).toBe('/login');
});

test('deletes an account only after password confirmation', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: {} });
  const deleteProfile = jest.spyOn(authApi, 'deleteProfile').mockResolvedValue({
    data: { message: 'Account deleted' }
  });
  jest.spyOn(authApi, 'logout').mockResolvedValue({ data: { message: 'Logged out' } });
  window.history.replaceState({}, '', '/account/profile');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Delete account permanently' }));
  const dialog = await screen.findByRole('dialog', { name: 'Permanently delete your account?' });
  fireEvent.change(within(dialog).getByLabelText('Current password'), { target: { value: 'Current!Password1' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete account' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Account deleted');
  expect(deleteProfile).toHaveBeenCalledWith({ password: 'Current!Password1' });
  expect(localStorage.getItem('eventsphere_token')).toBeNull();
  expect(window.location.pathname).toBe('/login');
});

test('submits exhibitor application without promoting the attendee before approval', async () => {
  const user = {
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'getExhibitorStatus').mockResolvedValue({
    data: { applicationStatus: 'none' }
  });
  const applyExhibitor = jest.spyOn(authApi, 'applyExhibitor').mockResolvedValue({
    data: {
      user,
      applicationStatus: 'pending',
      message: 'Request submitted'
    }
  });
  window.history.replaceState({}, '', '/attendee');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: 'Become an exhibitor' }));
  fireEvent.change(await screen.findByLabelText('Company name'), { target: { value: 'Northstar Events' } });
  fireEvent.change(screen.getByLabelText('Business category'), { target: { value: 'Technology' } });
  fireEvent.change(screen.getByLabelText('Preferred booth type'), { target: { value: 'Premium' } });
  fireEvent.change(screen.getByLabelText('Business description'), { target: { value: 'Northstar builds practical technology products for growing businesses.' } });
  fireEvent.change(screen.getByLabelText('Business address'), { target: { value: 'Main Boulevard, Karachi, Pakistan' } });
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+92 300 1234567' } });
  fireEvent.change(screen.getByLabelText('Products/services details'), { target: { value: 'We showcase enterprise software, automation tools, and support services.' } });
  fireEvent.change(screen.getByLabelText('Why do you want to become an exhibitor?'), { target: { value: 'We want to meet qualified buyers and grow our partner network.' } });
  fireEvent.click(screen.getByLabelText(/authorized to represent this company/i));
  fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));

  expect(await screen.findByText(/submitted and is pending organizer approval/i)).toBeInTheDocument();
  expect(applyExhibitor).toHaveBeenCalledWith(expect.objectContaining({
    companyName: 'Northstar Events',
    businessCategory: 'Technology',
    preferredBoothType: 'Premium',
    phoneNumber: '+92 300 1234567'
  }));
  expect(window.location.pathname).toBe('/attendee');
  expect(JSON.parse(localStorage.getItem('eventsphere_user')).role).toBe('attendee');
});

test.each([
  ['organizer', '/organizer/profile'],
  ['attendee', '/account/profile'],
  ['exhibitor', '/exhibitor/profile']
])('changes email from the separate profile dialog for %s accounts', async (role, path) => {
  const user = {
    id: `${role}-test`,
    name: 'Alex Carter',
    email: 'alex@example.com',
    company: 'Nova Exhibitions',
    role
  };
  localStorage.setItem('eventsphere_token', `${role}-session`);
  localStorage.setItem('eventsphere_user', JSON.stringify(user));
  jest.spyOn(authApi, 'myProfile').mockResolvedValue({ data: { user } });
  const changeEmail = jest.spyOn(authApi, 'changeEmail')
    .mockRejectedValueOnce(new Error('This email is already registered'))
    .mockResolvedValue({
    data: {
      message: 'OTP sent to your new email.',
      emailVerificationRequired: true,
      pendingEmail: 'new@example.com'
    }
  });
  const verifyEmailChange = jest.spyOn(authApi, 'verifyEmailChange').mockResolvedValue({
    data: { success: true, verified: true }
  });
  const resendEmailChangeOtp = jest.spyOn(authApi, 'resendEmailChangeOtp').mockResolvedValue({
    data: { Message: 'A new code was sent.' }
  });
  jest.spyOn(attendeeApi, 'getActivitySummary').mockResolvedValue({ data: { registrations: 0 } });
  window.history.replaceState({}, '', path);
  render(<App />);

  await waitFor(() => expect(screen.queryByText(/refreshing your profile/i)).not.toBeInTheDocument());
  fireEvent.click(screen.getByRole('button', { name: 'Change Email' }));
  const dialog = await screen.findByRole('dialog', { name: 'Change email' });
  expect(within(dialog).getByLabelText('Current email')).toHaveValue('alex@example.com');

  fireEvent.change(within(dialog).getByLabelText('New email'), { target: { value: 'new@example.com' } });
  fireEvent.change(within(dialog).getByLabelText('Confirm new email'), { target: { value: 'different@example.com' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Update email' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(/do not match/i);
  expect(changeEmail).not.toHaveBeenCalled();

  fireEvent.change(within(dialog).getByLabelText('Confirm new email'), { target: { value: 'new@example.com' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Update email' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('This email is already registered');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Update email' }));
  expect(await within(dialog).findByLabelText('Verification code')).toBeInTheDocument();
  expect(changeEmail).toHaveBeenCalledTimes(2);
  expect(changeEmail).toHaveBeenLastCalledWith({ newEmail: 'new@example.com' });

  fireEvent.click(within(dialog).getByRole('button', { name: 'Close change email dialog' }));
  fireEvent.click(screen.getByRole('button', { name: 'Change Email' }));
  const reopenedDialog = await screen.findByRole('dialog', { name: 'Change email' });
  expect(within(reopenedDialog).getByLabelText('Verification code')).toBeInTheDocument();

  fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Resend code' }));
  expect(resendEmailChangeOtp).toHaveBeenCalledWith({ email: 'new@example.com' });
  await waitFor(() => expect(within(reopenedDialog).getByRole('status')).toHaveTextContent(/A new code was sent/));
  fireEvent.change(within(reopenedDialog).getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Verify email' }));

  await waitFor(() => {
    expect(within(reopenedDialog).getByRole('status')).toHaveTextContent('Your email address has been updated.');
  });
  expect(verifyEmailChange).toHaveBeenCalledWith({ email: 'new@example.com', otp: '123456' });
  await waitFor(() => {
    expect(JSON.parse(localStorage.getItem('eventsphere_user')).email).toBe('new@example.com');
  });

  fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.getByLabelText('Email address')).toHaveValue('new@example.com'));
}, 10000);

test('sends a password-reset request from the forgot password page', async () => {
  window.history.replaceState({}, '', '/forgot-password');
  render(<App />);

  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'alex@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

  expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
  expect(screen.getByText(/if an account exists for alex@example\.com/i)).toBeInTheDocument();
  expect(screen.getByText('demo-reset-token')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'Continue to reset' }));
  expect(await screen.findByLabelText('Reset token')).toHaveValue('demo-reset-token');
});

test('resets the password only with a valid token', async () => {
  window.history.replaceState({}, '', '/reset-password?token=invalid-token');
  render(<App />);

  fireEvent.change(await screen.findByLabelText('New password'), { target: { value: 'NewPassword123' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'NewPassword123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/token is invalid or expired/i);
  fireEvent.change(screen.getByLabelText('Reset token'), { target: { value: 'demo-reset-token' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

  expect(await screen.findByRole('heading', { name: 'Password updated' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Continue to sign in' })).toHaveAttribute('href', '/login');
});

test('attendee registrations show an honest empty state and link to events', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'u-empty',
    name: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    role: 'attendee'
  }));
  render(<App />);

  fireEvent.click(screen.getByRole('button', { name: "Open Alex Carter's profile menu" }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'My Registrations' }));

  expect(await screen.findByRole('heading', { name: "You haven't registered for any events yet!" })).toBeInTheDocument();
  fireEvent.click(within(document.querySelector('.account-empty')).getByRole('link', { name: 'Explore Events' }));
  expect(await screen.findByRole('heading', { name: 'Explore events' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/events');
});

test('default attendee sees separate sample registration data without an issued ticket', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'u3',
    name: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    role: 'attendee'
  }));
  window.history.replaceState({}, '', '/account/registrations');
  render(<App />);

  expect(await screen.findByText('Sample preview data only. No booking or payment was created.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Green Horizons Sustainability Expo' })).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('link', { name: 'View Details' })[0]);

  expect(await screen.findByRole('heading', { name: 'Registration Details' })).toBeInTheDocument();
  expect(await screen.findByText('No ticket has been issued. A digital pass becomes available only after payment is verified.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Download PDF Ticket' })).not.toBeInTheDocument();
}, 15000);

test('attendee registrations can be filtered, sorted and opened with existing ticket tools', async () => {
  const futureEvent = {
    id: 'e4',
    title: 'Green Horizons Sustainability Expo',
    date: '2099-01-21',
    endDate: '2099-01-23',
    startTime: '09:00',
    location: 'Singapore Expo, Singapore',
    description: 'Explore practical climate solutions.',
    status: 'Published'
  };
  const pastEvent = {
    id: 'e1',
    title: 'Tech Expo 2026',
    date: '2000-10-18',
    endDate: '2000-10-20',
    startTime: '10:00',
    location: 'Dubai World Trade Centre',
    description: 'A technology showcase.',
    status: 'Published'
  };
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'u3',
    name: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    role: 'attendee'
  }));
  localStorage.setItem('eventsphere_expos', JSON.stringify([futureEvent, pastEvent]));
  localStorage.setItem('eventsphere_expo_catalog_version', '2027-20-event-catalog');
  localStorage.setItem('eventsphere_bookings', JSON.stringify([
    {
      id: 'reg-future',
      userId: 'u3',
      eventId: 'e4',
      eventTitle: futureEvent.title,
      eventDate: futureEvent.date,
      eventTime: futureEvent.startTime,
      eventLocation: futureEvent.location,
      fullName: 'Alex Carter',
      email: 'attendee@eventsphere.com',
      phone: '+1 555 123 4567',
      ticketType: 'VIP',
      quantity: 2,
      totalAmount: 150,
      currency: 'USD',
      paymentMethod: 'demo',
      paymentStatus: 'Demo payment verified — no charge',
      status: 'Confirmed',
      bookedAt: '2026-12-12T10:00:00.000Z',
      bookingReference: 'ESB-REG-FUTURE',
      isDemoPayment: true,
      tickets: [{ ticketId: 'ES-REG-FUTURE', verificationToken: 'future-ticket-token', checkedInAt: null }]
    },
    {
      id: 'reg-past',
      userId: 'u3',
      eventId: 'e1',
      eventTitle: pastEvent.title,
      eventDate: pastEvent.date,
      eventTime: pastEvent.startTime,
      eventLocation: pastEvent.location,
      fullName: 'Alex Carter',
      email: 'attendee@eventsphere.com',
      phone: '+1 555 123 4567',
      ticketType: 'General Admission',
      quantity: 1,
      totalAmount: 25,
      paymentStatus: 'Cancelled before payment',
      status: 'Cancelled',
      bookedAt: '2026-11-12T10:00:00.000Z',
      bookingReference: 'ESB-REG-PAST'
    }
  ]));
  window.history.replaceState({}, '', '/account/registrations');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'My Registrations' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: futureEvent.title })).toBeInTheDocument();
  const dateFilter = screen.getByLabelText('Filter registrations by event date');
  fireEvent.change(dateFilter, { target: { value: 'upcoming' } });
  expect(await screen.findByRole('heading', { name: futureEvent.title })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: pastEvent.title })).not.toBeInTheDocument();

  fireEvent.change(dateFilter, { target: { value: 'past' } });
  expect(await screen.findByRole('heading', { name: pastEvent.title })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: futureEvent.title })).not.toBeInTheDocument();
  fireEvent.change(dateFilter, { target: { value: 'all' } });

  fireEvent.change(screen.getByLabelText('Sort registrations'), { target: { value: 'oldest' } });
  expect(Array.from(document.querySelectorAll('.registration-card h2')).map(heading => heading.textContent))
    .toEqual([pastEvent.title, futureEvent.title]);
  fireEvent.change(screen.getByLabelText('Sort registrations'), { target: { value: 'newest' } });
  fireEvent.change(screen.getByLabelText('Filter registrations by status'), { target: { value: 'Confirmed' } });
  expect(screen.getByRole('heading', { name: futureEvent.title })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: pastEvent.title })).not.toBeInTheDocument();

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search by event name' }), { target: { value: 'not an event' } });
  expect(await screen.findByRole('heading', { name: 'No matching registrations' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search by event name' }), { target: { value: 'Green Horizons' } });
  fireEvent.click(await screen.findByRole('link', { name: 'View Details' }));

  expect(await screen.findByRole('heading', { name: 'Registration Details' })).toBeInTheDocument();
  expect(await screen.findByText('Singapore Expo, Singapore')).toBeInTheDocument();
  expect(within(document.querySelector('.registration-detail-grid')).getByText('Alex Carter')).toBeInTheDocument();
  expect(screen.getByText('ES-REG-FUTURE')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View Ticket' })).toHaveAttribute('href', '#digital-ticket');
  expect(screen.getByRole('button', { name: 'Download PDF Ticket' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View QR Code' })).toBeInTheDocument();
}, 15000);

test('returns an attendee to the exact event URL and completes the demo ticket flow', async () => {
  const event = {
    id: 'e4',
    title: 'Green Horizons Sustainability Expo',
    theme: 'Technology',
    description: 'Explore practical climate solutions.',
    date: '2099-01-21',
    endDate: '2099-01-23',
    startTime: '09:00',
    location: 'Singapore Expo, Singapore',
    status: 'Published',
    currency: 'PKR',
    ticketTypes: [{ id: 'general-admission', name: 'General', price: 1000, capacity: 100 }]
  };
  const confirmedBooking = {
    id: 'booking-1',
    userId: 'u3',
    eventId: event.id,
    eventTitle: event.title,
    eventDate: event.date,
    eventTime: event.startTime,
    eventLocation: event.location,
    fullName: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    phone: '+1 555 123 4567',
    ticketType: 'General',
    quantity: 1,
    pricePerTicket: 1000,
    totalAmount: 1000,
    currency: 'PKR',
    paymentMethod: 'JazzCash (Demo)',
    paymentStatus: 'Paid',
    status: 'Confirmed',
    bookedAt: '2026-12-12T10:00:00.000Z',
    bookingReference: 'ESB-REG-FUTURE',
    transactionId: 'ESD-REG-FUTURE',
    isDemoPayment: true,
    tickets: [{ ticketId: 'ES-REG-FUTURE', verificationToken: 'a'.repeat(64), checkedInAt: null }]
  };
  jest.spyOn(authApi, 'login').mockResolvedValue({
    data: {
      user: { id: 'u3', name: 'Alex Carter', email: 'attendee@eventsphere.com', role: 'attendee' },
      token: 'attendee-session'
    }
  });
  jest.spyOn(authApi, 'getExhibitorStatus').mockResolvedValue({ data: { applicationStatus: 'none' } });
  jest.spyOn(expoApi, 'list').mockResolvedValue({ data: [event] });
  jest.spyOn(expoApi, 'get').mockResolvedValue({ data: { ...event, registered: false } });
  jest.spyOn(bookingApi, 'getAvailability').mockResolvedValue({
    data: [{ ticketTypeId: 'general-admission', available: 100 }]
  });
  jest.spyOn(bookingApi, 'create').mockResolvedValue({
    data: { ...confirmedBooking, status: 'Pending Payment', paymentStatus: 'Pending', tickets: [] }
  });
  jest.spyOn(bookingApi, 'createDemoPayment').mockResolvedValue({ data: confirmedBooking });
  jest.spyOn(bookingApi, 'get').mockResolvedValue({ data: confirmedBooking });
  jest.spyOn(bookingApi, 'list').mockResolvedValue({ data: [confirmedBooking] });
  window.history.replaceState({}, '', '/events?topic=technology#events-heading');
  render(<App />);

  fireEvent.click(screen.getAllByRole('link', { name: 'Login' })[0]);
  fireEvent.change(await screen.findByLabelText('Email address'), { target: { value: 'attendee@eventsphere.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Attendee@123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(await screen.findByRole('heading', { name: 'Explore events' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/events');
  expect(window.location.search).toBe('?topic=technology');
  expect(window.location.hash).toBe('#events-heading');

  const eventCard = (await screen.findByRole('heading', { name: 'Green Horizons Sustainability Expo' })).closest('article');
  fireEvent.click(within(eventCard).getByRole('link', { name: /view event details/i }));
  expect(await screen.findByRole('heading', { name: 'Green Horizons Sustainability Expo' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: /register now/i }));
  expect(await screen.findByRole('heading', { name: 'Make this event yours.' })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+1 555 123 4567' } });
  fireEvent.click(screen.getByRole('button', { name: /review order/i }));
  expect(await screen.findByRole('heading', { name: 'Order summary' })).toBeInTheDocument();
  expect(bookingApi.create).toHaveBeenCalledWith(expect.objectContaining({
    eventId: event.id,
    ticketTypeId: 'general-admission',
    quantity: 1
  }));
  expect(screen.getByText(/demo payment system/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /pay now \(demo\)/i }));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Your digital passes are ready.' })).toBeInTheDocument(), { timeout: 5000 });
  expect(bookingApi.createDemoPayment).toHaveBeenCalledWith('booking-1', { method: 'jazzcash' });
  expect(screen.getByText('ESD-REG-FUTURE')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: "Open Alex Carter's profile menu" }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'My Tickets' }));
  expect(await screen.findByRole('heading', { name: 'My Tickets' })).toBeInTheDocument();
  expect(await screen.findByText(confirmedBooking.tickets[0].ticketId)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View QR Code' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download PDF Ticket' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Print Ticket' })).toBeInTheDocument();
}, 15000);

test('attendee registration authenticates and returns to the previous public page', async () => {
  window.history.replaceState({}, '', '/events?topic=creative#events-heading');
  render(<App />);

  fireEvent.click(screen.getAllByRole('link', { name: 'Register' })[0]);
  fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Jamie Rivera' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'jamie@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Experiences123' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '000000' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/invalid or expired/i);
  fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
  expect(await screen.findByRole('status')).toHaveTextContent(/new verification code has been sent/i);
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));

  expect(await screen.findByRole('heading', { name: 'Explore events' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/events');
  expect(window.location.search).toBe('?topic=creative');
  expect(window.location.hash).toBe('#events-heading');
  expect(await screen.findByText('Welcome to EventSphere!')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('eventsphere_user'))).toMatchObject({
    name: 'Jamie Rivera',
    role: 'attendee'
  });
});

test('attendee registration returns an unauthenticated visitor to the event booking form', async () => {
  window.history.replaceState({}, '', '/events/e4/book');
  render(<App />);

  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/login');
  expect(window.history.state?.usr?.from?.pathname).toBe('/events/e4/book');
  fireEvent.click(screen.getByRole('link', { name: /create an account/i }));
  expect(window.location.pathname).toBe('/register');
  expect(window.history.state?.usr?.from?.pathname).toBe('/events/e4/book');
  fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Riley Chen' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'riley@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Experiences123' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));

  expect(await screen.findByText('Welcome to EventSphere!')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/events/e4/book');
  expect(await screen.findByRole('heading', { name: 'Make this event yours.' })).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('eventsphere_user'))).toMatchObject({
    name: 'Riley Chen',
    role: 'attendee'
  });
}, 15000);

test('booking API loads the signed-in attendee bookings from the backend', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-one',
    name: 'Jamie Rivera',
    email: 'jamie@example.com',
    role: 'attendee'
  }));
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce({ ok: true, json: async () => ({ Bookings: [] }) })
    .mockResolvedValueOnce({ ok: false, status: 403, json: async () => ({ Message: 'Forbidden' }) });

  await expect(bookingApi.list()).resolves.toMatchObject({ data: [] });
  expect(fetchMock).toHaveBeenLastCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/ticket-bookings',
    expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-session' })
    })
  );

  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'organizer-one',
    name: 'Organizer',
    email: 'organizer@example.com',
    role: 'organizer'
  }));
  await expect(bookingApi.list()).rejects.toMatchObject({ status: 403, message: 'Forbidden' });
});

test('public ticket verification shows demo status without attendee details', async () => {
  const verificationToken = 'a'.repeat(64);
  jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      valid: false,
      ticket: {
        eventTitle: 'Green Horizons Sustainability Expo',
        ticketId: 'ES-TEST-123',
        status: 'Demo pass — not valid for real-world entry'
      }
    })
  });
  window.history.replaceState({}, '', `/verify-ticket/${verificationToken}`);
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Ticket is not valid for entry' })).toBeInTheDocument();
  expect(screen.getByText('Green Horizons Sustainability Expo')).toBeInTheDocument();
  expect(screen.getByText('ES-TEST-123')).toBeInTheDocument();
  expect(screen.getByText('Demo pass — not valid for real-world entry')).toBeInTheDocument();
  expect(screen.queryByText('Private Attendee Name')).not.toBeInTheDocument();
  expect(screen.queryByText('private@example.com')).not.toBeInTheDocument();
});

test('organizer sees paid ticket sales and checks in each pass once', async () => {
  const verificationToken = 'organizer-ticket-verification-token';
  localStorage.setItem('eventsphere_token', 'organizer-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'organizer-1',
    name: 'Organizer',
    email: 'organizer@example.com',
    role: 'organizer'
  }));
  localStorage.setItem('eventsphere_bookings', JSON.stringify([{
    id: 'organizer-booking',
    userId: 'attendee-1',
    fullName: 'Morgan Lee',
    email: 'morgan@example.com',
    eventId: 'e4',
    eventTitle: 'Green Horizons Sustainability Expo',
    ticketType: 'General Admission',
    quantity: 1,
    status: 'Confirmed',
    paymentStatus: 'Demo payment verified — no charge',
    isDemoPayment: true,
    bookedAt: '2026-12-01T10:00:00.000Z',
    tickets: [{ ticketId: 'ES-ORGANIZER-1', verificationToken, checkedInAt: null }]
  }]));
  window.history.replaceState({}, '', '/organizer/attendees');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Attendee management' })).toBeInTheDocument();
  const attendeeRow = await screen.findByRole('row', { name: /Morgan Lee.*Green Horizons Sustainability Expo/i });
  expect(within(attendeeRow).getByText('Demo payment verified — no charge')).toBeInTheDocument();
  fireEvent.click(within(attendeeRow).getByRole('button', { name: 'Check in Morgan Lee' }));
  await waitFor(() => expect(within(screen.getByRole('row', { name: /Morgan Lee.*Green Horizons Sustainability Expo/i })).getByText('Checked in')).toBeInTheDocument(), { timeout: 5000 });
}, 15000);

test('opens the organizer profile details from the sidebar profile button', async () => {
  render(<App />);
  fireEvent.click(screen.getAllByRole('link', { name: 'Login' })[0]);
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));

  fireEvent.click(await screen.findByRole('button', { name: "Open Olivia Martin's profile" }));
  expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
  expect(screen.getByLabelText('Full name')).toHaveValue('Olivia Martin');
  expect(screen.getByLabelText('Email address')).toHaveValue('organizer@eventsphere.com');
  expect(screen.getByText('Account type')).toBeInTheDocument();
  expect(screen.getAllByText('Organizer')).toHaveLength(2);

  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Olivia Rivera' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(JSON.parse(localStorage.getItem('eventsphere_user')).name).toBe('Olivia Rivera'));
});

test('uploads, previews and saves a valid exhibitor company logo', async () => {
  localStorage.setItem('eventsphere_token', 'test-session-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'exhibitor-test',
    name: 'Nova Exhibitions',
    email: 'nova@example.com',
    role: 'exhibitor',
    company: 'Nova Exhibitions'
  }));
  window.history.replaceState({}, '', '/exhibitor/profile');
  render(<App />);

  const fileInput = screen.getByLabelText('Company logo image');
  const invalidFile = new File(['not an image'], 'logo.svg', { type: 'image/svg+xml' });
  fireEvent.change(fileInput, { target: { files: [invalidFile] } });
  expect(screen.getByRole('alert')).toHaveTextContent(/choose a png, jpg or webp image/i);

  const validFile = new File(['logo image data'], 'logo.png', { type: 'image/png' });
  fireEvent.change(fileInput, { target: { files: [validFile] } });
  const preview = await screen.findByRole('img', { name: 'Logo for Nova Exhibitions' });
  expect(preview.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
  await waitFor(() => expect(JSON.parse(localStorage.getItem('eventsphere_user')).logo).toMatch(/^data:image\/png;base64,/));
});

test('publishes an in-app announcement from the organizer updates page', async () => {
  localStorage.setItem('eventsphere_token', 'test-session-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'organizer-test',
    name: 'Olivia Martin',
    email: 'organizer@example.com',
    role: 'organizer'
  }));
  window.history.replaceState({}, '', '/organizer/communications');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Event updates & announcements' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Announcement title'), { target: { value: 'Updated event agenda' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'The keynote room has changed to Main Hall.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Publish announcement' }));

  expect(await screen.findByText('Updated event agenda')).toBeInTheDocument();
  expect(screen.getByText('The keynote room has changed to Main Hall.')).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem('eventsphere_notifications'))[0]).toMatchObject({
    title: 'Updated event agenda',
    type: 'Announcement'
  });
});

test.each([
  ['attendee', '/attendee'],
  ['exhibitor', '/exhibitor'],
  ['organizer', '/organizer']
])('logs out a %s to the home page', async (role, path) => {
  localStorage.setItem('eventsphere_token', 'test-session-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: `${role}-test`,
    name: 'Alex Carter',
    email: 'alex@example.com',
    role
  }));
  window.history.replaceState({}, '', path);
  render(<App />);

  expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

  expect(await screen.findByRole('heading', { name: /every event/i })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/');
  expect(localStorage.getItem('eventsphere_token')).toBeNull();
  expect(localStorage.getItem('eventsphere_user')).toBeNull();
});

test('clears local session and reports failure when server logout is unavailable', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  jest.spyOn(authApi, 'logout').mockRejectedValueOnce(new Error('Server unavailable'));
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: "Open Alex Carter's profile menu" }));
  fireEvent.click(screen.getByRole('menuitem', { name: /logout/i }));

  expect(await screen.findByText(/server could not complete logout: server unavailable/i)).toBeInTheDocument();
  expect(localStorage.getItem('eventsphere_token')).toBeNull();
  expect(localStorage.getItem('eventsphere_user')).toBeNull();
});

test('logs an attendee out from all devices through the profile menu', async () => {
  localStorage.setItem('eventsphere_token', 'attendee-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-test',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  }));
  const logoutAll = jest.spyOn(authApi, 'logoutAll');
  render(<App />);

  fireEvent.click(await screen.findByRole('button', { name: "Open Alex Carter's profile menu" }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Log out all devices' }));

  expect(logoutAll).toHaveBeenCalledWith('attendee-session');
  expect(await screen.findByRole('heading', { name: /every event/i })).toBeInTheDocument();
  expect(localStorage.getItem('eventsphere_token')).toBeNull();
  expect(localStorage.getItem('eventsphere_user')).toBeNull();
});

test('public registration hides the account type selector regardless of role query', async () => {
  window.history.replaceState({}, '', '/register?role=exhibitor');
  render(<App />);

  expect(await screen.findByText(/discover experiences worth sharing/i)).toBeInTheDocument();
  expect(screen.queryByLabelText('Account type')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Company name')).not.toBeInTheDocument();
});

test('submits an attendee registration to the backend even with an exhibitor role query', async () => {
  window.history.replaceState({}, '', '/register?role=exhibitor');
  const register = jest.spyOn(authApi, 'register').mockResolvedValue({ data: { success: true } });
  render(<App />);

  expect(await screen.findByLabelText('Full name')).toBeInTheDocument();
  expect(screen.queryByLabelText('Account type')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Taylor Morgan' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'taylor@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Experiences123' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  expect(register).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Taylor Morgan',
    email: 'taylor@example.com',
    password: 'Experiences123',
    role: 'attendee'
  }));
});

test('opens the attendee workspace from the legacy attendee dashboard route', async () => {
  window.history.replaceState({}, '', '/attendee');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'a1',
    name: 'Alex Attendee',
    email: 'attendee@eventsphere.com',
    role: 'attendee'
  }));
  localStorage.setItem('eventsphere_token', 'demo-attendee-token');
  render(<App />);

  expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/attendee');
});

test('redirects a signed-out visitor away from the organizer dashboard', async () => {
  window.history.replaceState({}, '', '/organizer');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
});

test('migrates a legacy admin session to the organizer workspace', async () => {
  localStorage.setItem('eventsphere_token', 'legacy-admin-session');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'legacy-admin',
    name: 'Olivia Martin',
    email: 'admin@eventsphere.com',
    role: 'admin'
  }));
  window.history.replaceState({}, '', '/admin/booths');
  render(<App />);

  expect(await screen.findByText('Organizer workspace')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/organizer');
  expect(JSON.parse(localStorage.getItem('eventsphere_user')).role).toBe('organizer');
});
