import { useEffect, useState } from 'react';
import { FiDownload, FiFileText } from 'react-icons/fi';
import { boothApi } from '../../api/boothApi';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import './exhibitorPaymentHistory.css';

const formatAmount = payment => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: payment.currency || 'USD'
}).format(Number(payment.amount) || 0);

function formatDate(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleString();
}

function statusClass(status) {
  return String(status || '').toLowerCase();
}

export default function ExhibitorPaymentHistory() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [workingId, setWorkingId] = useState('');

  useEffect(() => {
    let active = true;
    boothApi.getDemoPaymentHistory()
      .then(response => {
        const records = response.data?.data || response.data;
        if (!Array.isArray(records)) throw new Error('Payment history returned an invalid response.');
        if (active) setPayments(records);
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Payment history could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const cancelPendingPayment = async payment => {
    setActionError('');
    setWorkingId(payment.id);
    try {
      const response = await boothApi.cancelDemoBooking(payment.bookingId);
      const result = response.data?.data || response.data;
      setPayments(current => current.map(item => item.id === payment.id ? result.payment : item));
    } catch (cancelError) {
      setActionError(cancelError?.message || 'The pending demo payment could not be cancelled.');
    } finally {
      setWorkingId('');
    }
  };

  return (
    <section className="exhibitor-payment-history">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Exhibitor account</span>
          <h1>Payment History</h1>
          <p>Review demo booth payments and download a receipt for each transaction.</p>
        </div>
      </header>
      <p className="payment-history-demo-notice">
        <FiFileText aria-hidden="true" />
        DEMO PAYMENT ONLY · These records are stored in this browser. No real money is transferred.
      </p>
      {loading && <div className="panel payment-history-state" role="status">Loading payment history…</div>}
      {!loading && error && <div className="panel payment-history-state payment-history-error" role="alert">{error}</div>}
      {actionError && <p className="payment-history-error" role="alert">{actionError}</p>}
      {!loading && !error && payments.length === 0 && (
        <div className="panel payment-history-state">
          <h2>No booth payments yet</h2>
          <p>Completed and attempted demo booth payments will appear here.</p>
        </div>
      )}
      {!loading && !error && payments.length > 0 && (
        <div className="table-panel panel payment-history-table">
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Transaction ID (Demo)</th>
                  <th>Event</th>
                  <th>Booth</th>
                  <th>Payment Amount</th>
                  <th>Payment Date</th>
                  <th>Payment Method</th>
                  <th>Payment Status</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map(payment => (
                  <tr key={payment.id}>
                    <td><span className="demo-transaction-id">{payment.transactionId}</span><small>DEMO PAYMENT</small></td>
                    <td><b>{payment.eventName}</b></td>
                    <td>{payment.boothNumber}<small>{payment.floorName}</small></td>
                    <td>{formatAmount(payment)}</td>
                    <td>{formatDate(payment.paidAt || payment.updatedAt || payment.createdAt)}</td>
                    <td>{payment.paymentMethod || 'Not selected'}</td>
                    <td><span className={`status payment-status-${statusClass(payment.status)}`}>{payment.status}</span></td>
                    <td>
                      <div className="payment-history-actions">
                        <button
                          type="button"
                          className="payment-receipt-button"
                          aria-label={`Download receipt for ${payment.transactionId}`}
                          onClick={() => downloadDemoPaymentReceipt(payment)}
                        >
                          <FiDownload aria-hidden="true" /> Receipt
                        </button>
                        {payment.status === 'Pending' && (
                          <button
                            type="button"
                            className="payment-cancel-button"
                            disabled={workingId === payment.id}
                            onClick={() => cancelPendingPayment(payment)}
                          >
                            {workingId === payment.id ? 'Cancelling…' : 'Cancel pending'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
