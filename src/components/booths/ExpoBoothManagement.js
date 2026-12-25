import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiEdit2, FiMapPin, FiRefreshCw, FiSearch, FiTrash2, FiUserPlus } from 'react-icons/fi';
import { boothApi } from '../../api/boothApi';
import { exhibitorApi } from '../../api/exhibitorApi';
import { expoApi } from '../../api/expoApi';
import ConfirmDialog from '../common/ConfirmDialog';
import './expoBoothManagement.css';

const formatPkr = amount => amount === '' || amount == null
  ? 'Price not set'
  : new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    currencyDisplay: 'code',
    maximumFractionDigits: 2
  }).format(Number(amount));

export default function ExpoBoothManagement({ notify, tabs }) {
  const [expos, setExpos] = useState([]);
  const [expoId, setExpoId] = useState('');
  const [booths, setBooths] = useState([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [loadingExpos, setLoadingExpos] = useState(true);
  const [loadingBooths, setLoadingBooths] = useState(false);
  const [error, setError] = useState('');
  const [expoError, setExpoError] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ number: '', size: '', price: '' });
  const [assignTarget, setAssignTarget] = useState(null);
  const [exhibitors, setExhibitors] = useState([]);
  const [exhibitorsLoading, setExhibitorsLoading] = useState(false);
  const [exhibitorsError, setExhibitorsError] = useState('');
  const [exhibitorId, setExhibitorId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [working, setWorking] = useState(false);
  const [workingBoothId, setWorkingBoothId] = useState('');
  const requestId = useRef(0);

  const loadExpos = useCallback(async () => {
    setLoadingExpos(true);
    setExpoError('');
    try {
      const response = await expoApi.listManaged();
      if (!Array.isArray(response?.data)) throw new Error('The organizer expo response did not contain an expo list.');
      setExpos(response.data);
      setExpoId(current => current || response.data[0]?.id || '');
    } catch (loadError) {
      setExpoError(loadError?.message || 'Expos could not be loaded.');
    } finally {
      setLoadingExpos(false);
    }
  }, []);

  const loadBooths = useCallback(async selectedExpoId => {
    const currentRequest = ++requestId.current;
    if (!selectedExpoId) {
      setBooths([]);
      setError('');
      setLoadingBooths(false);
      return;
    }
    setLoadingBooths(true);
    setError('');
    try {
      const response = await boothApi.getForExpo(selectedExpoId);
      if (!Array.isArray(response?.data)) throw new Error('The expo booths response did not contain a booth list.');
      if (currentRequest === requestId.current) setBooths(response.data);
    } catch (loadError) {
      if (currentRequest === requestId.current) {
        setBooths([]);
        setError(loadError?.message || 'Expo booths could not be loaded.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoadingBooths(false);
    }
  }, []);

  useEffect(() => {
    loadExpos();
  }, [loadExpos]);

  useEffect(() => {
    loadBooths(expoId);
  }, [expoId, loadBooths]);

  const filteredBooths = useMemo(() => booths.filter(booth => (
    (status === 'All statuses' || booth.status === status)
    && `${booth.number} ${booth.size} ${booth.exhibitor} ${booth.exhibitorId}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [booths, query, status]);

  const openEdit = booth => {
    setEditTarget(booth);
    setEditForm({
      number: booth.number || '',
      size: booth.size || '',
      price: booth.price === '' ? '' : String(booth.price ?? '')
    });
  };

  const saveEdit = async event => {
    event.preventDefault();
    if (!expoId || !editTarget || working) return;
    setWorking(true);
    try {
      await boothApi.updateInExpo(expoId, editTarget.id, editForm);
      setBooths(current => current.map(booth => (
        booth.id === editTarget.id
          ? { ...booth, number: editForm.number.trim().toUpperCase(), size: editForm.size.trim(), price: editForm.price === '' ? booth.price : Number(editForm.price) }
          : booth
      )));
      setEditTarget(null);
      notify(`Booth ${editForm.number.trim().toUpperCase()} updated.`);
    } catch (saveError) {
      notify(saveError?.message || 'Booth could not be updated.');
    } finally {
      setWorking(false);
    }
  };

  const openAssign = async booth => {
    setAssignTarget(booth);
    setExhibitors([]);
    setExhibitorId('');
    setExhibitorsError('');
    setExhibitorsLoading(true);
    try {
      const response = await exhibitorApi.getRegistered();
      if (!Array.isArray(response?.data)) throw new Error('The exhibitor response did not contain an exhibitor list.');
      setExhibitors(response.data.filter(exhibitor => !exhibitor.isSuspended));
    } catch (loadError) {
      setExhibitorsError(loadError?.message || 'Approved exhibitors could not be loaded.');
    } finally {
      setExhibitorsLoading(false);
    }
  };

  const assignBooth = async event => {
    event.preventDefault();
    if (!expoId || !assignTarget || !exhibitorId || working) return;
    const exhibitor = exhibitors.find(item => item.id === exhibitorId);
    setWorking(true);
    try {
      await boothApi.assignInExpo(expoId, assignTarget.id, { exhibitorID: exhibitorId });
      setBooths(current => current.map(booth => (
        booth.id === assignTarget.id
          ? { ...booth, exhibitorId, exhibitor: exhibitor?.company || exhibitor?.name || '', status: 'Booked' }
          : booth
      )));
      setAssignTarget(null);
      notify('Booth assigned to exhibitor.');
    } catch (assignError) {
      notify(assignError?.message || 'Booth could not be assigned.');
    } finally {
      setWorking(false);
    }
  };

  const deleteBooth = async () => {
    if (!expoId || !deleteTarget || working) return;
    setWorkingBoothId(deleteTarget.id);
    try {
      await boothApi.deleteInExpo(expoId, deleteTarget.id);
      setBooths(current => current.filter(booth => booth.id !== deleteTarget.id));
      setDeleteTarget(null);
      notify(`Booth ${deleteTarget.number} deleted.`);
    } catch (deleteError) {
      notify(deleteError?.message || 'Booth could not be deleted.');
    } finally {
      setWorkingBoothId('');
    }
  };

  const selectedExpo = expos.find(expo => expo.id === expoId);
  const availableCount = booths.filter(booth => booth.status === 'Available').length;
  const assignedCount = booths.length - availableCount;

  return (
    <section className="expo-booth-management">
      <header className="booth-page-heading expo-booth-page-heading">
        <div>
          <span className="booth-eyebrow">Expo inventory</span>
          <h1>Expo booth management</h1>
          <p>Review booth assignments, update booth details, and manage exhibitors for each expo.</p>
        </div>
        <label className="expo-booth-select">
          Select expo
          <select
            aria-label="Select expo for booth management"
            value={expoId}
            disabled={loadingExpos || expos.length === 0}
            onChange={event => setExpoId(event.target.value)}
          >
            {!expos.length && <option value="">No expos available</option>}
            {expos.map(expo => <option key={expo.id} value={expo.id}>{expo.title}</option>)}
          </select>
        </label>
      </header>
      {tabs}
      {expoError && <p className="events-status events-error" role="alert">{expoError}<button type="button" className="btn btn-light" onClick={loadExpos}>Retry</button></p>}
      {error && <p className="events-status events-error" role="alert">{error}<button type="button" className="btn btn-light" onClick={() => loadBooths(expoId)}>Retry</button></p>}

      <div className="expo-booth-metrics">
        <article className="panel"><span>Expo</span><strong>{selectedExpo?.title || (loadingExpos ? 'Loading…' : '—')}</strong></article>
        <article className="panel"><span>Total booths</span><strong>{booths.length}</strong></article>
        <article className="panel"><span>Available</span><strong>{availableCount}</strong></article>
        <article className="panel"><span>Assigned</span><strong>{assignedCount}</strong></article>
      </div>

      <div className="expo-booth-toolbar panel">
        <label className="table-search">
          <FiSearch />
          <input aria-label="Search expo booths" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search booth or exhibitor" />
        </label>
        <label className="expo-booth-status-filter">
          <span className="visually-hidden">Filter expo booths by status</span>
          <select aria-label="Filter expo booths by status" value={status} onChange={event => setStatus(event.target.value)}>
            {['All statuses', 'Available', 'Booked', 'Unavailable'].map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-light" disabled={loadingBooths || !expoId} onClick={() => loadBooths(expoId)}>
          <FiRefreshCw /> Refresh
        </button>
      </div>

      {loadingBooths ? <p className="empty-table" role="status">Loading expo booths…</p> : (
        filteredBooths.length ? (
          <div className="expo-booth-grid">
            {filteredBooths.map(booth => (
              <article className="expo-booth-card panel" key={booth.id}>
                <div className="expo-booth-card-head">
                  <span className="expo-booth-icon"><FiMapPin /></span>
                  <span className={`status ${String(booth.status).toLowerCase()}`}>{booth.status}</span>
                </div>
                <h2>{booth.number || 'Unnamed booth'}</h2>
                <p>{booth.size || 'Size not set'}</p>
                <strong className="expo-booth-price">{formatPkr(booth.price)}</strong>
                <div className="expo-booth-assignment">
                  <small>Assigned exhibitor</small>
                  <b>{booth.exhibitor || 'Not assigned'}</b>
                </div>
                <div className="expo-booth-actions">
                  <button type="button" aria-label={`Edit booth ${booth.number}`} onClick={() => openEdit(booth)}><FiEdit2 /> Edit</button>
                  {booth.status === 'Available' && (
                    <button type="button" aria-label={`Assign booth ${booth.number}`} onClick={() => openAssign(booth)}><FiUserPlus /> Assign</button>
                  )}
                  <button type="button" aria-label={`Delete booth ${booth.number}`} disabled={workingBoothId === booth.id} onClick={() => setDeleteTarget(booth)}><FiTrash2 /> Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="floor-empty-state">
            <span className="floor-empty-icon"><FiMapPin /></span>
            <h2>{booths.length ? 'No booths match these filters' : 'No booths in this expo yet'}</h2>
            <p>{booths.length ? 'Try a different search or status.' : 'Booths assigned to this expo will appear here.'}</p>
          </div>
        )
      )}

      {editTarget && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => !working && event.target === event.currentTarget && setEditTarget(null)}>
          <form className="form-dialog" role="dialog" aria-modal="true" aria-label={`Edit booth ${editTarget.number}`} onSubmit={saveEdit}>
            <div className="dialog-title"><h3>Edit booth {editTarget.number}</h3><button type="button" disabled={working} onClick={() => setEditTarget(null)}>×</button></div>
            <div className="form-grid">
              <label>Booth number<input required value={editForm.number} onChange={event => setEditForm(current => ({ ...current, number: event.target.value }))} /></label>
              <label>Size<input required value={editForm.size} onChange={event => setEditForm(current => ({ ...current, size: event.target.value }))} /></label>
              <label className="full">Price (PKR)<input type="number" min="0" step="0.01" value={editForm.price} onChange={event => setEditForm(current => ({ ...current, price: event.target.value }))} placeholder="Leave blank to keep unchanged" /></label>
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={working}>{working ? 'Saving…' : 'Save booth'}</button>
            </div>
          </form>
        </div>
      )}

      {assignTarget && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => !working && event.target === event.currentTarget && setAssignTarget(null)}>
          <form className="form-dialog compact" role="dialog" aria-modal="true" aria-label={`Assign booth ${assignTarget.number}`} onSubmit={assignBooth}>
            <div className="dialog-title"><h3>Assign booth {assignTarget.number}</h3><button type="button" disabled={working} onClick={() => setAssignTarget(null)}>×</button></div>
            <label className="expo-booth-assignment-label">Approved exhibitor
              <select required value={exhibitorId} onChange={event => setExhibitorId(event.target.value)} disabled={exhibitorsLoading || exhibitorsError}>
                <option value="">{exhibitorsLoading ? 'Loading exhibitors…' : 'Select an exhibitor'}</option>
                {exhibitors.map(exhibitor => <option key={exhibitor.id} value={exhibitor.id}>{exhibitor.company} — {exhibitor.email}</option>)}
              </select>
            </label>
            {exhibitorsError && <p role="alert" className="events-status events-error">{exhibitorsError}</p>}
            {!exhibitorsLoading && !exhibitorsError && !exhibitors.length && <p className="expo-booth-help">No active exhibitors are available to assign.</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={working} onClick={() => setAssignTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={working || exhibitorsLoading || !exhibitorId}>{working ? 'Assigning…' : 'Assign booth'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete expo booth?"
        message={`Delete booth ${deleteTarget?.number || ''} from ${selectedExpo?.title || 'this expo'}? This action cannot be undone.`}
        confirmLabel="Delete booth"
        confirmDisabled={Boolean(workingBoothId)}
        onCancel={() => !workingBoothId && setDeleteTarget(null)}
        onConfirm={deleteBooth}
      />
    </section>
  );
}
