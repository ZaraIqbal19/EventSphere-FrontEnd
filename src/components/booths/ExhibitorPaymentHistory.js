import { useEffect, useState } from 'react';
import { FiDownload, FiFileText } from 'react-icons/fi';
import { boothApi } from '../../api/boothApi';
import { WALLET_CHANGE_EVENT, walletLedger } from '../../api/walletLedger';
import { useAuth } from '../../context/AuthContext';
import ConfirmDialog from '../common/ConfirmDialog';
import { WalletBill } from '../wallet/WalletPage';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import './exhibitorPaymentHistory.css';

const formatAmount = payment => new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code'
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
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [workingId, setWorkingId] = useState('');
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState('');
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundBill, setRefundBill] = useState(null);

  useEffect(() => {
    let active = true;
    boothApi.getDemoPaymentHistory()
      .then(response => {
        const records = response.data?.data || response.data;
        if (!Array.isArray(records)) throw new Error('Payment history returned an invalid response.');
        const reconciled = records.map(payment => {
          const reference = payment.status === 'Refunded'
            ? `booth-refund:${payment.bookingId}`
            : `booth:${payment.bookingId}`;
          const type = payment.status === 'Refunded' ? 'booth-refund' : 'booth-purchase';
          const transaction = walletLedger.getTransactionByReference(reference, type);
          if (transaction?.status === 'Pending' && ['Successful', 'Refunded'].includes(payment.status)) {
            walletLedger.commitTransfer(transaction.id);
          }
          return payment;
        });
        if (active) setPayments(reconciled);
      })
      .catch(loadError => {
        if (active) setError(loadError?.message || 'Payment history could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const refreshWallet = () => {
      try {
        if (!user?.id) throw new Error('Your account ID is not available for wallet access.');
        setWallet(walletLedger.snapshot(user));
        setWalletError('');
      } catch (walletLoadError) {
        setWallet(null);
        setWalletError(walletLoadError?.message || 'Your wallet could not be loaded.');
      }
    };
    refreshWallet();
    window.addEventListener(WALLET_CHANGE_EVENT, refreshWallet);
    window.addEventListener('storage', refreshWallet);
    return () => {
      window.removeEventListener(WALLET_CHANGE_EVENT, refreshWallet);
      window.removeEventListener('storage', refreshWallet);
    };
  }, [user]);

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

  const refundSuccessfulPayment = async () => {
    if (!refundTarget || !user?.id) return;
    const payment = refundTarget;
    setActionError('');
    setWorkingId(payment.id);
    let refund = null;
    let paymentRefunded = false;
    try {
      const original = walletLedger.getTransactionByReference(`booth:${payment.bookingId}`, 'booth-purchase');
      if (!original || original.status !== 'Completed') {
        throw new Error('The completed wallet payment for this booth could not be verified.');
      }
      const organizerShare = original.credits.find(credit => credit.role === 'organizer');
      const exhibitorDebit = original.debits.find(debit => debit.id === user.id);
      if (!organizerShare || !exhibitorDebit) {
        throw new Error('The organizer refund details for this booth could not be verified.');
      }
      refund = walletLedger.reserveRefund({
        reference: `booth-refund:${payment.bookingId}`,
        originalReference: `booth:${payment.bookingId}`,
        type: 'booth-refund',
        source: organizerShare,
        destination: exhibitorDebit,
        amount: original.totalCents / 100,
        description: `Refund for ${payment.eventName} booth ${payment.boothNumber}`,
        metadata: {
          eventId: payment.eventId,
          eventName: payment.eventName,
          boothNumber: payment.boothNumber,
          floorName: payment.floorName
        }
      });
      setRefundBill(refund);
      const response = await boothApi.refundDemoBooking(payment.bookingId, refund.id);
      const result = response.data?.data || response.data;
      paymentRefunded = true;
      const completed = walletLedger.commitTransfer(refund.id);
      setRefundBill(completed);
      setPayments(current => current.map(item => item.id === payment.id ? result.payment : item));
      setWallet(walletLedger.snapshot(user));
      setRefundTarget(null);
    } catch (refundError) {
      if (refund?.status === 'Pending' && !paymentRefunded) {
        try {
          refund = walletLedger.releaseTransfer(refund.id, 'Failed');
          setRefundBill(refund);
        } catch (releaseError) {
          setActionError(`${refundError?.message || 'The booth refund could not be completed.'} The wallet reservation could not be released: ${releaseError?.message || 'wallet error'}.`);
          return;
        }
      }
      setActionError(paymentRefunded
        ? `The booth was released, but the wallet refund is still pending: ${refundError?.message || 'wallet error'}.`
        : refundError?.message || 'The booth refund could not be completed.');
    } finally {
      setWorkingId('');
    }
  };

  const viewRefundBill = payment => {
    try {
      const transaction = walletLedger.getTransactionByReference(`booth-refund:${payment.bookingId}`, 'booth-refund');
      if (!transaction) throw new Error('A refund bill is not available for this payment.');
      setRefundBill(transaction);
      setActionError('');
    } catch (billError) {
      setActionError(billError?.message || 'The refund bill could not be loaded.');
    }
  };

  return (
    <section className="exhibitor-payment-history">
      <header className="page-heading">
        <div>
          <span className="eyebrow">Exhibitor account</span>
          <h1>Payment History</h1>
          <p>Review PKR wallet payments, cancel eligible bookings, and download your bills.</p>
        </div>
      </header>
      <p className="payment-history-demo-notice">
        <FiFileText aria-hidden="true" />
        BROWSER-LOCAL DEMO ONLY · Wallet movements and booth records are saved in this browser. No real money is transferred.
      </p>
      {wallet && <p className="payment-history-demo-notice">Available wallet balance: <strong>{formatAmount({ amount: wallet.availableCents / 100 })}</strong></p>}
      {walletError && <p className="payment-history-error" role="alert">{walletError}</p>}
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
                  <th>Bill &amp; actions</th>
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
                        {payment.status === 'Successful' && (
                          <button
                            type="button"
                            className="payment-cancel-button"
                            disabled={workingId === payment.id}
                            onClick={() => setRefundTarget(payment)}
                          >
                            Cancel &amp; refund
                          </button>
                        )}
                        {payment.status === 'Refunded' && (
                          <button
                            type="button"
                            className="payment-cancel-button"
                            onClick={() => viewRefundBill(payment)}
                          >
                            View refund bill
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
      {refundBill && <WalletBill transaction={refundBill} accountId={user?.id} onClose={() => setRefundBill(null)} />}
      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Cancel booth booking"
        message={`Cancel booth ${refundTarget?.boothNumber || ''} at ${refundTarget?.eventName || 'this expo'}? The full PKR booth price will be refunded from the organizer’s wallet. Cancellation is not available if those funds are no longer available.`}
        cancelLabel="Keep booking"
        confirmLabel={workingId === refundTarget?.id ? 'Processing refund…' : 'Cancel booking & refund'}
        confirmDisabled={Boolean(workingId)}
        onCancel={() => !workingId && setRefundTarget(null)}
        onConfirm={refundSuccessfulPayment}
      />
    </section>
  );
}
