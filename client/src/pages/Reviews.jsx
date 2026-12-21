import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Reviews() {
  const [versions, setVersions] = useState([]);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function load() {
    try {
      const res = await api.get('/reviews/pending');
      setVersions(res.data);
    } catch (err) {
      setIsError(true);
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
      setIsError(false);
      setMessage(`Version ${decision}`);
      load();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Review failed');
    }
  }

  return (
    <div>
      <h3>Pending Reviews</h3>
      {message && (
        <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>
      )}
      {versions.length === 0 && <p>No pending versions.</p>}

      {versions.map((v) => (
        <div className="card" key={v.id}>
          <strong>{v.document.title}</strong>
          <div style={{ fontSize: 13, margin: '4px 0 10px' }}>
            Version v{v.versionNumber}{' '}
            <span className="badge pending">pending</span>
          </div>
          <button className="btn-success" onClick={() => review(v.id, 'approved')}>
            Approve
          </button>{' '}
          <button className="btn-danger" onClick={() => review(v.id, 'rejected')}>
            Reject
          </button>{' '}
          <button onClick={() => review(v.id, 'changes_requested')}>
            Request changes
          </button>
        </div>
      ))}
    </div>
  );
}