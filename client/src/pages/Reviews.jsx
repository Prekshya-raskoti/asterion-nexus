import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Reviews() {
  const [versions, setVersions] = useState([]);
  const [comments, setComments] = useState({});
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
    const text = (comments[id] || '').trim();
    const needsReason = decision !== 'approved';

    if (needsReason && text.length < 5) {
      setIsError(true);
      setMessage('Please write the reason (at least 5 characters) before rejecting or requesting changes.');
      return;
    }

    try {
      await api.post(`/reviews/versions/${id}/review`, {
        decision,
        comments: text || null,
      });
      setIsError(false);
      setMessage(`Version ${decision.replace('_', ' ')}`);
      setComments((c) => ({ ...c, [id]: '' }));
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
      {versions.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>No versions are waiting for review.</p>
        </div>
      )}

      {versions.map((v) => (
        <div className="card" key={v.id}>
          <strong>{v.document.title}</strong>
          <div style={{ fontSize: 13, margin: '4px 0 10px' }}>
            Version v{v.versionNumber}{' '}
            <span className="badge pending">pending</span>
          </div>

          <textarea
            placeholder="Review note. Required for Reject and Request changes, optional for Approve."
            value={comments[v.id] || ''}
            onChange={(e) => setComments({ ...comments, [v.id]: e.target.value })}
            rows={3}
            style={{
              width: '100%',
              padding: 9,
              border: '1px solid #cbd2d9',
              borderRadius: 6,
              fontSize: 14,
              marginBottom: 10,
              fontFamily: 'inherit',
            }}
          />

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