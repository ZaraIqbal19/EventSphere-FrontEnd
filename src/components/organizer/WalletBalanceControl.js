import { useMemo, useState } from 'react';
import { FiDollarSign } from 'react-icons/fi';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

const formatPkr = amount => new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
}).format(amount);

export default function WalletBalanceControl({ userId, walletBalance, onUpdated, notify }) {
  const [adjustment, setAdjustment] = useState('');
  const [operation, setOperation] = useState('add');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const currentAmount = Number(walletBalance);
  const currentCents = Math.round(currentAmount * 100);
  const hasBalance = walletBalance !== null
    && walletBalance !== undefined
    && walletBalance !== ''
    && Number.isFinite(currentAmount)
    && currentCents >= 0;
  const amountCents = useMemo(() => {
    if (!/^\d+(\.\d{1,2})?$/.test(adjustment)) return null;
    const cents = Math.round(Number(adjustment) * 100);
    return cents > 0 ? cents : null;
  }, [adjustment]);
  const nextCents = hasBalance && amountCents !== null
    ? currentCents + (operation === 'add' ? amountCents : -amountCents)
    : null;
  const adjustmentValid = nextCents !== null && nextCents >= 0;

  const submit = async event => {
    event.preventDefault();
    if (!userId || !hasBalance || !adjustmentValid || saving) return;
    const newBalance = nextCents / 100;
    setSaving(true);
    setError('');
    try {
      await organizerOperationsApi.updateWalletBalance(userId, newBalance);
      onUpdated(newBalance);
      setAdjustment('');
      notify(`Wallet updated. New balance: ${formatPkr(newBalance)}.`);
    } catch (updateError) {
      const message = updateError?.message || 'Wallet balance could not be updated.';
      setError(message);
      notify(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="wallet-balance-control panel" aria-label="Wallet balance">
      <div className="wallet-balance-heading">
        <span className="wallet-balance-icon"><FiDollarSign /></span>
        <div><h4>Wallet balance</h4><strong>{hasBalance ? formatPkr(currentCents / 100) : 'Balance unavailable'}</strong></div>
      </div>
      <form onSubmit={submit}>
        <label>Adjustment amount (PKR)
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={adjustment}
            onChange={event => setAdjustment(event.target.value)}
            disabled={!hasBalance || saving}
          />
        </label>
        <label>Action
          <select value={operation} onChange={event => setOperation(event.target.value)} disabled={!hasBalance || saving}>
            <option value="add">Add to wallet</option>
            <option value="subtract">Deduct from wallet</option>
          </select>
        </label>
        {adjustmentValid
          ? <p className="wallet-balance-preview">New balance: <strong>{formatPkr(nextCents / 100)}</strong></p>
          : operation === 'subtract' && amountCents !== null && hasBalance
            ? <p className="wallet-balance-error" role="alert">Adjustment cannot make the wallet balance negative.</p>
            : !hasBalance
              ? <p className="wallet-balance-help">The API did not provide a current balance, so an adjustment cannot be calculated safely.</p>
              : <p className="wallet-balance-help">Choose an amount and action to preview the new balance.</p>}
        {error && <p className="wallet-balance-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-dark" disabled={!userId || !hasBalance || !adjustmentValid || saving}>
          {saving ? 'Updating wallet…' : operation === 'add' ? 'Add funds' : 'Deduct funds'}
        </button>
      </form>
    </section>
  );
}
