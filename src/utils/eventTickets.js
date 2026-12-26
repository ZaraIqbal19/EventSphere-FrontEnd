export const demoTicketTypes = [
  { id: 'general-admission', name: 'General', price: 1000, capacity: 5000 },
  { id: 'standard', name: 'Standard', price: 2000, capacity: 2500 },
  { id: 'vip', name: 'VIP', price: 5000, capacity: 500 },
  { id: 'premium', name: 'Premium', price: 8000, capacity: 250 }
];

export function getTicketTypes(event) {
  const configured = Array.isArray(event?.ticketTypes) ? event.ticketTypes : [];
  const legacyValues = {
    'general-admission': ['ticketPrice', 'ticketCapacity'],
    standard: ['standardTicketPrice', 'standardTicketCapacity'],
    vip: ['vipTicketPrice', 'vipTicketCapacity'],
    premium: ['premiumTicketPrice', 'premiumTicketCapacity']
  };
  const ticketTypes = configured.length ? configured : demoTicketTypes.map(ticket => {
    const [priceKey, capacityKey] = legacyValues[ticket.id];
    return {
      ...ticket,
      price: event?.[priceKey] ?? ticket.price,
      capacity: event?.[capacityKey] ?? ticket.capacity
    };
  });

  return ticketTypes.filter(ticket => (
    ticket
    && typeof ticket.id === 'string'
    && typeof ticket.name === 'string'
    && Number.isFinite(Number(ticket.price))
    && Number(ticket.price) >= 0
    && Number.isInteger(Number(ticket.capacity))
    && Number(ticket.capacity) > 0
    && ticket.available !== false
  ));
}

export function getAvailableTicketCount(ticket) {
  if (typeof ticket?.remaining === 'number' && Number.isFinite(ticket.remaining)) {
    return Math.max(0, ticket.remaining);
  }
  if (typeof ticket?.available === 'number' && Number.isFinite(ticket.available)) {
    return Math.max(0, ticket.available);
  }
  if (ticket?.available === false) return 0;

  const capacity = Number(ticket?.capacity);
  const sold = Number(ticket?.sold || 0);
  if (!Number.isFinite(capacity) || capacity < 0 || !Number.isFinite(sold)) return null;
  return Math.max(0, capacity - sold);
}

export function formatMoney(amount, currency = 'PKR') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(amount) || 0);
}
