import { useCallback, useEffect, useRef, useState } from 'react';
import { FiActivity, FiCalendar, FiInbox, FiMap, FiRefreshCw, FiUsers } from 'react-icons/fi';
import { analyticsApi } from '../../api/analyticsApi';
import { expoApi } from '../../api/expoApi';

const unwrap = response => response?.data?.data ?? response?.data ?? response;
const countValue = value => {
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? count : 0;
};
const summaryMetrics = summary => {
  const expos = summary?.Expos || {};
  const expoStatusData = Object.entries(expos).map(([status, count]) => ({
    label: status,
    value: countValue(count)
  }));
  return {
    totalEvents: expoStatusData.reduce((total, { value }) => total + value, 0),
    expoStatusData,
    activeExhibitors: summary?.ActiveExhibitors,
    pendingApplications: summary?.PendingExhibitorRequests,
    booths: summary?.Booths || {},
    upcomingSessions: summary?.UpcomingSessions
  };
};

const displayValue = value => {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') {
    const text = JSON.stringify(value);
    return text.length > 160 ? `${text.slice(0, 157)}…` : text;
  }
  return String(value);
};

const toRows = payload => {
  const value = unwrap(payload);
  if (Array.isArray(value)) {
    return value.map((item, index) => ({
      label: item?.name || item?.Name || item?.title || item?.Title || item?._id || `Item ${index + 1}`,
      value: Object.entries(item || {})
        .filter(([key]) => !['_id', 'id', 'name', 'Name', 'title', 'Title'].includes(key))
        .map(([key, itemValue]) => `${key}: ${displayValue(itemValue)}`)
        .join(' · ') || displayValue(item)
    }));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).map(([key, item]) => ({
      label: key.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ').replace(/^./, character => character.toUpperCase()),
      value: Array.isArray(item) ? `${item.length} records` : displayValue(item)
    }));
  }
  return value == null ? [] : [{ label: 'Result', value: displayValue(value) }];
};

function AnalyticsPanel({ title, loading, error, data, onRetry }) {
  const rows = toRows(data);
  return (
    <section className="panel organizer-analytics-panel">
      <div className="panel-head">
        <div><span>Live data</span><h3>{title}</h3></div>
        {onRetry && <button className="btn btn-light" type="button" disabled={loading} onClick={onRetry}><FiRefreshCw /> Refresh</button>}
      </div>
      {loading ? <p role="status" className="empty-table">Loading {title.toLowerCase()}…</p>
        : error ? <p className="events-status events-error" role="alert">{error}</p>
          : rows.length ? <dl className="organizer-analytics-data">{rows.map((row, index) => (
            <div key={`${row.label}-${index}`}><dt>{row.label}</dt><dd title={row.value}>{row.value}</dd></div>
          ))}</dl>
            : <p className="empty-table">No {title.toLowerCase()} data available.</p>}
    </section>
  );
}

const metricCards = [
  ['Total events', 'totalEvents', FiCalendar],
  ['Active exhibitors', 'activeExhibitors', FiUsers],
  ['Total booths', 'boothTotal', FiMap],
  ['Pending applications', 'pendingApplications', FiInbox],
  ['Upcoming sessions', 'upcomingSessions', FiActivity]
];

function ExpoStatusChart({ data }) {
  const maximum = Math.max(0, ...data.map(({ value }) => value));
  const description = data.map(({ label, value }) => `${label}: ${value}`).join(', ');

  return (
    <div className="organizer-analytics-chart" role="img" aria-label={`Expos by status: ${description}`}>
      {data.map(({ label, value }) => (
        <div className="organizer-analytics-chart-row" key={label}>
          <span>{label}</span>
          <span
            className="organizer-analytics-chart-track"
            style={{ display: 'block', height: 8, backgroundColor: 'rgba(0, 0, 0, 0.08)' }}
          >
            <span
              className="organizer-analytics-chart-bar"
              style={{
                display: 'block',
                height: '100%',
                width: `${maximum ? (value / maximum) * 100 : 0}%`,
                backgroundColor: 'currentColor'
              }}
            />
          </span>
          <strong>{value.toLocaleString()}</strong>
        </div>
      ))}
    </div>
  );
}

const formatMetric = value => {
  if (value == null || value === '') return '—';
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue >= 0 ? numericValue.toLocaleString() : '—';
};

export default function OrganizerAnalytics() {
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [expos, setExpos] = useState([]);
  const [expoId, setExpoId] = useState('');
  const [globalData, setGlobalData] = useState({});
  const [globalLoading, setGlobalLoading] = useState(true);
  const [globalErrors, setGlobalErrors] = useState({});
  const [expoData, setExpoData] = useState(null);
  const [expoLoading, setExpoLoading] = useState(false);
  const [expoError, setExpoError] = useState('');
  const [expoListError, setExpoListError] = useState('');
  const expoRequestVersion = useRef(0);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const response = await analyticsApi.getDashboardSummary();
      const data = unwrap(response);
      setSummary(data?.summary || data);
    } catch (error) {
      setSummaryError(error?.message || 'Dashboard summary could not be loaded.');
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadGlobal = useCallback(async () => {
    setGlobalLoading(true);
    setGlobalErrors({});
    const requests = {
      attendees: analyticsApi.getAttendeeAnalytics,
      booths: analyticsApi.getBoothAnalytics,
      sessions: analyticsApi.getSessionAnalytics,
      reports: analyticsApi.getReports
    };
    const results = await Promise.all(Object.entries(requests).map(async ([key, request]) => {
      try {
        const response = await request();
        return [key, { data: unwrap(response) }];
      } catch (error) {
        return [key, { error: error?.message || `${key} analytics could not be loaded.` }];
      }
    }));
    const nextData = {};
    const nextErrors = {};
    results.forEach(([key, result]) => {
      if (result.error) nextErrors[key] = result.error;
      else nextData[key] = result.data;
    });
    setGlobalData(nextData);
    setGlobalErrors(nextErrors);
    setGlobalLoading(false);
  }, []);

  const loadExpoData = useCallback(async selectedId => {
    const requestVersion = ++expoRequestVersion.current;
    if (!selectedId) {
      setExpoData(null);
      setExpoError('');
      setExpoLoading(false);
      return;
    }
    setExpoLoading(true);
    setExpoError('');
    setExpoData(null);
    try {
      const response = await analyticsApi.getExpoAnalytics(selectedId);
      if (requestVersion === expoRequestVersion.current) setExpoData(unwrap(response));
    } catch (error) {
      if (requestVersion === expoRequestVersion.current) {
        setExpoError(error?.message || 'Expo analytics could not be loaded.');
      }
    } finally {
      if (requestVersion === expoRequestVersion.current) setExpoLoading(false);
    }
  }, []);

  useEffect(() => () => { expoRequestVersion.current += 1; }, []);

  useEffect(() => {
    loadSummary();
    loadGlobal();
    let active = true;
    expoApi.listManaged().then(response => {
      if (!Array.isArray(response?.data)) throw new Error('The organizer expo response did not contain an expo list.');
      if (active) {
        setExpoListError('');
        setExpos(response.data);
        setExpoId(current => current || response.data[0]?.id || '');
      }
    }).catch(error => {
      if (active) setExpoListError(error?.message || 'Expos could not be loaded.');
    });
    return () => { active = false; };
  }, [loadGlobal, loadSummary]);

  useEffect(() => { loadExpoData(expoId); }, [expoId, loadExpoData]);

  const metrics = summary ? summaryMetrics(summary) : null;
  const values = metrics && {
    ...metrics,
    boothTotal: metrics.booths.total ?? metrics.booths.Total
  };

  return (
    <section className="organizer-analytics">
      <div className="page-heading">
        <div><span className="eyebrow">Organizer insights</span><h1>Analytics & reporting</h1><p>Monitor expo performance and review operational reports.</p></div>
      </div>
      <AnalyticsPanel title="Dashboard summary" loading={summaryLoading} error={summaryError} data={summary} onRetry={loadSummary} />
      {!summaryLoading && !summaryError && values && (
        <>
          <div className="stat-grid">
            {metricCards.map(([label, key, Icon]) => (
              <article className="stat-card" key={key}><div className="stat-icon"><Icon /></div><div><small>{label}</small><strong>{formatMetric(values[key])}</strong><span>Current organizer totals</span></div></article>
            ))}
          </div>
          <section className="panel organizer-analytics-panel">
            <div className="panel-head"><div><span>Live data</span><h3>Expos by status</h3></div></div>
            {metrics.expoStatusData.length
              ? <ExpoStatusChart data={metrics.expoStatusData} />
              : <p className="empty-table">No expo status data available.</p>}
          </section>
        </>
      )}
      <section className="panel organizer-analytics-panel">
        <div className="panel-head">
          <div><span>Expo insights</span><h3>Analytics by expo</h3></div>
          <label className="organizer-analytics-expo-select">Select expo
            <select aria-label="Select expo for analytics" value={expoId} disabled={!expos.length} onChange={event => setExpoId(event.target.value)}>
              {!expos.length && <option value="">No expos available</option>}
              {expos.map(expo => <option key={expo.id} value={expo.id}>{expo.title}</option>)}
            </select>
          </label>
        </div>
        {expoListError && <p className="events-status events-error" role="alert">{expoListError}</p>}
      </section>
      <AnalyticsPanel title="Expo analytics" loading={expoLoading} error={expoError} data={expoData} onRetry={() => loadExpoData(expoId)} />
      <div className="organizer-analytics-grid">
        <AnalyticsPanel title="Attendee analytics" loading={globalLoading} error={globalErrors.attendees} data={globalData.attendees} />
        <AnalyticsPanel title="Booth analytics" loading={globalLoading} error={globalErrors.booths} data={globalData.booths} />
        <AnalyticsPanel title="Session analytics" loading={globalLoading} error={globalErrors.sessions} data={globalData.sessions} />
        <AnalyticsPanel title="Reports" loading={globalLoading} error={globalErrors.reports} data={globalData.reports} />
      </div>
      <div className="organizer-analytics-actions"><button type="button" className="btn btn-light" disabled={globalLoading} onClick={loadGlobal}><FiRefreshCw /> Refresh analytics & reports</button></div>
    </section>
  );
}
