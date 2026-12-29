import { useState, useEffect } from 'react';
import api from './api/api';
import Login from './pages/Login';
import Home from './pages/Home';
import Documents from './pages/Documents';
import Reviews from './pages/Reviews';
import Booking from './pages/Booking';
import Exceptions from './pages/Exceptions';
import Inspections from './pages/Inspections';
import Users from './pages/Users';
import Notifications from './pages/Notifications';
import AuditLog from './pages/AuditLog';
import ConfirmModal from './components/ConfirmModal';
import MyProfile from './pages/MyProfile';

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user') || 'null')
  );
  const [page, setPage] = useState('home');
  const [showLogout, setShowLogout] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    api
      .get('/notifications')
      .then((r) => setUnread(r.data.unread))
      .catch(() => {});
  }, [user, page]);

  function logout() {
    localStorage.clear();
    setUser(null);
    setPage('home');
    setUnread(0);
    setShowLogout(false);
  }

  if (!user) return <Login onLogin={setUser} />;

  const isAdmin = user.role === 'admin';
  const isSpecialist = user.role === 'specialist';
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
          {tab('notifications', unread > 0 ? `Notifications (${unread})` : 'Notifications')}
          {isSpecialist && tab('profile', 'My Profile')}
          {isAdmin && tab('users', 'Manage Users')}
          {isAdmin && tab('audit', 'Audit Log')}
          <button className="btn-danger" onClick={() => setShowLogout(true)}>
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
        {page === 'notifications' && <Notifications onChange={() => setUnread(0)} />}
        {page === 'profile' && isSpecialist && <MyProfile />}
        {page === 'users' && isAdmin && <Users currentUser={user} />}
        {page === 'audit' && isAdmin && <AuditLog />}
      </div>

      {showLogout && (
        <ConfirmModal
          title="Log out?"
          message="Are you sure you want to log out of Asterion Nexus?"
          confirmText="Log out"
          onConfirm={logout}
          onCancel={() => setShowLogout(false)}
        />
      )}
    </div>
  );
}