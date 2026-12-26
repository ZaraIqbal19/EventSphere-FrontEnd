import { useEffect, useMemo, useState } from 'react';
import { FiEdit2, FiMapPin, FiRefreshCw } from 'react-icons/fi';
import { exhibitorApi } from '../../api/exhibitorApi';
import './exhibitorBoothManagement.css';

const formatPrice = value => {
  if (value == null || value === '') return 'Price not listed';
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
};

const displayValue = booth => booth.display || {};

export default function ExhibitorBoothManagement({ notify }) {
  const [expos, setExpos] = useState([]);
  const [selectedExpoId, setSelectedExpoId] = useState('');
  const [availableBooths, setAvailableBooths] = useState([]);
  const [assignedBooths, setAssignedBooths] = useState([]);
  const [applications, setApplications] = useState([]);
  const [expo, setExpo] = useState(null);
  const [floorPlan, setFloorPlan] = useState(null);
  const [loadingExpos, setLoadingExpos] = useState(true);
  const [loadingAvailable, setLoadingAvailable] = useState(false);
  const [loadingAssigned, setLoadingAssigned] = useState(true);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [exposError, setExposError] = useState('');
  const [availableError, setAvailableError] = useState('');
  const [assignedError, setAssignedError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [actionError, setActionError] = useState('');
  const [workingBoothId, setWorkingBoothId] = useState('');
  const [editingBooth, setEditingBooth] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', website: '', contactEmail: '' });
  const [savingDisplay, setSavingDisplay] = useState(false);
  const [editError, setEditError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingExpos(true);
    setExposError('');
    exhibitorApi.getPublishedExpos().then(({ data }) => {
      if (!active) return;
      setExpos(data);
      setSelectedExpoId(current => current || data[0]?.id || '');
    }).catch(error => {
      if (active) setExposError(error?.message || 'Published expos could not be loaded.');
    }).finally(() => {
      if (active) setLoadingExpos(false);
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    let active = true;
    setLoadingAssigned(true);
    setAssignedError('');
    exhibitorApi.getMyAssignedBooths().then(({ data }) => {
      if (active) setAssignedBooths(data);
    }).catch(error => {
      if (active) setAssignedError(error?.message || 'Your assigned booths could not be loaded.');
    }).finally(() => {
      if (active) setLoadingAssigned(false);
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    let active = true;
    setLoadingApplications(true);
    setApplicationsError('');
    exhibitorApi.getMyExpoApplications().then(({ data }) => {
      if (active) setApplications(data);
    }).catch(error => {
      if (active) setApplicationsError(error?.message || 'Application approval status could not be loaded.');
    }).finally(() => {
      if (active) setLoadingApplications(false);
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (!selectedExpoId) {
      setAvailableBooths([]);
      setExpo(null);
      setFloorPlan(null);
      setAvailableError('');
      return undefined;
    }
    let active = true;
    setLoadingAvailable(true);
    setAvailableError('');
    exhibitorApi.getAvailableExhibitorBooths(selectedExpoId).then(({ data }) => {
      if (!active) return;
      setAvailableBooths(data.booths);
      setExpo(data.expo);
      setFloorPlan(data.floorPlan);
    }).catch(error => {
      if (!active) return;
      setAvailableBooths([]);
      setAvailableError(error?.message || 'Available booths could not be loaded.');
    }).finally(() => {
      if (active) setLoadingAvailable(false);
    });
    return () => { active = false; };
  }, [selectedExpoId, reload]);

  const selectedExpo = expos.find(item => item.id === selectedExpoId) || expo;
  const approvedForExpo = applications.some(application => (
    application.expoId === selectedExpoId && String(application.status).toLowerCase() === 'approved'
  ));
  const assignedForExpo = assignedBooths.find(booth => booth.expoId === selectedExpoId);
  const applicationStatus = applications.find(application => application.expoId === selectedExpoId)?.status;
  const orderedAssignedBooths = useMemo(() => [...assignedBooths].sort((left, right) => (
    String(left.expoTitle).localeCompare(String(right.expoTitle))
  )), [assignedBooths]);

  const selectBooth = async booth => {
    if (!approvedForExpo || assignedForExpo || workingBoothId) return;
    setWorkingBoothId(booth.id);
    setActionError('');
    try {
      await exhibitorApi.selectExhibitorBooth(booth.id);
      notify(`Booth ${booth.number} selected.`);
      setReload(value => value + 1);
    } catch (error) {
      setActionError(error?.message || 'The booth could not be selected.');
    } finally {
      setWorkingBoothId('');
    }
  };

  const openDisplayEditor = booth => {
    const display = displayValue(booth);
    setEditingBooth(booth);
    setEditForm({
      title: display.title || '',
      description: display.description || '',
      website: display.website || '',
      contactEmail: display.contactEmail || ''
    });
    setEditError('');
  };

  const saveDisplay = async event => {
    event.preventDefault();
    if (!editingBooth || savingDisplay) return;
    const original = displayValue(editingBooth);
    const cannotClear = ['title', 'website', 'contactEmail'].some(field => (
      original[field] && !editForm[field].trim()
    ));
    if (cannotClear) {
      setEditError('The backend requires a valid title, website, or contact email when updating those fields; clearing them is not supported.');
      return;
    }
    const updates = {};
    ['title', 'description', 'website', 'contactEmail'].forEach(field => {
      const value = editForm[field].trim();
      if (value !== String(original[field] || '')) updates[field] = value;
    });
    if (!Object.keys(updates).length) {
      setEditError('Change at least one display field before saving.');
      return;
    }
    setSavingDisplay(true);
    setEditError('');
    try {
      await exhibitorApi.updateExhibitorBooth(editingBooth.id, updates);
      notify('Booth display information updated.');
      setEditingBooth(null);
      setReload(value => value + 1);
    } catch (error) {
      setEditError(error?.message || 'Booth display information could not be updated.');
    } finally {
      setSavingDisplay(false);
    }
  };

  return (
    <section className="exhibitor-live-booths">
      <header className="booth-page-heading">
        <div>
          <span className="booth-eyebrow">Exhibitor workspace</span>
          <h1>Booth management</h1>
          <p>Choose an available booth for an expo you are approved to attend, or update your assigned booth display.</p>
        </div>
        <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)} disabled={loadingExpos || loadingAssigned || loadingApplications}>
          <FiRefreshCw /> Refresh
        </button>
      </header>

      {actionError && <p className="events-status events-error" role="alert">{actionError}</p>}
      {exposError && <p className="events-status events-error" role="alert">
        {exposError} <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)}>Retry</button>
      </p>}

      <section className="panel exhibitor-live-booth-selector">
        <label htmlFor="exhibitor-booth-expo">Select a published expo</label>
        <select
          id="exhibitor-booth-expo"
          value={selectedExpoId}
          disabled={loadingExpos || expos.length === 0}
          onChange={event => setSelectedExpoId(event.target.value)}
        >
          <option value="">Choose an expo</option>
          {expos.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        {selectedExpo && <p><FiMapPin /> {selectedExpo.location || expo?.location || 'Location not listed'}</p>}
      </section>

      {applicationsError && <p className="events-status events-error" role="alert">
        {applicationsError} <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)}>Retry</button>
      </p>}
      {selectedExpoId && !loadingApplications && !applicationsError && !approvedForExpo && (
        <p className="exhibitor-live-booth-notice" role="status">
          {applicationStatus
            ? `Your application is ${applicationStatus}. Booth selection is available after approval.`
            : 'You need an approved application for this expo before selecting a booth.'}
        </p>
      )}
      {assignedForExpo && (
        <p className="exhibitor-live-booth-notice" role="status">
          You already have Booth {assignedForExpo.number} assigned for this expo. The backend allows one booth per exhibitor per expo.
        </p>
      )}
      {availableError && <p className="events-status events-error" role="alert">
        {availableError} <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)}>Retry</button>
      </p>}
      {loadingAvailable && <p role="status">Loading available booths…</p>}
      {!loadingAvailable && selectedExpoId && !availableError && (
        availableBooths.length
          ? <div className="exhibitor-live-booth-grid">
            {availableBooths.map(booth => <article className="panel exhibitor-live-booth-card" key={booth.id}>
              <div className="exhibitor-live-booth-card-heading">
                <div><span className="booth-eyebrow">{selectedExpo?.title || 'Published expo'}</span><h2>Booth {booth.number}</h2></div>
                <span className="exhibitor-expo-status-tag published">Available</span>
              </div>
              <div className="exhibitor-live-booth-meta">
                <span>Size <strong>{booth.size || 'Not listed'}</strong></span>
                <span>Price <strong>{formatPrice(booth.price)}</strong></span>
              </div>
              {booth.notes && <p>{booth.notes}</p>}
              <button
                type="button"
                className="btn btn-dark"
                disabled={!approvedForExpo || Boolean(assignedForExpo) || loadingApplications || Boolean(workingBoothId)}
                onClick={() => selectBooth(booth)}
              >
                {workingBoothId === booth.id ? 'Selecting…' : 'Select booth'}
              </button>
            </article>)}
          </div>
          : <div className="empty-state panel exhibitor-live-booth-empty">
            <h2>No available booths</h2>
            <p>{floorPlan
              ? 'The selected expo currently has no booths available for exhibitors.'
              : 'The selected expo has no published floor plan or available booths yet.'}</p>
          </div>
      )}

      <section className="exhibitor-assigned-booths">
        <header className="section-heading split">
          <div><span className="eyebrow">Your account</span><h2>Assigned booths</h2></div>
        </header>
        {loadingAssigned
          ? <p role="status">Loading assigned booths…</p>
          : assignedError
            ? <p className="events-status events-error" role="alert">
              {assignedError} <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)}>Retry</button>
            </p>
            : orderedAssignedBooths.length
              ? <div className="exhibitor-live-booth-grid">
                {orderedAssignedBooths.map(booth => {
                  const display = displayValue(booth);
                  return <article className="panel exhibitor-live-booth-card" key={booth.id}>
                    <div className="exhibitor-live-booth-card-heading">
                      <div><span className="booth-eyebrow">{booth.expoTitle || 'Assigned expo'}</span><h2>Booth {booth.number}</h2></div>
                      <span className="exhibitor-expo-status-tag approved">Assigned</span>
                    </div>
                    <div className="exhibitor-live-booth-meta">
                      <span>Size <strong>{booth.size || 'Not listed'}</strong></span>
                      <span>Price <strong>{formatPrice(booth.price)}</strong></span>
                    </div>
                    {display.title && <h3>{display.title}</h3>}
                    {display.description && <p>{display.description}</p>}
                    {display.website && <a href={display.website} target="_blank" rel="noreferrer">{display.website}</a>}
                    {display.contactEmail && <a href={`mailto:${encodeURIComponent(display.contactEmail)}`}>{display.contactEmail}</a>}
                    <button type="button" className="btn btn-outline-dark" onClick={() => openDisplayEditor(booth)}>
                      <FiEdit2 /> Edit display information
                    </button>
                  </article>;
                })}
              </div>
              : <div className="empty-state panel exhibitor-live-booth-empty">
                <h2>No assigned booths</h2>
                <p>Select an available booth after your expo application is approved.</p>
              </div>}
      </section>

      {editingBooth && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => {
          if (!savingDisplay && event.target === event.currentTarget) setEditingBooth(null);
        }}>
          <form className="form-dialog" role="dialog" aria-modal="true" aria-labelledby="exhibitor-booth-display-title" onSubmit={saveDisplay}>
            <div className="dialog-title">
              <h3 id="exhibitor-booth-display-title">Booth {editingBooth.number} display information</h3>
              <button type="button" aria-label="Close booth display form" disabled={savingDisplay} onClick={() => setEditingBooth(null)}>×</button>
            </div>
            <p>Only your public display details can be changed. Booth number, size, price, and assignment are organizer-controlled. The backend does not support clearing an existing title, website, or contact email.</p>
            <div className="form-grid">
              <label className="full">Display title<input maxLength="100" value={editForm.title} onChange={event => setEditForm(current => ({ ...current, title: event.target.value }))} /></label>
              <label className="full">Description<textarea maxLength="1000" value={editForm.description} onChange={event => setEditForm(current => ({ ...current, description: event.target.value }))} /></label>
              <label>Website<input type="url" maxLength="300" value={editForm.website} onChange={event => setEditForm(current => ({ ...current, website: event.target.value }))} placeholder="https://example.com" /></label>
              <label>Contact email<input type="email" maxLength="100" value={editForm.contactEmail} onChange={event => setEditForm(current => ({ ...current, contactEmail: event.target.value }))} /></label>
            </div>
            {editError && <p className="events-status events-error" role="alert">{editError}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={savingDisplay} onClick={() => setEditingBooth(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={savingDisplay}>{savingDisplay ? 'Saving…' : 'Save display information'}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
