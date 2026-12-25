import { useState } from 'react';
import { FiDownload, FiPrinter, FiX } from 'react-icons/fi';
import QRCode from 'qrcode';

export default function TicketPassTools({ booking, ticket, imageUrl }) {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrData, setQrData] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState('');

  const showQr = async () => {
    setError('');
    setQrOpen(true);
    if (qrData) return;
    try {
      const url = `${window.location.origin}/verify-ticket/${encodeURIComponent(ticket.verificationToken)}`;
      setQrData(await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 280 }));
    } catch (qrError) {
      setError(qrError?.message || 'The QR code could not be generated.');
    }
  };

  const runPdfAction = async action => {
    setWorking(action);
    setError('');
    try {
      const { downloadTicketPdf, printTicketPdf } = await import('../../utils/ticketPdf');
      await (action === 'download' ? downloadTicketPdf : printTicketPdf)(booking, ticket, imageUrl);
    } catch (pdfError) {
      setError(pdfError?.message || 'The ticket PDF could not be created.');
    } finally {
      setWorking('');
    }
  };

  return (
    <div className="ticket-tools">
      <div className="ticket-tools-buttons">
        <button type="button" className="btn btn-outline-dark" onClick={showQr}>View QR Code</button>
        <button type="button" className="btn btn-outline-dark" disabled={!!working} onClick={() => runPdfAction('download')}>
          <FiDownload /> {working === 'download' ? 'Preparing…' : 'Download PDF Ticket'}
        </button>
        <button type="button" className="btn btn-outline-dark" disabled={!!working} onClick={() => runPdfAction('print')}>
          <FiPrinter /> {working === 'print' ? 'Preparing…' : 'Print Ticket'}
        </button>
      </div>
      {error && <p className="ticket-action-error" role="alert">{error}</p>}
      {qrOpen && (
        <div className="ticket-modal-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setQrOpen(false);
        }}>
          <section className="ticket-qr-modal" role="dialog" aria-modal="true" aria-labelledby={`qr-title-${ticket.ticketId}`}>
            <button type="button" className="ticket-modal-close" aria-label="Close QR code" onClick={() => setQrOpen(false)}><FiX /></button>
            <span className="eyebrow">Digital entry pass</span>
            <h2 id={`qr-title-${ticket.ticketId}`}>{booking.eventTitle}</h2>
            {qrData
              ? <img className="ticket-qr-image" src={qrData} alt={`Verification QR code for ticket ${ticket.ticketId}`} />
              : <p role="status">Preparing your secure QR code…</p>}
            <strong>{ticket.ticketId}</strong>
            <p>Scan to verify this ticket. The QR code contains a random verification link, not your personal details.</p>
            {booking.isDemoPayment && <small>Demo pass — no real payment and not valid for real-world entry.</small>}
          </section>
        </div>
      )}
    </div>
  );
}
