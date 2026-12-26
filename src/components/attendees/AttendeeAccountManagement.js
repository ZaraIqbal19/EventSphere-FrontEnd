import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiEdit2, FiEye, FiRefreshCw, FiSearch, FiTrash2, FiUserCheck, FiUserX
} from 'react-icons/fi';
import { attendeeApi } from '../../api/attendeeApi';
import WalletBalanceControl from '../organizer/WalletBalanceControl';
import ConfirmDialog from '../common/ConfirmDialog';
import './attendeeAccountManagement.css';

const views = [
  ['pending', 'Pending attendees', attendeeApi.getOrganizerPendingAttendees],
  ['active', 'Active attendees', attendeeApi.getOrganizerAttendees],
  ['suspended', 'Suspended accounts', attendeeApi.getOrganizerSuspendedAttendees],
  ['reactivated', 'Reactivated accounts', attendeeApi.getOrganizerReactivatedAttendees],
  ['active-accounts', 'Active account list', attendeeApi.getOrganizerActiveAccounts],
  ['deactivated', 'Deactivated accounts', attendeeApi.getOrganizerDeactivatedAccounts]
];

const attendeeFields = [
  ['name', 'Full name'],
  ['email', 'Email address'],
  ['phone', 'Phone'],
  ['city', 'City'],
  ['address', 'Address']
];

const getSummary = response => {
  const data = response?.data?.data || response?.data || response;
  const summary = data?.Summary || data?.summary || data?.Data || data;
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) {
    throw new Error('The attendee summary response was invalid.');
  }
  return summary;
};

const findMetric = (summary, keys) => {
  for (const key of keys) {
    const value = summary?.[key];
    if (value !== null && value !== undefined && value !== '') return Number(value).toLocaleString();
  }
  return '—';
};

const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
};

const accountStatusClass = status => String(status || 'unknown').toLowerCase().replace(/\s+/g, '-');

export default function AttendeeAccountManagement({ notify }) {
  const [view, setView] = useState('pending');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [profilePicture, setProfilePicture] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async (selectedView = view) => {
    const currentRequest = ++requestId.current;
    const selectedLoader = views.find(([key]) => key === selectedView)?.[2];
    if (!selectedLoader) throw new Error('The selected attendee view is not supported.');
    setLoading(true);
    setError('');
    try {
      const response = await selectedLoader();
      if (!Array.isArray(response?.data)) {
        throw new Error('The attendee response did not contain an attendee list.');
      }
      if (currentRequest === requestId.current) setItems(response.data);
    } catch (loadError) {
      if (currentRequest === requestId.current) {
        setItems([]);
        setError(loadError?.message || 'Attendees could not be loaded.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [view]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      setSummary(getSummary(await attendeeApi.getOrganizerAttendeeSummary()));
    } catch (loadError) {
      setSummaryError(loadError?.message || 'Attendee summary could not be loaded.');
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  useEffect(() => {
    load(view);
  }, [load, view]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const filtered = useMemo(() => items.filter(item => (
    `${item.name || ''} ${item.email || ''} ${item.phone || ''} ${item.city || ''} ${item.id || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [items, query]);

  const openDetails = async item => {
    if (!item.id) {
      notify('This attendee does not have a valid account ID.');
      return;
    }
    setSelected(item);
    if (view === 'pending' || view === 'deactivated') return;
    setDetailLoading(true);
    try {
      const response = view === 'suspended'
        ? await attendeeApi.getOrganizerSuspendedAttendee(item.id)
        : view === 'reactivated'
          ? await attendeeApi.getOrganizerReactivatedAttendee(item.id)
          : await attendeeApi.getOrganizerAttendee(item.id);
      setSelected(current => current?.id === item.id ? { ...current, ...response.data } : current);
    } catch (detailError) {
      notify(detailError?.message || 'Attendee details could not be loaded.');
    } finally {
      setDetailLoading(false);
    }
  };

  const openEdit = item => {
    setEditTarget(item);
    setProfilePicture(null);
    setEditForm({
      name: item.name || '',
      email: item.email || '',
      phone: item.phone || '',
      city: item.city || '',
      address: item.address || '',
      bio: item.bio || ''
    });
  };

  const saveAttendee = async event => {
    event.preventDefault();
    if (!editTarget || saving) return;
    if (!editTarget.id) {
      notify('This attendee does not have a valid account ID.');
      return;
    }
    const formData = new FormData();
    Object.entries(editForm).forEach(([key, value]) => formData.append(key, value.trim()));
    if (profilePicture) formData.append('profilePicture', profilePicture);
    setSaving(true);
    try {
      await attendeeApi.updateOrganizerAttendee(editTarget.id, formData);
      setEditTarget(null);
      notify('Attendee profile updated.');
      await load(view);
      await loadSummary();
    } catch (saveError) {
      notify(saveError?.message || 'Attendee profile could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const suspendAttendee = async event => {
    event.preventDefault();
    if (!suspendTarget || saving) return;
    setSaving(true);
    try {
      await attendeeApi.suspendOrganizerAttendee(suspendTarget.id, suspensionReason);
      setSuspendTarget(null);
      setSuspensionReason('');
      notify('Attendee account suspended.');
      await load(view);
      await loadSummary();
    } catch (suspendError) {
      notify(suspendError?.message || 'Attendee account could not be suspended.');
    } finally {
      setSaving(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || saving) return;
    const { type, item } = confirmAction;
    if (!item.id) {
      notify('This attendee does not have a valid account ID.');
      setConfirmAction(null);
      return;
    }
    setWorkingId(item.id);
    try {
      if (type === 'delete') await attendeeApi.deleteOrganizerAttendee(item.id);
      if (type === 'reactivate') await attendeeApi.reactivateOrganizerAttendee(item.id);
      setConfirmAction(null);
      notify(type === 'delete' ? 'Attendee account deleted.' : 'Attendee account reactivated.');
      await load(view);
      await loadSummary();
    } catch (actionError) {
      notify(actionError?.message || 'The attendee account could not be updated.');
    } finally {
      setWorkingId('');
    }
  };

  const total = findMetric(summary, ['TotalAttendees', 'totalAttendees', 'Total', 'total']);
  const pending = findMetric(summary, ['PendingAttendees', 'pendingAttendees', 'Pending', 'pending']);
  const active = findMetric(summary, ['ActiveAttendees', 'activeAttendees', 'Active', 'active']);
  const suspended = findMetric(summary, ['SuspendedAttendees', 'suspendedAttendees', 'Suspended', 'suspended']);

  return (
    <section className="attendee-account-management">
      <div className="attendee-account-summary" aria-label="Attendee account summary">
        {[
          ['Total attendees', total],
          ['Pending', pending],
          ['Active', active],
          ['Suspended', suspended]
        ].map(([label, value]) => (
          <article className="panel" key={label}>
            <span>{label}</span>
            <strong>{summaryLoading ? '…' : value}</strong>
          </article>
        ))}
      </div>
      {summaryError && (
        <p className="events-status events-error" role="alert">
          {summaryError}
          <button type="button" className="btn btn-light" onClick={loadSummary}>Retry summary</button>
        </p>
      )}

      <div className="table-panel panel">
        <div className="table-toolbar attendee-account-toolbar">
          <div className="table-search">
            <FiSearch />
            <input
              aria-label="Search attendee accounts"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search name, email or phone"
            />
          </div>
          <label className="attendee-account-filter">
            <span className="visually-hidden">Attendee account view</span>
            <select aria-label="Attendee account view" value={view} onChange={event => setView(event.target.value)}>
              {views.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-light" disabled={loading} onClick={() => load(view)}>
            <FiRefreshCw /> Refresh
          </button>
        </div>

        {error && (
          <p className="events-status events-error" role="alert">
            {error}
            <button type="button" className="btn btn-light" onClick={() => load(view)}>Retry</button>
          </p>
        )}

        {loading ? (
          <p className="empty-table" role="status">Loading attendee accounts…</p>
        ) : (
          <div className="table-responsive">
            <table>
              <thead>
                <tr><th>Attendee</th><th>Contact</th><th>City</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const suspendedAccount = view === 'suspended' || item.status === 'Suspended';
                  const deactivatedAccount = view === 'deactivated' || item.status === 'Deactivated';
                  const isWorking = workingId === item.id;
                  return (
                    <tr key={item.id || item.email}>
                      <td>
                        <b>{item.name || 'Unnamed attendee'}</b>
                        <small>{item.email || 'Email not recorded'}</small>
                      </td>
                      <td>{item.phone || '—'}</td>
                      <td>{item.city || '—'}</td>
                      <td><span className={`status ${accountStatusClass(item.status)}`}>{item.status}</span></td>
                      <td>
                        <div className="row-actions attendee-account-actions">
                          <button type="button" aria-label={`View ${item.name || 'attendee'} details`} onClick={() => openDetails(item)}>
                            <FiEye />
                          </button>
                          <button type="button" aria-label={`Edit ${item.name || 'attendee'}`} onClick={() => openEdit(item)}>
                            <FiEdit2 />
                          </button>
                          {suspendedAccount || deactivatedAccount ? (
                            <button
                              type="button"
                              aria-label={`Reactivate ${item.name || 'attendee'}`}
                              disabled={isWorking}
                              onClick={() => setConfirmAction({ type: 'reactivate', item })}
                            >
                              <FiUserCheck />
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Suspend ${item.name || 'attendee'}`}
                              disabled={isWorking}
                              onClick={() => { setSuspendTarget(item); setSuspensionReason(''); }}
                            >
                              <FiUserX />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${item.name || 'attendee'}`}
                            disabled={isWorking}
                            onClick={() => setConfirmAction({ type: 'delete', item })}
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
            {filtered.length === 0 && <div className="empty-table">No attendee accounts match this view.</div>}
          </div>
        )}
      </div>

      {selected && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && setSelected(null)}>
          <section className="form-dialog attendee-account-dialog" role="dialog" aria-modal="true" aria-labelledby="attendee-detail-title">
            <div className="dialog-title">
              <h3 id="attendee-detail-title">Attendee details</h3>
              <button type="button" aria-label="Close attendee details" onClick={() => setSelected(null)}>×</button>
            </div>
            {detailLoading ? <p role="status">Loading attendee details…</p> : (
              <>
                {selected.profilePicture && <img className="attendee-detail-image" src={selected.profilePicture} alt="" />}
                <dl className="attendee-detail-grid">
                  {[...attendeeFields.filter(([key]) => key !== 'address'), ['bio', 'Bio'], ['status', 'Account status'], ['createdAt', 'Joined']].map(([key, label]) => (
                    <div key={key}><dt>{label}</dt><dd>{key === 'createdAt' ? formatDate(selected[key]) : selected[key] || '—'}</dd></div>
                  ))}
                  <div><dt>Address</dt><dd>{selected.address || '—'}</dd></div>
                  {selected.suspensionReason && <div><dt>Suspension reason</dt><dd>{selected.suspensionReason}</dd></div>}
                </dl>
                <WalletBalanceControl
                  userId={selected.id}
                  walletBalance={selected.walletBalance}
                  notify={notify}
                  onUpdated={walletBalance => {
                    setSelected(current => current?.id === selected.id ? { ...current, walletBalance } : current);
                    setItems(current => current.map(item => item.id === selected.id ? { ...item, walletBalance } : item));
                  }}
                />
              </>
            )}
          </section>
        </div>
      )}

      {editTarget && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => !saving && event.target === event.currentTarget && setEditTarget(null)}>
          <form className="form-dialog attendee-account-dialog" onSubmit={saveAttendee}>
            <div className="dialog-title">
              <h3>Edit attendee profile</h3>
              <button type="button" disabled={saving} onClick={() => setEditTarget(null)}>×</button>
            </div>
            <div className="form-grid">
              {attendeeFields.map(([key, label]) => (
                <label key={key}>{label}
                  <input
                    type={key === 'email' ? 'email' : 'text'}
                    required={['name', 'email'].includes(key)}
                    value={editForm[key] || ''}
                    onChange={event => setEditForm(current => ({ ...current, [key]: event.target.value }))}
                  />
                </label>
              ))}
              <label className="full">Bio
                <textarea value={editForm.bio || ''} onChange={event => setEditForm(current => ({ ...current, bio: event.target.value }))} />
              </label>
              <label className="full">Profile image
                <input type="file" accept="image/*" onChange={event => setProfilePicture(event.target.files?.[0] || null)} />
                {profilePicture && <small>{profilePicture.name}</small>}
              </label>
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={saving} onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
            </div>
          </form>
        </div>
      )}

      {suspendTarget && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => !saving && event.target === event.currentTarget && setSuspendTarget(null)}>
          <form className="form-dialog compact" onSubmit={suspendAttendee}>
            <div className="dialog-title"><h3>Suspend attendee</h3></div>
            <p className="attendee-dialog-copy">Access will be restricted until the account is reactivated.</p>
            <label className="attendee-suspension-label">Reason
              <textarea required maxLength={500} value={suspensionReason} onChange={event => setSuspensionReason(event.target.value)} />
            </label>
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={saving} onClick={() => setSuspendTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-dark" disabled={saving || !suspensionReason.trim()}>{saving ? 'Suspending…' : 'Suspend account'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'delete' ? 'Delete attendee account?' : 'Reactivate attendee account?'}
        message={confirmAction?.type === 'delete'
          ? `Permanently delete ${confirmAction?.item?.name || 'this attendee'}? This action cannot be undone.`
          : `Restore access for ${confirmAction?.item?.name || 'this attendee'}?`}
        confirmLabel={confirmAction?.type === 'delete' ? 'Delete account' : 'Reactivate'}
        confirmDisabled={Boolean(workingId)}
        onCancel={() => !workingId && setConfirmAction(null)}
        onConfirm={runConfirmedAction}
      />
    </section>
  );
}
