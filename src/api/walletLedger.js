const STORAGE_KEY = 'eventsphere_wallet_ledger_v1';
export const WALLET_CHANGE_EVENT = 'eventsphere:wallet-change';

const accountIdFrom = account => {
  const id = account?.id ?? account?._id ?? account?.userId ?? account?.UserId;
  if (id == null || !String(id).trim()) throw new Error('A valid wallet account ID is required.');
  return String(id).trim();
};

const centsFromAmount = (amount, label = 'Amount') => {
  const value = Number(amount);
  if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100))) {
    throw new Error(`${label} must be a valid non-negative PKR amount.`);
  }
  return Math.round(value * 100);
};

const initialBalanceCents = account => {
  const raw = account?.walletBalance ?? account?.WalletBalance;
  if (raw !== null && raw !== undefined && raw !== '') return centsFromAmount(raw, 'Wallet balance');
  return ['attendee', 'exhibitor'].includes(String(account?.role || '').toLowerCase())
    ? 1000000
    : 0;
};

const normalizeParticipant = (account, amountCents) => ({
  id: accountIdFrom(account),
  name: String(account?.name || account?.companyName || account?.company || account?.email || 'Account'),
  role: String(account?.role || '').toLowerCase(),
  amountCents
});

const readLedger = () => {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return { version: 1, accounts: {}, transactions: [] };
  let ledger;
  try {
    ledger = JSON.parse(saved);
  } catch {
    throw new Error('The saved wallet ledger is unreadable. Clear this browser’s EventSphere wallet data to continue.');
  }
  if (
    ledger?.version !== 1
    || !ledger.accounts
    || typeof ledger.accounts !== 'object'
    || !Array.isArray(ledger.transactions)
  ) {
    throw new Error('The saved wallet ledger has an unsupported format.');
  }
  return ledger;
};

const saveLedger = ledger => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
  window.dispatchEvent(new Event(WALLET_CHANGE_EVENT));
};

const ensureAccount = (ledger, account) => {
  const id = accountIdFrom(account);
  const serverBalance = account?.walletBalance ?? account?.WalletBalance;
  const hasServerBalance = serverBalance !== null && serverBalance !== undefined && serverBalance !== '';
  const existing = ledger.accounts[id];
  if (!existing) {
    ledger.accounts[id] = {
      id,
      name: String(account?.name || account?.companyName || account?.company || account?.email || 'Account'),
      role: String(account?.role || '').toLowerCase(),
      baseBalanceCents: hasServerBalance
        ? centsFromAmount(serverBalance, 'Wallet balance')
        : initialBalanceCents(account)
    };
  } else {
    existing.name = String(account?.name || account?.companyName || account?.company || account?.email || existing.name || 'Account');
    existing.role = String(account?.role || existing.role || '').toLowerCase();
    if (hasServerBalance) existing.baseBalanceCents = centsFromAmount(serverBalance, 'Wallet balance');
  }
  return ledger.accounts[id];
};

const balanceCentsFor = (ledger, id) => ledger.accounts[id].baseBalanceCents
  + ledger.transactions
    .filter(transaction => transaction.status === 'Completed')
    .flatMap(transaction => transaction.entries || [])
    .filter(entry => entry.accountId === id)
    .reduce((total, entry) => total + entry.amountCents, 0);

const reservedCentsFor = (ledger, id) => ledger.transactions
  .filter(transaction => transaction.status === 'Pending')
  .flatMap(transaction => transaction.debits || [])
  .filter(debit => debit.id === id)
  .reduce((total, debit) => total + debit.amountCents, 0);

const transactionFor = (ledger, reference, type) => ledger.transactions
  .find(transaction => transaction.reference === reference && transaction.type === type);

const validateParticipants = (debits, credits) => {
  if (!Array.isArray(debits) || !debits.length || !Array.isArray(credits) || !credits.length) {
    throw new Error('A wallet transaction needs at least one payer and one recipient.');
  }
  const normalizedDebits = debits.map(item => normalizeParticipant(item.account, centsFromAmount(item.amount, 'Debit')));
  const normalizedCredits = credits
    .map(item => normalizeParticipant(item.account, centsFromAmount(item.amount, 'Credit')))
    .filter(item => item.amountCents > 0);
  const debitTotal = normalizedDebits.reduce((total, item) => total + item.amountCents, 0);
  const creditTotal = normalizedCredits.reduce((total, item) => total + item.amountCents, 0);
  if (debitTotal <= 0 || debitTotal !== creditTotal) {
    throw new Error('Wallet debits and credits must balance to the same positive PKR amount.');
  }
  return { debits: normalizedDebits, credits: normalizedCredits, totalCents: debitTotal };
};

const findTransaction = (ledger, transactionId) => {
  const transaction = ledger.transactions.find(item => item.id === transactionId);
  if (!transaction) throw new Error('The wallet transaction could not be found.');
  return transaction;
};

const reserveTransfer = ({
  reference,
  type,
  description,
  method = 'EventSphere Wallet (Demo)',
  debits: debitInput,
  credits: creditInput,
  metadata = {}
}) => {
  if (typeof reference !== 'string' || !reference.trim()) throw new Error('A wallet transaction reference is required.');
  if (typeof type !== 'string' || !type.trim()) throw new Error('A wallet transaction type is required.');
  const ledger = readLedger();
  const participants = validateParticipants(debitInput, creditInput);
  const existing = transactionFor(ledger, reference, type);
  if (existing && ['Pending', 'Completed'].includes(existing.status)) {
    const sameParticipants = (existingList, newList) => existingList.length === newList.length
      && existingList.every(item => newList.some(next => next.id === item.id && next.amountCents === item.amountCents));
    if (
      existing.totalCents !== participants.totalCents
      || !sameParticipants(existing.debits, participants.debits)
      || !sameParticipants(existing.credits, participants.credits)
    ) {
      throw new Error('This wallet transaction reference was already used for different payment details.');
    }
    return existing;
  }
  participants.debits.forEach(item => ensureAccount(ledger, { ...debitInput.find(participant => accountIdFrom(participant.account) === item.id).account, id: item.id }));
  participants.credits.forEach(item => ensureAccount(ledger, { ...creditInput.find(participant => accountIdFrom(participant.account) === item.id).account, id: item.id }));

  for (const debit of participants.debits) {
    const available = balanceCentsFor(ledger, debit.id) - reservedCentsFor(ledger, debit.id);
    if (available < debit.amountCents) {
      throw new Error(`Insufficient wallet balance. ${ledger.accounts[debit.id].name} has only PKR ${(available / 100).toFixed(2)} available.`);
    }
  }

  const transaction = {
    id: `ESW-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    reference: reference.trim(),
    type: type.trim(),
    status: 'Pending',
    description: String(description || 'Wallet transaction'),
    method: String(method),
    currency: 'PKR',
    totalCents: participants.totalCents,
    debits: participants.debits,
    credits: participants.credits,
    entries: [],
    metadata: { ...metadata },
    createdAt: new Date().toISOString(),
    completedAt: ''
  };
  ledger.transactions.unshift(transaction);
  saveLedger(ledger);
  return transaction;
};

const reserveRefund = ({
  reference,
  originalReference,
  type,
  source,
  destination,
  amount,
  description,
  metadata
}) => {
  if (typeof reference !== 'string' || !reference.trim()) throw new Error('A wallet refund reference is required.');
  if (typeof originalReference !== 'string' || !originalReference.trim()) throw new Error('The original wallet payment reference is required.');
  if (typeof type !== 'string' || !type.trim()) throw new Error('A wallet refund type is required.');
  const sourceId = accountIdFrom(source);
  const destinationId = accountIdFrom(destination);
  const amountCents = centsFromAmount(amount, 'Refund');
  const ledger = readLedger();
  const existing = transactionFor(ledger, reference, type);
  if (existing && ['Pending', 'Completed'].includes(existing.status)) {
    if (
      existing.metadata?.originalReference !== originalReference
      || existing.totalCents !== amountCents
      || existing.debits.length !== 1
      || existing.debits[0].id !== sourceId
      || existing.credits.length !== 1
      || existing.credits[0].id !== destinationId
    ) {
      throw new Error('This wallet refund reference was already used for different refund details.');
    }
    return existing;
  }
  const original = ledger.transactions.find(item => (
    item.reference === originalReference && item.status === 'Completed'
  ));
  if (!original) throw new Error('The original completed wallet payment was not found.');
  if (!original.credits.some(credit => credit.id === sourceId)) {
    throw new Error('The refund source is not a recipient of the original payment.');
  }
  if (!original.debits.some(debit => debit.id === destinationId)) {
    throw new Error('The refund destination is not the payer of the original payment.');
  }
  const originalCreditCents = original.credits
    .filter(credit => credit.id === sourceId)
    .reduce((total, credit) => total + credit.amountCents, 0);
  const refundedCents = ledger.transactions
    .filter(item => item.status === 'Completed' && item.metadata?.originalReference === originalReference)
    .flatMap(item => item.debits || [])
    .filter(debit => debit.id === sourceId)
    .reduce((total, debit) => total + debit.amountCents, 0);
  if (amountCents <= 0 || refundedCents + amountCents > originalCreditCents) {
    throw new Error('The requested refund exceeds the amount received from this payment.');
  }
  const pendingRefundCents = ledger.transactions
    .filter(item => item.status === 'Pending' && item.metadata?.originalReference === originalReference)
    .flatMap(item => item.debits || [])
    .filter(debit => debit.id === sourceId)
    .reduce((total, debit) => total + debit.amountCents, 0);
  if (refundedCents + pendingRefundCents + amountCents > originalCreditCents) {
    throw new Error('A refund for this payment is already being processed.');
  }
  ensureAccount(ledger, source);
  ensureAccount(ledger, destination);
  const available = balanceCentsFor(ledger, sourceId) - reservedCentsFor(ledger, sourceId);
  if (available < amountCents) {
    throw new Error(`The refund source has only PKR ${(available / 100).toFixed(2)} available.`);
  }

  const transaction = {
    id: `ESW-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    reference,
    type,
    status: 'Pending',
    description: String(description || 'Wallet refund'),
    method: 'EventSphere Wallet (Demo)',
    currency: 'PKR',
    totalCents: amountCents,
    debits: [{ id: sourceId, name: ledger.accounts[sourceId].name, role: ledger.accounts[sourceId].role, amountCents }],
    credits: [{ id: destinationId, name: ledger.accounts[destinationId].name, role: ledger.accounts[destinationId].role, amountCents }],
    entries: [],
    metadata: { ...metadata, originalReference },
    createdAt: new Date().toISOString(),
    completedAt: ''
  };
  ledger.transactions.unshift(transaction);
  saveLedger(ledger);
  return transaction;
};

const commitTransfer = transactionId => {
  const ledger = readLedger();
  const transaction = findTransaction(ledger, transactionId);
  if (transaction.status === 'Completed') return transaction;
  if (transaction.status !== 'Pending') throw new Error('Only a pending wallet transaction can be completed.');
  for (const debit of transaction.debits) {
    const otherReservations = ledger.transactions
      .filter(item => item.status === 'Pending' && item.id !== transaction.id)
      .flatMap(item => item.debits || [])
      .filter(item => item.id === debit.id)
      .reduce((total, item) => total + item.amountCents, 0);
    if (balanceCentsFor(ledger, debit.id) - otherReservations < debit.amountCents) {
      throw new Error(`Insufficient wallet balance to complete the payment from ${ledger.accounts[debit.id].name}.`);
    }
  }
  transaction.entries = [
    ...transaction.debits.map(item => ({ accountId: item.id, amountCents: -item.amountCents })),
    ...transaction.credits.map(item => ({ accountId: item.id, amountCents: item.amountCents }))
  ];
  transaction.status = 'Completed';
  transaction.completedAt = new Date().toISOString();
  saveLedger(ledger);
  return transaction;
};

const releaseTransfer = (transactionId, status = 'Cancelled') => {
  const ledger = readLedger();
  const transaction = findTransaction(ledger, transactionId);
  if (transaction.status !== 'Pending') return transaction;
  transaction.status = status;
  transaction.completedAt = new Date().toISOString();
  saveLedger(ledger);
  return transaction;
};

const snapshotFor = account => {
  const ledger = readLedger();
  const normalized = ensureAccount(ledger, account);
  const balanceCents = balanceCentsFor(ledger, normalized.id);
  const reservedCents = reservedCentsFor(ledger, normalized.id);
  return {
    balanceCents,
    reservedCents,
    availableCents: balanceCents - reservedCents,
    transactions: ledger.transactions.filter(transaction => (
      transaction.debits.some(item => item.id === normalized.id)
      || transaction.credits.some(item => item.id === normalized.id)
    ))
  };
};

const getTransactionByReference = (reference, type) => {
  const ledger = readLedger();
  return transactionFor(ledger, reference, type) || null;
};

const getTransaction = transactionId => readLedger().transactions.find(item => item.id === transactionId) || null;

export const walletLedger = {
  snapshot: snapshotFor,
  reserveTransfer,
  reserveRefund,
  commitTransfer,
  releaseTransfer,
  getTransaction,
  getTransactionByReference
};
