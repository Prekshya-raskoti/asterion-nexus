import { useState, useEffect, useRef } from 'react';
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
import MyProfile from './pages/MyProfile';
import ConfirmModal from './components/ConfirmModal';
import Procedures from './pages/Procedures';

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user') || 'null')
  );
  const [page, setPage] = useState('home');
  const [pageFilter, setPageFilter] = useState(null);
  const [showLogout, setShowLogout] = useState(false);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState('');
  const lastUnread = useRef(null);

  function goTo(name, filter) {
    setPage(name);
    setPageFilter(filter || null);
  }

  async function refreshUnread() {
    try {
      const r = await api.get('/notifications');
      const count = r.data.unread;
      if (lastUnread.current === null && count > 0) {
        setToast(`You have ${count} unread notification${count > 1 ? 's' : ''}`);
      } else if (lastUnread.current !== null && count > lastUnread.current) {
        setToast(r.data.items[0]?.message || 'You have a new notification');
      }
      lastUnread.current = count;
      setUnread(count);
    } catch {
    }
  }

  useEffect(() => {
    if (!user) return;
    refreshUnread();
    const timer = setInterval(refreshUnread, 30000);
    return () => clearInterval(timer);
  }, [user, page]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  function logout() {
    localStorage.clear();
    setUser(null);
    goTo('home');
    setUnread(0);
    setToast('');
    lastUnread.current = null;
    setShowLogout(false);
  }

  if (!user) return <Login onLogin={setUser} />;

  const isAdmin = user.role === 'admin';
  const isSpecialist = user.role === 'specialist';
  const canReview = ['reviewer', 'admin'].includes(user.role);
  const canBook = ['manager', 'admin'].includes(user.role);
  const canException = ['engineer', 'manager', 'admin'].includes(user.role);
  const canInspect = ['engineer', 'manager', 'client', 'admin'].includes(user.role);
  const canProcedures = ['steward', 'engineer', 'manager', 'admin'].includes(user.role);

  function tab(name, label, badge) {
    return (
      <button
        className={page === name ? 'active' : ''}
        onClick={() => goTo(name)}
      >
        {label}
        {badge > 0 && <span className="nav-badge">{badge > 9 ? '9+' : badge}</span>}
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
          {canProcedures && tab('procedures', 'Procedures')}
          {canInspect && tab('inspections', 'Inspections')}
          {tab('notifications', 'Notifications', unread)}
          {isSpecialist && tab('profile', 'My Profile')}
          {isAdmin && tab('users', 'Manage Users')}
          {isAdmin && tab('audit', 'Audit Log')}
          <button className="logout-btn" onClick={() => setShowLogout(true)}>
            Logout
          </button>
        </div>
      </div>

      {toast && (
        <div
          className="toast"
          onClick={() => {
            goTo('notifications');
            setToast('');
          }}
        >
          <div style={{ flex: 1 }}>
            <div className="toast-title">New notification</div>
            {toast}
          </div>
          <button
            className="toast-close"
            onClick={(e) => {
              e.stopPropagation();
              setToast('');
            }}
          >
            x
          </button>
        </div>
      )}

      <div className="container">
        {page === 'home' && <Home user={user} go={goTo} unread={unread} />}
        {page === 'documents' && (
          <Documents key={pageFilter || 'all'} user={user} initialStatus={pageFilter} />
        )}
        {page === 'reviews' && canReview && <Reviews />}
        {page === 'booking' && canBook && <Booking />}
        {page === 'exceptions' && canException && <Exceptions user={user} />}
        {page === 'procedures' && canProcedures && <Procedures user={user} />}
        {page === 'inspections' && canInspect && <Inspections user={user} />}
        {page === 'notifications' && (
          <Notifications
            onChange={() => {
              setUnread(0);
              lastUnread.current = 0;
            }}
          />
        )}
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