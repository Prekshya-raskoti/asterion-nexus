import { useState, useEffect } from 'react';
import api from '../api/api';

const ROLES = ['admin', 'engineer', 'steward', 'reviewer', 'manager', 'specialist', 'client'];

export default function Users({ currentUser }) {
  const [users, setUsers] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('engineer');
  const [password, setPassword] = useState('');
  const [expertise, setExpertise] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function load() {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load users');
    }
  }

  useEffect(() => {
    load();
  }, []);

  function ok(text) {
    setIsError(false);
    setMessage(text);
  }
  function fail(err, fallback) {
    setIsError(true);
    setMessage(err.response?.data?.message || fallback);
  }

  async function createUser() {
    try {
      await api.post('/users', { name, email, role, password, expertise });
      ok(`User ${email} created`);
      setName('');
      setEmail('');
      setPassword('');
      setExpertise('');
      load();
    } catch (err) {
      fail(err, 'Could not create user');
    }
  }

  async function changeRole(id, newRole) {
    try {
      await api.patch(`/users/${id}/role`, { role: newRole });
      ok('Role updated');
      load();
    } catch (err) {
      fail(err, 'Could not change role');
    }
  }

  async function resetPassword(id) {
    try {
      await api.patch(`/users/${id}/password`, { password: newPassword });
      ok('Password updated');
      setResetFor(null);
      setNewPassword('');
    } catch (err) {
      fail(err, 'Could not reset password');
    }
  }

  return (
    <div>
      <h3>Manage Users</h3>
      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      <div className="card">
        <h4 style={{ marginTop: 0 }}>Create a new user</h4>
        <input
          placeholder="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ display: 'block', marginBottom: 8, width: '100%' }}
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ display: 'block', marginBottom: 8, width: '100%' }}
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          style={{ display: 'block', marginBottom: 8 }}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        {role === 'specialist' && (
          <input
            placeholder="Expertise (e.g. Bridge Inspection)"
            value={expertise}
            onChange={(e) => setExpertise(e.target.value)}
            style={{ display: 'block', marginBottom: 8, width: '100%' }}
          />
        )}

        <div className="pw-wrap" style={{ marginBottom: 8 }}>
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Temporary password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ width: '100%' }}
          />
          <button
            type="button"
            className="pw-toggle"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        <button onClick={createUser}>Create user</button>
      </div>

      <h4>All users ({users.length})</h4>
      {users.map((u) => (
        <div className="card" key={u.id}>
          <strong>{u.name}</strong>
          {u.id === currentUser.id && ' (you)'}
          <div style={{ fontSize: 13, color: '#52606d', margin: '2px 0 8px' }}>
            {u.email}
          </div>

          <label style={{ fontSize: 13 }}>Role: </label>
          <select
            value={u.role}
            disabled={u.id === currentUser.id}
            onChange={(e) => changeRole(u.id, e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>{' '}
          <button onClick={() => setResetFor(resetFor === u.id ? null : u.id)}>
            Reset password
          </button>

          {resetFor === u.id && (
            <div style={{ marginTop: 10 }}>
              <input
                type="text"
                placeholder="New password (min 8 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={{ marginRight: 8 }}
              />
              <button onClick={() => resetPassword(u.id)}>Save password</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}