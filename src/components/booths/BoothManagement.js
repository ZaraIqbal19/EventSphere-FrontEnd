import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiLayers, FiMapPin, FiPlus, FiSearch, FiTrash2, FiX } from 'react-icons/fi';
import ConfirmDialog from '../common/ConfirmDialog';
import { useBoothFloorPlan } from '../../context/BoothFloorContext';
import { boothApi } from '../../api/boothApi';
import { exhibitorApi } from '../../api/exhibitorApi';
import { isDemoPaymentEnabled } from '../../api/serviceFactory';
import { expos as mockExpos } from '../../mock-data/core';
import { expoApi } from '../../api/expoApi';
import { downloadDemoPaymentReceipt } from '../../utils/demoPaymentReceipt';
import './boothManagement.css';

const boothStatuses = ['Available', 'Reserved', 'Booked', 'Unavailable'];

const formatPrice = price => new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0
}).format(Number(price) || 0);

function getStatusClass(status) {
  return status.toLowerCase();
}

function getExpoTitle(expos, expoId) {
  return expos.find(expo => expo.id === expoId)?.title || 'Unassigned expo';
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
    size: booths[0]?.size || '3m × 3m',
    price: booths[0]?.price ?? 1200
  };
}

export default function BoothManagement({ role, notify }) {
  const navigate = useNavigate();
  const { floors, booths, addFloor, updateFloor, deleteFloor, addBooth, addBooths, updateBooth, removeBooth, setFloorBooths } = useBoothFloorPlan();
  const canManageFloors = role === 'organizer';
  const isExhibitor = role === 'exhibitor';
  const [expos, setExpos] = useState(mockExpos);
  useEffect(() => {
    if (role !== 'organizer' || process.env.NODE_ENV === 'test') return;
    expoApi.listManaged()
      .then(response => setExpos(response.data))
      .catch(error => notify(error?.message || 'Expos could not be loaded.'));
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const [boothToAssign, setBoothToAssign] = useState(null);
  const [approvedExhibitors, setApprovedExhibitors] = useState([]);
  const [applicationStatus, setApplicationStatus] = useState(isExhibitor ? 'Loading' : '');
  const [bookingPayment, setBookingPayment] = useState(null);
  const [checkoutStep, setCheckoutStep] = useState('summary');
  const [paymentMethod, setPaymentMethod] = useState('Credit Card (Demo)');
  const [paymentOutcome, setPaymentOutcome] = useState('Successful');
  const [paymentWorking, setPaymentWorking] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const selectedFloor = floors.find(floor => floor.id === selectedFloorId) || floors[0] || null;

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
    if (!selectedFloor) return undefined;
    let active = true;
    Promise.resolve(boothApi.getForExpo?.(selectedFloor.expoId)).catch(() => {});
    Promise.resolve(boothApi.getForFloor?.(selectedFloor.id))
      .then(response => {
        if (active && Array.isArray(response?.data)) setFloorBooths(selectedFloor.id, response.data);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [selectedFloor, setFloorBooths]);

  const floorBooths = selectedFloor
    ? booths.filter(booth => booth.floorId === selectedFloor.id)
    : [];
  const bulkBoothDefaults = getBulkBoothDefaults(floorBooths);
  const filteredBooths = floorBooths.filter(booth => (
    (statusFilter === 'All statuses' || booth.status === statusFilter)
    && `${booth.number} ${booth.size} ${booth.exhibitor || ''}`.toLowerCase().includes(search.toLowerCase())
  ));
  const counts = boothStatuses.reduce((result, status) => ({
    ...result,
    [status]: floorBooths.filter(booth => booth.status === status).length
  }), {});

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
      price: Number(formData.get('price')),
      status: String(formData.get('status')),
      exhibitor: String(formData.get('exhibitor')).trim()
    };
    if (floorBooths.some(item => item.number.toLowerCase() === booth.number.toLowerCase())) {
      notify('That booth number already exists on this floor.');
      return;
    }
    if (['Reserved', 'Booked'].includes(booth.status) && !booth.exhibitor) {
      notify('Add the exhibitor name for reserved or booked booths.');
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
    const price = Number(formData.get('price'));

    if (!Number.isInteger(count) || count < 1 || count > 100
      || !Number.isInteger(startNumber) || startNumber < 0
      || !prefix || !size || !Number.isFinite(price) || price < 0) {
      notify('Enter a valid booth count, prefix, starting number, size, and price.');
      return;
    }

    const numberWidth = Math.max(2, String(startNumber + count - 1).length);
    const generatedBooths = Array.from({ length: count }, (_value, index) => ({
      floorId: selectedFloor.id,
      number: `${prefix}${String(startNumber + index).padStart(numberWidth, '0')}`,
      size,
      price,
      status: 'Available',
      exhibitor: ''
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
      notify(error?.message || 'Booths could not be created.');
    }
  };

  const proceedToDemoPayment = async () => {
    if (!isExhibitor || !boothToReserve || !selectedFloor || applicationStatus !== 'Approved') return;
    setPaymentWorking(true);
    setPaymentError('');
    try {
      const response = await boothApi.beginDemoBooking(selectedFloor.id, boothToReserve.id);
      const result = response.data?.data || response.data;
      setBookingPayment(result.payment);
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
    try {
      const response = await boothApi.payDemoBooking(bookingPayment.bookingId, {
        paymentMethod,
        outcome: paymentOutcome
      });
      const result = response.data?.data || response.data;
      setBookingPayment(result.payment);
      updateBooth(result.booth.id, result.booth);
      setCheckoutStep('result');
      notify(result.payment.status === 'Successful'
        ? `Demo payment successful. Booth ${result.booth.number} is booked.`
        : 'Demo payment failed. No money was charged and the booth is available again.');
    } catch (error) {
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
    if (!selectedFloor) return;
    try {
      const response = await boothApi.getBoothFromFloor(selectedFloor.id, booth.id);
      setBoothDetails(response.data);
    } catch (error) {
      notify(error?.message || 'Booth details could not be loaded.');
    }
  };

  const saveBoothEdit = async event => {
    event.preventDefault();
    if (!selectedFloor || !boothToEdit) return;
    const formData = new FormData(event.currentTarget);
    const updates = {
      number: String(formData.get('number')).trim().toUpperCase(),
      size: String(formData.get('size')).trim(),
      price: Number(formData.get('price')),
      status: String(formData.get('status')),
      exhibitor: String(formData.get('exhibitor')).trim()
    };
    try {
      await boothApi.updateInExpo(selectedFloor.expoId, boothToEdit.id, updates);
      updateBooth(boothToEdit.id, updates);
      setBoothDetails(current => current ? { ...current, ...updates } : current);
      setBoothToEdit(null);
      notify(`Booth ${updates.number} updated successfully.`);
    } catch (error) {
      notify(error?.message || 'Booth could not be updated.');
    }
  };

  const openBoothAssignment = async booth => {
    try {
      const response = await exhibitorApi.getRegistered();
      const exhibitors = response.data?.data || response.data;
      setApprovedExhibitors((exhibitors || []).filter(item => item.status === 'Approved'));
      setBoothDetails(null);
      setBoothToAssign(booth);
    } catch (error) {
      notify(error?.message || 'Approved exhibitors could not be loaded.');
    }
  };

  const assignSelectedBooth = async event => {
    event.preventDefault();
    if (!selectedFloor || !boothToAssign) return;
    const formData = new FormData(event.currentTarget);
    const exhibitorId = String(formData.get('exhibitorId'));
    const exhibitor = approvedExhibitors.find(item => item.id === exhibitorId);
    if (!exhibitor) return;
    try {
      const response = await boothApi.assignInExpo(selectedFloor.expoId, boothToAssign.id, {
        exhibitorId,
        exhibitor: exhibitor.company
      });
      const assigned = response.data?.data || response.data;
      updateBooth(boothToAssign.id, {
        status: 'Booked',
        exhibitor: assigned?.exhibitor || exhibitor.company
      });
      setBoothToAssign(null);
      notify(`Booth ${boothToAssign.number} assigned to ${exhibitor.company}.`);
    } catch (error) {
      notify(error?.message || 'Booth could not be assigned.');
    }
  };

  const removeSelectedBooth = async () => {
    if (!selectedFloor || !boothToDelete) return;
    try {
      await boothApi.deleteInExpo(selectedFloor.expoId, boothToDelete.id);
      removeBooth(boothToDelete.id);
      setBoothDetails(null);
      setBoothToDelete(null);
      notify(`Booth ${boothToDelete.number} removed successfully.`);
    } catch (error) {
      setBoothToDelete(null);
      notify(error?.message || 'Booth could not be removed.');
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

      {floors.length > 0 ? (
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
                  onClick={() => setSelectedFloorId(floor.id)}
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
                    <button type="button" className="floor-icon-button" onClick={() => setMultipleBoothsDialogOpen(true)}><FiLayers /> Add Multiple Booths</button>
                    <button type="button" className="btn btn-dark" onClick={() => setBoothDialogOpen(true)}><FiPlus /> Add Booth</button>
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
                  {filteredBooths.map(booth => (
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
                  ))}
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
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          paymentOutcome={paymentOutcome}
          setPaymentOutcome={setPaymentOutcome}
          working={paymentWorking}
          error={paymentError}
          enabled={isDemoPaymentEnabled}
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
          onAssign={boothDetails.status === 'Available' ? () => openBoothAssignment(boothDetails) : null}
          onClose={() => setBoothDetails(null)}
        />
      )}
      {boothToAssign && (
        <div className="floor-modal-backdrop" role="presentation" onMouseDown={() => setBoothToAssign(null)}>
          <form className="floor-modal" role="dialog" aria-modal="true" aria-labelledby="assign-booth-title" onMouseDown={event => event.stopPropagation()} onSubmit={assignSelectedBooth}>
            <div className="floor-modal-header">
              <div><span className="booth-eyebrow">{selectedFloor?.name}</span><h2 id="assign-booth-title">Assign booth {boothToAssign.number}</h2></div>
              <button type="button" aria-label="Close dialog" className="floor-modal-close" onClick={() => setBoothToAssign(null)}><FiX /></button>
            </div>
            <div className="floor-modal-fields">
              <label className="full">Approved exhibitor
                <select name="exhibitorId" required defaultValue="">
                  <option value="" disabled>Select an approved exhibitor</option>
                  {approvedExhibitors.map(exhibitor => <option value={exhibitor.id} key={exhibitor.id}>{exhibitor.company}</option>)}
                </select>
              </label>
            </div>
            <div className="floor-modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setBoothToAssign(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={approvedExhibitors.length === 0}>Assign booth</button>
            </div>
          </form>
        </div>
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
  const cardClass = `floor-booth-card ${getStatusClass(booth.status)}${isExhibitor ? ' selectable' : ''}`;
  const content = (
    <>
      <div className="floor-booth-card-top">
        <span className="booth-number">{booth.number}</span>
        <span className={`booth-status-badge ${getStatusClass(booth.status)}`}>{booth.status}</span>
      </div>
      <div className="booth-card-details">
        <span><small>Size</small><strong>{booth.size}</strong></span>
        <span><small>Price</small><strong>{formatPrice(booth.price)}</strong></span>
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
      aria-label={`${booth.number}, ${booth.status}, ${booth.size}, ${formatPrice(booth.price)}`}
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

function BoothDetailsModal({ booth, floorName, canEdit, onEdit, onDelete, onAssign, onClose }) {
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
          <label>Price<input value={formatPrice(booth.price)} readOnly /></label>
          <label>Exhibitor<input value={booth.exhibitor || 'Not assigned'} readOnly /></label>
        </div>
        <div className="floor-modal-actions">
          {canEdit && onAssign && <button type="button" className="btn btn-dark" onClick={onAssign}>Assign booth</button>}
          {canEdit && <button type="button" className="btn btn-light" onClick={onEdit}>Edit booth</button>}
          {canEdit && <button type="button" className="btn btn-outline-dark" onClick={onDelete}>Remove booth</button>}
          <button type="button" className="btn btn-dark" onClick={onClose}>Close</button>
        </div>
      </div>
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
          <label>Booth price (USD)<input name="price" type="number" min="0" step="1" required defaultValue={booth?.price || ''} placeholder="1200" /></label>
          <label>Reservation status
            <select name="status" defaultValue={booth?.status || 'Available'}>
              {boothStatuses.map(status => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="full">Exhibitor <span className="optional-label">Required for reserved or booked booths</span><input name="exhibitor" maxLength="100" defaultValue={booth?.exhibitor || ''} placeholder="Company name" /></label>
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
          <label>Booth price (USD)<input name="price" type="number" min="0" step="1" required defaultValue={defaults.price} /></label>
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
  paymentMethod,
  setPaymentMethod,
  paymentOutcome,
  setPaymentOutcome,
  working,
  error,
  enabled,
  onClose,
  onProceed,
  onPay,
  onViewHistory
}) {
  const methods = ['Credit Card (Demo)', 'Debit Card (Demo)', 'Bank Transfer (Demo)'];
  const paymentStatus = payment?.status || 'Pending';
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
            </div>
            <p className="demo-payment-disclaimer">DEMO PAYMENT ONLY · No real payment will be taken. Do not enter card or bank details.</p>
            {error && <p className="booth-payment-error" role="alert">{error}</p>}
            <div className="floor-modal-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-dark" disabled={working || !enabled} onClick={onProceed}>
                {working ? 'Preparing demo checkout…' : 'Proceed to Demo Payment'}
              </button>
            </div>
          </>
        )}
        {step === 'payment' && (
          <>
            <h3 id="booth-checkout-title" className="booth-checkout-subtitle">Demo payment</h3>
            <div className="booth-payment-order">
              <span>{eventName} · Booth {booth.number}</span>
              <strong>{formatPrice(payment?.amount ?? booth.price)}</strong>
              <span className="booth-payment-status">Payment status: {paymentStatus}</span>
            </div>
            <p className="demo-payment-disclaimer">DEMO PAYMENT · This simulation does not contact a payment provider or move money. Never enter payment credentials.</p>
            <fieldset className="demo-payment-options">
              <legend>Choose a simulated payment method</legend>
              {methods.map(method => (
                <label key={method}>
                  <input
                    type="radio"
                    name="demo-payment-method"
                    value={method}
                    checked={paymentMethod === method}
                    onChange={() => setPaymentMethod(method)}
                  />
                  <span>{method}</span>
                </label>
              ))}
            </fieldset>
            <label className="demo-payment-outcome">Test outcome
              <select value={paymentOutcome} onChange={event => setPaymentOutcome(event.target.value)}>
                <option value="Successful">Simulate success</option>
                <option value="Failed">Simulate failure</option>
              </select>
            </label>
            {error && <p className="booth-payment-error" role="alert">{error}</p>}
            <div className="floor-modal-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={onClose}>Cancel booking</button>
              <button type="button" className="btn btn-dark" disabled={working || !enabled} onClick={onPay}>
                {working ? 'Processing demo payment…' : 'Pay Now (Demo)'}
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
          </div>
        )}
      </section>
    </div>
  );
}