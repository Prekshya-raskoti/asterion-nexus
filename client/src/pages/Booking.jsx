import { useState, useEffect } from 'react';
import api from '../api/api';

const fmt = (d) =>
  new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function Booking() {
  const [specialists, setSpecialists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [skill, setSkill] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function search() {
    setLoading(true);
    try {
      const res = await api.get('/specialists', { params: { skill } });
      setSpecialists(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    search();
  }, []);

  const selected = specialists.find((s) => s.id === selectedId);

  async function book() {
    if (!selectedId || !startTime || !endTime) {
      setIsError(true);
      setMessage('Select a specialist, start and end time');
      return;
    }
    if (new Date(startTime) >= new Date(endTime)) {
      setIsError(true);
      setMessage('End time must be after the start time');
      return;
    }
    try {
      await api.post('/bookings', {
        specialistId: selectedId,
        projectId: 1,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      setIsError(false);
      setMessage('Booking confirmed');
      setStartTime('');
      setEndTime('');
      search();
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Booking failed');
    }
  }

  return (
    <div>
      <h3>Book a Specialist</h3>

      <div style={{ marginBottom: 12 }}>
        <input
          placeholder="Search by skill"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          style={{ marginRight: 8 }}
        />
        <button onClick={search}>Search</button>
      </div>

      {loading && (
        <div className="card">
          <p style={{ margin: 0 }}>Loading... the server may take up to a minute to wake up.</p>
        </div>
      )}

      {!loading && specialists.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            {skill ? `No specialist found for "${skill}".` : 'No specialists are registered yet.'}
          </p>
        </div>
      )}

      {specialists.map((s) => {
        const isSel = s.id === selectedId;
        return (
          <div className={`card selectable ${isSel ? 'selected' : ''}`} key={s.id}>
            <strong>{s.name}</strong>{' '}
            <span style={{ fontSize: 13, color: '#52606d' }}>
              (ID {s.id}) | {s.expertise}
            </span>

            <div style={{ marginTop: 8 }}>
              <strong style={{ fontSize: 13 }}>Qualifications</strong>
              {s.qualifications.length === 0 && (
                <div className="slot tag-expired">No qualifications on file</div>
              )}
              {s.qualifications.map((q) => {
                const expired = new Date(q.validUntil) < new Date();
                return (
                  <div className="slot" key={q.id}>
                    #{q.id} {q.name}: {q.validFrom.slice(0, 10)} to {q.validUntil.slice(0, 10)}
                    {expired && <span className="tag-expired"> EXPIRED</span>}
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: 8 }}>
              <strong style={{ fontSize: 13 }}>Available</strong>
              {s.availabilities.length === 0 && <div className="slot">No availability added</div>}
              {s.availabilities.map((a) => (
                <div className="slot" key={a.id}>
                  {fmt(a.startTime)} to {fmt(a.endTime)}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 8 }}>
              <strong style={{ fontSize: 13 }}>Already booked</strong>
              {s.bookings.length === 0 && <div className="slot">No upcoming bookings</div>}
              {s.bookings.map((b) => (
                <div className="slot" key={b.id}>
                  {fmt(b.startTime)} to {fmt(b.endTime)}
                </div>
              ))}
            </div>

            <div style={{ marginTop: 10 }}>
              <button onClick={() => setSelectedId(isSel ? null : s.id)}>
                {isSel ? 'Deselect' : 'Select'}
              </button>
            </div>
          </div>
        );
      })}

      {selected && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Book {selected.name}</h4>
          <label>
            Start: <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </label>
          <br />
          <br />
          <label>
            End: <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </label>
          <br />
          <br />
          <button onClick={book}>Book specialist</button>
        </div>
      )}

      {message && <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>}
    </div>
  );
}