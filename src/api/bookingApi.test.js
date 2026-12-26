import { bookingApi } from './bookingApi';

const response = body => ({ ok: true, json: async () => body });

beforeEach(() => {
  localStorage.setItem('eventsphere_token', 'attendee-token');
});

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.removeItem('eventsphere_token');
});

test('loads PKR ticket availability from the attendee API', async () => {
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(response({
    currency: 'PKR',
    ticketTypes: [{
      ticketTypeId: 'standard',
      name: 'Standard',
      price: 2000,
      capacity: 100,
      available: 8
    }]
  }));

  await expect(bookingApi.getAvailability('65f0123456789abcdef01234')).resolves.toEqual({
    data: [{
      ticketTypeId: 'standard',
      name: 'Standard',
      price: 2000,
      capacity: 100,
      available: 8
    }]
  });
  expect(fetchMock).toHaveBeenCalledWith(
    'https://event-sphere-backend-mauve.vercel.app/attendee/ticket-availability/65f0123456789abcdef01234',
    expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-token' })
    })
  );
});

test('loads paginated ticket bookings for the organizer from the live API', async () => {
  localStorage.setItem('eventsphere_token', 'organizer-token');
  const responses = [
    {
      Page: 1,
      Limit: 50,
      Total: 2,
      Bookings: [{
        _id: 'booking-1',
        eventId: 'expo-1',
        fullName: 'Alex Carter',
        eventTitle: 'Tech Expo',
        status: 'Confirmed',
        bookedAt: '2026-08-20T10:00:00.000Z',
        tickets: [{ ticketId: 'ticket-1', checkedInAt: null }]
      }]
    },
    {
      Page: 2,
      Limit: 50,
      Total: 2,
      Bookings: [{
        _id: 'booking-2',
        eventId: 'expo-2',
        fullName: 'Taylor Reed',
        eventTitle: 'Design Expo',
        status: 'Cancelled',
        createdAt: '2026-08-21T10:00:00.000Z',
        tickets: []
      }]
    }
  ];
  const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(async () => ({
    ok: true,
    json: async () => responses.shift()
  }));

  const result = await bookingApi.getOrganizerBookings();

  expect(fetchMock.mock.calls.map(([url, options]) => `${url}|${options.method}`)).toEqual([
    'https://event-sphere-backend-mauve.vercel.app/organizer/ticket-bookings?page=1&limit=50|GET',
    'https://event-sphere-backend-mauve.vercel.app/organizer/ticket-bookings?page=2&limit=50|GET'
  ]);
  expect(result.data).toMatchObject([
    { id: 'booking-1', eventId: 'expo-1', fullName: 'Alex Carter', status: 'Confirmed' },
    { id: 'booking-2', eventId: 'expo-2', fullName: 'Taylor Reed', bookedAt: '2026-08-21T10:00:00.000Z' }
  ]);
  expect(fetchMock.mock.calls.every(([, options]) => options.headers.Authorization === 'Bearer organizer-token')).toBe(true);
});

test('creates bookings and records a selected simulated payment through the API', async () => {
  const booking = {
    id: 'booking-1',
    status: 'Pending Payment',
    currency: 'PKR',
    totalAmount: 4000,
    tickets: []
  };
  const confirmed = {
    ...booking,
    status: 'Confirmed',
    paymentStatus: 'Paid',
    paymentMethod: 'EasyPaisa (Demo)',
    transactionId: 'ESD-123',
    tickets: [{ ticketId: 'ES-123', verificationToken: 'random' }]
  };
  const fetchMock = jest.spyOn(global, 'fetch')
    .mockResolvedValueOnce(response({ Booking: booking }))
    .mockResolvedValueOnce(response({ Booking: confirmed }));

  await expect(bookingApi.create({
    eventId: '65f0123456789abcdef01234',
    fullName: 'Jamie Rivera',
    email: 'jamie@example.com',
    phone: '+92 300 1234567',
    ticketTypeId: 'standard',
    quantity: 2
  })).resolves.toEqual({ data: booking });
  await expect(bookingApi.createDemoPayment('booking-1', { method: 'easypaisa' }))
    .resolves.toEqual({ data: confirmed });

  expect(fetchMock.mock.calls[0]).toEqual([
    'https://event-sphere-backend-mauve.vercel.app/attendee/ticket-bookings',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer attendee-token' })
    })
  ]);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
    ticketTypeId: 'standard',
    quantity: 2
  });
  expect(fetchMock.mock.calls[1][0]).toBe(
    'https://event-sphere-backend-mauve.vercel.app/attendee/ticket-bookings/booking-1/demo-payment'
  );
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ method: 'easypaisa' });
});
