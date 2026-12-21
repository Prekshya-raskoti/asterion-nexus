import { useState } from 'react';
import Login from './pages/Login';
import Documents from './pages/Documents';

export default function App() {
  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem('user') || 'null')
  );

  function logout() {
    localStorage.clear();
    setUser(null);
  }

  if (!user) return <Login onLogin={setUser} />;

  return (
    <div style={{ padding: 16 }}>
      <h2>Welcome, {user.name} ({user.role})</h2>
      <button onClick={logout}>Logout</button>
      <hr />
      <Documents user={user} />
    </div>
  );
}