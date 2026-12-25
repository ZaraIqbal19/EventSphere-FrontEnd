import { useCallback, useEffect, useRef, useState } from 'react';
import { FiEye, FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import { boothApi } from '../../api/boothApi';
import ConfirmDialog from '../common/ConfirmDialog';
import './allocatedBooths.css';

const formatPkr = amount => amount == null
  ? '—'
  : new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    currencyDisplay: 'code',
    maximumFractionDigits: 2
  }).format(Number(amount) || 0);

const formatDateTime = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};

const sameAllocation = (left, right) => (
  left.expoId === right.expoId && left.boothId === right.boothId
);

export default function AllocatedBooths({ notify }) {
  const [allocations, setAllocations] = useState([]);
  const [allAllocations, setAllAllocations] = useState([]);
  const [selectedExpoId, setSelectedExpoId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAllocation, setSelectedAllocation] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [allocationToDelete, setAllocationToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const requestId = useRef(0);

  const loadAllocations = useCallback(async expoId => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = expoId
        ? await boothApi.getAllocatedForExpo(expoId)
        : await boothApi.getAllocated();
      if (!Array.isArray(response?.data)) {
        throw new Error('The allocated booths response did not contain an allocation list.');
      }
      if (currentRequest !== requestId.current) return;
      setAllocations(response.data);
      if (!expoId) setAllAllocations(response.data);
    } catch (loadError) {
      if (currentRequest === requestId.current) {
        setAllocations([]);
        setError(loadError?.message || 'Allocated booths could not be loaded.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllocations('');
  }, [loadAllocations]);

  const expos = Array.from(new Map(
    allAllocations
      .filter(allocation => allocation.expoId)
      .map(allocation => [allocation.expoId, allocation.expoTitle || 'Untitled expo'])
  ), ([id, title]) => ({ id, title }));

  const openAllocation = async allocation => {
    setSelectedAllocation(allocation);
    setDetailLoading(true);
    setDetailError('');
    setEditingNotes(false);
    setNotes(allocation.notes || '');
    try {
      const response = await boothApi.getAllocatedBooth(allocation.expoId, allocation.boothId);
      if (!response?.data) throw new Error('The allocated booth details could not be loaded.');
      setSelectedAllocation(current => current && sameAllocation(current, allocation)
        ? { ...current, ...response.data }
        : current);
      setNotes(response.data.notes || '');
    } catch (loadError) {
      setDetailError(loadError?.message || 'The allocated booth details could not be loaded.');
      notify(loadError?.message || 'The allocated booth details could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const saveNotes = async event => {
    event.preventDefault();
    if (!selectedAllocation || saving) return;
    setSaving(true);
    try {
      await boothApi.updateAllocatedBooth(
        selectedAllocation.expoId,
        selectedAllocation.boothId,
        { notes }
      );
      const updated = { ...selectedAllocation, notes: notes.trim() };
      setSelectedAllocation(updated);
      setAllocations(current => current.map(allocation => (
        sameAllocation(allocation, updated) ? updated : allocation
      )));
      setAllAllocations(current => current.map(allocation => (
        sameAllocation(allocation, updated) ? updated : allocation
      )));
      setNotes(updated.notes);
      setEditingNotes(false);
      notify('Booth allocation notes updated.');
    } catch (saveError) {
      notify(saveError?.message || 'Booth allocation could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const removeAllocation = async () => {
    if (!allocationToDelete || deleting) return;
    setDeleting(true);
    try {
      await boothApi.deleteAllocatedBooth(
        allocationToDelete.expoId,
        allocationToDelete.boothId
      );
      setAllocations(current => current.filter(item => !sameAllocation(item, allocationToDelete)));
      setAllAllocations(current => current.filter(item => !sameAllocation(item, allocationToDelete)));
      setSelectedAllocation(null);
      setAllocationToDelete(null);
      notify('Booth allocation removed. The original booth remains available on its floor.');
    } catch (deleteError) {
      setAllocationToDelete(null);
      notify(deleteError?.message || 'Booth allocation could not be removed.');
    } finally {
      setDeleting(false);
    }
  };

  const statusClass = String(selectedAllocation?.status || '')
    .toLowerCase()
    .replace(/\s+/g, '-');

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Organizer workspace</span>
          <h1>Allocated booths</h1>
          <p>Review and manage booths allocated to your expos.</p>
        </div>
        <button
          type="button"
          className="btn btn-light"
          disabled={loading}
          onClick={() => loadAllocations(selectedExpoId)}
        >
          <FiRefreshCw /> Refresh
        </button>
      </div>

      <div className="allocated-booth-filter">
        <label htmlFor="allocated-booth-expo-filter">Filter by expo</label>
        <select
          id="allocated-booth-expo-filter"
          aria-label="Filter allocated booths by expo"
          value={selectedExpoId}
          disabled={loading && expos.length === 0}
          onChange={event => {
            const expoId = event.target.value;
            setSelectedExpoId(expoId);
            loadAllocations(expoId);
          }}
        >
          <option value="">All expos</option>
          {expos.map(expo => <option value={expo.id} key={expo.id}>{expo.title}</option>)}
        </select>
      </div>

      {error && (
        <p className="events-status events-error" role="alert">
          {error}
          <button type="button" className="btn btn-light" onClick={() => loadAllocations(selectedExpoId)}>
            Retry
          </button>
        </p>
      )}

      {loading ? (
        <div className="table-panel panel"><p className="empty-table" role="status">Loading allocated booths…</p></div>
      ) : allocations.length ? (
        <div className="table-panel panel">
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Expo</th>
                  <th>Booth</th>
                  <th>Floor</th>
                  <th>Size</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Allocated At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allocations.map(allocation => (
                  <tr key={`${allocation.expoId}:${allocation.boothId}`}>
                    <td>{allocation.expoTitle || '—'}</td>
                    <td><b>{allocation.boothNumber || '—'}</b></td>
                    <td>{allocation.floorName || '—'}</td>
                    <td>{allocation.boothSize || '—'}</td>
                    <td>{formatPkr(allocation.price)}</td>
                    <td>
                      <span className={`status ${String(allocation.status || '').toLowerCase()}`}>
                        {allocation.status || '—'}
                      </span>
                    </td>
                    <td>{formatDateTime(allocation.allocatedAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          aria-label={`View allocation for booth ${allocation.boothNumber}`}
                          onClick={() => openAllocation(allocation)}
                        >
                          <FiEye />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove allocation for booth ${allocation.boothNumber}`}
                          onClick={() => setAllocationToDelete(allocation)}
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="empty-table">
          <h2>No allocated booths</h2>
          <p>{selectedExpoId ? 'This expo has no allocated booths.' : 'Booths allocated to your expos will appear here.'}</p>
        </div>
      )}

      {selectedAllocation && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) setSelectedAllocation(null);
          }}
        >
          <form
            className="form-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="allocated-booth-title"
            onMouseDown={event => event.stopPropagation()}
            onSubmit={editingNotes ? saveNotes : event => event.preventDefault()}
          >
            <div className="dialog-title">
              <div>
                <h3 id="allocated-booth-title">
                  {editingNotes ? 'Edit allocation notes' : `Booth ${selectedAllocation.boothNumber || ''}`}
                </h3>
                {editingNotes && (
                  <p className="allocated-booth-note-context">
                    {selectedAllocation.expoTitle || 'Expo'} · Booth {selectedAllocation.boothNumber || '—'}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                disabled={saving}
                onClick={() => setSelectedAllocation(null)}
              >
                ×
              </button>
            </div>
            {detailLoading && <p role="status">Loading allocation details…</p>}
            {detailError && <p role="alert">{detailError}</p>}
            {editingNotes ? (
              <div className="allocated-booth-note-editor">
                <label className="allocated-booth-note-field" htmlFor="allocated-booth-notes">
                  <span>Notes</span>
                  <textarea
                    id="allocated-booth-notes"
                    aria-label="Allocation notes"
                    rows="5"
                    maxLength="500"
                    value={notes}
                    placeholder="Add a note for this booth allocation..."
                    onChange={event => setNotes(event.target.value)}
                  />
                </label>
                <div className="allocated-booth-note-meta">
                  <span>Maximum 500 characters</span>
                  <span aria-live="polite">{notes.length}/500</span>
                </div>
              </div>
            ) : (
              <div className="allocated-booth-details">
                <p><span>Expo</span><strong>{selectedAllocation.expoTitle || '—'}</strong></p>
                <p><span>Booth</span><strong>{selectedAllocation.boothNumber || '—'}</strong></p>
                <p><span>Floor</span><strong>{selectedAllocation.floorName || '—'}</strong></p>
                <p><span>Size</span><strong>{selectedAllocation.boothSize || '—'}</strong></p>
                <p><span>Price</span><strong>{formatPkr(selectedAllocation.price)}</strong></p>
                <p>
                  <span>Status</span>
                  <strong className={`status ${statusClass}`}>{selectedAllocation.status || '—'}</strong>
                </p>
                <p><span>Notes</span><strong>{selectedAllocation.notes || '—'}</strong></p>
                <p><span>Allocated At</span><strong>{formatDateTime(selectedAllocation.allocatedAt)}</strong></p>
                <p><span>Updated At</span><strong>{formatDateTime(selectedAllocation.updatedAt)}</strong></p>
              </div>
            )}
            <div className="dialog-actions">
              {editingNotes ? (
                <>
                  <button
                    type="button"
                    className="btn btn-light"
                    disabled={saving}
                    onClick={() => {
                      setEditingNotes(false);
                      setNotes(selectedAllocation.notes || '');
                    }}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-dark" disabled={saving}>
                    {saving ? 'Saving…' : 'Save notes'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-light"
                    disabled={detailLoading}
                    onClick={() => setEditingNotes(true)}
                  >
                    Edit notes
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={detailLoading}
                    onClick={() => setAllocationToDelete(selectedAllocation)}
                  >
                    Remove allocation
                  </button>
                  <button
                    type="button"
                    className="btn btn-dark"
                    onClick={() => setSelectedAllocation(null)}
                  >
                    Close
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!allocationToDelete}
        title="Remove booth allocation"
        message={`Remove booth ${allocationToDelete?.boothNumber || ''} from ${allocationToDelete?.expoTitle || 'this expo'}?`}
        cancelLabel="Keep allocation"
        confirmLabel={deleting ? 'Removing…' : 'Remove allocation'}
        confirmDisabled={deleting}
        onCancel={() => { if (!deleting) setAllocationToDelete(null); }}
        onConfirm={removeAllocation}
      />
    </>
  );
}
