import { useState, useEffect } from 'react';
import api from '../api/api';

const ROLE_LABEL = {
  admin: 'Administrator',
  engineer: 'Engineer',
  steward: 'Knowledge Steward',
  reviewer: 'Reviewer',
  manager: 'Project Manager',
  specialist: 'Specialist',
  client: 'Client Representative',
};

const ACTIONS = {
  admin: [
    { page: 'users', title: 'Manage Users', desc: 'Create users, change roles, reset passwords' },
    { page: 'audit', title: 'Audit Log', desc: 'See who did what and when' },
    { page: 'reviews', title: 'Pending Reviews', desc: 'Review document versions' },
    { page: 'documents', title: 'Documents', desc: 'Browse all documents' },
  ],
  engineer: [
    { page: 'documents', title: 'Find a document', desc: 'Search approved procedures and guidance' },
    { page: 'exceptions', title: 'Request an exception', desc: 'Ask to use an alternative procedure' },
    { page: 'inspections', title: 'Record an inspection', desc: 'Save findings and upload evidence' },
  ],
  steward: [
    { page: 'documents', title: 'Upload or update documents', desc: 'Add documents and submit new versions' },
    { page: 'notifications', title: 'Review feedback', desc: 'See reviewer decisions and notes' },
  ],
  reviewer: [
    { page: 'reviews', title: 'Pending Reviews', desc: 'Approve, reject or request changes' },
    { page: 'documents', title: 'Documents', desc: 'Browse all documents' },
  ],
  manager: [
    { page: 'booking', title: 'Book a specialist', desc: 'Check qualifications and availability' },
    { page: 'exceptions', title: 'Exception requests', desc: 'Approve or reject requests' },
    { page: 'inspections', title: 'Inspection records', desc: 'View findings and evidence' },
  ],
  specialist: [
    { page: 'profile', title: 'My Profile', desc: 'Keep qualifications and availability up to date' },
    { page: 'notifications', title: 'Notifications', desc: 'See when you are booked' },
  ],
  client: [
    { page: 'documents', title: 'Documents', desc: 'View approved documents' },
    { page: 'inspections', title: 'Inspection records', desc: 'View findings and evidence' },
  ],
};

async function get(url) {
  try {
    return (await api.get(url)).data;
  } catch {
    return null;
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Home({ user, go, unread }) {
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const s = [];
      const role = user.role;

      const docs = await get('/documents');
      if (docs) {
        // withdrawn document ganne haina
        const latest = docs
          .map((d) => d.versions[0])
          .filter((v) => v && v.status !== 'withdrawn');

        s.push({ label: 'Documents', value: latest.length, page: 'documents' });
        s.push({
          label: 'Approved',
          value: latest.filter((v) => v.status === 'approved').length,
          tone: 'good',
          page: 'documents',
          filter: 'approved',
        });
        if (role === 'steward' || role === 'admin') {
          s.push({
            label: 'Need your action',
            value: latest.filter((v) => ['changes_requested', 'rejected'].includes(v.status)).length,
            tone: 'danger',
            page: 'documents',
            filter: 'needs_action',
          });
          s.push({
            label: 'Waiting for review',
            value: latest.filter((v) => v.status === 'pending').length,
            tone: 'warn',
            page: 'documents',
            filter: 'pending',
          });
        }
      }

      if (role === 'reviewer' || role === 'admin') {
        const p = await get('/reviews/pending');
        if (p) s.push({ label: 'Pending reviews', value: p.length, tone: 'warn', page: 'reviews' });
      }

      if (role === 'manager' || role === 'admin') {
        const e = await get('/exceptions/pending');
        if (e) s.push({ label: 'Exception requests', value: e.length, tone: 'warn', page: 'exceptions' });
      }
      if (role === 'manager') {
        const sp = await get('/specialists');
        if (sp) s.push({ label: 'Specialists', value: sp.length, page: 'booking' });
      }

      if (role === 'engineer') {
        const pr = await get('/procedures');
        if (pr) s.push({ label: 'Approved procedures', value: pr.length, page: 'exceptions' });
      }

      if (role === 'specialist') {
        const me = await get('/specialists/me');
        if (me) {
          const expired = me.qualifications.filter((q) => new Date(q.validUntil) < new Date()).length;
          s.push({ label: 'Expired qualifications', value: expired, tone: expired ? 'danger' : 'good', page: 'profile' });
          s.push({ label: 'Upcoming bookings', value: me.bookings.length, page: 'profile' });
          s.push({ label: 'Availability slots', value: me.availabilities.length, page: 'profile' });
        }
      }

      if (role === 'admin') {
        const u = await get('/users');
        if (u) s.push({ label: 'Users', value: u.length, page: 'users' });
      }

      setStats(s);
      setLoading(false);
    }
    load();
  }, [user.role]);

  const actions = ACTIONS[user.role] || [];

  return (
    <div>
      <div className="hero">
        <h2>
          {greeting()}, {user.name.split(' ')[0]}
        </h2>
        <div className="hero-sub">
          {new Date().toLocaleDateString('en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </div>
        <span className="role-pill">{ROLE_LABEL[user.role] || user.role}</span>
      </div>

      <div className="section-title">Overview</div>
      <div className="stat-grid">
        <div
          className={`stat ${unread > 0 ? 'danger' : ''}`}
          onClick={() => go('notifications')}
        >
          <div className="num">{unread}</div>
          <div className="lbl">Unread notifications</div>
        </div>
        {loading && (
          <div className="stat">
            <div className="lbl">Loading...</div>
          </div>
        )}
        {stats.map((st) => (
          <div
            key={st.label}
            className={`stat ${st.tone || ''}`}
            onClick={() => go(st.page, st.filter)}
          >
            <div className="num">{st.value}</div>
            <div className="lbl">{st.label}</div>
          </div>
        ))}
      </div>

      <div className="section-title">What you can do</div>
      <div className="action-grid">
        {actions.map((a) => (
          <div key={a.title} className="action" onClick={() => go(a.page)}>
            <div className="a-title">{a.title}</div>
            <div className="a-desc">{a.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}