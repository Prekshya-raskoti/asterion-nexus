import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Booking() {
  const [specialists, setSpecialists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [skill, setSkill] = useState('');
  const [specialistId, setSpecialistId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function search() {
    setLoading(true);
    try {
      const res = await api.get('/bookings/specialists', { params: { skill } });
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

  async function book() {
    if (!specialistId || !startTime || !endTime) {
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
        specialistId: Number(specialistId),
        projectId: 1,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      setIsError(false);
      setMessage('Booking confirmed');
      setStartTime('');
      setEndTime('');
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
          <p style={{ margin: 0 }}>
            Loading... the server may take up to a minute to wake up.
          </p>
        </div>
      )}

      {!loading && specialists.length === 0 && (
        <div className="card">
          <p style={{ margin: 0 }}>
            {skill
              ? `No specialist found for "${skill}". Try a different skill.`
              : 'No specialists are registered yet.'}
          </p>
        </div>
      )}

      {specialists.map((s) => (
        <div className="card" key={s.id}>
          <label>
            <input
              type="radio"
              name="specialist"
              onChange={() => setSpecialistId(s.id)}
            />{' '}
            <strong>{s.name}</strong> - {s.expertise}
          </label>
          <div style={{ fontSize: 13, marginTop: 6 }}>
            {s.qualifications.length === 0 && (
              <div className="msg-error">No qualifications on file</div>
            )}
            {s.qualifications.map((q) => {
              const expired = new Date(q.validUntil) < new Date();
              return (
                <div key={q.id} className={expired ? 'msg-error' : ''}>
                  {q.name} (valid until {q.validUntil.slice(0, 10)})
                  {expired && ' - EXPIRED'}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {specialists.length > 0 && (
        <div className="card">
          <label>
            Start:{' '}
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </label>
          <br />
          <br />
          <label>
            End:{' '}
            <input
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </label>
          <br />
          <br />
          <button onClick={book}>Book specialist</button>
          {message && (
            <p className={isError ? 'msg-error' : 'msg-ok'}>{message}</p>
          )}
        </div>
      )}
    </div>
  );
}