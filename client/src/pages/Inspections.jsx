import { useState, useEffect } from 'react';
import api from '../api/api';

const PAGE_SIZE = 8;

const DATE_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 3 months' },
];

const EVIDENCE_OPTIONS = [
  { value: 'all', label: 'All records' },
  { value: 'with', label: 'With evidence' },
  { value: 'missing', label: 'Missing evidence' },
  { value: 'amended', label: 'Amended' },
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
const todayStr = () => new Date().toISOString().slice(0, 10);
const niceName = (path) => path.replace(/^\d+-/, '');

export default function Inspections({ user }) {
  const [records, setRecords] = useState([]);
  const [procedures, setProcedures] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState('all');
  const [evidenceFilter, setEvidenceFilter] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [openId, setOpenId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [procedureVersionId, setProcedureVersionId] = useState('');
  const [inspectionDate, setInspectionDate] = useState('');
  const [findings, setFindings] = useState('');
  const [formFile, setFormFile] = useState(null);
  const [formDesc, setFormDesc] = useState('');

  const [extraFiles, setExtraFiles] = useState({});
  const [evidenceFor, setEvidenceFor] = useState(null);
  const [amendFor, setAmendFor] = useState(null);
  const [amendNote, setAmendNote] = useState({});

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const canRecord = ['engineer', 'admin'].includes(user.role);
  const canModify = (r) =>
    user.role === 'admin' || (user.role === 'engineer' && r.recordedById === user.id);

  async function load() {
    try {
      const res = await api.get('/inspections');
      setRecords(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load inspections');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    if (canRecord) {
      api.get('/procedures').then((r) => setProcedures(r.data)).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!message) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const t = setTimeout(() => setMessage(''), 6000);
    return () => clearTimeout(t);
  }, [message]);

  function fail(err, fallback) {
    setIsError(true);
    setMessage(err.response?.data?.message || fallback);
  }

  function resetFilters() {
    setSearch('');
    setDateRange('all');
    setEvidenceFilter('all');
    setLimit(PAGE_SIZE);
  }

  async function saveRecord() {
    if (!procedureVersionId || !inspectionDate || findings.trim().length < 5) {
      setIsError(true);
      setMessage('Choose a procedure and a date, and describe the findings (at least 5 characters)');
      return;
    }
    try {
      const res = await api.post('/inspections', {
        projectId: 1,
        procedureVersionId: Number(procedureVersionId),
        inspectionDate,
        findings,
      });

      let note = `Inspection #${res.data.id} recorded.`;
      if (formFile) {
        const form = new FormData();
        form.append('description', formDesc || 'Inspection evidence');
        form.append('file', formFile);
        try {
          await api.post(`/inspections/${res.data.id}/evidence`, form);
          note += ' Evidence attached.';
        } catch (err) {
          note += ` The record was saved, but the evidence upload failed: ${
            err.response?.data?.message || 'error'
          }. You can add it from the record.`;
        }
      }

      setIsError(false);
      setMessage(note);
      setProcedureVersionId('');
      setInspectionDate('');
      setFindings('');
      setFormFile(null);
      setFormDesc('');
      setShowForm(false);
      resetFilters();
      setOpenId(res.data.id);
      load();
    } catch (err) {
      fail(err, 'Could not save inspection');
    }
  }

  async function addEvidence(recordId) {
    const f = extraFiles[recordId];
    if (!f) {
      setIsError(true);
      setMessage('Choose a file first');
      return;
    }
    const form = new FormData();
    form.append('description', 'Additional evidence');
    form.append('file', f);
    try {
      await api.post(`/inspections/${recordId}/evidence`, form);
      setIsError(false);
      setMessage(`Evidence added to inspection #${recordId}`);
      setExtraFiles({ ...extraFiles, [recordId]: null });
      setEvidenceFor(null);
      load();
    } catch (err) {
      fail(err, 'Upload failed');
    }
  }

  async function addAmendment(recordId) {
    const note = (amendNote[recordId] || '').trim();
    if (note.length < 10) {
      setIsError(true);
      setMessage('Describe the amendment (at least 10 characters)');
      return;
    }
    try {
      await api.post(`/inspections/${recordId}/amendments`, { note });
      setIsError(false);
      setMessage(`Amendment added to inspection #${recordId}. The original record is unchanged.`);
      setAmendNote({ ...amendNote, [recordId]: '' });
      setAmendFor(null);
      load();
    } catch (err) {
      fail(err, 'Could not add amendment');
    }
  }

  async function downloadEvidence(ev) {
    try {
      const res = await api.get(`/inspections/evidence/${ev.id}/file`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = niceName(ev.fileLocation);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setIsError(true);
      setMessage('File not available. It may have been removed from the server.');
    }
  }

  const cutoff = cutoffDate(dateRange);
  const filtered = records.filter((r) => {
    if (search) {
      const hay = `${r.id} ${r.findings} ${r.procedureVersion?.name} ${r.recordedBy?.name}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    if (evidenceFilter === 'with' && r.evidence.length === 0) return false;
    if (evidenceFilter === 'missing' && r.evidence.length > 0) return false;
    if (evidenceFilter === 'amended' && r.amendments.length === 0) return false;
    if (cutoff && new Date(r.inspectionDate) < cutoff) return false;
    return true;
  });

  const visible = filtered.slice(0, limit);
  const filtersActive = search || dateRange !== 'all' || evidenceFilter !== 'all';

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Inspections</h3>
        {canRecord && (
          <button onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close' : 'Record inspection'}
          </button>
        )}
      </div>

      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {canRecord && showForm && (
        <div className="card" style={{ marginTop: 12 }}>
          <h4 style={{ marginTop: 0 }}>Record inspection</h4>
          {procedures.length === 0 ? (
            <p style={{ margin: 0 }}>
              There are no approved procedures yet. An inspection must use an approved
              procedure version, so ask a Knowledge Steward to create one.
            </p>
          ) : (
            <>
              <select
                value={procedureVersionId}
                onChange={(e) => setProcedureVersionId(e.target.value)}
                style={{ display: 'block', marginBottom: 8 }}
              >
                <option value="">Select approved procedure</option>
                {procedures.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} | {p.location} | {p.equipmentConfiguration}
                  </option>
                ))}
              </select>
              <input
                type="date"
                max={todayStr()}
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                style={{ display: 'block', marginBottom: 8 }}
              />
              <textarea
                rows={3}
                placeholder="Findings"
                value={findings}
                onChange={(e) => setFindings(e.target.value)}
                style={{ marginBottom: 8 }}
              />
              <div style={{ fontSize: 13, margin: '4px 0' }}>
                Evidence (optional). Allowed: pdf, png, jpg, txt, doc, docx, up to 10 MB.
              </div>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.txt,.doc,.docx"
                onChange={(e) => setFormFile(e.target.files[0])}
                style={{ display: 'block', marginBottom: 8 }}
              />
              {formFile && (
                <input
                  placeholder="Short description of the evidence"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  style={{ display: 'block', marginBottom: 8, width: '100%' }}
                />
              )}
              <button className="btn-success" onClick={saveRecord}>
                Save inspection
              </button>
            </>
          )}
        </div>
      )}

      <div className="filters" style={{ marginTop: 14 }}>
        <input
          placeholder="Search findings, procedure, engineer or ID"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        />
        <select
          value={evidenceFilter}
          onChange={(e) => {
            setEvidenceFilter(e.target.value);
            setLimit(PAGE_SIZE);
          }}
        >
          {EVIDENCE_OPTIONS.map((o) => (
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
          Showing {visible.length} of {filtered.length} inspection{filtered.length === 1 ? '' : 's'}
          {user.role === 'engineer' && ' (your own records)'}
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
              ? 'No inspections match your filters.'
              : canRecord
              ? 'No inspections yet. Use "Record inspection" to add the first one.'
              : 'No inspection records are available yet.'}
          </p>
        </div>
      )}

      {visible.map((r) => {
        const expanded = openId === r.id;
        const count = r.evidence.length;
        const amendCount = r.amendments.length;
        return (
          <div className="card doc-card" key={r.id}>
            <div
              className="doc-head"
              onClick={() => {
                setOpenId(expanded ? null : r.id);
                setEvidenceFor(null);
                setAmendFor(null);
                setMessage('');
              }}
            >
              <div>
                <div className="doc-title">
                  Inspection #{r.id} | {r.procedureVersion?.name}
                </div>
                <div className="doc-meta">
                  {fmtDate(r.inspectionDate)} | {r.recordedBy?.name}
                </div>
              </div>
              <div className="doc-right">
                {amendCount > 0 && (
                  <span className="badge pending">
                    {amendCount} amendment{amendCount > 1 ? 's' : ''}
                  </span>
                )}
                <span className={`badge ${count > 0 ? 'good' : 'bad'}`}>
                  {count > 0 ? `${count} evidence` : 'No evidence'}
                </span>
                <span style={{ color: '#7b8794' }}>{expanded ? '\u25B4' : '\u25BE'}</span>
              </div>
            </div>

            {expanded && (
              <div className="doc-body">
                <div className="original-box">
                  <span className="tag">Original record (cannot be edited)</span>
                  <div className="detail-grid" style={{ margin: '4px 0 0' }}>
                    <span className="k">Findings</span>
                    <span>{r.findings}</span>
                    <span className="k">Inspection date</span>
                    <span>{fmtDate(r.inspectionDate)}</span>
                    <span className="k">Recorded by</span>
                    <span>{r.recordedBy?.name}</span>
                    <span className="k">Recorded on</span>
                    <span>{fmtDateTime(r.createdAt)}</span>
                    <span className="k">Project</span>
                    <span>{r.project?.name}</span>
                    <span className="k">Procedure used</span>
                    <span>
                      {r.procedureVersion?.name} ({r.procedureVersion?.location},{' '}
                      {r.procedureVersion?.equipmentConfiguration})
                    </span>
                  </div>
                </div>

                <div style={{ fontSize: 13, fontWeight: 600, margin: '12px 0 2px' }}>
                  Amendments ({amendCount})
                </div>
                {amendCount === 0 && (
                  <div style={{ fontSize: 13, color: '#7b8794', padding: '4px 0' }}>
                    No amendments. The record stands as originally recorded.
                  </div>
                )}
                {r.amendments.map((a) => (
                  <div className="amend-item" key={a.id}>
                    <div>{a.note}</div>
                    <div className="meta">
                      Added by {a.createdBy?.name} on {fmtDateTime(a.createdAt)}
                    </div>
                  </div>
                ))}

                {canModify(r) &&
                  (amendFor === r.id ? (
                    <div
                      style={{
                        marginTop: 8,
                        padding: 10,
                        border: '1px dashed #cbd2d9',
                        borderRadius: 6,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                        Add an amendment
                      </div>
                      <div style={{ fontSize: 12, color: '#7b8794', marginBottom: 6 }}>
                        The original record stays unchanged. Describe what is corrected or added.
                      </div>
                      <textarea
                        rows={3}
                        placeholder="e.g. Corrosion on beam B2 is deeper than first recorded (about 4 mm)."
                        value={amendNote[r.id] || ''}
                        onChange={(e) => setAmendNote({ ...amendNote, [r.id]: e.target.value })}
                        style={{ marginBottom: 8 }}
                      />
                      <button className="btn-success" onClick={() => addAmendment(r.id)}>
                        Save amendment
                      </button>{' '}
                      <button className="btn-secondary" onClick={() => setAmendFor(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn-secondary"
                      style={{ marginTop: 8 }}
                      onClick={() => setAmendFor(r.id)}
                    >
                      + Add amendment
                    </button>
                  ))}

                <div style={{ fontSize: 13, fontWeight: 600, margin: '16px 0 2px' }}>Evidence</div>
                {count === 0 && (
                  <div style={{ fontSize: 13, color: '#c0392b', padding: '6px 0' }}>
                    No evidence has been attached to this inspection.
                  </div>
                )}
                {r.evidence.map((ev) => (
                  <div className="ev-row" key={ev.id}>
                    <div>
                      <strong>{niceName(ev.fileLocation)}</strong>
                      <div style={{ color: '#7b8794', fontSize: 12 }}>
                        {ev.description || 'No description'} | {fmtDateTime(ev.uploadedAt)}
                      </div>
                    </div>
                    <button onClick={() => downloadEvidence(ev)}>Download</button>
                  </div>
                ))}

                {canModify(r) &&
                  (evidenceFor === r.id ? (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 10,
                        border: '1px dashed #cbd2d9',
                        borderRadius: 6,
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                        Add more evidence
                      </div>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.txt,.doc,.docx"
                        onChange={(e) => setExtraFiles({ ...extraFiles, [r.id]: e.target.files[0] })}
                        style={{ display: 'block', margin: '4px 0 8px' }}
                      />
                      <button onClick={() => addEvidence(r.id)}>Upload evidence</button>{' '}
                      <button className="btn-secondary" onClick={() => setEvidenceFor(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn-secondary"
                      style={{ marginTop: 12 }}
                      onClick={() => setEvidenceFor(r.id)}
                    >
                      + Add more evidence
                    </button>
                  ))}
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
    </div>
  );
}