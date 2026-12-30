import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Exceptions({ user }) {
  const [procedures, setProcedures] = useState([]);
  const [pending, setPending] = useState([]);
  const [procedureVersionId, setProcedureVersionId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const canRequest = ['engineer', 'admin'].includes(user.role);
  const canDecide = ['manager', 'admin'].includes(user.role);

  async function load() {
    try {
      const p = await api.get('/procedures');
      setProcedures(p.data);
      if (canDecide) {
        const r = await api.get('/exceptions/pending');
        setPending(r.data);
      }
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submit() {
    if (!procedureVersionId || reason.trim().length < 5) {
      setIsError(true);
      setMessage('Select a procedure and write a reason (at least 5 characters)');
      return;
    }
    try {
      await api.post('/exceptions', {
        reason,
        projectId: 1,
        procedureVersionId: Number(procedureVersionId),
      });
      setIsError(false);
      setMessage('Exception request submitted. A project manager will review it.');
      setReason('');
      setProcedureVersionId('');
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Request failed');
    }
  }

  async function decide(id, decision) {
    try {
      await api.patch(`/exceptions/${id}/decision`, { decision });
      setIsError(false);
      setMessage(`Request ${decision}`);
      load();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Decision failed');
    }
  }

  return (
    <div>
      <h3>Procedure Exceptions</h3>
      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {canRequest && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Request an exception</h4>
          {procedures.length === 0 ? (
            <p style={{ margin: 0 }}>
              There are no approved procedures yet. A Knowledge Steward must
              create one from an approved document before an exception can be requested.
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
                placeholder="Reason for the exception"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ display: 'block', marginBottom: 8, width: '100%' }}
              />
              <button onClick={submit}>Submit request</button>
            </>
          )}
        </div>
      )}

      {canDecide && (
        <>
          <h4>Pending requests</h4>
          {pending.length === 0 && (
            <div className="card">
              <p style={{ margin: 0 }}>No exception requests are waiting for a decision.</p>
            </div>
          )}
          {pending.map((r) => (
            <div className="card" key={r.id}>
              <strong>Request #{r.id}</strong>
              <div style={{ fontSize: 13, margin: '4px 0' }}>
                Requested on {new Date(r.requestDate).toLocaleString('en-GB')}
              </div>
              <div style={{ fontSize: 13, margin: '4px 0 10px' }}>
                Reason: {r.reason}
              </div>
              <button className="btn-success" onClick={() => decide(r.id, 'approved')}>
                Approve
              </button>{' '}
              <button className="btn-danger" onClick={() => decide(r.id, 'rejected')}>
                Reject
              </button>
            </div>
          ))}
        </>
      )}
    </div>
  );
}