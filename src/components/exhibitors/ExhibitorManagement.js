import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FiCheck, FiEye, FiPlus, FiRefreshCw, FiSearch, FiTrash2, FiUser, FiX
} from 'react-icons/fi';
import { exhibitorApi } from '../../api/exhibitorApi';
import ConfirmDialog from '../common/ConfirmDialog';
import WalletBalanceControl from '../organizer/WalletBalanceControl';
import './exhibitorManagement.css';

const views = [
  ['applications', 'All applications'],
  ['pending', 'Pending requests'],
  ['approved', 'Approved requests'],
  ['rejected', 'Rejected requests'],
  ['active', 'All exhibitors'],
  ['suspended', 'Suspended accounts'],
  ['reactivated', 'Reactivated accounts']
];

const loaders = {
  applications: () => exhibitorApi.getApplications(),
  pending: () => exhibitorApi.getPendingRequests(),
  approved: () => exhibitorApi.getApprovedRequests(),
  rejected: () => exhibitorApi.getRejectedRequests(),
  active: () => exhibitorApi.getRegistered(),
  suspended: () => exhibitorApi.getSuspended(),
  reactivated: () => exhibitorApi.getReactivated()
};

const formatDate = value => {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString();
};

const getUserId = item => item.userId || item.id;

export default function ExhibitorManagement({ notify }) {
  const [view, setView] = useState('applications');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspensionReason, setSuspensionReason] = useState('');
  const [attendeeDialogOpen, setAttendeeDialogOpen] = useState(false);
  const [attendees, setAttendees] = useState([]);
  const [attendeesLoading, setAttendeesLoading] = useState(false);
  const [attendeesError, setAttendeesError] = useState('');
  const [attendeeId, setAttendeeId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const requestId = useRef(0);
  const isAccountView = ['active', 'suspended', 'reactivated'].includes(view);

  const load = useCallback(async (selectedView = view) => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const response = await loaders[selectedView]();
      if (!Array.isArray(response?.data)) {
        throw new Error('The exhibitor response did not contain an exhibitor list.');
      }
      if (currentRequest === requestId.current) setItems(response.data);
    } catch (loadError) {
      if (currentRequest === requestId.current) {
        setItems([]);
        setError(loadError?.message || 'Exhibitor information could not be loaded.');
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [view]);

  useEffect(() => {
    load(view);
  }, [load, view]);

  const filtered = useMemo(() => items.filter(item => (
    `${item.company || ''} ${item.category || ''} ${item.contact || ''} ${item.email || ''} ${item.userId || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )), [items, query]);

  const reviewApplication = async (item, status) => {
    setWorkingId(item.id);
    try {
      if (status === 'Approved') await exhibitorApi.approveApplication(item.id);
      else await exhibitorApi.rejectApplication(item.id);
      notify(`Application ${status.toLowerCase()}.`);
      await load();
    } catch (reviewError) {
      notify(reviewError?.message || `Application could not be ${status.toLowerCase()}.`);
    } finally {
      setWorkingId('');
    }
  };

  const viewDetails = async item => {
    if (!isAccountView || !getUserId(item)) {
      setSelected(item);
      return;
    }

    setSelected(item);
    setDetailsLoading(true);
    try {
      const response = await exhibitorApi.getRegisteredById(getUserId(item));
      setSelected(current => current?.id === item.id ? { ...current, ...response.data } : current);
    } catch (detailsError) {
      notify(detailsError?.message || 'Exhibitor details could not be loaded.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || saving) return;
    const { type, item } = confirmAction;
    const userId = getUserId(item);
    setSaving(true);
    try {
      if (type === 'delete') await exhibitorApi.deleteExhibitor(userId);
      if (type === 'convert') await exhibitorApi.exhibitorToAttendee(userId);
      if (type === 'reactivate') await exhibitorApi.reactivate(userId);
      setConfirmAction(null);
      notify(type === 'delete'
        ? 'Exhibitor account permanently deleted.'
        : type === 'convert'
          ? 'Exhibitor account converted to attendee.'
          : 'Exhibitor account reactivated.');
      await load();
    } catch (actionError) {
      setConfirmAction(null);
      notify(actionError?.message || 'The exhibitor account could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  const submitSuspension = async event => {
    event.preventDefault();
    if (!suspendTarget || saving) return;
    setSaving(true);
    try {
      await exhibitorApi.suspend(getUserId(suspendTarget), suspensionReason);
      setSuspendTarget(null);
      setSuspensionReason('');
      notify('Exhibitor account suspended.');
      await load();
    } catch (suspendError) {
      notify(suspendError?.message || 'Exhibitor account could not be suspended.');
    } finally {
      setSaving(false);
    }
  };

  const openAttendeeDialog = async () => {
    setAttendeeDialogOpen(true);
    setAttendeesLoading(true);
    setAttendeesError('');
    setAttendeeId('');
    setCompanyName('');
    try {
      const response = await exhibitorApi.getAttendeesForPromotion();
      if (!Array.isArray(response?.data)) {
        throw new Error('The attendees response did not contain an attendee list.');
      }
      setAttendees(response.data);
    } catch (attendeeError) {
      setAttendeesError(attendeeError?.message || 'Attendees could not be loaded.');
    } finally {
      setAttendeesLoading(false);
    }
  };

  const submitPromotion = async event => {
    event.preventDefault();
    if (!attendeeId || !companyName.trim() || saving) return;
    setSaving(true);
    try {
      await exhibitorApi.attendeeToExhibitor(attendeeId, { companyName });
      setAttendeeDialogOpen(false);
      notify('Attendee converted to exhibitor.');
      setView('active');
    } catch (promotionError) {
      notify(promotionError?.message || 'Attendee could not be converted to an exhibitor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">Partner directory</span>
          <h1>Exhibitor management</h1>
          <p>Review applications and manage exhibitor accounts.</p>
        </div>
        <button type="button" className="btn btn-dark" onClick={openAttendeeDialog}>
          <FiPlus /> Add attendee as exhibitor
        </button>
      </div>

      <div className="table-panel panel">
        <div className="table-toolbar exhibitor-management-toolbar">
          <div className="table-search">
            <FiSearch />
            <input
              aria-label="Search exhibitors"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Search company, contact or email"
            />
          </div>
          <label className="exhibitor-view-filter">
            <span className="visually-hidden">Filter exhibitor management view</span>
            <select
              aria-label="Filter exhibitor management view"
              value={view}
              onChange={event => setView(event.target.value)}
            >
              {views.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-light"
            disabled={loading}
            onClick={() => load(view)}
          >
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
          <p className="empty-table" role="status">Loading exhibitors…</p>
        ) : (
          <div className="exhibitor-cards">
            {filtered.map(item => {
              const isPending = item.status === 'Pending' && ['applications', 'pending'].includes(view);
              const isSuspended = item.status === 'Suspended' || item.isSuspended;
              const isAccount = isAccountView;
              const company = item.company || 'Unnamed company';
              return (
                <article key={`${item.id}:${item.userId || ''}`}>
                  <div className="company-logo">{company.slice(0, 2).toUpperCase()}</div>
                  <div className="company-copy">
                    <h3>{company}</h3>
                    <p>{item.category || 'General'} · {item.contact || item.name || item.userId || 'Applicant'}</p>
                    <small>{item.email || item.userId || 'Contact details not provided'}</small>
                  </div>
                  <span className={`status ${String(item.status || 'pending').toLowerCase().replace(/\s+/g, '-')}`}>
                    {item.status || 'Pending'}
                  </span>
                  <div className="row-actions exhibitor-management-actions">
                    {isPending && (
                      <>
                        <button
                          type="button"
                          className="approve"
                          aria-label={`Approve ${company}`}
                          title="Approve"
                          disabled={workingId === item.id}
                          onClick={() => reviewApplication(item, 'Approved')}
                        >
                          <FiCheck />
                        </button>
                        <button
                          type="button"
                          aria-label={`Reject ${company}`}
                          title="Reject"
                          disabled={workingId === item.id}
                          onClick={() => reviewApplication(item, 'Rejected')}
                        >
                          <FiX />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={`View details for ${company}`}
                      title="View details"
                      onClick={() => viewDetails(item)}
                    >
                      <FiEye />
                    </button>
                    {isAccount && isSuspended && (
                      <button
                        type="button"
                        aria-label={`Reactivate ${company}`}
                        title="Reactivate account"
                        onClick={() => setConfirmAction({ type: 'reactivate', item })}
                      >
                        <FiRefreshCw />
                      </button>
                    )}
                    {isAccount && !isSuspended && (
                      <>
                        <button
                          type="button"
                          aria-label={`Suspend ${company}`}
                          title="Suspend account"
                          onClick={() => {
                            setSuspendTarget(item);
                            setSuspensionReason('');
                          }}
                        >
                          <FiX />
                        </button>
                        <button
                          type="button"
                          aria-label={`Convert ${company} to attendee`}
                          title="Convert to attendee"
                          onClick={() => setConfirmAction({ type: 'convert', item })}
                        >
                          <FiUser />
                        </button>
                      </>
                    )}
                    {isAccount && (
                      <button
                        type="button"
                        aria-label={`Delete ${company}`}
                        title="Permanently delete"
                        onClick={() => setConfirmAction({ type: 'delete', item })}
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
            {filtered.length === 0 && (
              <div className="empty-table">
                <h2>No exhibitors found</h2>
                <p>{query ? 'Try a different search.' : 'There are no records in this view yet.'}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {selected && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={event => event.target === event.currentTarget && setSelected(null)}
        >
          <section
            className="form-dialog compact"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exhibitor-details-title"
            onMouseDown={event => event.stopPropagation()}
          >
            <div className="dialog-title">
              <h3 id="exhibitor-details-title">{selected.company || 'Exhibitor details'}</h3>
              <button type="button" aria-label="Close exhibitor details" onClick={() => setSelected(null)}>×</button>
            </div>
            {detailsLoading && <p role="status">Loading exhibitor details…</p>}
            <dl className="registration-facts">
              <div><dt>Contact</dt><dd>{selected.contact || selected.name || 'Not recorded'}</dd></div>
              <div><dt>Email</dt><dd>{selected.email || 'Not recorded'}</dd></div>
              <div><dt>Company</dt><dd>{selected.company || 'Not recorded'}</dd></div>
              <div><dt>Category</dt><dd>{selected.category || 'General'}</dd></div>
              <div><dt>Products</dt><dd>{selected.products || 'Not listed'}</dd></div>
              <div><dt>Business category</dt><dd>{selected.businessCategory || 'Not recorded'}</dd></div>
              <div><dt>Business description</dt><dd>{selected.businessDescription || 'Not recorded'}</dd></div>
              <div><dt>Business address</dt><dd>{selected.businessAddress || 'Not recorded'}</dd></div>
              <div><dt>Phone number</dt><dd>{selected.phoneNumber || 'Not recorded'}</dd></div>
              <div><dt>Company website</dt><dd>{selected.website || 'Not recorded'}</dd></div>
              <div><dt>Products/services</dt><dd>{selected.productsServices || 'Not recorded'}</dd></div>
              <div><dt>Preferred booth type</dt><dd>{selected.preferredBoothType || 'Not recorded'}</dd></div>
              <div><dt>Exhibitor reason</dt><dd>{selected.exhibitorReason || 'Not recorded'}</dd></div>
              {(selected.companyLogoUrl || selected.logoUrl) && <div><dt>Company logo</dt><dd><img className="exhibitor-detail-image" src={selected.companyLogoUrl || selected.logoUrl} alt="Company logo" /></dd></div>}
              {Array.isArray(selected.productImageUrls) && selected.productImageUrls.length > 0 && <div><dt>Product images</dt><dd className="exhibitor-detail-images">{selected.productImageUrls.map((url, index) => <img key={url} src={url} alt={`Product ${index + 1}`} />)}</dd></div>}
              <div><dt>Status</dt><dd>{selected.status || 'Unknown'}</dd></div>
              <div><dt>User ID</dt><dd>{selected.userId || selected.id || 'Not recorded'}</dd></div>
              <div><dt>Applied</dt><dd>{formatDate(selected.createdAt)}</dd></div>
              {selected.suspensionReason && (
                <div><dt>Suspension reason</dt><dd>{selected.suspensionReason}</dd></div>
              )}
            </dl>
            <WalletBalanceControl
              userId={selected.userId || selected.id}
              walletBalance={selected.walletBalance}
              notify={notify}
              onUpdated={walletBalance => {
                const selectedUserId = selected.userId || selected.id;
                setSelected(current => current?.id === selected.id ? { ...current, walletBalance } : current);
                setItems(current => current.map(item => getUserId(item) === selectedUserId
                  ? { ...item, walletBalance }
                  : item));
              }}
            />
            <div className="dialog-actions">
              <button type="button" className="btn btn-dark" onClick={() => setSelected(null)}>Close</button>
            </div>
          </section>
        </div>
      )}

      {suspendTarget && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={event => event.target === event.currentTarget && !saving && setSuspendTarget(null)}
        >
          <form
            className="form-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="suspend-exhibitor-title"
            onMouseDown={event => event.stopPropagation()}
            onSubmit={submitSuspension}
          >
            <div className="dialog-title">
              <h3 id="suspend-exhibitor-title">Suspend {suspendTarget.company}</h3>
              <button type="button" aria-label="Close dialog" disabled={saving} onClick={() => setSuspendTarget(null)}>×</button>
            </div>
            <p className="exhibitor-dialog-copy">Provide a reason for temporarily restricting this exhibitor account.</p>
            <div className="form-grid">
              <label className="full">
                Suspension reason
                <textarea
                  required
                  maxLength="500"
                  rows="4"
                  value={suspensionReason}
                  onChange={event => setSuspensionReason(event.target.value)}
                />
              </label>
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={saving} onClick={() => setSuspendTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-danger" disabled={saving}>
                {saving ? 'Suspending…' : 'Suspend account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {attendeeDialogOpen && (
        <div
          className="dialog-backdrop"
          role="presentation"
          onMouseDown={event => event.target === event.currentTarget && !saving && setAttendeeDialogOpen(false)}
        >
          <form
            className="form-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="promote-attendee-title"
            onMouseDown={event => event.stopPropagation()}
            onSubmit={submitPromotion}
          >
            <div className="dialog-title">
              <h3 id="promote-attendee-title">Add attendee as exhibitor</h3>
              <button type="button" aria-label="Close dialog" disabled={saving} onClick={() => setAttendeeDialogOpen(false)}>×</button>
            </div>
            {attendeesError && <p className="events-status events-error" role="alert">{attendeesError}</p>}
            <div className="form-grid">
              <label className="full">
                Attendee
                <select
                  required
                  value={attendeeId}
                  disabled={attendeesLoading || attendees.length === 0}
                  onChange={event => setAttendeeId(event.target.value)}
                >
                  <option value="" disabled>Select an attendee</option>
                  {attendees.map(attendee => (
                    <option value={attendee.id} key={attendee.id}>
                      {attendee.name}{attendee.email ? ` · ${attendee.email}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="full">
                Company name
                <input
                  required
                  maxLength="120"
                  value={companyName}
                  onChange={event => setCompanyName(event.target.value)}
                  placeholder="Enter the exhibitor company name"
                />
              </label>
            </div>
            {attendeesLoading && <p role="status">Loading attendees…</p>}
            {!attendeesLoading && attendees.length === 0 && !attendeesError && (
              <p className="exhibitor-dialog-copy">No active attendees are available to convert.</p>
            )}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={saving} onClick={() => setAttendeeDialogOpen(false)}>Cancel</button>
              <button
                type="submit"
                className="btn btn-dark"
                disabled={saving || attendeesLoading || attendees.length === 0}
              >
                {saving ? 'Adding…' : 'Add exhibitor'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.type === 'delete'
          ? 'Delete exhibitor account'
          : confirmAction?.type === 'convert'
            ? 'Convert exhibitor to attendee'
            : 'Reactivate exhibitor account'}
        message={confirmAction?.type === 'delete'
          ? `Permanently delete ${confirmAction?.item.company || 'this exhibitor'} and their application history?`
          : confirmAction?.type === 'convert'
            ? `Change ${confirmAction?.item.company || 'this exhibitor'} back to an attendee? Their company name will be removed.`
            : `Restore access for ${confirmAction?.item.company || 'this exhibitor'}?`}
        cancelLabel="Cancel"
        confirmLabel={saving
          ? 'Please wait…'
          : confirmAction?.type === 'delete'
            ? 'Delete permanently'
            : confirmAction?.type === 'convert'
              ? 'Convert to attendee'
              : 'Reactivate'}
        confirmDisabled={saving}
        onCancel={() => { if (!saving) setConfirmAction(null); }}
        onConfirm={runConfirmedAction}
      />
    </>
  );
}
