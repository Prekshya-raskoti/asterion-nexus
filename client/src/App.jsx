import { useState } from 'react';
import Login from './pages/Login';
import Documents from './pages/Documents';
import Reviews from './pages/Reviews';
import Booking from './pages/Booking';

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user') || 'null')
  );
  const [page, setPage] = useState('documents');

  function logout() {
    localStorage.clear();
    setUser(null);
  }

  if (!user) return <Login onLogin={setUser} />;

  const canReview = ['reviewer', 'admin'].includes(user.role);
  const canBook = ['manager', 'admin'].includes(user.role);

  return (
    <div style={{ padding: 16 }}>
      <h2>Welcome, {user.name} ({user.role})</h2>
      <button onClick={() => setPage('documents')}>Documents</button>{' '}
      {canReview && <button onClick={() => setPage('reviews')}>Pending Reviews</button>}{' '}
      {canBook && <button onClick={() => setPage('booking')}>Book Specialist</button>}{' '}
      <button onClick={logout}>Logout</button>
      <hr />
      {page === 'documents' && <Documents user={user} />}
      {page === 'reviews' && canReview && <Reviews />}
      {page === 'booking' && canBook && <Booking />}
    </div>
  );
}