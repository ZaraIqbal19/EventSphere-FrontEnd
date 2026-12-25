import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

async function loadImageData(imageUrl) {
  if (!imageUrl) return null;

  const image = await new Promise((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('The event artwork could not be prepared for the ticket.'));
    element.src = imageUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.9);
}

async function createTicketPdf(booking, ticket, imageUrl) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
  const verificationUrl = `${window.location.origin}/verify-ticket/${encodeURIComponent(ticket.verificationToken)}`;
  const [qrData, bannerData] = await Promise.all([
    QRCode.toDataURL(verificationUrl, { errorCorrectionLevel: 'M', margin: 1, width: 240 }),
    loadImageData(imageUrl)
  ]);
  const pageWidth = pdf.internal.pageSize.getWidth();

  pdf.setFillColor(23, 32, 51);
  pdf.rect(0, 0, pageWidth, 54, 'F');
  if (bannerData) {
    pdf.addImage(bannerData, 'JPEG', 0, 0, pageWidth, 32, undefined, 'FAST');
    pdf.setFillColor(23, 32, 51);
    pdf.rect(0, 32, pageWidth, 22, 'F');
  }
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(16);
  pdf.setFont('helvetica', 'bold');
  pdf.text(booking.eventTitle, 14, 42, { maxWidth: pageWidth - 28 });
  pdf.setFontSize(8);
  pdf.setFont('helvetica', 'normal');
  pdf.text('EVENTSPHERE · DIGITAL ENTRY PASS', 14, 50);

  pdf.setTextColor(23, 32, 51);
  pdf.setFontSize(9);
  pdf.text('ATTENDEE', 14, 69);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text(booking.fullName, 14, 78, { maxWidth: 90 });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(`Ticket type  ${booking.ticketType}`, 14, 91);
  pdf.text(`Quantity  ${booking.quantity || 1} · Price each  ${booking.currency || 'PKR'} ${Number(booking.pricePerTicket || 0).toLocaleString()}`, 14, 99, { maxWidth: 92 });
  pdf.text(`Total  ${booking.currency || 'PKR'} ${Number(booking.totalAmount || 0).toLocaleString()}`, 14, 107);
  pdf.text(`Date / time  ${booking.eventDate || 'To be announced'} · ${booking.eventTime || 'Time to be announced'}`, 14, 115, { maxWidth: 92 });
  pdf.text(`Venue  ${booking.eventLocation || 'To be announced'}`, 14, 126, { maxWidth: 92 });
  pdf.text(`Booking reference  ${booking.bookingReference}`, 14, 137);
  pdf.text(`Ticket ID  ${ticket.ticketId}`, 14, 145);
  pdf.addImage(qrData, 'PNG', pageWidth - 48, 69, 34, 34);
  pdf.setFontSize(8);
  pdf.text('Scan to verify ticket', pageWidth - 50, 108, { maxWidth: 38, align: 'center' });

  pdf.setDrawColor(225, 228, 235);
  pdf.line(14, 151, pageWidth - 14, 151);
  pdf.setFontSize(8);
  pdf.setTextColor(88, 98, 116);
  pdf.text(`Booking status: ${booking.isDemoPayment ? 'Confirmed (demo)' : booking.status}`, 14, 159);
  pdf.text(`Payment status: ${booking.paymentStatus}`, 14, 165, { maxWidth: pageWidth - 28 });
  pdf.text(`Payment method: ${booking.paymentMethod || 'Not recorded'}`, 14, 171, { maxWidth: pageWidth - 28 });
  if (booking.transactionId) pdf.text(`Transaction ID: ${booking.transactionId}`, 14, 177, { maxWidth: pageWidth - 28 });
  if (booking.isDemoPayment) {
    pdf.setTextColor(151, 92, 0);
    pdf.text('DEMO PASS · NO REAL PAYMENT · NOT VALID FOR REAL-WORLD ENTRY', 14, 185, { maxWidth: pageWidth - 28 });
  } else {
    pdf.setTextColor(40, 100, 79);
    pdf.text('PAYMENT VERIFIED', 14, 185);
  }

  return pdf;
}

export async function downloadTicketPdf(booking, ticket, imageUrl) {
  const pdf = await createTicketPdf(booking, ticket, imageUrl);
  pdf.save(`${ticket.ticketId}.pdf`);
}

export async function printTicketPdf(booking, ticket, imageUrl) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) throw new Error('Allow pop-ups to print your ticket.');
  printWindow.opener = null;
  try {
    const pdf = await createTicketPdf(booking, ticket, imageUrl);
    pdf.autoPrint();
    printWindow.location.href = pdf.output('bloburl');
  } catch (error) {
    printWindow.close();
    throw error;
  }
}
