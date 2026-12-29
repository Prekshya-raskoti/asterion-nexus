import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Notifications({ onChange }) {
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');

  async function load() {
    try {
      const res = await api.get('/notifications');
      setItems(res.data.items);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to load notifications');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function markAll() {
    try {
      await api.patch('/notifications/read-all');
      onChange();
      load();
    } catch (err) {
      setMessage('Could not update notifications');
    }
  }

  return (
    <div>
      <h3>Notifications</h3>
      {message && <p className="msg-error">{message}</p>}

      {items.length === 0 ? (
        <div className="card">
          <p style={{ margin: 0 }}>You have no notifications yet.</p>
        </div>
      ) : (
        <>
          <button onClick={markAll} style={{ marginBottom: 12 }}>
            Mark all as read
          </button>
          {items.map((n) => (
            <div
              className="card"
              key={n.id}
              style={n.read ? { opacity: 0.65 } : { borderLeft: '4px solid #2e7dd7' }}
            >
              <div>{n.message}</div>
              <div style={{ fontSize: 12, color: '#7b8794', marginTop: 4 }}>
                {new Date(n.createdAt).toLocaleString('en-GB')}
                {!n.read && ' | new'}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}