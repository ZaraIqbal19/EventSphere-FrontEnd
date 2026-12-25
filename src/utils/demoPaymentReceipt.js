export function downloadDemoPaymentReceipt(payment) {
  const { jsPDF } = require('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const left = 16;
  const value = amount => new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: payment.currency || 'USD'
  }).format(Number(amount) || 0);

  pdf.setFillColor(23, 32, 51);
  pdf.rect(0, 0, pageWidth, 39, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(15);
  pdf.text('EVENTSPHERE', left, 17);
  pdf.setFontSize(10);
  pdf.text('DEMO PAYMENT RECEIPT', left, 27);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.text('NO REAL MONEY WAS CHARGED', left, 33);

  pdf.setTextColor(23, 32, 51);
  pdf.setFontSize(9);
  const lines = [
    ['Transaction ID (Demo)', payment.transactionId],
    ['Payment status', payment.status],
    ['Event', payment.eventName],
    ['Booth', payment.boothNumber],
    ['Floor', payment.floorName],
    ['Amount', value(payment.amount)],
    ['Payment method', payment.paymentMethod || 'Not selected'],
    ['Payment date', payment.paidAt || payment.updatedAt || payment.createdAt]
  ];
  lines.forEach(([label, detail], index) => {
    const y = 52 + index * 12;
    pdf.setFont('helvetica', 'bold');
    pdf.text(label, left, y);
    pdf.setFont('helvetica', 'normal');
    pdf.text(String(detail || 'Not recorded'), left + 47, y, { maxWidth: pageWidth - left - 55 });
  });
  pdf.setDrawColor(225, 228, 235);
  pdf.line(left, 151, pageWidth - left, 151);
  pdf.setFontSize(8);
  pdf.setTextColor(88, 98, 116);
  pdf.text('This document is for demonstration only. It is not proof of a real transaction.', left, 160, {
    maxWidth: pageWidth - left * 2
  });
  pdf.save(`${payment.transactionId || payment.id || 'DEMO-PAYMENT'}.pdf`);
}
