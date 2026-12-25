import { useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiTrash2 } from 'react-icons/fi';
import { expoApi } from '../../api/expoApi';
import { floorApi } from '../../api/floorApi';
import { useBoothFloorPlan } from '../../context/BoothFloorContext';
import ConfirmDialog from '../common/ConfirmDialog';

const emptyFloor = { name: '', description: '' };

export default function FloorManagement({ notify }) {
  const {
    floors,
    booths,
    floorLoading,
    floorError,
    reloadFloors,
    addFloor,
    updateFloor,
    deleteFloor
  } = useBoothFloorPlan();
  const [expos, setExpos] = useState([]);
  const [expoError, setExpoError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(emptyFloor);
  const [loadingFloorId, setLoadingFloorId] = useState('');
  const [saving, setSaving] = useState(false);
  const [floorToDelete, setFloorToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    expoApi.listManaged()
      .then(response => {
        if (active) setExpos(response.data);
      })
      .catch(error => {
        if (active) setExpoError(error?.message || 'Expo options could not be loaded.');
      });
    return () => { active = false; };
  }, []);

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
        number: String(details.number ?? 0),
        description: details.description || '',
        expoId: details.expoId || '',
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
    const number = Number(form.number);
    const maxBooths = Number(form.maxBooths);
    if (name.length < 2 || name.length > 100) {
      notify('Floor name must be between 2 and 100 characters.');
      return;
    }

    setSaving(true);
    const details = {
      name,
      description: form.description.trim()
    };
    try {
      if (dialog) {
        if (!Number.isInteger(number) || number < 0) {
          notify('Floor number must be a whole number greater than or equal to zero.');
          return;
        }
        const duplicateNumber = floors.some(floor => (
          floor.id !== dialog.id
          && floor.expoId === form.expoId
          && Number(floor.number) === number
        ));
        if (duplicateNumber) {
          notify('This floor number is already in use for the selected expo.');
          return;
        }
        if (!Number.isInteger(maxBooths) || maxBooths < 1 || maxBooths > 30) {
          notify('Maximum booth capacity must be between 1 and 30.');
          return;
        }
        await updateFloor(dialog.id, { ...details, number, expoId: form.expoId, maxBooths });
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
      {expoError && <p className="events-status events-error" role="alert">{expoError}</p>}

      {floorLoading ? (
        <div className="table-panel panel"><p className="empty-table">Loading floors…</p></div>
      ) : floors.length ? (
        <div className="table-panel panel">
          <div className="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Floor</th>
                  <th>Expo</th>
                  <th>Booth capacity</th>
                  <th>Description</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {floors.map(floor => {
                  const boothCount = Math.max(
                    Number(floor.boothCount) || 0,
                    booths.filter(booth => booth.floorId === floor.id).length
                  );
                  const expoName = expos.find(expo => expo.id === floor.expoId)?.title || 'Unassigned';
                  return (
                    <tr key={floor.id}>
                      <td><b>{floor.name}</b><small>Floor {floor.number}</small></td>
                      <td>{expoName}</td>
                      <td>{boothCount} / {floor.maxBooths ?? 30}</td>
                      <td>{floor.description || '—'}</td>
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
                    Floor number
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.number}
                      onChange={event => setForm({ ...form, number: event.target.value })}
                    />
                  </label>
                  <label className="full">
                    Expo <span className="optional-label">Optional</span>
                    <select value={form.expoId} onChange={event => setForm({ ...form, expoId: event.target.value })}>
                      <option value="">Unassigned</option>
                      {expos.map(expo => <option key={expo.id} value={expo.id}>{expo.title}</option>)}
                    </select>
                  </label>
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
                  <p className="full events-status">Floor number and expo assignment are saved in this browser; the API stores the floor name, description, and booth capacity.</p>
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
