import { useState } from 'react';
import Login from './pages/Login';
import Home from './pages/Home';
import Documents from './pages/Documents';
import Reviews from './pages/Reviews';
import Booking from './pages/Booking';
import Exceptions from './pages/Exceptions';
import Inspections from './pages/Inspections';

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user') || 'null')
  );
  const [page, setPage] = useState('home');

  function logout() {
    if (!window.confirm('Are you sure you want to log out?')) return;
    localStorage.clear();
    setUser(null);
    setPage('home');
  }

  if (!user) return <Login onLogin={setUser} />;

  const canReview = ['reviewer', 'admin'].includes(user.role);
  const canBook = ['manager', 'admin'].includes(user.role);
  const canException = ['engineer', 'manager', 'admin'].includes(user.role);
  const canInspect = ['engineer', 'manager', 'client', 'admin'].includes(user.role);

  function tab(name, label) {
    return (
      <button
        className={page === name ? 'active' : ''}
        onClick={() => setPage(name)}
      >
        {label}
      </button>
    );
  }

  return (
    <div>
      <div className="navbar">
        <h2>Asterion Nexus</h2>
        <div className="role">
          {user.name} ({user.role})
        </div>
        <div className="nav-buttons">
          {tab('home', 'Home')}
          {tab('documents', 'Documents')}
          {canReview && tab('reviews', 'Pending Reviews')}
          {canBook && tab('booking', 'Book Specialist')}
          {canException && tab('exceptions', 'Exceptions')}
          {canInspect && tab('inspections', 'Inspections')}
          <button className="btn-danger" onClick={logout}>
            Logout
          </button>
        </div>
      </div>

      <div className="container">
        {page === 'home' && <Home user={user} go={setPage} />}
        {page === 'documents' && <Documents user={user} />}
        {page === 'reviews' && canReview && <Reviews />}
        {page === 'booking' && canBook && <Booking />}
        {page === 'exceptions' && canException && <Exceptions user={user} />}
        {page === 'inspections' && canInspect && <Inspections user={user} />}
      </div>
    </div>
  );
}