import { mockApi } from './mockApi';
import { expos as catalog, booths as boothCatalog } from '../mock-data/core';
import { walletLedger } from './walletLedger';

const profile = {
  accountId: 'attendee-1',
  company: 'Northstar Events',
  contact: 'Alex Carter',
  email: 'attendee@example.com',
  category: 'General',
  status: 'Pending'
};

function setSession(role, user = {}) {
  localStorage.setItem('eventsphere_token', 'test-session-token');
  localStorage.setItem('eventsphere_user', JSON.stringify({
    id: 'attendee-1',
    name: 'Alex Carter',
    email: 'attendee@example.com',
    role,
    ...user
  }));
}

beforeEach(() => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  localStorage.removeItem('eventsphere_exhibitors');
  localStorage.removeItem('eventsphere_expos');
  localStorage.removeItem('eventsphere_expo_catalog_version');
  localStorage.removeItem('eventsphere_bookings');
  localStorage.removeItem('eventsphere_attendees');
  localStorage.removeItem('eventsphere_floorBooths');
  localStorage.removeItem('eventsphere_floors');
  localStorage.removeItem('eventsphere_boothPayments');
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
});

afterEach(() => {
  localStorage.removeItem('eventsphere_token');
  localStorage.removeItem('eventsphere_user');
  localStorage.removeItem('eventsphere_exhibitors');
  localStorage.removeItem('eventsphere_expos');
  localStorage.removeItem('eventsphere_expo_catalog_version');
  localStorage.removeItem('eventsphere_bookings');
  localStorage.removeItem('eventsphere_attendees');
  localStorage.removeItem('eventsphere_floorBooths');
  localStorage.removeItem('eventsphere_floors');
  localStorage.removeItem('eventsphere_boothPayments');
  localStorage.removeItem('eventsphere_wallet_ledger_v1');
});

test('provides at least 20 additional published events across five or more categories', async () => {
  const addedEvents = catalog.slice(3);
  const categories = new Set(addedEvents.map(event => event.theme));

  expect(addedEvents).toHaveLength(20);
  expect(new Set(addedEvents.map(event => event.title)).size).toBe(20);
  expect(categories.size).toBeGreaterThanOrEqual(5);
  addedEvents.forEach(event => {
    expect(event).toEqual(expect.objectContaining({
      id: expect.any(String),
      title: expect.any(String),
      date: expect.any(String),
      endDate: expect.any(String),
      location: expect.any(String),
      theme: expect.any(String),
      status: 'Published',
      attendees: expect.any(Number),
      exhibitors: expect.any(Number),
      description: expect.any(String)
    }));
    expect(Date.parse(event.date)).not.toBeNaN();
    expect(Date.parse(event.endDate)).not.toBeNaN();
  });
});

test('adds the new catalog to saved events without overwriting edits or reviving deletions', async () => {
  localStorage.setItem('eventsphere_expos', JSON.stringify([
    { ...catalog[0], title: 'Organizer-edited tech event' },
    { id: 'custom-event', title: 'Custom event', status: 'Published' }
  ]));

  const migrated = await mockApi.request('get', 'expos');
  expect(migrated.data.find(event => event.id === catalog[0].id).title).toBe('Organizer-edited tech event');
  expect(migrated.data.some(event => event.id === 'custom-event')).toBe(true);
  expect(migrated.data.some(event => event.id === 'e23')).toBe(true);

  await mockApi.request('delete', 'expos', null, 'e4');
  const afterDelete = await mockApi.request('get', 'expos');
  expect(afterDelete.data.some(event => event.id === 'e4')).toBe(false);
  expect(afterDelete.data.some(event => event.id === 'custom-event')).toBe(true);
});

test('rejects exhibitor profile creation without authentication', async () => {
  await expect(mockApi.request('post', 'exhibitors', profile)).rejects.toMatchObject({ status: 401 });
});

test('rejects exhibitor profile creation for a non-attendee role', async () => {
  setSession('organizer');

  await expect(mockApi.request('post', 'exhibitors', profile)).rejects.toMatchObject({ status: 403 });
});

test('requires organizer approval before an exhibitor can book a booth', async () => {
  setSession('exhibitor', { company: 'Pending Company' });
  localStorage.setItem('eventsphere_exhibitors', JSON.stringify([{
    id: 'pending-application',
    accountId: 'attendee-1',
    company: 'Pending Company',
    status: 'Pending'
  }]));

  await expect(mockApi.request('begin', 'boothPayments', {
    floorId: 'floor-ground',
    boothId: 'booth-a01'
  })).rejects.toMatchObject({ status: 403 });
});

test('settles PKR wallet booth payments and refunds them when a booking is cancelled', async () => {
  setSession('exhibitor', { company: 'Nova Exhibitions', walletBalance: 10000 });
  const exhibitor = { id: 'attendee-1', name: 'Nova Exhibitions', role: 'exhibitor', walletBalance: 10000 };
  const organizer = { id: 'u4', name: 'Olivia Martin', role: 'organizer', walletBalance: 0 };

  const pendingResponse = await mockApi.request('begin', 'boothPayments', {
    floorId: 'floor-ground',
    boothId: 'booth-a01'
  });
  const pending = pendingResponse.data.payment;
  expect(pending).toMatchObject({
    status: 'Pending',
    bookingStatus: 'Pending',
    eventName: 'Tech Expo 2026',
    boothNumber: 'A01',
    amount: 1200,
    currency: 'PKR',
    isDemoPayment: true
  });
  expect(pending.transactionId).toMatch(/^DEMO-TXN-/);
  expect(pendingResponse.data.booth.status).toBe('Reserved');

  await expect(mockApi.request('begin', 'boothPayments', {
    floorId: 'floor-ground',
    boothId: 'booth-a01'
  })).rejects.toMatchObject({ status: 409 });

  const charge = walletLedger.reserveTransfer({
    reference: `booth:${pending.bookingId}`,
    type: 'booth-purchase',
    debits: [{ account: exhibitor, amount: 1200 }],
    credits: [{ account: organizer, amount: 1200 }]
  });
  const successfulResponse = await mockApi.request('pay', 'boothPayments', {
    paymentMethod: 'EventSphere Wallet (Demo)',
    outcome: 'Successful',
    walletTransactionId: charge.id
  }, pending.bookingId);
  walletLedger.commitTransfer(charge.id);
  expect(successfulResponse.data.payment).toMatchObject({
    status: 'Successful',
    bookingStatus: 'Confirmed',
    paymentMethod: 'EventSphere Wallet (Demo)'
  });
  expect(successfulResponse.data.booth).toMatchObject({
    id: 'booth-a01',
    status: 'Booked',
    exhibitor: 'Nova Exhibitions'
  });

  const refund = walletLedger.reserveRefund({
    reference: `booth-refund:${pending.bookingId}`,
    originalReference: `booth:${pending.bookingId}`,
    type: 'booth-refund',
    source: organizer,
    destination: exhibitor,
    amount: 1200
  });
  const refundedResponse = await mockApi.request('refund', 'boothPayments', {
    walletTransactionId: refund.id
  }, pending.bookingId);
  walletLedger.commitTransfer(refund.id);
  expect(refundedResponse.data.payment.status).toBe('Refunded');
  expect(refundedResponse.data.booth).toMatchObject({
    id: 'booth-a01',
    status: 'Available',
    exhibitor: ''
  });
  expect(walletLedger.snapshot(exhibitor).balanceCents).toBe(1000000);
  expect(walletLedger.snapshot(organizer).balanceCents).toBe(0);

  const history = await mockApi.request('get', 'boothPayments');
  expect(history.data.map(payment => payment.status)).toEqual(['Refunded']);

  setSession('organizer');
  await expect(mockApi.request('get', 'boothPayments'))
    .rejects.toMatchObject({ status: 403 });
});

test('allows only clearly labelled wallet booth payment mutations in production', async () => {
  const originalEnvironment = process.env.NODE_ENV;
  setSession('exhibitor', { company: 'Nova Exhibitions', walletBalance: 10000 });
  const exhibitor = { id: 'attendee-1', role: 'exhibitor', walletBalance: 10000 };
  const organizer = { id: 'u4', role: 'organizer', walletBalance: 0 };
  try {
    process.env.NODE_ENV = 'production';
    const pending = await mockApi.request('begin', 'boothPayments', {
      floorId: 'floor-ground',
      boothId: 'booth-a01'
    });
    const walletTransaction = walletLedger.reserveTransfer({
      reference: `booth:${pending.data.payment.bookingId}`,
      type: 'booth-purchase',
      debits: [{ account: exhibitor, amount: 1200 }],
      credits: [{ account: organizer, amount: 1200 }]
    });
    await expect(mockApi.request('pay', 'boothPayments', {
      paymentMethod: 'Credit Card (Demo)',
      outcome: 'Successful'
    }, pending.data.payment.bookingId)).rejects.toMatchObject({ status: 503 });
    await expect(mockApi.request('pay', 'boothPayments', {
      paymentMethod: 'EventSphere Wallet (Demo)',
      outcome: 'Successful',
      walletTransactionId: walletTransaction.id
    }, pending.data.payment.bookingId)).resolves.toMatchObject({
      data: { payment: { status: 'Successful', currency: 'PKR' } }
    });
  } finally {
    process.env.NODE_ENV = originalEnvironment;
  }
});

test('returns registered exhibitors to signed-in users', async () => {
  setSession('organizer');

  await expect(mockApi.request('get-organizer-exhibitors', 'auth'))
    .resolves.toMatchObject({ data: expect.any(Array) });

  setSession('attendee');
  await expect(mockApi.request('get-organizer-exhibitors', 'auth'))
    .resolves.toMatchObject({ data: expect.any(Array) });
});

test('returns pending exhibitor applications only to organizers', async () => {
  setSession('organizer');
  const response = await mockApi.request('get-organizer-exhibitor-applications', 'auth');

  expect(response.data).toEqual(expect.any(Array));
  response.data.forEach(application => expect(application.status).toBe('Pending'));

  setSession('attendee');
  await expect(mockApi.request('get-organizer-exhibitor-applications', 'auth'))
    .rejects.toMatchObject({ status: 403 });
});

test('returns details for one registered exhibitor', async () => {
  setSession('organizer');
  const listed = await mockApi.request('get-organizer-exhibitors', 'auth');
  const exhibitor = listed.data[0];

  await expect(mockApi.request(
    'get-organizer-one-exhibitor',
    'auth',
    null,
    exhibitor.id
  )).resolves.toMatchObject({
    data: expect.objectContaining({ id: exhibitor.id })
  });

  await expect(mockApi.request(
    'get-organizer-one-exhibitor',
    'auth',
    null,
    'missing-exhibitor'
  )).rejects.toMatchObject({ status: 404 });
});

test('returns all booths to authenticated organizer and exhibitor accounts', async () => {
  setSession('organizer');
  await expect(mockApi.request('get-organizer-get-all-booths', 'auth'))
    .resolves.toMatchObject({ data: expect.any(Array) });

  setSession('exhibitor');
  await expect(mockApi.request('get-organizer-get-all-booths', 'auth'))
    .resolves.toMatchObject({ data: expect.any(Array) });
});

test('returns booths for a selected floor', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'get-organizer-get-booths',
    'auth',
    null,
    'floor-ground'
  );

  expect(response.data).toEqual(expect.any(Array));
  response.data.forEach(booth => expect(booth.floorId).toBe('floor-ground'));
});

test('returns booths for a selected expo', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'get-organizer-expo-booths-list',
    'auth',
    null,
    'e1'
  );

  expect(response.data).toEqual(expect.any(Array));
  response.data.forEach(booth => expect(booth.expoId).toBe('e1'));
});

test('allows an organizer to edit a booth for an expo', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'put-organizer-edit-booth',
    'auth',
    { number: 'A07', size: '6m × 3m', price: 2400, status: 'Available', exhibitor: '' },
    'e1/b1'
  );

  expect(response.data).toMatchObject({
    id: 'b1',
    number: 'A07',
    size: '6m × 3m',
    price: 2400
  });

  setSession('attendee');
  await expect(mockApi.request(
    'put-organizer-edit-booth',
    'auth',
    { number: 'A08' },
    'e1/b1'
  )).rejects.toMatchObject({ status: 403 });
});

test('allows an organizer to remove a booth from an expo', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'delete-organizer-delete-booth',
    'auth',
    null,
    'e1/b1'
  );

  expect(response.data).toMatchObject({ id: 'b1', deleted: true });

  setSession('attendee');
  await expect(mockApi.request(
    'delete-organizer-delete-booth',
    'auth',
    null,
    'e1/b1'
  )).rejects.toMatchObject({ status: 403 });
});

test('allows an organizer to assign an available booth to an approved exhibitor', async () => {
  setSession('organizer');
  localStorage.setItem('eventsphere_booths', JSON.stringify(boothCatalog));

  const response = await mockApi.request(
    'post-organizer-assign-booth',
    'auth',
    { exhibitorId: 'x1', exhibitor: 'Nova Exhibitions' },
    'e1/b1'
  );

  expect(response.data).toMatchObject({
    id: 'b1',
    status: 'Booked',
    exhibitor: 'Nova Exhibitions'
  });

  setSession('attendee');
  await expect(mockApi.request(
    'post-organizer-assign-booth',
    'auth',
    { exhibitorId: 'x1', exhibitor: 'Nova Exhibitions' },
    'e1/b1'
  )).rejects.toMatchObject({ status: 403 });
});

test('allows an organizer to create a booth on a floor', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'post-organizer-create-booth',
    'auth',
    { number: 'T01', size: '3m × 3m', price: 1500, status: 'Available', exhibitor: '' },
    'floor-ground'
  );

  expect(response.data).toMatchObject({
    floorId: 'floor-ground',
    number: 'T01',
    status: 'Available'
  });

  setSession('attendee');
  await expect(mockApi.request(
    'post-organizer-create-booth',
    'auth',
    { number: 'T02', size: '3m × 3m' },
    'floor-ground'
  )).rejects.toMatchObject({ status: 403 });
});

test('allows an organizer to approve an exhibitor application', async () => {
  setSession('organizer');
  localStorage.setItem('eventsphere_exhibitors', JSON.stringify([{
    id: 'application-1',
    company: 'Northstar Events',
    status: 'Pending'
  }]));

  const response = await mockApi.request(
    'post-organizer-exhibitor-approve',
    'auth',
    null,
    'application-1'
  );

  expect(response.data).toMatchObject({
    requestId: 'application-1',
    status: 'Approved'
  });

  setSession('attendee');
  await expect(mockApi.request(
    'post-organizer-exhibitor-approve',
    'auth',
    null,
    'application-1'
  )).rejects.toMatchObject({ status: 403 });
});

test('rejects an exhibitor profile linked to another account', async () => {
  setSession('attendee');

  await expect(mockApi.request('post', 'exhibitors', { ...profile, accountId: 'another-account' })).rejects.toMatchObject({ status: 403 });
  await expect(mockApi.request('post', 'exhibitors', { ...profile, email: 'another@example.com' })).rejects.toMatchObject({ status: 403 });
});

test('allows an authenticated attendee to create their exhibitor profile', async () => {
  setSession('attendee');

  const response = await mockApi.request('post', 'exhibitors', profile);

  expect(response.data).toMatchObject(profile);
});

test('allows an authenticated attendee to apply as an exhibitor', async () => {
  setSession('attendee');

  const response = await mockApi.request('post-apply-exhibitor', 'auth', {
    company: 'Northstar Events'
  });

  expect(response.data.applied).toBe(true);
  expect(response.data.user).toMatchObject({
    role: 'exhibitor',
    company: 'Northstar Events'
  });
});

test('lists expos only for an authenticated organizer', async () => {
  setSession('attendee');
  await expect(mockApi.request('get-organizer-expos', 'auth'))
    .rejects.toMatchObject({ status: 403 });

  setSession('organizer');
  await expect(mockApi.request('get-organizer-expos', 'auth'))
    .resolves.toMatchObject({ data: expect.any(Array) });
});

test('returns one expo only for an authenticated organizer', async () => {
  setSession('attendee');
  await expect(mockApi.request('get-organizer-one-expo', 'auth', null, catalog[0].id))
    .rejects.toMatchObject({ status: 403 });

  setSession('organizer');
  await expect(mockApi.request('get-organizer-one-expo', 'auth', null, catalog[0].id))
    .resolves.toMatchObject({ data: expect.objectContaining({ id: catalog[0].id }) });
});

test('allows an organizer to edit expo details', async () => {
  setSession('organizer');

  const response = await mockApi.request(
    'put-organizer-edit-expo',
    'auth',
    { title: 'Updated expo title', location: 'Updated location', description: 'Updated description' },
    catalog[0].id
  );

  expect(response.data).toMatchObject({
    id: catalog[0].id,
    title: 'Updated expo title',
    location: 'Updated location',
    description: 'Updated description'
  });

  setSession('attendee');
  await expect(mockApi.request(
    'put-organizer-edit-expo',
    'auth',
    { title: 'Unauthorized update' },
    catalog[0].id
  )).rejects.toMatchObject({ status: 403 });
});

test('archives expos with registrations instead of permanently deleting them', async () => {
  setSession('organizer');
  localStorage.setItem('eventsphere_expos', JSON.stringify([
    { ...catalog[0], attendees: 12, exhibitors: 3 }
  ]));

  const response = await mockApi.request(
    'delete-organizer-delete-expo',
    'auth',
    null,
    catalog[0].id
  );

  expect(response.data).toMatchObject({
    id: catalog[0].id,
    archived: true,
    status: 'Cancelled'
  });

  const stored = JSON.parse(localStorage.getItem('eventsphere_expos'));
  expect(stored[0]).toMatchObject({ archived: true, status: 'Cancelled' });
});

test('allows an organizer to create an expo', async () => {
  setSession('organizer');

  const response = await mockApi.request('post-create-expos', 'auth', {
    title: 'Future Tech Expo',
    date: '2027-05-10',
    endDate: '2027-05-12',
    location: 'Dubai',
    theme: 'Technology',
    description: 'Technology exhibition'
  });

  expect(response.data).toMatchObject({
    title: 'Future Tech Expo',
    location: 'Dubai',
    theme: 'Technology'
  });

  setSession('attendee');
  await expect(mockApi.request('post-create-expos', 'auth', {
    title: 'Unauthorized Expo',
    date: '2027-05-10',
    endDate: '2027-05-12',
    location: 'Dubai',
    theme: 'Technology',
    description: 'Unauthorized exhibition'
  })).rejects.toMatchObject({ status: 403 });
});

test('rejects public registration with the organizer role', async () => {
  await expect(mockApi.request('post-register', 'auth', {
    name: 'New User',
    email: 'new@example.com',
    password: 'password123',
    role: 'organizer'
  })).rejects.toMatchObject({ status: 422 });
});

test('returns the profile for an authenticated user only', async () => {
  setSession('attendee');

  await expect(mockApi.request('get-my-profile', 'auth'))
    .resolves.toMatchObject({ data: { user: { id: 'attendee-1', email: 'attendee@example.com', role: 'attendee' } } });

  localStorage.removeItem('eventsphere_token');
  await expect(mockApi.request('get-my-profile', 'auth')).rejects.toMatchObject({ status: 401 });
});

test('opens the organizer dashboard summary only for organizer accounts', async () => {
  setSession('attendee');
  await expect(mockApi.request('get-organizer-dashboard-summary', 'auth'))
    .rejects.toMatchObject({ status: 403 });

  setSession('organizer');
  await expect(mockApi.request('get-organizer-dashboard-summary', 'auth'))
    .resolves.toMatchObject({
      data: {
        summary: expect.objectContaining({
          totalRegistrations: 5080,
          boothTraffic: '18.6K',
          sessionPopularity: '84%'
        }),
        expoPerformance: expect.any(Array),
        categories: expect.any(Array)
      }
    });
});

test('updates only allowed profile fields for an authenticated user', async () => {
  setSession('attendee');

  const response = await mockApi.request('post-verify-email-change', 'auth', {
    name: 'Updated Name',
    email: 'updated@example.com',
    role: 'organizer'
  });

  expect(response.data.user).toMatchObject({
    name: 'Updated Name',
    email: 'updated@example.com',
    role: 'attendee'
  });
  localStorage.removeItem('eventsphere_token');
  await expect(mockApi.request('post-verify-email-change', 'auth', { name: 'Another Name' }))
    .rejects.toMatchObject({ status: 401 });
});

test('resends an email change OTP for an authenticated user', async () => {
  setSession('attendee');

  const response = await mockApi.request('post-resend-email-change-otp', 'auth', {
    email: 'updated@example.com'
  });

  expect(response.data.message).toMatch(/email change OTP/i);
  await expect(mockApi.request('post-resend-email-change-otp', 'auth', {}))
    .rejects.toMatchObject({ status: 422 });
  localStorage.removeItem('eventsphere_token');
  await expect(mockApi.request('post-resend-email-change-otp', 'auth', { email: 'updated@example.com' }))
    .rejects.toMatchObject({ status: 401 });
});

test('requires a valid OTP to complete public registration', async () => {
  const email = `otp-${Date.now()}@example.com`;
  await mockApi.request('post-register', 'auth', {
    name: 'New User',
    email,
    password: 'password123',
    role: 'attendee'
  });

  await expect(mockApi.request('post-verify-otp', 'auth', { email, otp: '000000' }))
    .rejects.toMatchObject({ status: 400 });
  await expect(mockApi.request('post-resend-otp', 'auth', { email }))
    .resolves.toMatchObject({ data: { message: expect.stringMatching(/new verification code/i) } });
  await expect(mockApi.request('post-verify-otp', 'auth', { email, otp: '123456' }))
    .resolves.toMatchObject({ data: { verified: true, user: { email, role: 'attendee' }, token: expect.any(String) } });
  await expect(mockApi.request('post-resend-otp', 'auth', { email }))
    .rejects.toMatchObject({ status: 404 });
});

test('logs out all sessions for an authenticated account', async () => {
  await expect(mockApi.request('post-logout-all', 'auth', { token: 'attendee-session' }))
    .resolves.toMatchObject({ data: { message: 'All sessions logged out successfully.' } });
  await expect(mockApi.request('post-logout-all', 'auth', {}))
    .rejects.toMatchObject({ status: 401 });
});

test('accepts a password-reset request with an email address', async () => {
  await expect(mockApi.request('post-forgot-password', 'auth', { email: 'alex@example.com' }))
    .resolves.toMatchObject({ data: { message: expect.stringMatching(/if an account exists/i) } });
  await expect(mockApi.request('post-forgot-password', 'auth', {}))
    .rejects.toMatchObject({ status: 422 });
});

test('requires a valid reset token and new password', async () => {
  await expect(mockApi.request('post-reset-password', 'auth', { token: 'invalid', password: 'password123' }))
    .rejects.toMatchObject({ status: 400 });
  await expect(mockApi.request('post-reset-password', 'auth', { token: 'demo-reset-token', password: 'password123' }))
    .resolves.toMatchObject({ data: { reset: true } });
});

test('issues tickets only after idempotent demo payment and prevents duplicate check-in', async () => {
  setSession('attendee');
  const application = await mockApi.request('post', 'bookings', {
    userId: 'attendee-1',
    fullName: 'Alex Carter',
    email: 'attendee@example.com',
    phone: '+1 555 123 4567',
    eventId: 'e4',
    ticketTypeId: 'general-admission',
    quantity: 2
  });

  expect(application.data).toMatchObject({
    status: 'Pending Payment',
    paymentStatus: 'Pending',
    quantity: 2,
    totalAmount: 2000
  });
  expect(application.data.tickets).toBeUndefined();

  const paid = await mockApi.request('post', 'demoPayment', { method: 'demo' }, application.data.id);
  expect(paid.data).toMatchObject({
    status: 'Confirmed',
    paymentStatus: 'Demo payment verified — no charge',
    isDemoPayment: true,
    tickets: expect.arrayContaining([
      expect.objectContaining({ ticketId: expect.any(String), verificationToken: expect.any(String) }),
      expect.objectContaining({ ticketId: expect.any(String), verificationToken: expect.any(String) })
    ])
  });

  const duplicatePayment = await mockApi.request('post', 'demoPayment', { method: 'demo' }, application.data.id);
  expect(duplicatePayment.data.bookingReference).toBe(paid.data.bookingReference);
  expect(duplicatePayment.data.tickets).toEqual(paid.data.tickets);

  const ticket = paid.data.tickets[0];
  const verification = await mockApi.request('get', 'ticketVerification', null, ticket.verificationToken);
  expect(verification.data).toMatchObject({
    valid: true,
    ticket: {
      eventTitle: 'Green Horizons Sustainability Expo',
      ticketId: ticket.ticketId,
      status: 'Demo payment verified'
    }
  });
  expect(JSON.stringify(verification.data)).not.toContain('Alex Carter');
  expect(JSON.stringify(verification.data)).not.toContain('attendee@example.com');

  await expect(mockApi.request('post', 'ticketCheckIn', null, ticket.verificationToken))
    .rejects.toMatchObject({ status: 403 });
  setSession('organizer');
  const organizerBookings = await mockApi.request('get', 'organizerBookings');
  expect(organizerBookings.data).toHaveLength(1);
  await mockApi.request('post', 'ticketCheckIn', null, ticket.verificationToken);
  await expect(mockApi.request('post', 'ticketCheckIn', null, ticket.verificationToken))
    .rejects.toMatchObject({ status: 409 });
  const checkedIn = await mockApi.request('get', 'ticketVerification', null, ticket.verificationToken);
  expect(checkedIn.data).toMatchObject({
    valid: false,
    ticket: { status: 'Already checked in' }
  });
  const attendeeRecords = await mockApi.request('get', 'attendees');
  expect(attendeeRecords.data.find(entry => entry.ticketId === ticket.ticketId).status).toBe('Checked in');
}, 15000);

test('disables simulated payments in production builds', async () => {
  const originalEnvironment = process.env.NODE_ENV;
  setSession('attendee');
  try {
    process.env.NODE_ENV = 'production';
    await expect(mockApi.request('post', 'demoPayment', { method: 'demo' }, 'missing-booking'))
      .rejects.toMatchObject({ status: 503 });
  } finally {
    process.env.NODE_ENV = originalEnvironment;
  }
});
