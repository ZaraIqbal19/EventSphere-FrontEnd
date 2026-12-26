import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheck, FiEdit2, FiLayers, FiMapPin, FiPlus, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import ConfirmDialog from '../common/ConfirmDialog';
import { useBoothFloorPlan } from '../../context/BoothFloorContext';
import { boothApi } from '../../api/boothApi';
import { exhibitorApi } from '../../api/exhibitorApi';
import { expos as mockExpos } from '../../mock-data/core';
import { expoApi } from '../../api/expoApi';
import { useAuth } from '../../context/AuthContext';
import { WALLET_CHANGE_EVENT, walletLedger } from '../../api/walletLedger';
import { WalletBill } from '../wallet/WalletPage';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import './boothManagement.css';
import ExpoBoothManagement from './ExpoBoothManagement';
import ExhibitorBoothManagement from './ExhibitorBoothManagement';

const boothStatuses = ['Available', 'Reserved', 'Booked', 'Unavailable'];

const formatPrice = price => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  maximumFractionDigits: 2
}).format(Number(price) || 0);

const formatPkr = price => new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  currencyDisplay: 'code',
  maximumFractionDigits: 2
}).format(Number(price) || 0);

function getStatusClass(status) {
  return status.toLowerCase();
}

function getExpoTitle(expos, expoId) {
  return expos.find(expo => expo.id === expoId)?.title || 'Unassigned expo';
}

function isPublishedExpo(expo) {
  return String(expo.status || '').toLowerCase() === 'published';
}

function getFloorForm(floor, expos) {
  return floor
    ? { name: floor.name, number: String(floor.number), description: floor.description || '', expoId: floor.expoId }
    : { name: '', number: '0', description: '', expoId: expos[0]?.id || '' };
}

function getBulkBoothDefaults(booths) {
  const firstNumber = booths.find(booth => /^(.+?)(\d+)$/.test(booth.number))?.number;
  const match = firstNumber?.match(/^(.+?)(\d+)$/);
  const prefix = match?.[1] || 'A';
  const matchingNumbers = booths
    .map(booth => booth.number.match(/^(.+?)(\d+)$/))
    .filter(numberMatch => numberMatch?.[1].toLowerCase() === prefix.toLowerCase())
    .map(numberMatch => Number(numberMatch[2]));
  return {
    prefix,
    startNumber: matchingNumbers.length ? Math.max(...matchingNumbers) + 1 : 1,
    size: booths[0]?.size || '3m × 3m'
  };
}

export default function BoothManagement({ role, notify }) {
  if (role === 'exhibitor') return <ExhibitorBoothWorkspace notify={notify} />;
  if (role !== 'organizer') return <BoothManagementContent role={role} notify={notify} />;
  return <OrganizerBoothManagement notify={notify} />;
}

function ExhibitorBoothWorkspace({ notify }) {
  const [view, setView] = useState('live');
  return <>
    <div className="organizer-booth-tabs" role="tablist" aria-label="Exhibitor booth sections">
      <button type="button" role="tab" aria-selected={view === 'live'} className={view === 'live' ? 'active' : ''} onClick={() => setView('live')}>Live booth selection</button>
      <button type="button" role="tab" aria-selected={view === 'demo'} className={view === 'demo' ? 'active' : ''} onClick={() => setView('demo')}>Demo booking preview</button>
    </div>
    {view === 'live'
      ? <ExhibitorBoothManagement notify={notify} />
      : <>
        <p className="exhibitor-demo-booth-note">Preview only: this legacy demo uses browser sample data and does not reserve a live booth.</p>
        <BoothManagementContent role="exhibitor" notify={notify} />
      </>}
  </>;
}

function OrganizerBoothManagement({ notify }) {
  const [view, setView] = useState('floors');
  const tabs = (
    <div className="organizer-booth-tabs" role="tablist" aria-label="Organizer booth sections">
      <button type="button" role="tab" aria-selected={view === 'floors'} className={view === 'floors' ? 'active' : ''} onClick={() => setView('floors')}>Floors & booth inventory</button>
      <button type="button" role="tab" aria-selected={view === 'expos'} className={view === 'expos' ? 'active' : ''} onClick={() => setView('expos')}>Expo booths & assignments</button>
    </div>
  );
  return view === 'floors'
    ? <BoothManagementContent role="organizer" notify={notify} organizerTabs={tabs} />
    : <ExpoBoothManagement notify={notify} tabs={tabs} />;
}

function BoothManagementContent({ role, notify, organizerTabs }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    floors,
    booths,
    floorLoading,
    floorError,
    boothError,
    reloadFloors,
    addFloor,
    updateFloor,
    deleteFloor,
    addBooth,
    addBooths,
    updateBooth,
    removeBooth,
    setFloorBooths
  } = useBoothFloorPlan();
  const canManageFloors = role === 'organizer';
  const isExhibitor = role === 'exhibitor';
  const [expos, setExpos] = useState(
    ['organizer', 'exhibitor'].includes(role) && process.env.NODE_ENV !== 'test' ? [] : mockExpos
  );
  const [exposLoading, setExposLoading] = useState(
    ['organizer', 'exhibitor'].includes(role) && process.env.NODE_ENV !== 'test'
  );
  useEffect(() => {
    if (!['organizer', 'exhibitor'].includes(role) || process.env.NODE_ENV === 'test') return;
    let active = true;
    setExposLoading(true);
    const request = role === 'organizer' ? expoApi.listManaged() : expoApi.list();
    request
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('The expo response did not contain an expo list.');
        if (active) setExpos(response.data);
      })
      .catch(error => {
        if (active) {
          setExpos([]);
          notify(error?.message || 'Expos could not be loaded.');
        }
      })
      .finally(() => { if (active) setExposLoading(false); });
    return () => { active = false; };
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!isExhibitor) return undefined;
    const refreshWallet = () => {
      try {
        if (!user?.id) throw new Error('Your account ID is not available for wallet access.');
        setWallet(walletLedger.snapshot(user));
        setWalletError('');
      } catch (loadError) {
        setWallet(null);
        setWalletError(loadError?.message || 'Your wallet could not be loaded.');
      }
    };
    refreshWallet();
    window.addEventListener(WALLET_CHANGE_EVENT, refreshWallet);
    window.addEventListener('storage', refreshWallet);
    return () => {
      window.removeEventListener(WALLET_CHANGE_EVENT, refreshWallet);
      window.removeEventListener('storage', refreshWallet);
    };
  }, [isExhibitor, user]);
  const [selectedFloorId, setSelectedFloorId] = useState(floors[0]?.id || '');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [floorDialog, setFloorDialog] = useState(null);
  const [boothDialogOpen, setBoothDialogOpen] = useState(false);
  const [multipleBoothsDialogOpen, setMultipleBoothsDialogOpen] = useState(false);
  const [floorToDelete, setFloorToDelete] = useState(null);
  const [boothToReserve, setBoothToReserve] = useState(null);
  const [boothDetails, setBoothDetails] = useState(null);
  const [boothToEdit, setBoothToEdit] = useState(null);
  const [boothToDelete, setBoothToDelete] = useState(null);
  const [allocationSelectionMode, setAllocationSelectionMode] = useState(false);
  const [selectedBoothIds, setSelectedBoothIds] = useState([]);
  const [allocationBooths, setAllocationBooths] = useState([]);
  const [allocationWorking, setAllocationWorking] = useState(false);
  const [applicationStatus, setApplicationStatus] = useState(isExhibitor ? 'Loading' : '');
  const [bookingPayment, setBookingPayment] = useState(null);
  const [walletTransaction, setWalletTransaction] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [walletError, setWalletError] = useState('');
  const [checkoutStep, setCheckoutStep] = useState('summary');
  const [paymentWorking, setPaymentWorking] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const selectedFloor = floors.find(floor => floor.id === selectedFloorId) || floors[0] || null;
  const publishedExpos = expos.filter(isPublishedExpo);

  useEffect(() => {
    if (!isExhibitor) return undefined;
    let active = true;
    exhibitorApi.getMyApplication()
      .then(response => {
        if (active) setApplicationStatus(response.data?.status || 'Pending');
      })
      .catch(error => {
        if (active) setApplicationStatus(error?.message || 'Unavailable');
      });
    return () => { active = false; };
  }, [isExhibitor]);

  useEffect(() => {
    if (!selectedFloor || (canManageFloors && floorLoading)) return undefined;
    let active = true;
    Promise.resolve(boothApi.getForFloor?.(selectedFloor.id))
      .then(response => {
        if (active && Array.isArray(response?.data)) setFloorBooths(selectedFloor.id, response.data);
      })
      .catch(error => {
        if (active) notify(error?.message || 'Booths for this floor could not be loaded.');
      });
    return () => { active = false; };
  }, [selectedFloor, floorLoading, setFloorBooths]); // eslint-disable-line react-hooks/exhaustive-deps

  const floorBooths = selectedFloor
    ? booths.filter(booth => booth.floorId === selectedFloor.id)
    : [];
  const selectedBooths = floorBooths.filter(booth => selectedBoothIds.includes(booth.id));
  const floorCapacityValue = Number(selectedFloor?.maxBooths);
  const floorCapacity = Number.isFinite(floorCapacityValue) ? floorCapacityValue : 30;
  const floorAtCapacity = Boolean(selectedFloor) && floorBooths.length >= floorCapacity;
  const bulkBoothDefaults = getBulkBoothDefaults(floorBooths);
  const filteredBooths = floorBooths.filter(booth => (
    (statusFilter === 'All statuses' || booth.status === statusFilter)
    && `${booth.number} ${booth.size} ${booth.exhibitor || ''}`.toLowerCase().includes(search.toLowerCase())
  ));
  const counts = boothStatuses.reduce((result, status) => ({
    ...result,
    [status]: floorBooths.filter(booth => booth.status === status).length
  }), {});

  const canCreateBooths = count => {
    if (!selectedFloor || !floors.some(floor => floor.id === selectedFloor.id)) {
      notify('Select a floor owned by your organizer account.');
      return false;
    }
    if (floorBooths.length + count > floorCapacity) {
      notify(`This floor can hold a maximum of ${floorCapacity} booths.`);
      return false;
    }
    return true;
  };

  const toggleBoothSelection = boothId => {
    setSelectedBoothIds(current => current.includes(boothId)
      ? current.filter(id => id !== boothId)
      : [...current, boothId]);
  };

  const saveFloor = async event => {
    event.preventDefault();
    if (!canManageFloors) return;
    const formData = new FormData(event.currentTarget);
    const editingId = floorDialog.floor?.id;
    const floor = {
      name: String(formData.get('name')).trim(),
      description: String(formData.get('description')).trim(),
      ...(editingId && {
        number: Number(formData.get('number')),
        expoId: String(formData.get('expoId'))
      })
    };
    const duplicateNumber = editingId && floors.some(item => (
      item.id !== editingId
      && item.expoId === floor.expoId
      && Number(item.number) === floor.number
    ));
    if (duplicateNumber) {
      notify('This floor number is already in use for the selected expo.');
      return;
    }

    try {
      if (editingId) {
        await updateFloor(editingId, floor);
        setSelectedFloorId(editingId);
        notify('Floor updated successfully.');
      } else {
        const created = await addFloor(floor);
        setSelectedFloorId(created.id);
        notify('Floor added successfully.');
      }
      setFloorDialog(null);
    } catch (error) {
      notify(error?.message || 'Floor could not be saved.');
    }
  };

  const removeFloor = async () => {
    if (!canManageFloors || !floorToDelete) return;
    try {
      await deleteFloor(floorToDelete.id);
      setFloorToDelete(null);
      notify(`${floorToDelete.name} and its booths were deleted.`);
    } catch (error) {
      setFloorToDelete(null);
      notify(error?.message || 'Floor could not be deleted.');
    }
  };

  const saveBooth = async event => {
    event.preventDefault();
    if (!canManageFloors || !selectedFloor) return;
    const formData = new FormData(event.currentTarget);
    const booth = {
      floorId: selectedFloor.id,
      number: String(formData.get('number')).trim().toUpperCase(),
      size: String(formData.get('size')).trim(),
      status: 'Available',
      exhibitor: '',
      notes: String(formData.get('notes') || '').trim()
    };
    if (!canCreateBooths(1)) return;
    if (floorBooths.some(item => item.number.toLowerCase() === booth.number.toLowerCase())) {
      notify('That booth number already exists on this floor.');
      return;
    }
    try {
      const response = await boothApi.createInFloor(selectedFloor.id, booth);
      addBooth({ ...booth, ...(response.data?.data || response.data) });
      setBoothDialogOpen(false);
      notify(`Booth ${booth.number} added to ${selectedFloor.name}.`);
    } catch (error) {
      notify(error?.message || 'Booth could not be created.');
    }
  };

  const saveMultipleBooths = async event => {
    event.preventDefault();
    if (!canManageFloors || !selectedFloor) return;
    const formData = new FormData(event.currentTarget);
    const count = Number(formData.get('count'));
    const prefix = String(formData.get('prefix')).trim().toUpperCase();
    const startNumber = Number(formData.get('startNumber'));
    const size = String(formData.get('size')).trim();

    if (!Number.isInteger(count) || count < 1 || count > 100
      || !Number.isInteger(startNumber) || startNumber < 0
      || !prefix || !size) {
      notify('Enter a valid booth count, prefix, starting number, and size.');
      return;
    }
    if (!canCreateBooths(count)) return;

    const numberWidth = Math.max(2, String(startNumber + count - 1).length);
    const generatedBooths = Array.from({ length: count }, (_value, index) => ({
      floorId: selectedFloor.id,
      number: `${prefix}${String(startNumber + index).padStart(numberWidth, '0')}`,
      size,
      status: 'Available',
      exhibitor: '',
      notes: ''
    }));
    const currentNumbers = new Set(floorBooths.map(booth => booth.number.toLowerCase()));
    if (generatedBooths.some(booth => currentNumbers.has(booth.number.toLowerCase()))) {
      notify('One or more generated booth numbers already exist on this floor.');
      return;
    }

    try {
      const response = await boothApi.createMultipleInFloor(selectedFloor.id, generatedBooths);
      addBooths(response.data?.data || response.data);
      setMultipleBoothsDialogOpen(false);
      notify(`${generatedBooths.length} booths added to ${selectedFloor.name}.`);
    } catch (error) {
      if (Array.isArray(error?.createdBooths) && error.createdBooths.length) {
        addBooths(error.createdBooths);
        notify(`${error.createdBooths.length} of ${generatedBooths.length} booths were created. ${error.message || ''}`.trim());
        return;
      }
      notify(error?.message || 'Booths could not be created.');
    }
  };

  const proceedToDemoPayment = async () => {
    if (!isExhibitor || !boothToReserve || !selectedFloor || applicationStatus !== 'Approved' || paymentWorking) return;
    setPaymentWorking(true);
    setPaymentError('');
    try {
      const amountCents = Math.round(Number(boothToReserve.price) * 100);
      if (!Number.isFinite(amountCents) || amountCents < 0) {
        throw new Error('This booth does not have a valid PKR price.');
      }
      if (amountCents > 0 && (!wallet || wallet.availableCents < amountCents)) {
        throw new Error('Your wallet balance is too low for this booth.');
      }
      const selectedExpo = expos.find(expo => expo.id === selectedFloor.expoId);
      const organizer = selectedExpo?.organizer;
      const organizerId = selectedExpo?.organizerId
        || selectedExpo?.ownerId
        || selectedExpo?.createdBy?.id
        || selectedExpo?.createdBy?._id
        || organizer?.id
        || organizer?._id;
      if (amountCents > 0 && !organizerId) {
        throw new Error('The expo response does not identify its organizer wallet, so the booth payment cannot be settled.');
      }
      const response = await boothApi.beginDemoBooking(selectedFloor.id, boothToReserve.id);
      const result = response.data?.data || response.data;
      setBookingPayment(result.payment);
      setWalletTransaction(null);
      updateBooth(result.booth.id, result.booth);
      setCheckoutStep('payment');
    } catch (error) {
      setPaymentError(error?.message || 'The booth booking could not be started.');
    } finally {
      setPaymentWorking(false);
    }
  };

  const payForBooth = async () => {
    if (!bookingPayment || paymentWorking) return;
    setPaymentWorking(true);
    setPaymentError('');
    let reservedTransaction = null;
    let boothPaymentSucceeded = false;
    try {
      const amountCents = Math.round(Number(bookingPayment.amount) * 100);
      if (!Number.isFinite(amountCents) || amountCents < 0) {
        throw new Error('The booth booking price is invalid.');
      }
      if (amountCents > 0) {
        const expo = expos.find(item => item.id === bookingPayment.eventId);
        const organizer = expo?.organizer;
        const organizerId = expo?.organizerId
          || expo?.ownerId
          || expo?.createdBy?.id
          || expo?.createdBy?._id
          || organizer?.id
          || organizer?._id;
        if (!organizerId) {
          throw new Error('The expo organizer wallet could not be identified.');
        }
        reservedTransaction = walletLedger.reserveTransfer({
          reference: `booth:${bookingPayment.bookingId}`,
          type: 'booth-purchase',
          description: `${bookingPayment.eventName} booth ${bookingPayment.boothNumber}`,
          debits: [{ account: user, amount: amountCents / 100 }],
          credits: [{
            account: {
              id: String(organizerId),
              name: expo.organizerName || organizer?.name || expo.createdBy?.name || 'Expo organizer',
              role: 'organizer',
              walletBalance: expo.organizerWalletBalance ?? organizer?.walletBalance ?? expo.createdBy?.walletBalance
            },
            amount: amountCents / 100
          }],
          metadata: {
            eventId: bookingPayment.eventId,
            eventName: bookingPayment.eventName,
            boothId: bookingPayment.boothId,
            boothNumber: bookingPayment.boothNumber,
            floorName: bookingPayment.floorName,
            organizerId: String(organizerId),
            organizerName: expo.organizerName || organizer?.name || 'Expo organizer'
          }
        });
        setWalletTransaction(reservedTransaction);
      }
      const response = await boothApi.payDemoBooking(bookingPayment.bookingId, {
        paymentMethod: 'EventSphere Wallet (Demo)',
        outcome: 'Successful',
        walletTransactionId: reservedTransaction?.id || ''
      });
      const result = response.data?.data || response.data;
      let paymentResult = result.payment;
      if (result.payment.status === 'Successful' && reservedTransaction) {
        boothPaymentSucceeded = true;
        const completedTransaction = walletLedger.commitTransfer(reservedTransaction.id);
        setWalletTransaction(completedTransaction);
        const updatedWallet = walletLedger.snapshot(user);
        setWallet(updatedWallet);
        paymentResult = { ...result.payment, walletTransactionId: completedTransaction.id };
      } else if (reservedTransaction) {
        const released = walletLedger.releaseTransfer(reservedTransaction.id, 'Failed');
        setWalletTransaction(released);
        setWallet(walletLedger.snapshot(user));
      }
      setBookingPayment(paymentResult);
      updateBooth(result.booth.id, result.booth);
      setCheckoutStep('result');
      notify(result.payment.status === 'Successful'
        ? `Demo payment successful. Booth ${result.booth.number} is booked.`
        : 'Wallet payment failed. The reservation was released.');
    } catch (error) {
      if (reservedTransaction && !boothPaymentSucceeded) {
        const released = walletLedger.releaseTransfer(reservedTransaction.id, 'Failed');
        setWalletTransaction(released);
        setWallet(walletLedger.snapshot(user));
      }
      setPaymentError(error?.message || 'The demo payment could not be completed.');
    } finally {
      setPaymentWorking(false);
    }
  };

  const closeBoothCheckout = async () => {
    if (paymentWorking) return;
    if (bookingPayment?.status === 'Pending') {
      setPaymentWorking(true);
      try {
        const response = await boothApi.cancelDemoBooking(bookingPayment.bookingId);
        const result = response.data?.data || response.data;
        setBookingPayment(result.payment);
        updateBooth(result.booth.id, result.booth);
      } catch (error) {
        notify(error?.message || 'The pending booth payment could not be cancelled.');
        setPaymentWorking(false);
        return;
      }
      setPaymentWorking(false);
    }
    setBoothToReserve(null);
    setBookingPayment(null);
    setCheckoutStep('summary');
    setPaymentError('');
  };

  const viewBoothDetails = async booth => {
    if (!selectedFloor || !floors.some(floor => floor.id === selectedFloor.id)) return;
    setBoothDetails(booth);
    try {
      const response = await boothApi.getBoothFromFloor(selectedFloor.id, booth.id);
      if (!response?.data) throw new Error('Booth details could not be loaded.');
      setBoothDetails(current => current?.id === booth.id ? response.data : current);
    } catch (error) {
      notify(error?.message || 'Booth details could not be loaded.');
    }
  };

  const saveBoothEdit = async event => {
    event.preventDefault();
    if (!canManageFloors || !selectedFloor || !boothToEdit
      || !floors.some(floor => floor.id === selectedFloor.id)
      || boothToEdit.floorId !== selectedFloor.id) return;
    const formData = new FormData(event.currentTarget);
    const updates = {
      number: String(formData.get('number')).trim().toUpperCase(),
      size: String(formData.get('size')).trim(),
      notes: String(formData.get('notes') || '').trim()
    };
    try {
      const response = await boothApi.updateBooth(selectedFloor.id, boothToEdit.id, updates);
      const saved = response.data?.data || response.data;
      updateBooth(boothToEdit.id, saved);
      setBoothDetails(current => current ? { ...current, ...saved } : current);
      setBoothToEdit(null);
      notify(`Booth ${updates.number} updated successfully.`);
    } catch (error) {
      notify(error?.message || 'Booth could not be updated.');
    }
  };

  const removeSelectedBooth = async () => {
    if (!canManageFloors || !selectedFloor || !boothToDelete
      || !floors.some(floor => floor.id === selectedFloor.id)
      || boothToDelete.floorId !== selectedFloor.id) return;
    try {
      await boothApi.deleteBooth(selectedFloor.id, boothToDelete.id);
      removeBooth(boothToDelete.id);
      setBoothDetails(null);
      setBoothToDelete(null);
      notify(`Booth ${boothToDelete.number} removed successfully.`);
    } catch (error) {
      setBoothToDelete(null);
      notify(error?.message || 'Booth could not be removed.');
    }
  };

  const submitAllocation = async event => {
    event.preventDefault();
    if (!canManageFloors || allocationWorking || allocationBooths.length === 0) return;
    const formData = new FormData(event.currentTarget);
    const expoId = String(formData.get('expoId') || '');
    const prices = formData.getAll('prices').map(value => Number(value));
    if (!publishedExpos.some(expo => String(expo.id) === expoId)) {
      notify('Select one of your published expos.');
      return;
    }
    if (prices.length !== allocationBooths.length
      || prices.some(price => !Number.isFinite(price) || price < 0)) {
      notify('Enter a valid non-negative PKR price for every selected booth.');
      return;
    }
    if (allocationBooths.some(booth => booth.status !== 'Available')) {
      notify('Only available booths can be allocated.');
      return;
    }

    setAllocationWorking(true);
    try {
      if (allocationBooths.length === 1) {
        await boothApi.allocate(expoId, allocationBooths[0].id, prices[0]);
      } else {
        await boothApi.allocateMultiple(
          expoId,
          allocationBooths.map(booth => booth.id),
          prices
        );
      }
      const expoTitle = publishedExpos.find(expo => String(expo.id) === expoId)?.title || 'the selected expo';
      const total = prices.reduce((sum, price) => sum + price, 0);
      notify(`${allocationBooths.length} booth${allocationBooths.length === 1 ? '' : 's'} allocated to ${expoTitle} for ${formatPkr(total)}.`);
      setAllocationBooths([]);
      setSelectedBoothIds([]);
      setAllocationSelectionMode(false);
    } catch (error) {
      notify(error?.message || 'Booth allocation failed.');
    } finally {
      setAllocationWorking(false);
    }
  };

  return (
    <section className="floor-management">
      <header className="booth-page-heading">
        <div>
          <span className="booth-eyebrow">{isExhibitor ? 'Exhibitor workspace' : 'Organizer workspace'}</span>
          <h1>{isExhibitor ? 'Choose your booth' : 'Floor & Booth Management'}</h1>
          <p>
            {canManageFloors
              ? 'Create expo floors and manage the booth inventory.'
              : isExhibitor
                ? 'Explore each floor and reserve an available booth for your company.'
                : 'Browse floor plans, booth availability, and exhibitor reservations.'}
          </p>
        </div>
        {canManageFloors && (
          <button type="button" className="btn btn-dark" onClick={() => setFloorDialog({ floor: null })}>
            <FiPlus /> Add Floor
          </button>
        )}
      </header>
      {organizerTabs}

      <div className="booth-status-legend" aria-label="Booth status legend">
        {boothStatuses.map(status => (
          <span key={status}><i className={`booth-status-dot ${getStatusClass(status)}`} />{status}</span>
        ))}
      </div>

      {isExhibitor && applicationStatus !== 'Approved' && (
        <div className="exhibitor-approval-notice" role="status">
          {applicationStatus === 'Loading'
            ? 'Checking your exhibitor approval…'
            : applicationStatus === 'Pending'
              ? 'Your exhibitor application is pending organizer approval. Booth booking will be available after approval.'
              : `Booth booking requires an approved exhibitor application. ${applicationStatus}`}
        </div>
      )}

      {canManageFloors && (floorError || boothError) && (
        <div className="exhibitor-approval-notice" role="alert">
          {floorError || boothError}
          <button type="button" className="btn btn-light" onClick={reloadFloors}>Retry</button>
        </div>
      )}

      {floorLoading ? (
        <div className="floor-empty-state floor-empty-state--large" role="status">Loading floors and booths…</div>
      ) : floors.length > 0 ? (
        <>
          <div className="floor-tabs" role="tablist" aria-label="Expo floors">
            {floors.map(floor => {
              const floorCount = booths.filter(booth => booth.floorId === floor.id).length;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedFloor?.id === floor.id}
                  className={`floor-tab ${selectedFloor?.id === floor.id ? 'active' : ''}`}
                  key={floor.id}
                  onClick={() => {
                    setSelectedFloorId(floor.id);
                    setAllocationSelectionMode(false);
                    setSelectedBoothIds([]);
                  }}
                >
                  <span className="floor-tab-icon"><FiMapPin /></span>
                  <span className="floor-tab-copy"><strong>{floor.name}</strong><small>{getExpoTitle(expos, floor.expoId)} · Floor {floor.number}</small></span>
                  <span className="floor-tab-count">{floorCount}</span>
                </button>
              );
            })}
          </div>

          {selectedFloor && (
            <section className="floor-detail-panel" role="tabpanel">
              <div className="floor-detail-heading">
                <div>
                  <span className="booth-eyebrow">{getExpoTitle(expos, selectedFloor.expoId)}</span>
                  <h2>{selectedFloor.name}</h2>
                  <p>{selectedFloor.description || `Floor ${selectedFloor.number} booth directory.`}</p>
                </div>
                {canManageFloors && (
                  <div className="floor-manager-actions">
                    <button type="button" className="floor-icon-button" aria-label={`Edit ${selectedFloor.name}`} onClick={() => setFloorDialog({ floor: selectedFloor })}><FiEdit2 /> Edit</button>
                    <button type="button" className="floor-icon-button danger" aria-label={`Delete ${selectedFloor.name}`} onClick={() => setFloorToDelete(selectedFloor)}><FiTrash2 /> Delete</button>
                    <button type="button" className="floor-icon-button" disabled={floorAtCapacity} onClick={() => setMultipleBoothsDialogOpen(true)}><FiLayers /> Add Multiple Booths</button>
                    <button type="button" className="btn btn-dark" disabled={floorAtCapacity} onClick={() => setBoothDialogOpen(true)}><FiPlus /> Add Booth</button>
                    {!allocationSelectionMode ? (
                      <button
                        type="button"
                        className="floor-icon-button"
                        onClick={() => {
                          setSelectedBoothIds([]);
                          setAllocationSelectionMode(true);
                        }}
                      >
                        <FiCheck /> Select booths to allocate
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="floor-icon-button"
                          disabled={selectedBooths.length === 0}
                          onClick={() => setAllocationBooths(selectedBooths)}
                        >
                          Allocate selected ({selectedBooths.length})
                        </button>
                        <button
                          type="button"
                          className="floor-icon-button"
                          onClick={() => {
                            setAllocationSelectionMode(false);
                            setSelectedBoothIds([]);
                          }}
                        >
                          Cancel selection
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="floor-stats" aria-label="Booth totals">
                {boothStatuses.map(status => (
                  <div className={`floor-stat ${getStatusClass(status)}`} key={status}>
                    <strong>{counts[status]}</strong><span>{status}</span>
                  </div>
                ))}
              </div>

              <div className="booth-toolbar">
                <label className="booth-search">
                  <FiSearch />
                  <input aria-label="Search booths" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search booth or exhibitor" />
                </label>
                <label className="booth-status-filter">
                  <span className="visually-hidden">Filter booths by status</span>
                  <select aria-label="Filter booths by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                    <option>All statuses</option>
                    {boothStatuses.map(status => <option key={status}>{status}</option>)}
                  </select>
                </label>
              </div>

              {filteredBooths.length > 0 ? (
                <div className="floor-booth-grid">
                  {filteredBooths.map(booth => {
                    const card = (
                      <BoothCard
                      booth={booth}
                      floorName={selectedFloor.name}
                      role={role}
                      canBook={applicationStatus === 'Approved'}
                      key={booth.id}
                      onSelect={() => isExhibitor && applicationStatus === 'Approved'
                        ? setBoothToReserve(booth)
                        : viewBoothDetails(booth)}
                      />
                    );
                    return allocationSelectionMode && canManageFloors ? (
                      <div className="booth-allocation-select" key={booth.id}>
                        <label>
                          <input
                            type="checkbox"
                            aria-label={`Select booth ${booth.number} for allocation`}
                            checked={selectedBoothIds.includes(booth.id)}
                            disabled={booth.status !== 'Available'}
                            onChange={() => toggleBoothSelection(booth.id)}
                          />
                          <span>{booth.status === 'Available' ? 'Select for allocation' : 'Unavailable for allocation'}</span>
                        </label>
                        {card}
                      </div>
                    ) : card;
                  })}
                </div>
              ) : (
                <div className="floor-empty-state">
                  <span className="floor-empty-icon"><FiSearch /></span>
                  <h3>{floorBooths.length ? 'No booths match these filters' : 'No booths on this floor yet'}</h3>
                  <p>{floorBooths.length ? 'Try another search or status filter.' : canManageFloors ? 'Add the first booth to get this floor ready.' : 'The organizer team has not added booths here yet.'}</p>
                </div>
              )}
            </section>
          )}
        </>
      ) : (
        <div className="floor-empty-state floor-empty-state--large">
          <span className="floor-empty-icon"><FiMapPin /></span>
          <h2>No floors have been added</h2>
          <p>{canManageFloors ? 'Add a floor to start building the expo booth plan.' : 'Floor plans will appear here when the organizer team adds them.'}</p>
          {canManageFloors && <button type="button" className="btn btn-dark" onClick={() => setFloorDialog({ floor: null })}><FiPlus /> Add Floor</button>}
        </div>
      )}

      {canManageFloors && floorDialog && (
        <FloorModal expos={expos}
          floor={floorDialog.floor}
          onClose={() => setFloorDialog(null)}
          onSubmit={saveFloor}
        />
      )}
      {canManageFloors && boothDialogOpen && selectedFloor && (
        <BoothModal floorName={selectedFloor.name} onClose={() => setBoothDialogOpen(false)} onSubmit={saveBooth} />
      )}
      {canManageFloors && multipleBoothsDialogOpen && selectedFloor && (
        <MultipleBoothsModal
          floorName={selectedFloor.name}
          defaults={bulkBoothDefaults}
          onClose={() => setMultipleBoothsDialogOpen(false)}
          onSubmit={saveMultipleBooths}
        />
      )}
      {canManageFloors && allocationBooths.length > 0 && (
        <BoothAllocationModal
          booths={allocationBooths}
          expos={publishedExpos}
          exposLoading={exposLoading}
          working={allocationWorking}
          onClose={() => setAllocationBooths([])}
          onSubmit={submitAllocation}
        />
      )}
      {floorToDelete && (
        <ConfirmDialog
          open
          title="Delete floor?"
          message={`Delete ${floorToDelete.name}? Floors with booths cannot be deleted; delete their booths first.`}
          onCancel={() => setFloorToDelete(null)}
          onConfirm={removeFloor}
        />
      )}
      {isExhibitor && boothToReserve && (
        <BoothCheckoutDialog
          booth={boothToReserve}
          eventName={getExpoTitle(expos, selectedFloor?.expoId)}
          floorName={selectedFloor?.name || ''}
          payment={bookingPayment}
          step={checkoutStep}
          walletTransaction={walletTransaction}
          accountId={user?.id}
          walletAvailableCents={wallet?.availableCents}
          walletError={walletError}
          working={paymentWorking}
          error={paymentError}
          onClose={closeBoothCheckout}
          onProceed={proceedToDemoPayment}
          onPay={payForBooth}
          onViewHistory={() => {
            closeBoothCheckout();
            navigate('/exhibitor/payments');
          }}
        />
      )}
      {boothDetails && (
        <BoothDetailsModal
          booth={boothDetails}
          floorName={selectedFloor?.name || ''}
          canEdit={canManageFloors}
          onEdit={() => { setBoothToEdit(boothDetails); setBoothDetails(null); }}
          onDelete={() => setBoothToDelete(boothDetails)}
          onAllocate={boothDetails.status === 'Available'
            ? () => {
              setAllocationBooths([boothDetails]);
              setBoothDetails(null);
            }
            : null}
          onClose={() => setBoothDetails(null)}
        />
      )}
      {boothToDelete && (
        <ConfirmDialog
          open
          title="Remove booth?"
          message={`Remove Booth ${boothToDelete.number}? This action cannot be undone.`}
          onCancel={() => setBoothToDelete(null)}
          onConfirm={removeSelectedBooth}
        />
      )}
      {boothToEdit && (
        <BoothModal
          floorName={selectedFloor?.name || ''}
          booth={boothToEdit}
          onClose={() => setBoothToEdit(null)}
          onSubmit={saveBoothEdit}
        />
      )}
    </section>
  );
}

function BoothCard({ booth, floorName, role, canBook, onSelect }) {
  const isExhibitor = role === 'exhibitor';
  const showPrice = role !== 'organizer';
  const cardClass = `floor-booth-card ${getStatusClass(booth.status)}${isExhibitor ? ' selectable' : ''}`;
  const content = (
    <>
      <div className="floor-booth-card-top">
        <span className="booth-number">{booth.number}</span>
        <span className={`booth-status-badge ${getStatusClass(booth.status)}`}>{booth.status}</span>
      </div>
      <div className="booth-card-details">
        <span><small>Size</small><strong>{booth.size}</strong></span>
        {showPrice && <span><small>Price</small><strong>{formatPrice(booth.price)}</strong></span>}
      </div>
      <div className="booth-card-footer">
        <span>{floorName}</span>
        {!isExhibitor && booth.exhibitor && <strong>{booth.exhibitor}</strong>}
        {isExhibitor && <span className="booth-card-action">{booth.status === 'Available'
          ? canBook ? 'Select booth' : 'Approval required'
          : booth.status}</span>}
      </div>
    </>
  );

  return isExhibitor ? (
    <button
      type="button"
      className={cardClass}
      disabled={booth.status !== 'Available' || !canBook}
      aria-label={`${booth.number}, ${booth.status}, ${booth.size}${showPrice ? `, ${formatPrice(booth.price)}` : ''}`}
      onClick={onSelect}
    >
      {content}
    </button>
  ) : (
    <button
      type="button"
      className={cardClass}
      aria-label={`View booth ${booth.number}`}
      onClick={onSelect}
    >
      {content}
    </button>
  );
}

function BoothDetailsModal({ booth, floorName, canEdit, onEdit, onDelete, onAllocate, onClose }) {
  return (
    <div className="floor-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="floor-modal" role="dialog" aria-modal="true" aria-labelledby="booth-details-title" onMouseDown={event => event.stopPropagation()}>
        <div className="floor-modal-header">
          <div>
            <span className="booth-eyebrow">{floorName}</span>
            <h2 id="booth-details-title">Booth {booth.number}</h2>
          </div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" onClick={onClose}><FiX /></button>
        </div>
        <div className="floor-modal-fields">
          <label>Status<input value={booth.status} readOnly /></label>
          <label>Size<input value={booth.size} readOnly /></label>
          {!canEdit && <label>Price<input value={formatPrice(booth.price)} readOnly /></label>}
          <label>Exhibitor<input value={booth.exhibitor || 'Not assigned'} readOnly /></label>
        </div>
        <div className="floor-modal-actions">
          {canEdit && onAllocate && <button type="button" className="btn btn-dark" onClick={onAllocate}>Allocate to Expo</button>}
          {canEdit && <button type="button" className="btn btn-light" onClick={onEdit}>Edit booth</button>}
          {canEdit && <button type="button" className="btn btn-outline-dark" onClick={onDelete}>Remove booth</button>}
          <button type="button" className="btn btn-dark" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function BoothAllocationModal({ booths, expos, exposLoading, working, onClose, onSubmit }) {
  const multiple = booths.length > 1;
  return (
    <div
      className="floor-modal-backdrop"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !working) onClose();
      }}
    >
      <form
        className="floor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booth-allocation-title"
        onMouseDown={event => event.stopPropagation()}
        onSubmit={onSubmit}
      >
        <div className="floor-modal-header">
          <div>
            <span className="booth-eyebrow">Booth allocation</span>
            <h2 id="booth-allocation-title">{multiple ? `Allocate ${booths.length} booths` : `Allocate booth ${booths[0].number}`}</h2>
          </div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" disabled={working} onClick={onClose}><FiX /></button>
        </div>
        <div className="floor-modal-fields">
          <label className="full">Expo
            <select name="expoId" required defaultValue="" disabled={exposLoading || expos.length === 0}>
              <option value="" disabled>Select a published expo</option>
              {expos.map(expo => <option value={expo.id} key={expo.id}>{expo.title}</option>)}
            </select>
          </label>
          {booths.map(booth => (
            <label className="full" key={booth.id}>Price for booth {booth.number} (PKR)
              <input name="prices" type="number" min="0" step="0.01" required placeholder="e.g. 25000" />
            </label>
          ))}
        </div>
        {exposLoading
          ? <p role="status">Loading your expos…</p>
          : expos.length === 0
            ? <p role="alert">No published expos are available for your organizer account.</p>
            : <p className="bulk-booth-note">Enter each booth price in PKR. Prices are sent to the API as numeric PKR amounts.</p>}
        <div className="floor-modal-actions">
          <button type="button" className="btn btn-light" disabled={working} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-dark" disabled={working || exposLoading || expos.length === 0}>
            {working ? 'Allocating…' : multiple ? `Allocate ${booths.length} booths` : 'Allocate booth'}
          </button>
        </div>
      </form>
    </div>
  );
}

function FloorModal({ floor, expos, onClose, onSubmit }) {
  const form = getFloorForm(floor, expos);
  return (
    <div className="floor-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="floor-modal" role="dialog" aria-modal="true" aria-labelledby="floor-modal-title" onMouseDown={event => event.stopPropagation()} onSubmit={onSubmit}>
        <div className="floor-modal-header">
          <div><span className="booth-eyebrow">Floor settings</span><h2 id="floor-modal-title">{floor ? 'Edit floor' : 'Add a floor'}</h2></div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" onClick={onClose}><FiX /></button>
        </div>
        <div className="floor-modal-fields">
          <label>Floor name<input name="name" required maxLength="100" defaultValue={form.name} placeholder="e.g. Ground Floor" /></label>
          {floor && (
            <>
              <label>Floor number<input name="number" type="number" min="0" step="1" required defaultValue={form.number} /></label>
              <label className="full">Select event / expo
                <select name="expoId" required defaultValue={form.expoId}>
                  {expos.map(expo => <option value={expo.id} key={expo.id}>{expo.title}</option>)}
                </select>
              </label>
            </>
          )}
          <label className="full">Description <span className="optional-label">Optional</span><textarea name="description" rows="3" maxLength="240" defaultValue={form.description} placeholder="Add a short description for this floor" /></label>
        </div>
        <div className="floor-modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-dark">{floor ? 'Save changes' : 'Add Floor'}</button>
        </div>
      </form>
    </div>
  );
}

function BoothModal({ floorName, booth, onClose, onSubmit }) {
  const editing = Boolean(booth);
  return (
    <div className="floor-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="floor-modal" role="dialog" aria-modal="true" aria-labelledby="booth-modal-title" onMouseDown={event => event.stopPropagation()} onSubmit={onSubmit}>
        <div className="floor-modal-header">
          <div><span className="booth-eyebrow">{floorName}</span><h2 id="booth-modal-title">{editing ? 'Edit booth' : 'Add a booth'}</h2></div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" onClick={onClose}><FiX /></button>
        </div>
        <div className="floor-modal-fields">
          <label>Booth number<input name="number" required maxLength="12" defaultValue={booth?.number || ''} placeholder="e.g. A06" /></label>
          <label>Booth size<input name="size" required maxLength="30" defaultValue={booth?.size || ''} placeholder="e.g. 3m × 3m" /></label>
          <label className="full">Notes <span className="optional-label">Optional</span><textarea name="notes" rows="3" defaultValue={booth?.notes || ''} placeholder="Additional booth information" /></label>
        </div>
        <div className="floor-modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-dark">{editing ? 'Save changes' : 'Add Booth'}</button>
        </div>
      </form>
    </div>
  );
}

function MultipleBoothsModal({ floorName, defaults, onClose, onSubmit }) {
  return (
    <div className="floor-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="floor-modal" role="dialog" aria-modal="true" aria-labelledby="multiple-booths-title" onMouseDown={event => event.stopPropagation()} onSubmit={onSubmit}>
        <div className="floor-modal-header">
          <div><span className="booth-eyebrow">{floorName}</span><h2 id="multiple-booths-title">Add multiple booths</h2></div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" onClick={onClose}><FiX /></button>
        </div>
        <div className="floor-modal-fields">
          <label>Number of booths<input name="count" type="number" min="1" max="100" required defaultValue="5" /></label>
          <label>Booth prefix<input name="prefix" required maxLength="8" defaultValue={defaults.prefix} /></label>
          <label>Starting number<input name="startNumber" type="number" min="0" max="99999" required defaultValue={defaults.startNumber} /></label>
          <label>Booth size<input name="size" required maxLength="30" defaultValue={defaults.size} /></label>
        </div>
        <p className="bulk-booth-note">Creates numbered available booths on this floor, starting at {defaults.prefix}{String(defaults.startNumber).padStart(2, '0')}.</p>
        <div className="floor-modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-dark">Add booths</button>
        </div>
      </form>
    </div>
  );
}

function BoothCheckoutDialog({
  booth,
  eventName,
  floorName,
  payment,
  step,
  walletTransaction,
  accountId,
  walletAvailableCents,
  walletError,
  working,
  error,
  onClose,
  onProceed,
  onPay,
  onViewHistory
}) {
  const paymentStatus = payment?.status || 'Pending';
  const priceCents = Math.round(Number(payment?.amount ?? booth.price) * 100);
  const walletCanCover = priceCents === 0 || (walletAvailableCents != null && walletAvailableCents >= priceCents);
  return (
    <div className="floor-modal-backdrop" role="presentation" onMouseDown={event => {
      if (event.target === event.currentTarget && !working) onClose();
    }}>
      <section className="floor-modal booth-checkout-modal" role="dialog" aria-modal="true" aria-labelledby="booth-checkout-title" onMouseDown={event => event.stopPropagation()}>
        <div className="floor-modal-header">
          <div><span className="booth-eyebrow">DEMO PAYMENT · NO REAL CHARGE</span><h2 id="reserve-booth-title">{step === 'summary' ? `Reserve ${booth.number}` : 'Booth payment'}</h2></div>
          <button type="button" aria-label="Close dialog" className="floor-modal-close" disabled={working} onClick={onClose}><FiX /></button>
        </div>
        {step === 'summary' && (
          <>
            <h3 id="booth-checkout-title" className="booth-checkout-subtitle">Booking summary</h3>
            <div className="reserve-booth-summary">
              <div><span>Event</span><strong>{eventName}</strong></div>
              <div><span>Booth number</span><strong>{booth.number}</strong></div>
              <div><span>Floor</span><strong>{floorName}</strong></div>
              <div><span>Booth size</span><strong>{booth.size}</strong></div>
              <div><span>Booth price</span><strong>{formatPrice(booth.price)}</strong></div>
              <div><span>Total amount</span><strong>{formatPrice(booth.price)}</strong></div>
              <div><span>Available wallet</span><strong>{walletAvailableCents == null ? 'Balance unavailable' : formatPrice(walletAvailableCents / 100)}</strong></div>
            </div>
            <p className="demo-payment-disclaimer">Frontend wallet demo only · The booth price is charged from your PKR wallet and credited to the expo organizer. No bank or card details are requested.</p>
            {walletError && <p className="booth-payment-error" role="alert">{walletError}</p>}
            {error && <p className="booth-payment-error" role="alert">{error}</p>}
            <div className="floor-modal-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-dark" disabled={working || !walletCanCover} onClick={onProceed}>
                {working ? 'Preparing wallet checkout…' : 'Continue with wallet'}
              </button>
            </div>
          </>
        )}
        {step === 'payment' && (
          <>
            <h3 id="booth-checkout-title" className="booth-checkout-subtitle">EventSphere wallet</h3>
            <div className="booth-payment-order">
              <span>{eventName} · Booth {booth.number}</span>
              <strong>{formatPrice(payment?.amount ?? booth.price)}</strong>
              <span className="booth-payment-status">Payment status: {paymentStatus}</span>
            </div>
            <p className="demo-payment-disclaimer">No real money moves and no account details are collected. Your wallet balance is checked again before this demo payment is recorded.</p>
            {error && <p className="booth-payment-error" role="alert">{error}</p>}
            <div className="floor-modal-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={onClose}>Cancel booking</button>
              <button type="button" className="btn btn-dark" disabled={working || !walletCanCover} onClick={onPay}>
                {working ? 'Processing wallet payment…' : 'Pay from wallet'}
              </button>
            </div>
          </>
        )}
        {step === 'result' && (
          <div className={`booth-payment-result ${payment?.status === 'Successful' ? 'success' : 'failure'}`}>
            <span className="booth-eyebrow">DEMO PAYMENT · NO REAL CHARGE</span>
            <h3 id="booth-checkout-title">{payment?.status === 'Successful' ? 'Payment confirmed' : 'Payment unsuccessful'}</h3>
            <p>{payment?.status === 'Successful'
              ? `Your demo payment is successful and booth ${booth.number} is booked for ${eventName}.`
              : `The simulated payment failed. No money was charged, and booth ${booth.number} is available again.`}</p>
            <dl>
              <div><dt>Transaction ID (Demo)</dt><dd>{payment?.transactionId}</dd></div>
              <div><dt>Payment status</dt><dd>{payment?.status}</dd></div>
              <div><dt>Amount</dt><dd>{formatPrice(payment?.amount ?? booth.price)}</dd></div>
              <div><dt>Payment method</dt><dd>{payment?.paymentMethod || 'Not completed'}</dd></div>
            </dl>
            <div className="floor-modal-actions">
              {payment?.status === 'Successful' && (
                <button type="button" className="btn btn-outline-dark" onClick={() => downloadDemoPaymentReceipt(payment)}>
                  Download Receipt
                </button>
              )}
              <button type="button" className="btn btn-light" onClick={onClose}>Back to booths</button>
              <button type="button" className="btn btn-dark" onClick={onViewHistory}>Payment history</button>
            </div>
            {walletTransaction && <WalletBill transaction={walletTransaction} accountId={accountId} />}
          </div>
        )}
      </section>
    </div>
  );
}