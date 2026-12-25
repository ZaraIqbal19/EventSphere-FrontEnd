import { authApi } from './authApi';

afterEach(() => {
  jest.restoreAllMocks();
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
