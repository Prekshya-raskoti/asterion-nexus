import { useState, useEffect } from 'react';
import api from '../api/api';
import ConfirmModal from '../components/ConfirmModal';

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtDateTime = (d) => new Date(d).toLocaleString('en-GB');

export default function Exceptions({ user }) {
  const [items, setItems] = useState([]);
  const [procedures, setProcedures] = useState([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState('all');
  const [openId, setOpenId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [procedureVersionId, setProcedureVersionId] = useState('');
  const [reason, setReason] = useState('');

  const [confirm, setConfirm] = useState(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const canRequest = ['engineer', 'admin'].includes(user.role);
  const canDecide = ['manager', 'admin'].includes(user.role);

  async function load() {
    try {
      const res = await api.get('/exceptions');
      setItems(res.data);
      if (canRequest) {
        const p = await api.get('/procedures');
        setProcedures(p.data);
      }
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load exception requests');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!message) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const t = setTimeout(() => setMessage(''), 6000);
    return () => clearTimeout(t);
  }, [message]);

  async function submit() {
    if (!procedureVersionId || reason.trim().length < 10) {
      setIsError(true);
      setMessage('Choose a procedure and explain the reason (at least 10 characters)');
      return;
    }
    try {
      await api.post('/exceptions', {
        reason: reason.trim(),
        projectId: 1,
        procedureVersionId: Number(procedureVersionId),
      });
      setIsError(false);
      setMessage('Exception request submitted. A project manager will review it.');
      setReason('');
      setProcedureVersionId('');
      setShowForm(false);
      setTab('pending');
      load();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Request failed');
    }
  }

  async function decide() {
    const { id, decision } = confirm;
    setConfirm(null);
    try {
      await api.patch(`/exceptions/${id}/decision`, { decision });
      setIsError(false);
      setMessage(`Request #${id} ${decision}. The engineer has been notified.`);
      load();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Decision failed');
    }
  }

  const count = (s) => items.filter((i) => i.status === s).length;
  const visible = tab === 'all' ? items : items.filter((i) => i.status === tab);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Procedure Exceptions</h3>
        {canRequest && (
          <button onClick={() => setShowForm(!showForm)}>
            {showForm ? 'Close' : 'Request exception'}
          </button>
        )}
      </div>

      <p style={{ fontSize: 13, color: '#52606d' }}>
        An exception lets an engineer use an alternative method instead of an approved
        procedure. A project manager must approve it, and the decision is recorded.
      </p>

      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {canRequest && showForm && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Request an exception</h4>
          {procedures.length === 0 ? (
            <p style={{ margin: 0 }}>
              There are no approved procedures yet. A Knowledge Steward must create one
              from an approved document first.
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
              <textarea
                rows={3}
                placeholder="Why is an exception needed? (for example: equipment unavailable on site)"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ marginBottom: 8 }}
              />
              <button className="btn-success" onClick={submit}>
                Submit request
              </button>
            </>
          )}
        </div>
      )}

      <div className="chips">
        <div className="chip warn">
          <b>{count('pending')}</b>Pending
        </div>
        <div className="chip good">
          <b>{count('approved')}</b>Approved
        </div>
        <div className="chip bad">
          <b>{count('rejected')}</b>Rejected
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t.value}
            className={tab === t.value ? 'on' : ''}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="card">
          <p style={{ margin: 0 }}>Loading... the server may take up to a minute to wake up.</p>
        </div>
      )}

      {!loading && visible.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            {tab === 'all'
              ? canRequest
                ? 'No exception requests yet. Use "Request exception" to submit one.'
                : 'No exception requests have been submitted yet.'
              : `No ${tab} requests.`}
          </p>
        </div>
      )}

      {visible.map((r) => {
        const expanded = openId === r.id;
        return (
          <div className="card doc-card" key={r.id}>
            <div className="doc-head" onClick={() => setOpenId(expanded ? null : r.id)}>
              <div>
                <div className="doc-title">
                  Request #{r.id} | {r.procedureVersion?.name}
                </div>
                <div className="doc-meta">
                  {fmtDate(r.requestDate)} | {r.requestedBy?.name}
                </div>
              </div>
              <div className="doc-right">
                <span className={`badge ${r.status}`}>{r.status}</span>
                <span style={{ color: '#7b8794' }}>{expanded ? '\u25B4' : '\u25BE'}</span>
              </div>
            </div>

            {expanded && (
              <div className="doc-body">
                <div className="reason-box">
                  <strong>Reason:</strong> {r.reason}
                </div>

                <div className="detail-grid">
                  <span className="k">Procedure</span>
                  <span>{r.procedureVersion?.name}</span>
                  <span className="k">Location</span>
                  <span>{r.procedureVersion?.location}</span>
                  <span className="k">Equipment</span>
                  <span>{r.procedureVersion?.equipmentConfiguration}</span>
                  <span className="k">Project</span>
                  <span>{r.project?.name}</span>
                  <span className="k">Requested by</span>
                  <span>{r.requestedBy?.name}</span>
                  <span className="k">Requested on</span>
                  <span>{fmtDateTime(r.requestDate)}</span>
                  {r.status !== 'pending' && (
                    <>
                      <span className="k">Decided by</span>
                      <span>{r.decidedBy?.name || 'Unknown'}</span>
                      <span className="k">Decided on</span>
                      <span>{r.decisionDate ? fmtDateTime(r.decisionDate) : '-'}</span>
                    </>
                  )}
                </div>

                {r.status === 'pending' && !canDecide && (
                  <p style={{ fontSize: 13, color: '#d68910', margin: '8px 0 0' }}>
                    Waiting for a project manager to decide.
                  </p>
                )}

                {r.status === 'approved' && (
                  <p style={{ fontSize: 13, color: '#1e8449', margin: '8px 0 0' }}>
                    Approved. The alternative method may be used for this project.
                  </p>
                )}

                {r.status === 'rejected' && (
                  <p style={{ fontSize: 13, color: '#c0392b', margin: '8px 0 0' }}>
                    Rejected. Follow the approved procedure.
                  </p>
                )}

                {r.status === 'pending' && canDecide && (
                  <div style={{ marginTop: 10 }}>
                    <button
                      className="btn-success"
                      onClick={() => setConfirm({ id: r.id, decision: 'approved' })}
                    >
                      Approve
                    </button>{' '}
                    <button
                      className="btn-danger"
                      onClick={() => setConfirm({ id: r.id, decision: 'rejected' })}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {confirm && (
        <ConfirmModal
          title={confirm.decision === 'approved' ? 'Approve this request?' : 'Reject this request?'}
          message={`Request #${confirm.id} will be marked as ${confirm.decision}. Your name and the time are recorded, and the engineer is notified.`}
          confirmText={confirm.decision === 'approved' ? 'Approve' : 'Reject'}
          onConfirm={decide}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}