import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiCalendar, FiDownload, FiMapPin, FiRefreshCw } from 'react-icons/fi';
import { exhibitorApi } from '../../api/exhibitorApi';
import ConfirmDialog from '../common/ConfirmDialog';
import { getEventImageUrl } from '../../utils/eventAssets';
import { formatMoney, getTicketTypes } from '../../utils/eventTickets';
import './exhibitorExpoApplications.css';

const tabs = [
  { id: 'published', label: 'Published expos', load: 'getPublishedExpos' },
  { id: 'all', label: 'All expos', load: 'getExpos' },
  { id: 'applications', label: 'My applications', load: 'getMyExpoApplications' },
  { id: 'approved', label: 'Approved', load: 'getMyApprovedApplications' },
  { id: 'rejected', label: 'Rejected', load: 'getMyRejectedApplications' },
  { id: 'withdrawn', label: 'Withdrawn', load: 'getMyWithdrawnApplications' },
  { id: 'passes', label: 'My passes', load: 'getYourPasses' }
];

const applicationTabs = ['applications', 'approved', 'rejected', 'withdrawn'];

const formatDate = value => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export default function ExhibitorExpoApplications({ notify }) {
  const [activeTab, setActiveTab] = useState('published');
  const [items, setItems] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [error, setError] = useState('');
  const [applicationsError, setApplicationsError] = useState('');
  const [reload, setReload] = useState(0);
  const [applicationReload, setApplicationReload] = useState(0);
  const [selectedExpo, setSelectedExpo] = useState(null);
  const [expoDetails, setExpoDetails] = useState(null);
  const [availableBooths, setAvailableBooths] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [boothsError, setBoothsError] = useState('');
  const [applicationTarget, setApplicationTarget] = useState(null);
  const [applicationMessage, setApplicationMessage] = useState('');
  const [applicationBooths, setApplicationBooths] = useState([]);
  const [applicationBoothsLoading, setApplicationBoothsLoading] = useState(false);
  const [applicationBoothsError, setApplicationBoothsError] = useState('');
  const [applicationBoothAttempt, setApplicationBoothAttempt] = useState(0);
  const [selectedBoothId, setSelectedBoothId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [withdrawalTarget, setWithdrawalTarget] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [applicationDetails, setApplicationDetails] = useState(null);
  const [applicationDocuments, setApplicationDocuments] = useState([]);
  const [applicationDetailsLoading, setApplicationDetailsLoading] = useState(false);
  const [applicationDetailsError, setApplicationDetailsError] = useState('');
  const [documentsError, setDocumentsError] = useState('');
  const [applicationActionError, setApplicationActionError] = useState('');
  const [uploadingApplicationId, setUploadingApplicationId] = useState('');
  const [withdrawingApplicationId, setWithdrawingApplicationId] = useState('');
  const [downloadFormat, setDownloadFormat] = useState('pdf');
  const [downloadingApplicationId, setDownloadingApplicationId] = useState('');
  const uploadRefs = useRef({});

  const applicationByExpo = useMemo(() => new Map(
    applications.filter(application => application.expoId).map(application => [application.expoId, application])
  ), [applications]);

  useEffect(() => {
    let active = true;
    const selectedTab = tabs.find(tab => tab.id === activeTab);
    setLoading(true);
    setError('');

    const request = exhibitorApi[selectedTab.load]();
    request.then(({ data }) => {
      if (!active) return;
      setItems(data);
      setError('');
    }).catch(requestError => {
      if (!active) return;
      setItems([]);
      setError(requestError?.message || 'Expo information could not be loaded.');
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [activeTab, reload, applicationReload]);

  const loadApplications = useCallback(() => {
    let active = true;
    setApplicationsLoading(true);
    setApplicationsError('');
    exhibitorApi.getMyExpoApplications().then(({ data }) => {
      if (!active) return;
      setApplications(data);
    }).catch(requestError => {
      if (!active) return;
      setApplicationsError(requestError?.message || 'Your expo applications could not be loaded.');
      setApplications([]);
    }).finally(() => {
      if (active) setApplicationsLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(loadApplications, [loadApplications, applicationReload]);

  useEffect(() => {
    if (!applicationTarget) return undefined;

    let active = true;
    setApplicationBooths([]);
    setApplicationBoothsError('');
    setSelectedBoothId('');
    setApplicationBoothsLoading(true);

    exhibitorApi.getAvailableBooths(applicationTarget.id)
      .then(({ data }) => {
        if (active) setApplicationBooths(data);
      })
      .catch(requestError => {
        if (active) {
          setApplicationBoothsError(requestError?.message || 'Available booths could not be loaded.');
        }
      })
      .finally(() => {
        if (active) setApplicationBoothsLoading(false);
      });

    return () => { active = false; };
  }, [applicationTarget, applicationBoothAttempt]);

  const openApplicationDetails = async application => {
    setSelectedApplication(application);
    setApplicationDetails(null);
    setApplicationDocuments([]);
    setApplicationDetailsError('');
    setDocumentsError('');
    setApplicationDetailsLoading(true);
    try {
      const response = await exhibitorApi.getApplicationDetails(application.id);
      setApplicationDetails(response.data);
    } catch (requestError) {
      setApplicationDetailsError(requestError?.message || 'Application details could not be loaded.');
    }
    try {
      const response = await exhibitorApi.getApplicationDocuments(application.id);
      setApplicationDocuments(response.data);
    } catch (requestError) {
      setDocumentsError(requestError?.message || 'Application documents could not be loaded.');
    } finally {
      setApplicationDetailsLoading(false);
    }
  };

  const withdrawApplication = async application => {
    if (withdrawingApplicationId) return;
    setWithdrawingApplicationId(application.id);
    setApplicationActionError('');
    try {
      await exhibitorApi.withdrawApplication(application.id);
      notify('Expo application withdrawn.');
      setApplicationReload(value => value + 1);
    } catch (requestError) {
      setApplicationActionError(requestError?.message || 'The expo application could not be withdrawn.');
    } finally {
      setWithdrawingApplicationId('');
    }
  };

  const uploadDocument = async (application, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadingApplicationId(application.id);
    setApplicationActionError('');
    try {
      await exhibitorApi.uploadApplicationDocument(application.id, file);
      notify('Application document uploaded.');
      setApplicationReload(value => value + 1);
      if (selectedApplication?.id === application.id) {
        const response = await exhibitorApi.getApplicationDocuments(application.id);
        setApplicationDocuments(response.data);
      }
    } catch (requestError) {
      setApplicationActionError(requestError?.message || 'The application document could not be uploaded.');
    } finally {
      setUploadingApplicationId('');
    }
  };

  const downloadPass = async pass => {
    if (downloadingApplicationId) return;
    setDownloadingApplicationId(pass.applicationId);
    setApplicationActionError('');
    try {
      const response = await exhibitorApi.downloadPass(pass.applicationId, downloadFormat);
      const downloadUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      const extension = downloadFormat === 'qr' ? 'png' : downloadFormat;
      link.href = downloadUrl;
      link.download = `${String(pass.expoTitle || 'expo').replace(/[^a-z0-9-_]+/gi, '-')}-pass.${extension}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1000);
      notify('Pass download started.');
    } catch (requestError) {
      setApplicationActionError(requestError?.message || 'The exhibitor pass could not be downloaded.');
    } finally {
      setDownloadingApplicationId('');
    }
  };

  const openDetails = async expo => {
    setSelectedExpo(expo);
    setExpoDetails(null);
    setAvailableBooths([]);
    setDetailsError('');
    setBoothsError('');
    setDetailsLoading(true);
    try {
      const response = await exhibitorApi.getExpoDetails(expo.id);
      setExpoDetails(response.data);
    } catch (requestError) {
      setDetailsError(requestError?.message || 'Expo details could not be loaded.');
    }
    if (String(expo.status).toLowerCase() !== 'published') {
      setAvailableBooths([]);
      setBoothsError('');
      setDetailsLoading(false);
      return;
    }
    try {
      const response = await exhibitorApi.getAvailableBooths(expo.id);
      setAvailableBooths(response.data);
    } catch (requestError) {
      setBoothsError(requestError?.message || 'Available booths could not be loaded.');
    } finally {
      setDetailsLoading(false);
    }
  };

  const submitApplication = async event => {
    event.preventDefault();
    if (!applicationTarget || !selectedBoothId || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await exhibitorApi.applyForExpo({
        expoId: applicationTarget.id,
        boothId: selectedBoothId,
        message: applicationMessage
      });
      notify('Expo application submitted.');
      setApplicationTarget(null);
      setApplicationMessage('');
      setSelectedBoothId('');
      setApplicationReload(value => value + 1);
    } catch (requestError) {
      setSubmitError(requestError?.message || 'Your expo application could not be submitted.');
    } finally {
      setSubmitting(false);
    }
  };

  const isApplicationTab = applicationTabs.includes(activeTab);
  const isPassTab = activeTab === 'passes';
  const title = isApplicationTab
    ? tabs.find(tab => tab.id === activeTab)?.label === 'My applications'
      ? 'My expo applications'
      : `${tabs.find(tab => tab.id === activeTab)?.label} applications`
    : isPassTab ? 'My exhibitor passes' : 'Explore expos';
  const activeTabLabel = tabs.find(tab => tab.id === activeTab)?.label;
  const applicationBoothOptions = applicationBooths.filter(booth => booth.id);

  const openApplication = expo => {
    setApplicationTarget(expo);
    setApplicationMessage('');
    setSelectedBoothId('');
    setSubmitError('');
  };

  return (
    <section className="exhibitor-expo-page">
      <header className="section-heading split">
        <div>
          <span className="eyebrow">Exhibitor workspace</span>
          <h2>{title}</h2>
        </div>
        <button
          type="button"
          className="btn btn-outline-dark"
          onClick={() => {
            setReload(value => value + 1);
            setApplicationReload(value => value + 1);
          }}
          disabled={loading || applicationsLoading}
        >
          <FiRefreshCw /> Refresh
        </button>
      </header>

      <nav className="exhibitor-expo-tabs" aria-label="Expo views">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? 'active' : ''}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {applicationsError && (
        <p className="events-status events-error" role="alert">
          {applicationsError}
          <button type="button" className="btn btn-outline-dark" onClick={() => setApplicationReload(value => value + 1)}>
            Retry
          </button>
        </p>
      )}
      {error && (
        <p className="events-status events-error" role="alert">
          {error}
          <button type="button" className="btn btn-outline-dark" onClick={() => setReload(value => value + 1)}>
            Retry
          </button>
        </p>
      )}

      {applicationActionError && <p className="events-status events-error" role="alert">{applicationActionError}</p>}

      {isPassTab && (
        <label className="exhibitor-pass-format">Pass format
          <select aria-label="Pass format" value={downloadFormat} onChange={event => setDownloadFormat(event.target.value)}>
            <option value="pdf">PDF</option>
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
            <option value="qr">QR code</option>
            <option value="docx">DOCX</option>
          </select>
        </label>
      )}

      {loading || (activeTab === 'applications' && applicationsLoading)
        ? <p className="exhibitor-expo-status" role="status">Loading {activeTabLabel?.toLowerCase()}…</p>
        : items.length === 0 && !error
          ? <section className="empty-state panel">
            <h3>{isPassTab ? 'No passes available' : isApplicationTab ? 'No applications found' : 'No expos found'}</h3>
            <p>{isPassTab
              ? 'Approved expo passes will appear here.'
              : isApplicationTab
                ? 'Applications matching this status will appear here.'
                : 'There are no expos in this view right now.'}</p>
          </section>
          : <div className="exhibitor-expo-grid">
            {isApplicationTab && items.map(application => {
              const status = String(application.status || 'Pending').toLowerCase();
              return <article className="exhibitor-expo-card panel" key={application.id}>
                <div>
                  <span className={`exhibitor-expo-status-tag ${status}`}>{application.status}</span>
                  <h3>{application.title}</h3>
                </div>
                {application.message && <p className="exhibitor-expo-theme">{application.message}</p>}
                <div className="exhibitor-expo-meta">
                  {application.submittedAt && <span><FiCalendar /> Submitted {formatDate(application.submittedAt)}</span>}
                  {application.boothNumber && <span>Booth {application.boothNumber}</span>}
                  {Number(application.documents) > 0 && <span>{application.documents} document{Number(application.documents) === 1 ? '' : 's'}</span>}
                </div>
                <div className="exhibitor-expo-actions">
                  <button type="button" className="btn btn-outline-dark" onClick={() => openApplicationDetails(application)}>
                    Application details & documents
                  </button>
                  {status === 'pending' && <>
                    <input
                      ref={node => { uploadRefs.current[application.id] = node; }}
                      className="exhibitor-document-input"
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      aria-label={`Upload document for ${application.title}`}
                      onChange={event => uploadDocument(application, event)}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-dark"
                      disabled={uploadingApplicationId === application.id}
                      onClick={() => uploadRefs.current[application.id]?.click()}
                    >
                      {uploadingApplicationId === application.id ? 'Uploading…' : 'Upload document'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-light"
                      disabled={Boolean(withdrawingApplicationId)}
                      onClick={() => setWithdrawalTarget(application)}
                    >
                      {withdrawingApplicationId === application.id ? 'Withdrawing…' : 'Withdraw'}
                    </button>
                  </>}
                </div>
              </article>;
            })}
            {isPassTab && items.map(pass => <article className="exhibitor-expo-card panel" key={pass.applicationId}>
              <div>
                <span className="exhibitor-expo-status-tag approved">Approved</span>
                <h3>{pass.expoTitle}</h3>
              </div>
              <div className="exhibitor-expo-meta">
                {pass.companyName && <span>{pass.companyName}</span>}
                {pass.boothNumber && <span>Booth {pass.boothNumber}</span>}
                {(pass.startDate || pass.endDate) && <span><FiCalendar /> {formatDate(pass.startDate)}{pass.endDate ? ` – ${formatDate(pass.endDate)}` : ''}</span>}
                {pass.location && <span><FiMapPin /> {pass.location}</span>}
              </div>
              <div className="exhibitor-expo-actions">
                <button
                  type="button"
                  className="btn btn-dark"
                  disabled={downloadingApplicationId === pass.applicationId}
                  onClick={() => downloadPass(pass)}
                >
                  <FiDownload /> {downloadingApplicationId === pass.applicationId ? 'Preparing…' : `Download ${downloadFormat.toUpperCase()}`}
                </button>
              </div>
            </article>)}
            {!isApplicationTab && !isPassTab && items.map(expo => {
              const application = applicationByExpo.get(expo.id);
              const isPublished = String(expo.status).toLowerCase() === 'published';
              const imageUrl = getEventImageUrl(expo);
              return <article className="exhibitor-expo-card panel" key={expo.id}>
                {imageUrl && <img className="exhibitor-expo-banner" src={imageUrl} alt={`${expo.title} banner`} />}
                <div className="exhibitor-expo-card-heading">
                  <div>
                    <span className={`exhibitor-expo-status-tag ${String(expo.status).toLowerCase()}`}>
                      {expo.status}
                    </span>
                    <h3>{expo.title}</h3>
                  </div>
                </div>
                {expo.theme && <p className="exhibitor-expo-theme">{expo.theme}</p>}
                {expo.description && <p className="exhibitor-expo-description">{expo.description}</p>}
                <div className="exhibitor-expo-meta">
                  {(expo.startDate || expo.endDate) && <span><FiCalendar /> {formatDate(expo.startDate)}{expo.endDate ? ` – ${formatDate(expo.endDate)}` : ''}</span>}
                  {expo.location && <span><FiMapPin /> {expo.location}</span>}
                </div>
                {application && <p className="exhibitor-application-status">
                  Application: <strong>{application.status}</strong>
                </p>}
                <div className="exhibitor-expo-actions">
                  <button type="button" className="btn btn-outline-dark" onClick={() => openDetails(expo)}>
                    Expo details & booths
                  </button>
                  {isPublished && (
                    <button
                      type="button"
                      className="btn btn-dark"
                      disabled={Boolean(application) || applicationsLoading || Boolean(applicationsError)}
                      onClick={() => openApplication(expo)}
                    >
                      {application ? 'Application submitted' : 'Apply to exhibit'}
                    </button>
                  )}
                </div>
              </article>;
            })}
          </div>}

      {selectedExpo && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setSelectedExpo(null);
        }}>
          <section className="form-dialog exhibitor-expo-dialog" role="dialog" aria-modal="true" aria-labelledby="exhibitor-expo-details-title">
            <div className="dialog-title">
              <h3 id="exhibitor-expo-details-title">{expoDetails?.title || selectedExpo.title}</h3>
              <button type="button" aria-label="Close expo details" onClick={() => setSelectedExpo(null)}>×</button>
            </div>
            {detailsLoading && <p role="status">Loading expo details and available booths…</p>}
            {detailsError && <p className="events-status events-error" role="alert">{detailsError}</p>}
            {expoDetails && <>
              {getEventImageUrl(expoDetails) && (
                <img className="exhibitor-expo-detail-banner" src={getEventImageUrl(expoDetails)} alt={`${expoDetails.title} banner`} />
              )}
              {expoDetails.description && <p>{expoDetails.description}</p>}
              <div className="exhibitor-expo-meta">
                {expoDetails.theme && <span>{expoDetails.theme}</span>}
                {expoDetails.location && <span><FiMapPin /> {expoDetails.location}</span>}
                {expoDetails.startDate && <span><FiCalendar /> {formatDate(expoDetails.startDate)}{expoDetails.endDate ? ` – ${formatDate(expoDetails.endDate)}` : ''}</span>}
              </div>
              {Array.isArray(expoDetails.ticketTypes) && expoDetails.ticketTypes.length > 0 && (
                <div className="exhibitor-expo-ticket-summary">
                  {getTicketTypes(expoDetails).map(ticket => (
                    <span key={ticket.id}>{ticket.name}: {formatMoney(ticket.price, 'PKR')}</span>
                  ))}
                </div>
              )}
            </>}
            {String(selectedExpo.status).toLowerCase() === 'published' ? <>
              <h4>Available booths</h4>
              {boothsError && <p className="events-status events-error" role="alert">{boothsError}</p>}
              {!detailsLoading && !boothsError && availableBooths.length === 0
                ? <p>No available booths are listed for this expo.</p>
                : <div className="exhibitor-booth-list">
                  {availableBooths.map((booth, index) => <article key={booth.id || `${booth.number}-${index}`}>
                    <strong>{booth.number || `Booth ${index + 1}`}</strong>
                    {booth.size && <span>{booth.size}</span>}
                    {booth.price != null && <span>{Number(booth.price).toLocaleString()} {booth.currency || 'PKR'}</span>}
                  </article>)}
                </div>}
            </> : <p>Applications are closed for this expo.</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" onClick={() => setSelectedExpo(null)}>Close</button>
              {String(selectedExpo.status).toLowerCase() === 'published' && (
                <button
                  type="button"
                  className="btn btn-dark"
                  disabled={Boolean(applicationByExpo.get(selectedExpo.id)) || applicationsLoading || Boolean(applicationsError)}
                  onClick={() => openApplication(selectedExpo)}
                >
                  {applicationByExpo.has(selectedExpo.id) ? 'Application submitted' : 'Apply to exhibit'}
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {selectedApplication && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setSelectedApplication(null);
        }}>
          <section className="form-dialog exhibitor-expo-dialog" role="dialog" aria-modal="true" aria-labelledby="exhibitor-application-details-title">
            <div className="dialog-title">
              <h3 id="exhibitor-application-details-title">
                {applicationDetails?.expo?.title || applicationDetails?.application?.title || selectedApplication.title}
              </h3>
              <button type="button" aria-label="Close application details" onClick={() => setSelectedApplication(null)}>×</button>
            </div>
            {applicationDetailsLoading && <p role="status">Loading application details and documents…</p>}
            {applicationDetailsError && <p className="events-status events-error" role="alert">{applicationDetailsError}</p>}
            {applicationDetails?.application && <>
              <div className="exhibitor-application-detail-grid">
                <p>Status <strong>{applicationDetails.application.status}</strong></p>
                {applicationDetails.application.companyName && <p>Company <strong>{applicationDetails.application.companyName}</strong></p>}
                {applicationDetails.application.boothNumber && <p>Booth <strong>{applicationDetails.application.boothNumber}</strong></p>}
                {applicationDetails.application.message && <p>Message <strong>{applicationDetails.application.message}</strong></p>}
                {applicationDetails.application.createdAt && <p>Submitted <strong>{formatDate(applicationDetails.application.createdAt)}</strong></p>}
                {applicationDetails.application.reviewedAt && <p>Reviewed <strong>{formatDate(applicationDetails.application.reviewedAt)}</strong></p>}
              </div>
              {applicationDetails.expo?.description && <p>{applicationDetails.expo.description}</p>}
            </>}
            <h4>Submitted documents</h4>
            {documentsError && <p className="events-status events-error" role="alert">{documentsError}</p>}
            {!applicationDetailsLoading && !documentsError && applicationDocuments.length === 0
              ? <p>No documents have been uploaded for this application.</p>
              : <ul className="exhibitor-application-documents">
                {applicationDocuments.map((file, index) => <li key={file.id || `${file.originalName}-${index}`}>
                  {file.url
                    ? <a href={file.url} target="_blank" rel="noreferrer">{file.originalName}</a>
                    : <span>{file.originalName}</span>}
                  {file.uploadedAt && <small>{formatDate(file.uploadedAt)}</small>}
                </li>)}
              </ul>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" onClick={() => setSelectedApplication(null)}>Close</button>
            </div>
          </section>
        </div>
      )}

      {applicationTarget && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget && !submitting) setApplicationTarget(null);
        }}>
          <form className="form-dialog" role="dialog" aria-modal="true" aria-labelledby="exhibitor-apply-title" onSubmit={submitApplication}>
            <div className="dialog-title">
              <h3 id="exhibitor-apply-title">Apply to {applicationTarget.title}</h3>
              <button type="button" aria-label="Close application form" disabled={submitting} onClick={() => setApplicationTarget(null)}>×</button>
            </div>
            <p>Send your application to the expo organizer. You can include an optional message.</p>
            <label className="full">Available booth
              <select
                className="exhibitor-application-booth-select"
                required
                value={selectedBoothId}
                disabled={applicationBoothsLoading || Boolean(applicationBoothsError) || applicationBoothOptions.length === 0}
                onChange={event => setSelectedBoothId(event.target.value)}
              >
                <option value="">Select a booth</option>
                {applicationBoothOptions.map((booth, index) => (
                  <option key={booth.id} value={booth.id}>
                    {booth.number || `Booth ${index + 1}`}
                    {booth.size ? ` · ${booth.size}` : ''}
                    {booth.price != null ? ` · ${Number(booth.price).toLocaleString()} ${booth.currency || 'PKR'}` : ''}
                  </option>
                ))}
              </select>
            </label>
            {applicationBoothsLoading && <p role="status">Loading available booths…</p>}
            {applicationBoothsError && (
              <div>
                <p className="events-status events-error" role="alert">{applicationBoothsError}</p>
                <button
                  type="button"
                  className="btn btn-light"
                  disabled={submitting}
                  onClick={() => setApplicationBoothAttempt(attempt => attempt + 1)}
                >
                  Retry loading booths
                </button>
              </div>
            )}
            {!applicationBoothsLoading && !applicationBoothsError && applicationBoothOptions.length === 0 && (
              <p role="status">No available booths are listed for this expo.</p>
            )}
            <label className="full">Message (optional)
              <textarea
                maxLength={1000}
                value={applicationMessage}
                onChange={event => setApplicationMessage(event.target.value)}
                placeholder="Tell the organizer about your company or booth requirements."
              />
            </label>
            {submitError && <p className="events-status events-error" role="alert">{submitError}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn btn-light" disabled={submitting} onClick={() => setApplicationTarget(null)}>Cancel</button>
              <button
                type="submit"
                className="btn btn-dark"
                disabled={submitting || applicationBoothsLoading || Boolean(applicationBoothsError) || !selectedBoothId}
              >
                {submitting ? 'Submitting…' : 'Submit application'}
              </button>
            </div>
          </form>
        </div>
      )}
      {withdrawalTarget && (
        <ConfirmDialog
          open
          title="Withdraw expo application?"
          message={`Withdraw your application for ${withdrawalTarget.title}? This cannot be undone.`}
          cancelLabel="Keep application"
          confirmLabel="Withdraw application"
          confirmDisabled={Boolean(withdrawingApplicationId)}
          onCancel={() => setWithdrawalTarget(null)}
          onConfirm={() => {
            const application = withdrawalTarget;
            setWithdrawalTarget(null);
            withdrawApplication(application);
          }}
        />
      )}
    </section>
  );
}
