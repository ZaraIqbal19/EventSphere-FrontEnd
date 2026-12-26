import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiArrowDownLeft, FiArrowUpRight, FiDollarSign, FiFileText, FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { WALLET_CHANGE_EVENT, walletLedger } from '../../api/walletLedger';
import './walletPage.css';

const formatPkr = amount => new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(amount / 100);

const formatDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date not recorded' : date.toLocaleString();
};

const accountDelta = (transaction, accountId) => {
  if (transaction.status === 'Completed') {
    return (transaction.entries || [])
      .filter(entry => entry.accountId === accountId)
      .reduce((total, entry) => total + entry.amountCents, 0);
  }
  if (transaction.status !== 'Pending') return 0;
  const debit = transaction.debits?.find(item => item.id === accountId);
  if (debit) return -debit.amountCents;
  return transaction.credits?.find(item => item.id === accountId)?.amountCents || 0;
};

const transactionLabel = type => ({
  'ticket-purchase': 'Expo ticket',
  'ticket-refund': 'Ticket refund',
  'booth-purchase': 'Exhibitor booth',
  'booth-refund': 'Booth refund'
}[type] || 'Wallet activity');

function useWalletSnapshot(account) {
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(() => {
    if (!account?.id) {
      setError('Your account ID is not available for wallet access.');
      setSnapshot(null);
      return;
    }
    try {
      setSnapshot(walletLedger.snapshot(account));
      setError('');
    } catch (loadError) {
      setSnapshot(null);
      setError(loadError?.message || 'Your wallet could not be loaded.');
    }
  }, [account]);

  useEffect(() => {
    refresh();
    window.addEventListener(WALLET_CHANGE_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(WALLET_CHANGE_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);

  return { snapshot, error, refresh };
}

export function WalletSummaryCard({ account, to }) {
  const { snapshot, error } = useWalletSnapshot(account);
  return (
    <Link className="wallet-summary-card panel" to={to}>
      <span className="wallet-summary-icon"><FiDollarSign /></span>
      <span className="wallet-summary-copy">
        <small>My wallet · PKR</small>
        <strong>{snapshot ? formatPkr(snapshot.balanceCents) : error ? 'Balance unavailable' : 'Loading wallet…'}</strong>
        <span>Available to spend: {snapshot ? formatPkr(snapshot.availableCents) : '—'}</span>
      </span>
      <FiArrowUpRight className="wallet-summary-arrow" />
    </Link>
  );
}

export function WalletBill({ transaction, accountId, onClose }) {
  if (!transaction) return null;
  const details = transaction.metadata || {};
  const total = transaction.totalCents || 0;
  return (
    <section className="wallet-bill" aria-label="Wallet bill">
      <div className="wallet-bill-header">
        <span className="wallet-bill-mark"><FiFileText /></span>
        <div>
          <span className="eyebrow">EventSphere · PKR bill</span>
          <h2>Transaction receipt</h2>
          <p>{transaction.id}</p>
        </div>
        {onClose && <button type="button" className="btn btn-light wallet-bill-close" onClick={onClose}>Close</button>}
      </div>
      <div className="wallet-bill-meta">
        <div><span>Status</span><strong>{transaction.status}</strong></div>
        <div><span>Date</span><strong>{formatDate(transaction.completedAt || transaction.createdAt)}</strong></div>
        <div><span>Reference</span><strong>{transaction.reference}</strong></div>
        <div><span>Payment mode</span><strong>{transaction.method}</strong></div>
      </div>
      {(details.eventName || details.boothNumber || details.ticketType) && (
        <div className="wallet-bill-event">
          <span>{details.eventName || 'EventSphere event'}</span>
          {details.ticketType && <strong>{details.ticketType}{details.quantity ? ` × ${details.quantity}` : ''}</strong>}
          {details.boothNumber && <strong>Booth {details.boothNumber}{details.floorName ? ` · ${details.floorName}` : ''}</strong>}
        </div>
      )}
      <div className="wallet-bill-lines">
        {transaction.debits?.map((debit, index) => (
          <div key={`debit-${debit.id}-${index}`}><span>Paid by · {debit.name}</span><strong>− {formatPkr(debit.amountCents)}</strong></div>
        ))}
        {transaction.credits?.map((credit, index) => (
          <div key={`credit-${credit.id}-${index}`}><span>Credited · {credit.name}{credit.id === accountId ? ' (your wallet)' : ''}</span><strong>+ {formatPkr(credit.amountCents)}</strong></div>
        ))}
      </div>
      <div className="wallet-bill-total"><span>Transaction total</span><strong>{formatPkr(total)}</strong></div>
      {details.organizerShareCents != null && (
        <p className="wallet-bill-note">
          Split: organizer {formatPkr(details.organizerShareCents)} · exhibitor {formatPkr(details.exhibitorShareCents)}.
        </p>
      )}
      <p className="wallet-demo-notice">Browser-only demo record. No real money or external payment account was used.</p>
      <button type="button" className="btn btn-dark wallet-print-button" onClick={() => window.print()}>Print / Save bill as PDF</button>
    </section>
  );
}

export default function WalletPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const { snapshot, error, refresh } = useWalletSnapshot(user);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [billError, setBillError] = useState('');
  const accountId = user?.id;

  useEffect(() => {
    const transactionId = searchParams.get('transaction');
    if (!transactionId) {
      setSelectedTransaction(null);
      setBillError('');
      return;
    }
    try {
      const transaction = walletLedger.getTransaction(transactionId);
      if (!transaction) throw new Error('The requested wallet bill could not be found.');
      setSelectedTransaction(transaction);
      setBillError('');
    } catch (loadError) {
      setSelectedTransaction(null);
      setBillError(loadError?.message || 'The requested wallet bill could not be loaded.');
    }
  }, [searchParams]);

  const openBill = transactionId => {
    try {
      const transaction = walletLedger.getTransaction(transactionId);
      if (!transaction) throw new Error('The requested wallet bill could not be found.');
      setSelectedTransaction(transaction);
      setBillError('');
    } catch (loadError) {
      setSelectedTransaction(null);
      setBillError(loadError?.message || 'The requested wallet bill could not be loaded.');
    }
  };

  const transactions = snapshot?.transactions || [];
  return (
    <section className="wallet-page">
      <header className="page-heading">
        <div>
          <span className="eyebrow">PKR wallet</span>
          <h1>My wallet</h1>
          <p>Review your browser-local balance, payments, refunds, and bills.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={refresh}><FiRefreshCw /> Refresh</button>
      </header>
      <p className="wallet-demo-notice">
        Demo wallet only. Balances and transfers are saved in this browser and do not move real money or sync across devices.
      </p>
      {error && <p className="events-status events-error" role="alert">{error}</p>}
      {billError && <p className="events-status events-error" role="alert">{billError}</p>}
      {snapshot && (
        <section className="wallet-balance-hero panel" aria-label="Current wallet balance">
          <div><span className="wallet-summary-icon"><FiDollarSign /></span><span><small>Total balance</small><strong>{formatPkr(snapshot.balanceCents)}</strong></span></div>
          <dl>
            <div><dt>Available to spend</dt><dd>{formatPkr(snapshot.availableCents)}</dd></div>
            <div><dt>Reserved for checkout</dt><dd>{formatPkr(snapshot.reservedCents)}</dd></div>
          </dl>
        </section>
      )}
      {selectedTransaction && (
        <WalletBill
          transaction={selectedTransaction}
          accountId={accountId}
          onClose={() => setSelectedTransaction(null)}
        />
      )}
      <section className="wallet-transactions panel">
        <div className="wallet-transactions-heading"><div><span className="eyebrow">Account activity</span><h2>Transactions &amp; bills</h2></div><span>{transactions.length} records</span></div>
        {!snapshot && !error && <p role="status">Loading wallet activity…</p>}
        {snapshot && transactions.length === 0 && <div className="wallet-empty"><FiFileText /><h3>No wallet activity yet</h3><p>Successful ticket and booth payments will appear here with a printable bill.</p></div>}
        {transactions.map(transaction => {
          const delta = accountDelta(transaction, accountId);
          const incoming = delta > 0;
          return (
            <article className={`wallet-transaction${incoming ? ' is-incoming' : ''}`} key={transaction.id}>
              <span className="wallet-transaction-icon">{incoming ? <FiArrowDownLeft /> : <FiArrowUpRight />}</span>
              <div className="wallet-transaction-copy">
                <strong>{transaction.description || transactionLabel(transaction.type)}</strong>
                <span>{transactionLabel(transaction.type)} · {formatDate(transaction.completedAt || transaction.createdAt)}</span>
                {transaction.status === 'Pending' && <small>Amount reserved while checkout is verified.</small>}
              </div>
              <span className={`wallet-transaction-status status-${transaction.status.toLowerCase()}`}>{transaction.status}</span>
              <strong className={`wallet-transaction-amount${incoming ? ' positive' : ''}`}>
                {transaction.status === 'Completed'
                  ? `${incoming ? '+' : '−'} ${formatPkr(Math.abs(delta))}`
                  : transaction.status === 'Pending'
                    ? `${incoming ? '+' : '−'} ${formatPkr(transaction.totalCents)}`
                    : formatPkr(0)}
              </strong>
              <button type="button" className="btn btn-outline-dark" onClick={() => openBill(transaction.id)}>View bill</button>
            </article>
          );
        })}
      </section>
    </section>
  );
}
