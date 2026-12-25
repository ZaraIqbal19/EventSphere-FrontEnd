import { createService } from './serviceFactory';
import { mockApi } from './mockApi';

const bookings = createService('bookings');

export const isLocalBookingDemo = process.env.NODE_ENV !== 'production';

export const bookingApi = {
  ...bookings,
  list: () => isLocalBookingDemo ? mockApi.request('get', 'bookings') : bookings.list(),
  get: id => isLocalBookingDemo ? mockApi.request('get', 'bookings', null, id) : bookings.get(id),
  create: data => isLocalBookingDemo
    ? mockApi.request('post', 'bookings', data)
    : Promise.reject(new Error('Real ticket booking is not configured for this build.')),
  createDemoPayment: (bookingId, data) => mockApi.request('post', 'demoPayment', data, bookingId),
  createCheckoutSession: () => Promise.reject(new Error('Live payments are not included in the selected API scope.')),
  cancel: bookingId => mockApi.request('post', 'bookingCancellation', null, bookingId),
  getAvailability: eventId => mockApi.request('get', 'ticketAvailability', null, eventId),
  getOrganizerBookings: () => mockApi.request('get', 'organizerBookings'),
  verifyTicket: token => mockApi.request('get', 'ticketVerification', null, token),
  checkInTicket: token => mockApi.request('post', 'ticketCheckIn', null, token)
};
