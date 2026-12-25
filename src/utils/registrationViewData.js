import { getEventImageUrl } from './eventAssets';

export function createRegistrationViewData(booking, event) {
  const eventDetails = {
    title: booking.eventTitle || 'Event details unavailable',
    description: booking.eventDescription || 'Event description is not available.',
    date: booking.eventDate || '',
    endDate: booking.eventEndDate || booking.eventDate || '',
    startTime: booking.eventTime || '',
    location: booking.eventLocation || 'Location to be announced',
    organizerName: booking.organizerName || 'EventSphere Organizer',
    ...event
  };

  return {
    ...booking,
    eventDetails,
    eventTitle: eventDetails.title,
    eventDescription: eventDetails.description,
    eventDate: eventDetails.date,
    eventEndDate: eventDetails.endDate,
    eventTime: eventDetails.startTime,
    eventLocation: eventDetails.location,
    organizerName: eventDetails.organizerName || booking.organizerName || 'EventSphere Organizer',
    eventImage: getEventImageUrl(eventDetails) || booking.eventImage || '',
    registrationStatus: getRegistrationStatus(booking)
  };
}

export function getRegistrationStatus(booking) {
  if (booking.status === 'Confirmed' && (
    booking.paymentStatus === 'Pending' || !booking.tickets?.length
  )) {
    return 'Unverified legacy booking';
  }
  return booking.status || 'Unknown';
}

export function isRegistrationPast(registration, now = new Date()) {
  const eventEndDate = registration.eventEndDate || registration.eventDate;
  if (!eventEndDate) return false;
  const end = new Date(`${eventEndDate.slice(0, 10)}T23:59:59`);
  return !Number.isNaN(end.getTime()) && end < now;
}

export function formatRegistrationDate(value, options = { dateStyle: 'long' }) {
  if (!value) return 'Not recorded';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : new Intl.DateTimeFormat('en', options).format(date);
}
