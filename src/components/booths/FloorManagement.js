import { useState } from 'react';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { floorApi } from '../../api/floorApi';
import { useBoothFloorPlan } from '../../context/BoothFloorContext';
import ConfirmDialog from '../common/ConfirmDialog';

const emptyFloor = { name: '', description: '' };
const formatDateTime = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
};
const formatOrganizerId = value => {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value?.toHexString?.() || value?.$oid || value?._id || value?.id || '—';
};

export default function FloorManagement({ notify }) {
  const {
    floors,
    floorLoading,
    floorError,
    reloadFloors,
    addFloor,
    updateFloor,
    deleteFloor
  } = useBoothFloorPlan();
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(emptyFloor);
  const [loadingFloorId, setLoadingFloorId] = useState('');
  const [saving, setSaving] = useState(false);
  const [floorToDelete, setFloorToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setDialog(false);
    setForm(emptyFloor);
  };

  const openEdit = async floor => {
    setLoadingFloorId(floor.id);
    try {
      const response = await floorApi.get(floor.id);
      const details = response.data;
      setDialog(details);
      setForm({
        name: details.name || '',
        description: details.description || '',
        maxBooths: String(details.maxBooths ?? 30)
      });
    } catch (error) {
      notify(error?.message || 'Floor details could not be loaded.');
    } finally {
      setLoadingFloorId('');
    }
  };

  const saveFloor = async event => {
    event.preventDefault();
    if (saving) return;
    const name = form.name.trim();
    const maxBooths = Number(form.maxBooths);
    if (name.length < 2 || name.length > 100) {
      notify('Floor name must be between 2 and 100 characters.');
      return;
    }
    if (dialog && (!Number.isInteger(maxBooths) || maxBooths < 1 || maxBooths > 30)) {
      notify('Maximum booth capacity must be between 1 and 30.');
      return;
    }

    setSaving(true);
    const details = {
      name,
      description: form.description.trim()
    };
    try {
      if (dialog) {
        await updateFloor(dialog.id, { ...details, maxBooths });
        notify('Floor updated successfully.');
      } else {
        await addFloor(details);
        notify('Floor created successfully.');
      }
      setDialog(null);
    } catch (error) {
      notify(error?.message || 'Floor could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const removeFloor = async () => {
    if (!floorToDelete || deleting) return;
    setDeleting(true);
    try {
      await deleteFloor(floorToDelete.id);
      notify('Floor deleted successfully.');
      setFloorToDelete(null);
    } catch (error) {
      notify(error?.message || 'Floor could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Venue setup</span>
          <h1>Floor management</h1>
        </div>
        <button type="button" className="btn btn-dark" onClick={openCreate}>
          <FiPlus /> Create floor
        </button>
      </div>

      {floorError && (
        <p className="events-status events-error" role="alert">
          {floorError} <button type="button" className="btn btn-light" onClick={reloadFloors}>Retry</button>
        </p>
      )}
      {floorLoading ? (
        <div className="table-panel panel"><p className="empty-table">Loading floors…</p></div>
      ) : floors.length ? (
        <div className="table-panel panel">
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Floor Name</th>
                  <th>Description</th>
                  <th>Maximum Booths Capacity</th>
                  <th>Currently Allocated Booth Count</th>
                  <th>Created By (Organizer ID)</th>
                  <th>Created At</th>
                  <th>Updated At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {floors.map(floor => {
                  return (
                    <tr key={floor.id}>
                      <td><b>{floor.name}</b></td>
                      <td>{floor.description || '—'}</td>
                      <td>{floor.maxBooths ?? 30}</td>
                      <td>{floor.boothCount ?? 0}</td>
                      <td>{formatOrganizerId(floor.createdBy)}</td>
                      <td>{formatDateTime(floor.createdAt)}</td>
                      <td>{formatDateTime(floor.updatedAt)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            aria-label={`Edit ${floor.name}`}
                            disabled={loadingFloorId === floor.id}
                            onClick={() => openEdit(floor)}
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${floor.name}`}
                            onClick={() => setFloorToDelete(floor)}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="empty-table">
          <h2>No floors yet</h2>
          <p>Create a floor to start organizing your venue’s booth plan.</p>
          <button type="button" className="btn btn-dark" onClick={openCreate}>
            <FiPlus /> Create floor
          </button>
        </div>
      )}

      {dialog !== null && (
        <div
          className="dialog-backdrop"
          onMouseDown={event => !saving && event.target === event.currentTarget && setDialog(null)}
        >
          <form
            className="form-dialog"
            noValidate
            role="dialog"
            aria-modal="true"
            aria-labelledby="floor-form-title"
            onMouseDown={event => event.stopPropagation()}
            onSubmit={saveFloor}
          >
            <div className="dialog-title">
              <h3 id="floor-form-title">{dialog ? 'Edit floor' : 'Create floor'}</h3>
              <button type="button" disabled={saving} aria-label="Close dialog" onClick={() => setDialog(null)}>×</button>
            </div>
            <div className="form-grid">
              <label>
                Floor name
                <input
                  required
                  minLength="2"
                  maxLength="100"
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                />
              </label>
              <label className="full">
                Description <span className="optional-label">Optional</span>
                <textarea
                  rows="3"
                  value={form.description}
                  onChange={event => setForm({ ...form, description: event.target.value })}
                />
              </label>
              {dialog && (
                <>
                  <label>
                    Maximum booth capacity
                    <input
                      type="number"
                      min="1"
                      max="30"
                      step="1"
                      required
                      value={form.maxBooths}
                      onChange={event => setForm({ ...form, maxBooths: event.target.value })}
                    />
                  </label>
                </>
              )}
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={saving} onClick={() => setDialog(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={saving}>
                {saving ? 'Saving…' : dialog ? 'Save changes' : 'Create floor'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!floorToDelete}
        title="Delete floor?"
        message={`Delete ${floorToDelete?.name || 'this floor'}? Floors with booths cannot be deleted; delete their booths first.`}
        onCancel={() => !deleting && setFloorToDelete(null)}
        onConfirm={removeFloor}
        confirmLabel={deleting ? 'Deleting…' : 'Delete floor'}
        confirmDisabled={deleting}
      />
    </>
  );
}
