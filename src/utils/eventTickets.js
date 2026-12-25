export const demoTicketTypes = [
  { id: 'general-admission', name: 'General Admission', price: 25, capacity: 5000 },
  { id: 'vip', name: 'VIP', price: 75, capacity: 500 }
];

export function getTicketTypes(event) {
  const configured = Array.isArray(event?.ticketTypes) ? event.ticketTypes : [];
  const ticketTypes = configured.length ? configured : demoTicketTypes.map((ticket, index) => {
    const price = index === 0 ? event?.ticketPrice : event?.vipTicketPrice;
    const capacity = index === 0 ? event?.ticketCapacity : event?.vipTicketCapacity;
    return {
      ...ticket,
      price: price === undefined ? ticket.price : price,
      capacity: capacity === undefined ? ticket.capacity : capacity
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

export function formatMoney(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(Number(amount) || 0);
}
