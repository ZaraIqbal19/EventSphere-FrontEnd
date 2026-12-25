const demoAttendeeId = 'u3';

const demoRegistrationFixtures = [
  {
    id: 'preview-registration-upcoming',
    userId: demoAttendeeId,
    eventId: 'preview-e4',
    eventTitle: 'Green Horizons Sustainability Expo',
    eventDescription: 'Discover practical climate solutions, circular products and low-carbon business strategies from global innovators.',
    eventDate: '2099-01-21',
    eventEndDate: '2099-01-23',
    eventTime: '09:00',
    eventLocation: 'Singapore Expo, Singapore',
    organizerName: 'EventSphere Demo Team',
    fullName: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    phone: '+1 555 013 2027',
    ticketType: 'General Admission',
    quantity: 2,
    totalAmount: 50,
    currency: 'USD',
    paymentMethod: 'Not selected',
    paymentStatus: 'Payment not started — sample data',
    status: 'Pending Payment',
    bookedAt: '2026-12-01T10:00:00.000Z',
    bookingReference: 'DEMO-REFERENCE-2027',
    isMockPreview: true
  },
  {
    id: 'preview-registration-past',
    userId: demoAttendeeId,
    eventId: 'preview-e1',
    eventTitle: 'Tech Expo 2026',
    eventDescription: 'A global gathering for innovators, startups and technology leaders.',
    eventDate: '2000-10-18',
    eventEndDate: '2000-10-20',
    eventTime: '10:00',
    eventLocation: 'Dubai World Trade Centre',
    organizerName: 'EventSphere Demo Team',
    fullName: 'Alex Carter',
    email: 'attendee@eventsphere.com',
    phone: '+1 555 013 2027',
    ticketType: 'General Admission',
    quantity: 1,
    totalAmount: 25,
    currency: 'USD',
    paymentMethod: 'Not selected',
    paymentStatus: 'Cancelled before payment — sample data',
    status: 'Cancelled',
    bookedAt: '2026-11-15T10:00:00.000Z',
    bookingReference: 'DEMO-REFERENCE-2026',
    isMockPreview: true
  }
];

export function getDemoRegistrationFixtures(userId) {
  return userId === demoAttendeeId ? demoRegistrationFixtures : [];
}

export function getDemoRegistrationFixture(userId, registrationId) {
  return getDemoRegistrationFixtures(userId).find(registration => registration.id === registrationId);
}
