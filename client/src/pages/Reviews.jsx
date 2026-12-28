import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Reviews() {
  const [versions, setVersions] = useState([]);
  const [history, setHistory] = useState([]);
  const [comments, setComments] = useState({});
  const [cardMsg, setCardMsg] = useState({});
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function load() {
    try {
      const res = await api.get('/reviews/pending');
      setVersions(res.data);
      const h = await api.get('/reviews/mine');
      setHistory(h.data);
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
      setCardMsg({
        ...cardMsg,
        [id]: 'Please write a note (at least 5 characters) explaining what is wrong or what must change.',
      });
      return;
    }

    try {
      await api.post(`/reviews/versions/${id}/review`, {
        decision,
        comments: text || null,
      });
      setCardMsg({ ...cardMsg, [id]: '' });
      setComments((c) => ({ ...c, [id]: '' }));
      setIsError(false);
      setMessage(`Version ${decision.replace('_', ' ')}`);
      load();
    } catch (err) {
      setCardMsg({
        ...cardMsg,
        [id]: err.response?.data?.message || 'Review failed',
      });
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

          {cardMsg[v.id] && (
            <p className="msg-error" style={{ margin: '0 0 10px' }}>
              {cardMsg[v.id]}
            </p>
          )}

          <button className="btn-success" onClick={() => review(v.id, 'approved')}>
            Approve
          </button>{' '}
          <button className="btn-danger" onClick={() => review(v.id, 'rejected')}>
            Reject
          </button>{' '}
          <button onClick={() => review(v.id, 'changes_requested')}>
            Request changes
          </button>
          <div style={{ fontSize: 12, color: '#7b8794', marginTop: 8 }}>
            Reject: the version is not acceptable. Request changes: it needs the
            corrections described in your note. In both cases the author uploads a new version.
          </div>
        </div>
      ))}

      <h4 style={{ marginTop: 24 }}>Recently reviewed by you</h4>
      {history.length === 0 && <p>No reviews yet.</p>}
      {history.map((r) => (
        <div className="card" key={r.id}>
          <strong>{r.documentVersion.document.title}</strong> (v
          {r.documentVersion.versionNumber}){' '}
          <span className={`badge ${r.decision}`}>
            {r.decision.replace('_', ' ')}
          </span>
          <div style={{ fontSize: 13, color: '#52606d', marginTop: 4 }}>
            {new Date(r.reviewDate).toLocaleString('en-GB')}
          </div>
          {r.comments && (
            <div style={{ fontSize: 13, marginTop: 4 }}>Note: {r.comments}</div>
          )}
        </div>
      ))}
    </div>
  );
}