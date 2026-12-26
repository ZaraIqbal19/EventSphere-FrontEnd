import { authRequest, send } from './apiClient';
import { mockApi } from './mockApi';

const resourcePath = (resource, id) => {
  if (id == null || !String(id).trim()) throw new Error('A valid ID is required.');
  return `/attendee/${resource}/${encodeURIComponent(String(id).trim())}`;
};

const bookingFromResponse = response => {
  const data = response?.data || response;
  return data?.Booking || data?.booking || data;
};

const ticketTypesFromResponse = response => {
  const data = response?.data || response;
  const types = data?.TicketTypes || data?.ticketTypes;
  if (!Array.isArray(types)) throw new Error('Ticket availability was missing from the response.');
  return types.map(ticket => ({
    ...ticket,
    ticketTypeId: ticket.ticketTypeId || ticket.id
  }));
};

const getOrganizerBookings = async () => {
  const all = [];
  let total = 0;
  let page = 1;
  do {
    const { data: response } = await authRequest(
      'GET',
      `/organizer/ticket-bookings?page=${page}&limit=50`
    );
    const data = response?.data || response;
    const bookings = data?.Bookings || data?.bookings;
    if (!Array.isArray(bookings)) {
      throw new Error('The organizer bookings response did not contain a booking list.');
    }
    all.push(...bookings);
    total = Number(data.Total ?? data.total ?? all.length);
    if (!bookings.length || all.length >= total) break;
    page += 1;
  } while (all.length < total);

  return {
    data: all.map(booking => {
      const item = bookingFromResponse(booking);
      const id = item._id || item.id;
      const eventId = item.eventId || item.EventId;
      if (id == null || eventId == null) {
        throw new Error('An organizer booking response is missing its ID.');
      }
      return {
        ...item,
        id: String(id),
        eventId: String(eventId),
        bookedAt: item.bookedAt || item.createdAt || ''
      };
    })
  };
};

export const bookingApi = {
  list: async () => {
    const { data } = await authRequest('GET', '/attendee/ticket-bookings');
    const bookings = data?.Bookings || data?.bookings;
    if (!Array.isArray(bookings)) throw new Error('Your bookings could not be loaded.');
    return { data: bookings.map(booking => bookingFromResponse(booking)) };
  },
  get: async id => {
    const { data } = await authRequest('GET', resourcePath('ticket-bookings', id));
    return { data: bookingFromResponse(data) };
  },
  create: async booking => {
    const { data } = await authRequest('POST', '/attendee/ticket-bookings', booking);
    return { data: bookingFromResponse(data) };
  },
  createDemoPayment: async (bookingId, payment) => {
    const { data } = await authRequest(
      'POST',
      `${resourcePath('ticket-bookings', bookingId)}/demo-payment`,
      payment
    );
    return { data: bookingFromResponse(data) };
  },
  cancel: (bookingId) => authRequest('DELETE', resourcePath('ticket-bookings', bookingId)),
  getAvailability: async eventId => {
    const { data } = await authRequest('GET', resourcePath('ticket-availability', eventId));
    return { data: ticketTypesFromResponse(data) };
  },
  getOrganizerBookings,
  verifyTicket: token => {
    if (!token || !String(token).trim()) throw new Error('A valid ticket token is required.');
    return send('GET', `/tickets/verify/${encodeURIComponent(String(token).trim())}`);
  },
  checkInTicket: token => mockApi.request('post', 'ticketCheckIn', null, token)
};
