import { useState, useEffect } from 'react';
import api from '../api/api';

const fmt = (d) =>
  new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [qName, setQName] = useState('');
  const [qFrom, setQFrom] = useState('');
  const [qUntil, setQUntil] = useState('');
  const [aStart, setAStart] = useState('');
  const [aEnd, setAEnd] = useState('');
  const [renew, setRenew] = useState({});
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function load() {
    try {
      const res = await api.get('/specialists/me');
      setProfile(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Failed to load profile');
    }
  }

  useEffect(() => {
    load();
  }, []);

  function ok(t) {
    setIsError(false);
    setMessage(t);
  }
  function fail(err, f) {
    setIsError(true);
    setMessage(err.response?.data?.message || f);
  }

  async function addQualification() {
    try {
      await api.post('/specialists/me/qualifications', {
        name: qName,
        validFrom: qFrom,
        validUntil: qUntil,
      });
      ok('Qualification added');
      setQName('');
      setQFrom('');
      setQUntil('');
      load();
    } catch (err) {
      fail(err, 'Could not add qualification');
    }
  }

  async function renewQualification(id) {
    try {
      await api.patch(`/specialists/me/qualifications/${id}`, { validUntil: renew[id] });
      ok('Qualification renewed');
      load();
    } catch (err) {
      fail(err, 'Could not renew');
    }
  }

  async function addAvailability() {
    if (!aStart || !aEnd) {
      setIsError(true);
      setMessage('Choose a start and end time');
      return;
    }
    try {
      await api.post('/specialists/me/availability', {
        startTime: new Date(aStart).toISOString(),
        endTime: new Date(aEnd).toISOString(),
      });
      ok('Availability added');
      setAStart('');
      setAEnd('');
      load();
    } catch (err) {
      fail(err, 'Could not add availability');
    }
  }

  async function removeAvailability(id) {
    try {
      await api.delete(`/specialists/me/availability/${id}`);
      ok('Availability removed');
      load();
    } catch (err) {
      fail(err, 'Could not remove');
    }
  }

  return (
    <div>
      <h3>My Profile</h3>
      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}

      {profile && (
        <>
          <div className="card">
            <strong>{profile.name}</strong>
            <div style={{ fontSize: 13, color: '#52606d' }}>
              Specialist ID {profile.id} | {profile.expertise}
            </div>
          </div>

          <h4>Qualifications</h4>
          {profile.qualifications.length === 0 && (
            <div className="card">
              <p style={{ margin: 0 }}>No qualifications yet. Add one below. You cannot be booked without a valid qualification.</p>
            </div>
          )}
          {profile.qualifications.map((q) => {
            const expired = new Date(q.validUntil) < new Date();
            return (
              <div className="card" key={q.id}>
                <strong>#{q.id} {q.name}</strong>
                {expired && <span className="tag-expired"> EXPIRED</span>}
                <div style={{ fontSize: 13, margin: '4px 0 8px' }}>
                  Valid {q.validFrom.slice(0, 10)} to {q.validUntil.slice(0, 10)}
                </div>
                <input
                  type="date"
                  value={renew[q.id] || ''}
                  onChange={(e) => setRenew({ ...renew, [q.id]: e.target.value })}
                  style={{ marginRight: 8 }}
                />
                <button onClick={() => renewQualification(q.id)}>Renew until this date</button>
              </div>
            );
          })}

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Add a qualification</h4>
            <input
              placeholder="Qualification name"
              value={qName}
              onChange={(e) => setQName(e.target.value)}
              style={{ display: 'block', marginBottom: 8, width: '100%' }}
            />
            <label style={{ fontSize: 13 }}>Valid from</label>
            <input type="date" value={qFrom} onChange={(e) => setQFrom(e.target.value)} style={{ display: 'block', marginBottom: 8 }} />
            <label style={{ fontSize: 13 }}>Valid until</label>
            <input type="date" value={qUntil} onChange={(e) => setQUntil(e.target.value)} style={{ display: 'block', marginBottom: 8 }} />
            <button onClick={addQualification}>Add qualification</button>
          </div>

          <h4>My availability</h4>
          {profile.availabilities.length === 0 && (
            <div className="card">
              <p style={{ margin: 0 }}>No upcoming availability. Managers can only book you in periods you mark as available.</p>
            </div>
          )}
          {profile.availabilities.map((a) => (
            <div className="card" key={a.id}>
              {fmt(a.startTime)} to {fmt(a.endTime)}{' '}
              <button className="btn-danger" onClick={() => removeAvailability(a.id)}>
                Remove
              </button>
            </div>
          ))}

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Add availability</h4>
            <label style={{ fontSize: 13 }}>From</label>
            <input type="datetime-local" value={aStart} onChange={(e) => setAStart(e.target.value)} style={{ display: 'block', marginBottom: 8 }} />
            <label style={{ fontSize: 13 }}>To</label>
            <input type="datetime-local" value={aEnd} onChange={(e) => setAEnd(e.target.value)} style={{ display: 'block', marginBottom: 8 }} />
            <button onClick={addAvailability}>Add availability</button>
          </div>

          <h4>My upcoming bookings</h4>
          {profile.bookings.length === 0 && (
            <div className="card"><p style={{ margin: 0 }}>No upcoming bookings.</p></div>
          )}
          {profile.bookings.map((b) => (
            <div className="card" key={b.id}>
              {fmt(b.startTime)} to {fmt(b.endTime)}
            </div>
          ))}
        </>
      )}
    </div>
  );
}