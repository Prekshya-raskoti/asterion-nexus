import { useState, useEffect } from 'react';
import api from '../api/api';

const ACTIONS = [
  'DOCUMENT_UPLOADED',
  'VERSION_UPLOADED',
  'VERSION_REVIEWED',
  'EXCEPTION_REQUESTED',
  'EXCEPTION_DECIDED',
  'SPECIALIST_BOOKED',
  'BOOKING_CANCELLED',
  'INSPECTION_RECORDED',
  'EVIDENCE_UPLOADED',
  'PROCEDURE_CREATED',
  'USER_CREATED',
  'USER_ROLE_CHANGED',
  'USER_PASSWORD_RESET',
    'INSPECTION_AMENDED',
  'VERSION_WITHDRAWN',
  'QUALIFICATION_ADDED',
  'QUALIFICATION_RENEWED',
  'AVAILABILITY_ADDED',
];

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [action, setAction] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    try {
      const res = await api.get('/audit', { params: { action } });
      setLogs(res.data);
      setMessage('');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load audit log');
    }
  }

  useEffect(() => {
    load();
  }, [action]);

  return (
    <div>
      <h3>Audit Log</h3>
      <p style={{ fontSize: 13, color: '#52606d' }}>
        A record of important actions: who did what, and when. Latest 100 entries.
      </p>

      <select
        value={action}
        onChange={(e) => setAction(e.target.value)}
        style={{ marginBottom: 12 }}
      >
        <option value="">All actions</option>
        {ACTIONS.map((a) => (
          <option key={a} value={a}>
            {a.replace(/_/g, ' ').toLowerCase()}
          </option>
        ))}
      </select>

      {message && <p className="msg-error">{message}</p>}
      {logs.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>No audit entries found.</p>
        </div>
      )}

      {logs.map((l) => (
        <div className="card" key={l.id}>
          <strong>{l.action.replace(/_/g, ' ').toLowerCase()}</strong>
          <div style={{ fontSize: 13, marginTop: 2 }}>
            By {l.user ? `${l.user.name} (${l.user.role})` : 'unknown'} on{' '}
            {new Date(l.timestamp).toLocaleString('en-GB')}
          </div>
          <div style={{ fontSize: 13, color: '#52606d', marginTop: 2 }}>
            {l.entity} #{l.entityId}
            {l.details && ` | ${l.details}`}
          </div>
        </div>
      ))}
    </div>
  );
}