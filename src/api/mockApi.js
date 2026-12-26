import * as core from '../mock-data/core';
import { initialBooths, initialFloors } from '../mock-data/floorPlan';
import { getEventImageUrl } from '../utils/eventAssets';
import { getTicketTypes } from '../utils/eventTickets';
import { walletLedger } from './walletLedger';

const delay = (min = 20, max = 80) => new Promise(resolve => setTimeout(resolve, min + Math.random() * (max - min)));
const pendingReservationMs = 15 * 60 * 1000;
let localIdSequence = 0;
function apiError(status, message) { const error = new Error(message); error.status = status; return error; }

function readStore(key, fallback) {
  try {
    const value = localStorage.getItem(`eventsphere_${key}`);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  localStorage.setItem(`eventsphere_${key}`, JSON.stringify(value));
  return value;
}

const expoCatalogVersion = '2027-20-event-catalog';

function loadExpos() {
  const saved = readStore('expos', null);
  if (!Array.isArray(saved)) return core.expos;
  if (readStore('expo_catalog_version', null) === expoCatalogVersion) return saved;

  const savedIds = new Set(saved.map(event => event.id));
  const merged = [...saved, ...core.expos.filter(event => !savedIds.has(event.id))];
  writeStore('expos', merged);
  writeStore('expo_catalog_version', expoCatalogVersion);
  return merged;
}

const stores = {
  expos: loadExpos,
  booths: () => readStore('booths', core.booths),
  floorBooths: () => readStore('floorBooths', initialBooths),
  floors: () => readStore('floors', initialFloors),
  exhibitors: () => readStore('exhibitors', core.exhibitors),
  boothPayments: () => readStore('boothPayments', []),
  attendees: () => readStore('attendees', core.attendees),
  bookings: () => readStore('bookings', []),
  schedules: () => readStore('schedules', core.schedules),
  notifications: () => readStore('notifications', core.notifications),
  feedback: () => readStore('feedback', [])
};

export const mockApi = {
  async request(method, resource, data, id) {
    await delay();
    if (resource === 'auth') return authRequest(method, data, id);
    if (resource === 'bookings') return bookingRequest(method, data, id);
    if (resource === 'boothPayments') return exhibitorBoothPaymentRequest(method, data, id);
    if (resource === 'demoPayment') return demoPaymentRequest(data, id);
    if (resource === 'bookingCancellation') return bookingCancellationRequest(id);
    if (resource === 'organizerBookings') return organizerBookingsRequest();
    if (resource === 'ticketAvailability') return ticketAvailabilityRequest(id);
    if (resource === 'ticketVerification') return ticketVerificationRequest(id);
    if (resource === 'ticketCheckIn') return ticketCheckInRequest(id);
    if (!stores[resource]) throw apiError(404, 'Resource not found');

    if (method === 'post' && resource === 'exhibitors') {
      const sessionUser = readStore('user', null);
      const token = localStorage.getItem('eventsphere_token');
      if (!token || !sessionUser) throw apiError(401, 'Please sign in before creating an exhibitor profile');
      if (sessionUser.role !== 'attendee') throw apiError(403, 'Only attendee accounts can become exhibitors');
      const emailMatches = typeof data?.email === 'string'
        && typeof sessionUser.email === 'string'
        && data.email.toLowerCase() === sessionUser.email.toLowerCase();
      if (data?.accountId !== sessionUser.id || !emailMatches) {
        throw apiError(403, 'The exhibitor profile must belong to your signed-in account');
      }
    }

    const items = stores[resource]();
    if (method === 'get') {
      if (id) {
        const item = items.find(entry => entry.id === id);
        if (!item) throw apiError(404, 'Record not found');
        return { data: item };
      }
      return { data: items };
    }
    if (method === 'post') {
      const created = { id: `${resource.slice(0, 2)}${Date.now()}`, ...data };
      writeStore(resource, [created, ...items]);
      return { data: created };
    }
    if (method === 'post-many') {
      if (!Array.isArray(data) || data.length === 0) throw apiError(422, 'At least one record is required');
      const created = data.map(entry => ({
        ...entry,
        id: `${resource.slice(0, 2)}${Date.now()}-${++localIdSequence}`
      }));
      writeStore(resource, [...created, ...items]);
      return { data: created };
    }
    if (method === 'put' || method === 'patch') {
      const next = items.map(entry => entry.id === id ? { ...entry, ...data } : entry);
      writeStore(resource, next);
      const updated = next.find(entry => entry.id === id);
      if (!updated) throw apiError(404, 'Record not found');
      return { data: updated };
    }
    if (method === 'delete') {
      writeStore(resource, items.filter(entry => entry.id !== id));
      return { data: { id } };
    }
    throw apiError(400, 'Unsupported request');
  }
};

function bookingRequest(method, data, id) {
  const sessionUser = requireSessionUser(['attendee']);

  const bookings = stores.bookings();
  const ownedBookings = bookings.filter(booking => booking.userId === sessionUser.id);

  if (method === 'get') {
    if (!id) return { data: ownedBookings };
    const booking = ownedBookings.find(entry => entry.id === id);
    if (!booking) throw apiError(404, 'Booking not found');
    return { data: booking };
  }

  if (method === 'post') {
    const emailMatches = typeof data?.email === 'string'
      && typeof sessionUser.email === 'string'
      && data.email.toLowerCase() === sessionUser.email.toLowerCase();
    if (data?.userId !== sessionUser.id || !emailMatches) {
      throw apiError(403, 'A booking must belong to your signed-in account');
    }
    const fullName = typeof data.fullName === 'string' ? data.fullName.trim() : '';
    const phone = typeof data.phone === 'string' ? data.phone.trim() : '';
    const quantity = Number(data.quantity);
    if (!fullName || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
      || !/^\+?[0-9\s()-]{7,20}$/.test(phone) || !Number.isInteger(quantity) || quantity < 1 || quantity > 6) {
      throw apiError(422, 'Enter a valid name, email, phone number, and ticket quantity (1–6).');
    }

    const event = stores.expos().find(entry => entry.id === data.eventId);
    if (!event || event.status?.toLowerCase() !== 'published') throw apiError(404, 'This event is not available for booking.');
    if (new Date(`${event.date}T23:59:59`) < new Date()) throw apiError(409, 'Ticket sales for this event have ended.');
    const ticketType = getTicketTypes(event).find(ticket => ticket.id === data.ticketTypeId);
    if (!ticketType) throw apiError(422, 'Choose an available ticket type.');

    const activeBooking = ownedBookings.find(booking => booking.eventId === event.id && isActiveReservation(booking));
    if (activeBooking?.status === 'Confirmed') {
      throw apiError(409, 'You already have a booking for this event');
    }

    const reservedQuantity = bookings
      .filter(booking => booking.eventId === event.id
        && booking.ticketTypeId === ticketType.id
        && booking.id !== activeBooking?.id
        && isActiveReservation(booking))
      .reduce((total, booking) => total + Number(booking.quantity || 0), 0);
    if (reservedQuantity + quantity > Number(ticketType.capacity)) {
      throw apiError(409, 'There are not enough tickets left for this ticket type.');
    }

    const now = new Date();
    const created = {
      ...data,
      fullName,
      phone,
      ticketTypeId: ticketType.id,
      ticketType: ticketType.name,
      quantity,
      unitPrice: Number(ticketType.price),
      totalAmount: Number(ticketType.price) * quantity,
      currency: event.currency || 'PKR',
      eventTitle: event.title,
      eventDate: event.date,
      eventTime: event.startTime || '',
      eventLocation: event.location,
      eventImage: getEventImageUrl(event),
      status: 'Pending Payment',
      paymentStatus: 'Pending',
      bookedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + pendingReservationMs).toISOString(),
      id: activeBooking?.id || `bk_${secureRandomHex(16)}`
    };
    const cleanedBookings = bookings.map(booking => booking.status === 'Pending Payment' && !isActiveReservation(booking)
      ? { ...booking, status: 'Cancelled', paymentStatus: 'Expired before payment' }
      : booking);
    const next = activeBooking
      ? cleanedBookings.map(booking => booking.id === activeBooking.id ? created : booking)
      : [created, ...cleanedBookings];
    writeStore('bookings', next);
    return { data: created };
  }

  if (method === 'put' || method === 'patch') throw apiError(403, 'Booking payment and ticket state cannot be changed directly.');

  if (method === 'delete') {
    const booking = ownedBookings.find(entry => entry.id === id);
    if (!booking) throw apiError(404, 'Booking not found');
    if (booking.status === 'Confirmed') throw apiError(409, 'Paid bookings cannot be deleted or cancelled in this demo.');
    const cancelled = { ...booking, status: 'Cancelled', paymentStatus: 'Cancelled before payment' };
    writeStore('bookings', bookings.map(entry => entry.id === id ? cancelled : entry));
    return { data: cancelled };
  }

  throw apiError(400, 'Unsupported booking request');
}

function organizerBookingsRequest() {
  requireSessionUser(['organizer']);
  return { data: stores.bookings() };
}

function ticketAvailabilityRequest(eventId) {
  const event = stores.expos().find(entry => entry.id === eventId);
  if (!event) throw apiError(404, 'Event not found');
  const bookings = stores.bookings();
  const data = getTicketTypes(event).map(ticket => {
    const reserved = bookings
      .filter(booking => booking.eventId === event.id
        && booking.ticketTypeId === ticket.id
        && isActiveReservation(booking))
      .reduce((total, booking) => total + Number(booking.quantity || 0), 0);
    return { ticketTypeId: ticket.id, capacity: Number(ticket.capacity), sold: reserved, available: Math.max(0, Number(ticket.capacity) - reserved) };
  });
  return { data };
}

function ticketVerificationRequest(verificationToken) {
  const booking = stores.bookings().find(entry => entry.tickets?.some(ticket => ticket.verificationToken === verificationToken));
  const ticket = booking?.tickets.find(entry => entry.verificationToken === verificationToken);
  if (!booking || !ticket) return { data: { valid: false, ticket: null } };

  const demoPassAllowed = !booking.isDemoPayment || process.env.NODE_ENV !== 'production';
  const paid = booking.status === 'Confirmed' && booking.paymentStatus !== 'Pending' && demoPassAllowed;
  return {
    data: {
      valid: paid && !ticket.checkedInAt,
      ticket: {
        eventTitle: booking.eventTitle,
        ticketId: ticket.ticketId,
        status: ticket.checkedInAt
          ? 'Already checked in'
          : paid
            ? (booking.isDemoPayment ? 'Demo payment verified' : 'Payment verified')
            : booking.isDemoPayment && !demoPassAllowed
              ? 'Demo pass not valid in production'
              : 'Payment pending'
      }
    }
  };
}

function ticketCheckInRequest(verificationToken) {
  requireSessionUser(['organizer']);
  const bookings = stores.bookings();
  const booking = bookings.find(entry => entry.tickets?.some(ticket => ticket.verificationToken === verificationToken));
  if (!booking) throw apiError(404, 'Ticket not found');
  if (booking.status !== 'Confirmed' || booking.paymentStatus === 'Pending'
    || (booking.isDemoPayment && process.env.NODE_ENV === 'production')) {
    throw apiError(409, 'Only tickets with verified payment can be checked in.');
  }
  const ticketIndex = booking.tickets.findIndex(ticket => ticket.verificationToken === verificationToken);
  const ticket = booking.tickets[ticketIndex];
  if (ticket.checkedInAt) throw apiError(409, 'This ticket has already been checked in.');

  const nextBooking = {
    ...booking,
    tickets: booking.tickets.map((entry, index) => index === ticketIndex
      ? { ...entry, checkedInAt: new Date().toISOString() }
      : entry)
  };
  writeStore('bookings', bookings.map(entry => entry.id === booking.id ? nextBooking : entry));
  writeStore('attendees', stores.attendees().map(entry => entry.ticketId === ticket.ticketId
    ? { ...entry, status: 'Checked in' }
    : entry));
  return { data: { ticketId: ticket.ticketId, checkedInAt: nextBooking.tickets[ticketIndex].checkedInAt } };
}

function demoPaymentRequest(data, bookingId) {
  if (process.env.NODE_ENV === 'production') {
    throw apiError(503, 'Demo payment processing is disabled in production builds.');
  }
  const sessionUser = requireSessionUser(['attendee']);
  if (data?.method !== 'demo') throw apiError(422, 'Only the clearly labelled demo payment method is available.');

  const bookings = stores.bookings();
  const booking = bookings.find(entry => entry.id === bookingId && entry.userId === sessionUser.id);
  if (!booking) throw apiError(404, 'Booking not found');
  if (booking.status === 'Confirmed' && booking.tickets?.length) return { data: booking };
  if (booking.status !== 'Pending Payment') throw apiError(409, 'This booking cannot be paid.');
  if (!isActiveReservation(booking)) {
    const expired = { ...booking, status: 'Cancelled', paymentStatus: 'Expired before payment' };
    writeStore('bookings', bookings.map(entry => entry.id === booking.id ? expired : entry));
    throw apiError(409, 'This payment reservation expired. Start a new ticket application.');
  }
  const event = stores.expos().find(entry => entry.id === booking.eventId);
  const ticketType = event && getTicketTypes(event).find(ticket => ticket.id === booking.ticketTypeId);
  const alreadyReserved = bookings
    .filter(entry => entry.eventId === booking.eventId
      && entry.ticketTypeId === booking.ticketTypeId
      && entry.id !== booking.id
      && isActiveReservation(entry))
    .reduce((total, entry) => total + Number(entry.quantity || 0), 0);
  if (!event || event.status?.toLowerCase() !== 'published' || !ticketType
    || new Date(`${event.date}T23:59:59`) < new Date()
    || alreadyReserved + Number(booking.quantity) > Number(ticketType.capacity)) {
    throw apiError(409, 'Ticket availability changed. No ticket was issued; please choose another ticket.');
  }

  const tickets = Array.from({ length: booking.quantity }, () => ({
    ticketId: `ES-${secureRandomHex(8).toUpperCase()}`,
    verificationToken: secureRandomHex(32),
    checkedInAt: null
  }));
  const confirmed = {
    ...booking,
    status: 'Confirmed',
    paymentStatus: 'Demo payment verified — no charge',
    paymentMethod: 'demo',
    paymentVerifiedAt: new Date().toISOString(),
    isDemoPayment: true,
    bookingReference: `ESB-${secureRandomHex(8).toUpperCase()}`,
    tickets,
    ticketId: tickets[0].ticketId
  };
  writeStore('bookings', bookings.map(entry => entry.id === booking.id ? confirmed : entry));

  const attendees = stores.attendees();
  const newAttendees = tickets.map(ticket => ({
    id: `ticket_${ticket.ticketId}`,
    bookingId: confirmed.id,
    ticketId: ticket.ticketId,
    verificationToken: ticket.verificationToken,
    expoId: confirmed.eventId,
    event: confirmed.eventTitle,
    name: confirmed.fullName,
    email: confirmed.email,
    ticketType: confirmed.ticketType,
    quantity: confirmed.quantity,
    paymentStatus: confirmed.paymentStatus,
    registeredAt: confirmed.bookedAt,
    status: 'Registered'
  }));
  writeStore('attendees', [...newAttendees, ...attendees]);
  return { data: confirmed };
}

function bookingCancellationRequest(bookingId) {
  const sessionUser = requireSessionUser(['attendee']);
  const bookings = stores.bookings();
  const booking = bookings.find(entry => entry.id === bookingId && entry.userId === sessionUser.id);
  if (!booking) throw apiError(404, 'Booking not found');
  if (booking.status !== 'Pending Payment') throw apiError(409, 'Only unpaid bookings can be cancelled in this demo.');
  const cancelled = { ...booking, status: 'Cancelled', paymentStatus: 'Cancelled before payment' };
  writeStore('bookings', bookings.map(entry => entry.id === booking.id ? cancelled : entry));
  return { data: cancelled };
}

function exhibitorBoothPaymentRequest(method, data, bookingId) {
  const walletDemoRequest = ['get', 'begin', 'cancel', 'refund'].includes(method)
    || (method === 'pay' && data?.paymentMethod === 'EventSphere Wallet (Demo)');
  if (process.env.NODE_ENV === 'production' && !walletDemoRequest) {
    throw apiError(503, 'Only clearly labelled browser-local wallet demo payments are available.');
  }
  const sessionUser = requireSessionUser(['exhibitor']);
  const payments = stores.boothPayments();

  if (method === 'get') {
    return { data: payments.filter(payment => payment.exhibitorId === sessionUser.id) };
  }

  if (method === 'begin') {
    const exhibitors = stores.exhibitors();
    const linkedApplication = exhibitors.find(entry => entry.accountId === sessionUser.id);
    const legacyApplication = exhibitors.find(entry => (
      !entry.accountId
      && entry.company?.trim().toLowerCase() === sessionUser.company?.trim().toLowerCase()
    ));
    const application = linkedApplication || legacyApplication;
    if (!application || application.status !== 'Approved') {
      throw apiError(403, 'Your exhibitor application must be approved before booking a booth.');
    }

    const booth = stores.floorBooths().find(entry => entry.id === data?.boothId && entry.floorId === data?.floorId);
    if (!booth) throw apiError(404, 'Booth not found on the selected floor.');
    if (booth.status !== 'Available') throw apiError(409, 'This booth is no longer available.');
    if (payments.some(payment => (
      payment.boothId === booth.id
      && payment.floorId === booth.floorId
      && ['Pending', 'Successful'].includes(payment.status)
    ))) {
      throw apiError(409, 'This booth already has an active or confirmed booking.');
    }

    const floor = stores.floors().find(entry => entry.id === booth.floorId);
    const event = floor && stores.expos().find(entry => entry.id === floor.expoId);
    if (!floor || !event) throw apiError(404, 'The event or floor for this booth could not be found.');

    const createdAt = new Date().toISOString();
    const payment = {
      id: `demo-payment-${secureRandomHex(8)}`,
      bookingId: `demo-booth-booking-${secureRandomHex(8)}`,
      transactionId: `DEMO-TXN-${secureRandomHex(8).toUpperCase()}`,
      exhibitorId: sessionUser.id,
      company: application.company,
      eventId: event.id,
      eventName: event.title,
      eventLocation: event.location || '',
      boothId: booth.id,
      boothNumber: booth.number,
      floorId: floor.id,
      floorName: floor.name,
      boothSize: booth.size,
      amount: Number(booth.price),
      currency: 'PKR',
      paymentMethod: '',
      status: 'Pending',
      bookingStatus: 'Pending',
      createdAt,
      paidAt: '',
      isDemoPayment: true
    };
    const reservedBooth = {
      ...booth,
      status: 'Reserved',
      exhibitor: application.company,
      bookingId: payment.bookingId
    };
    writeStore('boothPayments', [payment, ...payments]);
    writeStore('floorBooths', stores.floorBooths().map(entry => (
      entry.id === booth.id ? reservedBooth : entry
    )));
    return { data: { payment, booth: reservedBooth } };
  }

  if (method === 'pay' || method === 'cancel' || method === 'refund') {
    const payment = payments.find(entry => (
      entry.bookingId === bookingId && entry.exhibitorId === sessionUser.id
    ));
    if (!payment) throw apiError(404, 'Demo booth booking not found.');
    if (method === 'refund' && payment.status !== 'Successful') {
      throw apiError(409, 'Only a successful booth payment can be refunded.');
    }
    if (method !== 'refund' && payment.status !== 'Pending') {
      throw apiError(409, 'This demo payment is no longer pending.');
    }

    const booths = stores.floorBooths();
    const booth = booths.find(entry => (
      entry.id === payment.boothId
      && entry.floorId === payment.floorId
      && (method === 'refund'
        ? entry.status === 'Booked'
        : entry.bookingId === payment.bookingId)
    ));
    if (!booth) throw apiError(409, 'The booth reservation is no longer active.');

    let updatedPayment;
    if (method === 'refund') {
      const refundTransaction = walletLedger.getTransaction(data?.walletTransactionId);
      if (
        !refundTransaction
        || refundTransaction.type !== 'booth-refund'
        || refundTransaction.reference !== `booth-refund:${payment.bookingId}`
        || refundTransaction.status !== 'Pending'
        || refundTransaction.totalCents !== Math.round(Number(payment.amount) * 100)
      ) {
        throw apiError(422, 'A matching pending wallet refund is required to release this booth.');
      }
      updatedPayment = {
        ...payment,
        status: 'Refunded',
        bookingStatus: 'Cancelled',
        refundTransactionId: refundTransaction.id,
        refundedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    } else if (method === 'cancel') {
      updatedPayment = {
        ...payment,
        status: 'Failed',
        bookingStatus: 'Failed',
        failureReason: 'Demo payment cancelled before completion.',
        updatedAt: new Date().toISOString()
      };
    } else {
      if (data?.paymentMethod !== 'EventSphere Wallet (Demo)') {
        throw apiError(422, 'Use the EventSphere Wallet (Demo) payment method.');
      }
      if (data?.outcome !== 'Successful') {
        throw apiError(422, 'Wallet demo payments must be confirmed as successful.');
      }
      const amountCents = Math.round(Number(payment.amount) * 100);
      const walletTransaction = data.walletTransactionId
        ? walletLedger.getTransaction(data.walletTransactionId)
        : null;
      if (amountCents > 0 && (
        !walletTransaction
        || walletTransaction.type !== 'booth-purchase'
        || walletTransaction.reference !== `booth:${payment.bookingId}`
        || walletTransaction.status !== 'Pending'
        || walletTransaction.totalCents !== amountCents
      )) {
        throw apiError(422, 'A matching pending wallet transaction is required for this booth payment.');
      }
      updatedPayment = {
        ...payment,
        paymentMethod: data.paymentMethod,
        status: 'Successful',
        bookingStatus: 'Confirmed',
        walletTransactionId: data.walletTransactionId || '',
        failureReason: '',
        paidAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }

    const successful = updatedPayment.status === 'Successful';
    const refunded = updatedPayment.status === 'Refunded';
    const updatedBooth = {
      ...booth,
      status: refunded ? 'Available' : successful ? 'Booked' : 'Available',
      exhibitor: successful ? payment.company : ''
    };
    if (!successful) delete updatedBooth.bookingId;

    writeStore('boothPayments', payments.map(entry => (
      entry.id === payment.id ? updatedPayment : entry
    )));
    writeStore('floorBooths', booths.map(entry => (
      entry.id === booth.id ? updatedBooth : entry
    )));
    return { data: { payment: updatedPayment, booth: updatedBooth } };
  }

  throw apiError(400, 'Unsupported demo booth payment request.');
}

function requireSessionUser(allowedRoles) {
  const sessionUser = readStore('user', null);
  const token = localStorage.getItem('eventsphere_token');
  if (!token || !sessionUser) throw apiError(401, 'Please sign in to continue.');
  if (!allowedRoles.includes(sessionUser.role)) throw apiError(403, 'You do not have permission to access this resource.');
  return sessionUser;
}

function getDashboardSummary() {
  return {
    data: {
      summary: {
        totalEvents: loadExpos().length,
        pendingApplications: core.exhibitors.filter(entry => entry.status === 'Pending').length,
        totalRegistrations: 5080,
        boothTraffic: '18.6K',
        sessionPopularity: '84%',
        registrationGrowth: '+12.4% this month',
        averageBoothTraffic: '46 per booth',
        sessionTargetStatus: 'Above target'
      },
      expoPerformance: core.expos.length ? [
        { name: 'Sep', registration: 620, attendance: 480 },
        { name: 'Oct', registration: 930, attendance: 760 },
        { name: 'Nov', registration: 780, attendance: 690 },
        { name: 'Dec', registration: 1180, attendance: 920 },
        { name: 'Jan', registration: 1480, attendance: 1120 },
        { name: 'Feb', registration: 1760, attendance: 1380 }
      ] : [],
      categories: [
        { name: 'Technology', value: 38 },
        { name: 'Business', value: 24 },
        { name: 'Sustainability', value: 18 },
        { name: 'Creative', value: 20 }
      ]
    }
  };
}

function isActiveReservation(booking) {
  if (booking.status === 'Confirmed') return Boolean(booking.tickets?.length);
  if (booking.status !== 'Pending Payment') return false;
  const expiresAt = Date.parse(booking.expiresAt || '');
  return Number.isFinite(expiresAt) && expiresAt > Date.now();
}

function secureRandomHex(length) {
  const cryptoApi = window.crypto;
  if (!cryptoApi?.getRandomValues) throw apiError(503, 'Secure ticket generation is unavailable in this browser.');
  const bytes = new Uint8Array(length);
  cryptoApi.getRandomValues(bytes);
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

function authRequest(method, data, id) {
  if (method === 'get-my-profile') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to load your profile');
    return { data: { user } };
  }
  if (method === 'get-my-exhibitor-application') {
    const user = requireSessionUser(['exhibitor']);
    const exhibitors = readStore('exhibitors', core.exhibitors);
    const linkedApplication = exhibitors.find(entry => entry.accountId === user.id);
    const legacyApplication = exhibitors.find(entry => (
      !entry.accountId
      && entry.company?.trim().toLowerCase() === user.company?.trim().toLowerCase()
    ));
    const application = linkedApplication || legacyApplication;
    if (!application) throw apiError(404, 'Your exhibitor application could not be found.');
    return { data: application };
  }
  if (method === 'get-organizer-exhibitors') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view exhibitors');
    if (!['organizer', 'exhibitor', 'attendee'].includes(user.role)) {
      throw apiError(403, 'Signed-in accounts can view registered exhibitors');
    }
    return { data: readStore('exhibitors', core.exhibitors) };
  }
  if (method === 'get-organizer-exhibitor-applications') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view exhibitor applications');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can view exhibitor applications');
    const exhibitors = readStore('exhibitors', core.exhibitors);
    return { data: exhibitors.filter(entry => entry.status === 'Pending') };
  }
  if (method === 'get-organizer-one-exhibitor') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view exhibitor details');
    if (!['organizer', 'exhibitor', 'attendee'].includes(user.role)) {
      throw apiError(403, 'Signed-in accounts can view exhibitor details');
    }
    const exhibitors = readStore('exhibitors', core.exhibitors);
    const exhibitor = exhibitors.find(entry => entry.id === id);
    if (!exhibitor) throw apiError(404, 'Exhibitor not found');
    return { data: exhibitor };
  }
  if (method === 'get-organizer-get-all-booths') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view booths');
    if (!['organizer', 'exhibitor'].includes(user.role)) {
      throw apiError(403, 'Organizer and exhibitor accounts can view booths');
    }
    const booths = readStore('booths', core.booths);
    return { data: booths };
  }
  if (method === 'get-organizer-expo-booths-list') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view expo booths');
    if (!['organizer', 'exhibitor'].includes(user.role)) {
      throw apiError(403, 'Organizer and exhibitor accounts can view expo booths');
    }
    if (!id) throw apiError(422, 'Expo ID is required');
    const booths = readStore('booths', core.booths);
    return { data: booths.filter(booth => booth.expoId === id || !booth.expoId) };
  }
  if (method === 'get-organizer-get-booths') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view floor booths');
    if (!['organizer', 'exhibitor'].includes(user.role)) {
      throw apiError(403, 'Organizer and exhibitor accounts can view floor booths');
    }
    if (!id) throw apiError(422, 'Floor ID is required');
    const booths = readStore('booths', core.booths);
    return { data: booths.filter(booth => booth.floorId === id) };
  }
  if (method === 'post-organizer-create-booth') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to create a booth');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can create booths');
    if (!id) throw apiError(422, 'Floor ID is required');
    if (!data?.number || !data?.size) throw apiError(422, 'Booth number and size are required');
    const created = { ...data, id: `booth-${Date.now()}`, floorId: id };
    return { data: created };
  }
  if (method === 'put-organizer-edit-booth') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to edit a booth');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can edit booths');
    const [, boothId] = String(id || '').split('/');
    if (!boothId) throw apiError(422, 'Expo ID and booth ID are required');
    const booths = readStore('booths', core.booths);
    if (!booths.some(booth => booth.id === boothId || booth.number === boothId)) {
      throw apiError(404, 'Booth not found');
    }
    const updated = booths.map(booth =>
      booth.id === boothId || booth.number === boothId ? { ...booth, ...data } : booth
    );
    writeStore('booths', updated);
    return { data: updated.find(booth => booth.id === boothId || booth.number === boothId) };
  }
  if (method === 'delete-organizer-delete-booth') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to remove a booth');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can remove booths');
    const [, boothId] = String(id || '').split('/');
    if (!boothId) throw apiError(422, 'Expo ID and booth ID are required');
    const booths = readStore('booths', core.booths);
    if (!booths.some(booth => booth.id === boothId || booth.number === boothId)) {
      throw apiError(404, 'Booth not found');
    }
    writeStore('booths', booths.filter(booth => booth.id !== boothId && booth.number !== boothId));
    return { data: { id: boothId, deleted: true } };
  }
  if (method === 'post-organizer-assign-booth') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to assign a booth');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can assign booths');
    const [, boothId] = String(id || '').split('/');
    if (!boothId) throw apiError(422, 'Expo ID and booth ID are required');
    if (!data?.exhibitorId) throw apiError(422, 'Approved exhibitor is required');
    const booths = readStore('booths', core.booths);
    const booth = booths.find(entry => entry.id === boothId || entry.number === boothId);
    if (!booth) throw apiError(404, 'Booth not found');
    if (booth.status !== 'Available') throw apiError(409, 'Only available booths can be assigned');
    const exhibitors = readStore('exhibitors', core.exhibitors);
    const exhibitor = exhibitors.find(entry => entry.id === data.exhibitorId);
    if (!exhibitor || exhibitor.status !== 'Approved') {
      throw apiError(422, 'Select an approved exhibitor');
    }
    const updated = booths.map(entry =>
      entry.id === boothId || entry.number === boothId
        ? { ...entry, status: 'Booked', exhibitor: exhibitor.company }
        : entry
    );
    writeStore('booths', updated);
    return { data: updated.find(entry => entry.id === boothId || entry.number === boothId) };
  }
  if (method === 'get-organizer-expos') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view managed expos');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can view managed expos');
    return { data: loadExpos() };
  }
  if (method === 'get-organizer-one-expo') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to view expo details');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can view managed expo details');
    const expo = loadExpos().find(entry => entry.id === id);
    if (!expo) throw apiError(404, 'Expo not found');
    return { data: expo };
  }
  if (method === 'post-organizer-exhibitor-approve') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to approve exhibitor applications');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can approve exhibitor applications');
    const exhibitors = readStore('exhibitors', core.exhibitors);
    const application = exhibitors.find(entry => entry.id === id);
    if (!application) throw apiError(404, 'Exhibitor application not found');
    const updated = exhibitors.map(entry => entry.id === id ? { ...entry, status: 'Approved' } : entry);
    writeStore('exhibitors', updated);
    return { data: { requestId: id, status: 'Approved', application: updated.find(entry => entry.id === id) } };
  }
  if (method === 'post-create-expos') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in before creating an expo');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can create expos');
    const requiredFields = ['title', 'date', 'endDate', 'location', 'theme', 'description'];
    if (!data || requiredFields.some(field => typeof data[field] !== 'string' || !data[field].trim())) {
      throw apiError(422, 'Complete the expo title, dates, location, theme, and description');
    }
    const created = { id: `ex${Date.now()}`, ...data };
    writeStore('expos', [created, ...loadExpos()]);
    return { data: created };
  }
  if (method === 'put-organizer-edit-expo') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in before editing an expo');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can edit expos');
    const expos = loadExpos();
    if (!expos.some(entry => entry.id === id)) throw apiError(404, 'Expo not found');
    const updated = expos.map(entry => entry.id === id ? { ...entry, ...data } : entry);
    writeStore('expos', updated);
    return { data: updated.find(entry => entry.id === id) };
  }
  if (method === 'delete-organizer-delete-expo') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in before canceling an expo');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can cancel expos');
    const expos = loadExpos();
    const expo = expos.find(entry => entry.id === id);
    if (!expo) throw apiError(404, 'Expo not found');

    const registrations = Number(expo.attendees || 0);
    const applications = Number(expo.exhibitors || 0);
    if (registrations > 0 || applications > 0) {
      const updated = expos.map(entry => entry.id === id
        ? { ...entry, status: 'Cancelled', archived: true }
        : entry
      );
      writeStore('expos', updated);
      return { data: { id, archived: true, status: 'Cancelled' } };
    }

    writeStore('expos', expos.filter(entry => entry.id !== id));
    return { data: { id, deleted: true } };
  }
  if (method === 'get-organizer-dashboard-summary') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to open the organizer dashboard');
    if (user.role !== 'organizer') throw apiError(403, 'Only organizer accounts can open the organizer dashboard');
    return getDashboardSummary();
  }
  if (method === 'get-dashboard-summary') return getDashboardSummary();
  if (method === 'post-verify-email-change') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to update your profile');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw apiError(422, 'Profile details are required');
    const allowedFields = ['name', 'email', 'organization', 'company', 'description', 'products'];
    const updates = Object.fromEntries(
      Object.entries(data).filter(([key, value]) => allowedFields.includes(key) && typeof value === 'string')
    );
    if (Object.keys(updates).length === 0) throw apiError(422, 'Provide at least one profile detail to update');
    const updatedUser = { ...user, ...updates };
    writeStore('user', updatedUser);
    return { data: { user: updatedUser, updated: true } };
  }
  if (method === 'post-resend-email-change-otp') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in to resend the email change OTP');
    if (!data?.email) throw apiError(422, 'New email address is required');
    return { data: { message: 'A new email change OTP has been sent to your email address.' } };
  }
  if (method === 'post-apply-exhibitor') {
    const user = readStore('user', null);
    const token = localStorage.getItem('eventsphere_token');
    if (!user || !token) throw apiError(401, 'Please sign in before applying as an exhibitor');
    if (user.role !== 'attendee') throw apiError(403, 'Only attendee accounts can apply as exhibitors');
    const company = typeof data?.company === 'string' ? data.company.trim() : '';
    if (!company) throw apiError(422, 'Company name is required');

    const updatedUser = { ...user, role: 'exhibitor', company };
    writeStore('user', updatedUser);

    const exhibitors = readStore('exhibitors', core.exhibitors);
    if (!exhibitors.some(entry => entry.accountId === user.id)) {
      writeStore('exhibitors', [
        ...exhibitors,
        {
          id: `exhibitor-${user.id}`,
          accountId: user.id,
          company,
          contact: user.name,
          email: user.email,
          category: 'General',
          status: 'Pending',
          booth: '',
          products: '',
          description: ''
        }
      ]);
    }
    return { data: { user: updatedUser, applied: true } };
  }
  if (method === 'post-login') {
    const user = core.users.find(entry => entry.email.toLowerCase() === data.email.toLowerCase() && entry.password === data.password);
    if (!user) throw apiError(401, 'Invalid email or password');
    const { password, ...safeUser } = user;
    return { data: { user: safeUser, token: `demo-token-${user.role}-${Date.now()}` } };
  }
  if (method === 'post-register') {
    if (!data.email || !data.password || !data.name) throw apiError(422, 'Please complete all required fields');
    if (data.role && !['attendee', 'exhibitor'].includes(data.role)) throw apiError(422, 'Choose a valid account type');
    const role = data.role || 'attendee';
    const user = {
      id: `u${Date.now()}`,
      name: data.name,
      email: data.email,
      role,
      ...(role === 'exhibitor' ? { company: data.company } : {})
    };
    const pendingRegistrations = readStore('pending_registrations', []);
    writeStore('pending_registrations', [
      user,
      ...pendingRegistrations.filter(entry => entry.email.toLowerCase() !== data.email.toLowerCase())
    ]);
    return { data: { message: 'A verification code has been sent to your email address.' } };
  }
  if (method === 'post-verify-otp') {
    if (!data?.email || !data?.otp) throw apiError(422, 'Email address and verification code are required');
    const pendingRegistrations = readStore('pending_registrations', []);
    const registration = pendingRegistrations.find(entry => entry.email.toLowerCase() === data.email.toLowerCase());
    if (!registration) throw apiError(404, 'No pending registration was found for this email address');
    if (data.otp !== '123456') throw apiError(400, 'The verification code is invalid or expired');
    writeStore('pending_registrations', pendingRegistrations.filter(entry => entry.email !== registration.email));
    return { data: { user: registration, token: `demo-token-${registration.role}-${Date.now()}`, verified: true } };
  }
  if (method === 'post-resend-otp') {
    if (!data?.email) throw apiError(422, 'Email address is required');
    const pendingRegistrations = readStore('pending_registrations', []);
    const registration = pendingRegistrations.find(entry => entry.email.toLowerCase() === data.email.toLowerCase());
    if (!registration) throw apiError(404, 'No pending registration was found for this email address');
    return { data: { message: 'A new verification code has been sent to your email address.' } };
  }
  if (method === 'post-logout') {
    if (!data?.token) throw apiError(401, 'No active session to log out');
    return { data: { message: 'Logged out successfully.' } };
  }
  if (method === 'post-logout-all') {
    if (!data?.token) throw apiError(401, 'No active session to log out');
    return { data: { message: 'All sessions logged out successfully.' } };
  }
  if (method === 'post-forgot-password') {
    if (!data?.email) throw apiError(422, 'Email address is required');
    return {
      data: {
        message: 'If an account exists, password reset instructions have been sent.',
        resetToken: 'demo-reset-token'
      }
    };
  }
  if (method === 'post-reset-password') {
    const resetValue = data?.otp || data?.token;
    if (!resetValue || !data?.password) throw apiError(422, 'Reset token or OTP and new password are required');
    if (resetValue !== 'demo-reset-token') throw apiError(400, 'The password-reset token is invalid or expired');
    if (data.password.length < 8) throw apiError(422, 'Password must be at least 8 characters');
    return { data: { message: 'Password updated successfully.', reset: true } };
  }
  if (method === 'post-reset') return { data: { message: 'If an account exists, password reset instructions have been sent.' } };
  throw apiError(400, 'Unsupported authentication request');
}
