import { authApi } from './authApi';
import { authRequest } from './apiClient';

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('verifies an email OTP through the configured auth API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ verified: true })
  });

  await authApi.verifyOtp({ email: 'alex@example.com', otp: '123456' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/verify-otp',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'alex@example.com', otp: '123456' })
    })
  );
});

test('resends an email OTP through the live auth API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'A new verification code has been sent.' })
  });

  await authApi.resendOtp({ email: 'alex@example.com' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/resend-otp',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'alex@example.com' })
    })
  );
});

test('requests a password-reset OTP through the live auth API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Reset code sent.' })
  });

  await authApi.forgotPassword({ email: 'alex@example.com' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/forgot-password',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'alex@example.com' })
    })
  );
});

test('resets a password through the live auth API with the email and OTP', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ success: true })
  });

  await authApi.resetPassword({
    email: 'alex@example.com',
    otp: '654321',
    password: 'new-password'
  });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/reset-password',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        email: 'alex@example.com',
        otp: '654321',
        password: 'new-password'
      })
    })
  );
});

test('loads the signed-in profile from the live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      _id: 'user-1',
      name: 'Alex Carter',
      email: 'alex@example.com',
      role: 'Attendee'
    })
  });

  const response = await authApi.myProfile();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/myprofile',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({
    _id: 'user-1',
    id: 'user-1',
    name: 'Alex Carter',
    email: 'alex@example.com',
    role: 'attendee'
  });
});

test('loads authenticated session status from the live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Authenticated: true, UserId: 'user-1', Role: 'Attendee' })
  });

  const response = await authApi.getAuthStatus();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/auth-status',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({
    authenticated: true,
    userId: 'user-1',
    role: 'attendee'
  });
});

test('changes the password through the authenticated live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Password changed. Please login again.' })
  });

  const response = await authApi.changePassword({
    currentPassword: 'Current!Password1',
    newPassword: 'Secure!Password123'
  });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/change-password',
    expect.objectContaining({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({
        currentPassword: 'Current!Password1',
        newPassword: 'Secure!Password123'
      })
    })
  );
  expect(response.data).toEqual({ message: 'Password changed. Please login again.' });
});

test('deletes the authenticated account with password confirmation', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Account deleted' })
  });

  const response = await authApi.deleteProfile({ password: 'Current!Password1' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/delete-profile',
    expect.objectContaining({
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({ password: 'Current!Password1' })
    })
  );
  expect(response.data).toEqual({ message: 'Account deleted' });
});

test('verifies an email change through the live auth API with the session token', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ success: true, verified: true })
  });
  const payload = { email: 'new@example.com', otp: '123456' };

  await authApi.verifyEmailChange(payload);

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/verify-email-change',
    expect.objectContaining({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify(payload)
    })
  );
});

test('starts an authenticated email-change request through the live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      Message: 'OTP sent.',
      EmailVerificationRequired: true,
      PendingEmail: 'new@example.com'
    })
  });

  const response = await authApi.changeEmail({ newEmail: 'new@example.com' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/change-email',
    expect.objectContaining({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({ newEmail: 'new@example.com' })
    })
  );
  expect(response.data).toEqual({
    message: 'OTP sent.',
    emailVerificationRequired: true,
    pendingEmail: 'new@example.com'
  });
});

test('uses the deployed profile email flow when the new email route is not deployed yet', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ Message: 'Route not found' })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        Message: 'OTP sent.',
        EmailVerificationRequired: true,
        User: {
          _id: 'user-1',
          name: 'Alex Carter',
          email: 'alex@example.com',
          pendingEmail: 'new@example.com',
          role: 'Attendee'
        }
      })
    });

  const response = await authApi.changeEmail({ newEmail: 'new@example.com' });

  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    'https://event-sphere-backend-mauve.vercel.app/auth/change-email',
    expect.objectContaining({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({ newEmail: 'new@example.com' })
    })
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'https://event-sphere-backend-mauve.vercel.app/auth/update-profile',
    expect.objectContaining({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({ email: 'new@example.com' })
    })
  );
  expect(response.data).toEqual({
    message: 'OTP sent.',
    emailVerificationRequired: true,
    user: {
      _id: 'user-1',
      id: 'user-1',
      name: 'Alex Carter',
      email: 'alex@example.com',
      pendingEmail: 'new@example.com',
      role: 'attendee'
    },
    pendingEmail: 'new@example.com'
  });
});

test('submits exhibitor applications to the authenticated live API and refreshes the profile', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    status: 201,
    json: async () => ({ Message: 'Request submitted', Status: 'pending' })
  });

  const response = await authApi.applyExhibitor({ company: 'Northstar Events' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/apply-exhibitor',
    expect.objectContaining({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify({ companyName: 'Northstar Events' })
    })
  );
  expect(response.data).toEqual({
    applicationStatus: 'pending',
    message: 'Request submitted'
  });
});

test('loads the authenticated exhibitor request status from the live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Status: 'Pending' })
  });

  const response = await authApi.getExhibitorStatus();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/exhibitor-status',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({ applicationStatus: 'pending' });
});

test('deactivates the authenticated account through the live auth API', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Account deactivated successfully' })
  });

  const response = await authApi.deactivateAccount();

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/deactivate-account',
    expect.objectContaining({
      method: 'PUT',
      headers: { Authorization: 'Bearer live-token' },
      body: undefined
    })
  );
  expect(response.data).toEqual({ message: 'Account deactivated successfully' });
});

test('reactivates an account through the live auth API with its email', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'A verification code has been sent.' })
  });

  const response = await authApi.reactivateAccount({ email: ' alex@example.com ' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/reactivate-account',
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com' })
    })
  );
  expect(response.data).toEqual({ message: 'A verification code has been sent.' });
});

test('resends an account reactivation OTP through the live auth API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'A new reactivation code has been sent.' })
  });

  const response = await authApi.resendReactivationOtp({ email: 'alex@example.com' });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/resend-reactivation-otp',
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com' })
    })
  );
  expect(response.data).toEqual({ message: 'A new reactivation code has been sent.' });
});

test('verifies an account reactivation OTP through the live auth API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ Message: 'Account reactivated successfully.' })
  });

  const response = await authApi.verifyReactivationOtp({
    email: 'alex@example.com',
    otp: ' 123456 '
  });

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/verify-reactivation-otp',
    expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alex@example.com', otp: '123456' })
    })
  );
  expect(response.data).toEqual({ message: 'Account reactivated successfully.' });
});

test('updates a profile through the live auth API with the session token', async () => {
  localStorage.setItem('eventsphere_token', 'live-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({
      Message: 'Profile updated.',
      EmailVerificationRequired: false,
      User: {
        _id: 'user-1',
        name: 'Alex Carter',
        email: 'alex@example.com',
        role: 'Attendee'
      }
    })
  });
  const payload = { name: 'Alex Carter' };

  const response = await authApi.updateProfile(payload);

  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/auth/update-profile',
    expect.objectContaining({
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer live-token'
      },
      body: JSON.stringify(payload)
    })
  );
  expect(response.data).toEqual({
    message: 'Profile updated.',
    emailVerificationRequired: false,
    user: {
      _id: 'user-1',
      id: 'user-1',
      name: 'Alex Carter',
      email: 'alex@example.com',
      role: 'attendee'
    }
  });
});

test('logs in through the live auth API and loads the profile with its token', async () => {
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ Token: 'live-token' })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ _id: 'user-1', name: 'Alex Carter', email: 'alex@example.com', role: 'Attendee' })
    });

  const response = await authApi.login({ email: 'alex@example.com', password: 'password' });

  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    'https://event-sphere-backend-mauve.vercel.app/auth/login',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'alex@example.com', password: 'password' })
    })
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'https://event-sphere-backend-mauve.vercel.app/auth/myprofile',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
  expect(response.data).toEqual({
    user: { _id: 'user-1', id: 'user-1', name: 'Alex Carter', email: 'alex@example.com', role: 'attendee' },
    token: 'live-token'
  });
});

test.each([
  ['logout', authApi.logout, '/auth/logout'],
  ['logout all', authApi.logoutAll, '/auth/logout-all']
])('%s sends the session token to the live auth API', async (_name, logout, path) => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Signed out.' })
  });

  await logout('live-token');

  expect(fetchMock).toHaveBeenCalledWith(
    `https://event-sphere-backend-mauve.vercel.app${path}`,
    expect.objectContaining({
      method: 'POST',
      headers: { Authorization: 'Bearer live-token' }
    })
  );
});

test('refreshes an expired session through the live auth API and retries with the new token', async () => {
  localStorage.setItem('eventsphere_token', 'expired-token');
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ Message: 'Token expired' })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ Token: 'refreshed-token' })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ profile: true })
    });

  const response = await authRequest('GET', '/auth/myprofile');

  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'https://event-sphere-backend-mauve.vercel.app/auth/refresh',
    expect.objectContaining({
      method: 'POST',
      credentials: 'include'
    })
  );
  expect(fetchMock).toHaveBeenNthCalledWith(
    3,
    'https://event-sphere-backend-mauve.vercel.app/auth/myprofile',
    expect.objectContaining({
      method: 'GET',
      headers: { Authorization: 'Bearer refreshed-token' }
    })
  );
  expect(response.data).toEqual({ profile: true });
  expect(localStorage.getItem('eventsphere_token')).toBe('refreshed-token');
});
