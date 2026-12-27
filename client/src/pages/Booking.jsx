import { useState, useEffect } from 'react';
import api from '../api/api';

export default function Booking() {
  const [specialists, setSpecialists] = useState([]);
  const [skill, setSkill] = useState('');
  const [specialistId, setSpecialistId] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function search() {
    try {
      const res = await api.get('/bookings/specialists', { params: { skill } });
      setSpecialists(res.data);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Search failed');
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
    try {
      await api.post('/bookings', {
        specialistId: Number(specialistId),
        projectId: 1,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
      });
      setIsError(false);
      setMessage('Booking confirmed');
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || 'Booking failed');
    }
  }

  return (
    <div>
      <h3>Book a Specialist Now</h3>

      <div style={{ marginBottom: 12 }}>
        <input
          placeholder="Search by skill"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          style={{ marginRight: 8 }}
        />
        <button onClick={search}>Search</button>
      </div>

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
            {s.qualifications.map((q) => (
              <div key={q.id}>
                {q.name} (valid until {q.validUntil.slice(0, 10)})
              </div>
            ))}
          </div>
        </div>
      ))}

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
    </div>
  );
}