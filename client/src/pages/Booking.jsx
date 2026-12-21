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
      <h3>Book a Specialist</h3>

      <input
        placeholder="Search by skill"
        value={skill}
        onChange={(e) => setSkill(e.target.value)}
        style={{ padding: 8, marginRight: 8 }}
      />
      <button onClick={search}>Search</button>

      <ul>
        {specialists.map((s) => (
          <li key={s.id} style={{ marginBottom: 8 }}>
            <label>
              <input
                type="radio"
                name="specialist"
                value={s.id}
                onChange={() => setSpecialistId(s.id)}
              />{' '}
              <strong>{s.name}</strong> - {s.expertise}
            </label>
            <ul>
              {s.qualifications.map((q) => (
                <li key={q.id}>
                  {q.name} (valid until {q.validUntil.slice(0, 10)})
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div style={{ margin: '12px 0' }}>
        <label>
          Start:{' '}
          <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>
        <br />
        <label>
          End:{' '}
          <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
      </div>

      <button onClick={book}>Book specialist</button>

      {message && (
        <p style={{ color: isError ? 'red' : 'green' }}>{message}</p>
      )}
    </div>
  );
}