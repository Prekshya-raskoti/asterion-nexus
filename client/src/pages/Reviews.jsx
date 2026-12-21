import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Reviews() {
  const [versions, setVersions] = useState([]);
  const [message, setMessage] = useState('');

  async function load() {
    try {
      const res = await api.get('/reviews/pending');
      setVersions(res.data);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function review(id, decision) {
    try {
      await api.post(`/reviews/versions/${id}/review`, {
        decision,
        comments: decision,
      });
      setMessage(`Version ${decision}`);
      load();
    } catch (err) {
      setMessage(err.response?.data?.message || 'Review failed');
    }
  }

  return (
    <div>
      <h3>Pending Reviews</h3>
      {message && <p style={{ color: 'darkblue' }}>{message}</p>}
      {versions.length === 0 && <p>No pending versions</p>}
      <ul>
        {versions.map((v) => (
          <li key={v.id} style={{ marginBottom: 8 }}>
            <strong>{v.document.title}</strong> - v{v.versionNumber}{' '}
            <button onClick={() => review(v.id, 'approved')}>Approve</button>{' '}
            <button onClick={() => review(v.id, 'rejected')}>Reject</button>{' '}
            <button onClick={() => review(v.id, 'changes_requested')}>
              Request changes
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}