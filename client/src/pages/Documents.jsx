import { useState, useEffect } from 'react';
import api from '../api/api';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 8;

const DATE_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 3 months' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'needs_action', label: 'Needs action' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'changes_requested', label: 'Changes requested' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

function cutoffDate(value) {
  if (value === 'all') return null;
  const d = new Date();
  if (value === 'today') {
    d.setHours(0, 0, 0, 0);
    return d;
  }
  d.setDate(d.getDate() - Number(value));
  return d;
}

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = (d) => new Date(d).toLocaleString('en-GB');

const DECISION_LABEL = {
  approved: 'Approved',
  rejected: 'Rejected',
  changes_requested: 'Changes requested',
};
const DECISION_DOT = {
  approved: 'green',
  rejected: 'red',
  changes_requested: 'purple',
};

// Document ko pura history samaya anusar banaune
function buildTimeline(doc) {
  const events = [];
  const versions = [...doc.versions].sort((a, b) => a.versionNumber - b.versionNumber);

  versions.forEach((v) => {
    events.push({ time: v.createdAt, kind: 'upload', version: v });

    const reviews = [...(v.reviews || [])].sort(
      (a, b) => new Date(a.reviewDate) - new Date(b.reviewDate)
    );
    reviews.forEach((r) => {
      events.push({ time: r.reviewDate, kind: 'review', version: v, review: r });
    });

    if (v.status === 'withdrawn') {
      const last = reviews[reviews.length - 1];
      events.push({ time: last ? last.reviewDate : v.createdAt, kind: 'withdrawn', version: v });
    }
    if (v.status === 'pending') {
      events.push({ time: v.createdAt, kind: 'waiting', version: v });
    }
  });

  // sort stable cha, tesaile same samay ma banayeko order rahancha
  return events.sort((a, b) => new Date(a.time) - new Date(b.time));
}

export default function Documents({ user, initialStatus }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus || 'all');
  const [dateRange, setDateRange] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [documentType] = useState('Procedure');
  const [file, setFile] = useState(null);

  const [openId, setOpenId] = useState(null);
  const [newFiles, setNewFiles] = useState({});
  const [withdrawTarget, setWithdrawTarget] = useState(null);

  const canUpload = ['steward', 'admin'].includes(user.role);

  async function loadDocuments() {
    try {
      const res = await api.get('/documents');
      setDocuments(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  async function handleUpload() {
    if (!title || !file) {
      setIsError(true);
      setMessage('Title and file are required');
      return;
    }
    const form = new FormData();
    form.append('title', title);
    form.append('documentType', documentType);
    form.append('projectId', 1);
    form.append('file', file);

    try {
      await api.post('/documents', form);
      setIsError(false);
      setMessage('Document uploaded and sent for review');
      setTitle('');
      setFile(null);
      setShowUpload(false);
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Upload failed');
    }
  }

  async function submitNewVersion(documentId) {
    const f = newFiles[documentId];
    if (!f) {
      setIsError(true);
      setMessage('Choose a file first');
      return;
    }
    const form = new FormData();
    form.append('file', f);
    try {
      await api.post(`/documents/${documentId}/versions`, form);
      setIsError(false);
      setMessage('Corrected version submitted for review');
      setNewFiles({ ...newFiles, [documentId]: null });
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Version upload failed');
    }
  }

  async function withdraw() {
    const v = withdrawTarget;
    setWithdrawTarget(null);
    try {
      await api.patch(`/documents/versions/${v.id}/withdraw`);
      setIsError(false);
      setMessage('Document withdrawn. Find it later with the "Withdrawn" status filter.');
      loadDocuments();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Could not withdraw');
    }
  }

  async function download(version) {
    try {
      const res = await api.get(`/documents/versions/${version.id}/file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = version.filePath.replace(/^\d+-/, '');
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setIsError(true);
      setMessage('File not available. It may have been removed from the server.');
    }
  }

  const cutoff = cutoffDate(dateRange);
  const filtered = documents
    .filter((d) => {
      const latest = d.versions[0];
      if (!latest) return false;
      if (search && !d.title.toLowerCase().includes(search.toLowerCase())) return false;

      if (status === 'all') {
        if (latest.status === 'withdrawn') return false;
      } else if (status === 'needs_action') {
        if (!['changes_requested', 'rejected'].includes(latest.status)) return false;
      } else if (latest.status !== status) {
        return false;
      }

      if (cutoff && new Date(latest.createdAt) < cutoff) return false;
      return true;
    })
    .sort((a, b) => new Date(b.versions[0].createdAt) - new Date(a.versions[0].createdAt));

  const visible = filtered.slice(0, limit);
  const filtersActive = search || status !== 'all' || dateRange !== 'all';

  function resetFilters() {
    setSearch('');
    setStatus('all');
    setDateRange('all');
    setLimit(PAGE_SIZE);
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Documents</h3>
        {canUpload && (
          <button onClick={() => setShowUpload(!showUpload)}>
            {showUpload ? 'Close' : 'Upload new document'}
          </button>
        )}
      </div>

      {message && (
        <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>
      )}

      {canUpload && showUpload && (
        <div className="card" style={{ marginTop: 12 }}>
          <h4 style={{ marginTop: 0 }}>Upload new document</h4>
          <input
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ display: 'block', marginBottom: 8, width: '100%' }}
          />
          <input
            type="file"
            onChange={(e) => setFile(e.target.files[0])}
            style={{ display: 'block', marginBottom: 8 }}
          />
          <button onClick={handleUpload}>Upload</button>
        </div>
      )}

      <div className="filters" style={{ marginTop: 14 }}>
        <input
          placeholder="Search by title"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={dateRange}
          onChange={(e) => {
            setDateRange(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        >
          {DATE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {filtersActive && (
          <button className="btn-secondary" onClick={resetFilters}>
            Clear
          </button>
        )}
      </div>

      {!loading && (
        <div className="result-count">
          Showing {visible.length} of {filtered.length} document{filtered.length === 1 ? '' : 's'}
        </div>
      )}

      {loading && (
        <div className="card">
          <p style={{ margin: 0 }}>Loading... the server may take up to a minute to wake up.</p>
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            {filtersActive
              ? 'No documents match your filters.'
              : canUpload
              ? 'No documents yet. Use "Upload new document" to add the first one.'
              : 'No documents yet. A Knowledge Steward uploads documents here.'}
          </p>
        </div>
      )}

      {visible.map((d) => {
        const latest = d.versions[0];
        const lastReview = latest.reviews?.[0];
        const expanded = openId === d.id;
        const needsFix = ['changes_requested', 'rejected'].includes(latest.status);
        const timeline = expanded ? buildTimeline(d) : [];

        return (
          <div className="card doc-card" key={d.id}>
            <div className="doc-head" onClick={() => setOpenId(expanded ? null : d.id)}>
              <div>
                <div className="doc-title">{d.title}</div>
                <div className="doc-meta">
                  {d.documentType} | v{latest.versionNumber} | {fmtDate(latest.createdAt)}
                  {d.versions.length > 1 && ` | ${d.versions.length} versions`}
                  {canUpload && needsFix && (
                    <span className="action-needed"> | Action needed</span>
                  )}
                </div>
                {canUpload && needsFix && lastReview?.comments && (
                  <div className="doc-note">Reviewer note: {lastReview.comments}</div>
                )}
              </div>
              <div className="doc-right">
                <span className={`badge ${latest.status}`}>
                  {latest.status.replace('_', ' ')}
                </span>
                <span style={{ color: '#7b8794' }}>{expanded ? '\u25B4' : '\u25BE'}</span>
              </div>
            </div>

            {expanded && (
              <div className="doc-body">
                {canUpload && needsFix && lastReview && (
                  <div
                    style={{
                      margin: '10px 0',
                      padding: 10,
                      borderRadius: 6,
                      background: '#fdf2e9',
                      border: '1px solid #e67e22',
                      fontSize: 13,
                    }}
                  >
                    <strong>
                      {latest.status === 'rejected' ? 'Rejected' : 'Changes requested'} by{' '}
                      {lastReview.reviewer?.name}
                    </strong>{' '}
                    on {fmtDateTime(lastReview.reviewDate)}
                    <div style={{ marginTop: 4 }}>Note: {lastReview.comments || 'No note'}</div>
                  </div>
                )}

                {canUpload && latest.status === 'pending' && (
                  <p style={{ fontSize: 13, color: '#d68910', margin: '10px 0' }}>
                    The latest version is waiting for review. You can upload a new version
                    after the reviewer decides.
                  </p>
                )}

                {canUpload && latest.status !== 'pending' && (
                  <div
                    style={{
                      margin: '10px 0',
                      padding: 10,
                      border: '1px dashed #cbd2d9',
                      borderRadius: 6,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      {needsFix
                        ? 'Fix the issue and submit a corrected version'
                        : latest.status === 'withdrawn'
                        ? 'Reopen with a new version'
                        : 'Upload a new revision'}
                    </div>
                    <input
                      type="file"
                      onChange={(e) => setNewFiles({ ...newFiles, [d.id]: e.target.files[0] })}
                      style={{ display: 'block', margin: '4px 0 8px' }}
                    />
                    <button onClick={() => submitNewVersion(d.id)}>Submit for review</button>{' '}
                    {needsFix && (
                      <button className="btn-secondary" onClick={() => setWithdrawTarget(latest)}>
                        Withdraw document
                      </button>
                    )}
                  </div>
                )}

                <div style={{ fontSize: 13, fontWeight: 600, margin: '14px 0 8px' }}>
                  Full history
                </div>
                <div className="timeline">
                  {timeline.map((e, i) => {
                    if (e.kind === 'upload') {
                      return (
                        <div className="tl-item" key={i}>
                          <span className="tl-dot" />
                          <div className="tl-title">
                            v{e.version.versionNumber} uploaded by {e.version.createdBy?.name}
                          </div>
                          <div className="tl-time">
                            {fmtDateTime(e.time)}{' '}
                            <button
                              style={{ padding: '2px 8px', fontSize: 12, marginLeft: 6 }}
                              onClick={() => download(e.version)}
                            >
                              Download v{e.version.versionNumber}
                            </button>
                          </div>
                        </div>
                      );
                    }
                    if (e.kind === 'review') {
                      const r = e.review;
                      return (
                        <div className="tl-item" key={i}>
                          <span className={`tl-dot ${DECISION_DOT[r.decision] || ''}`} />
                          <div className="tl-title">
                            {DECISION_LABEL[r.decision] || r.decision} by {r.reviewer?.name}
                            <span style={{ fontWeight: 400, color: '#7b8794' }}>
                              {' '}
                              (v{e.version.versionNumber})
                            </span>
                          </div>
                          <div className="tl-time">{fmtDateTime(e.time)}</div>
                          {r.comments && <div className="tl-note">Note: {r.comments}</div>}
                        </div>
                      );
                    }
                    if (e.kind === 'withdrawn') {
                      return (
                        <div className="tl-item" key={i}>
                          <span className="tl-dot gray" />
                          <div className="tl-title">
                            v{e.version.versionNumber} withdrawn by the steward
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div className="tl-item" key={i}>
                        <span className="tl-dot orange" />
                        <div className="tl-title" style={{ color: '#d68910' }}>
                          v{e.version.versionNumber} is waiting for review
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {filtered.length > limit && (
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <button className="btn-secondary" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Show more ({filtered.length - limit} remaining)
          </button>
        </div>
      )}

      {withdrawTarget && (
        <ConfirmModal
          title="Withdraw this document?"
          message="It will be hidden from the main list and no longer counted as needing action. The review history is kept, and you can reopen it later with a new version."
          confirmText="Withdraw"
          onConfirm={withdraw}
          onCancel={() => setWithdrawTarget(null)}
        />
      )}
    </div>
  );
}