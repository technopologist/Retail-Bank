import React, { useEffect, useState } from 'react';
import * as api from './api.js';
import Login from './components/Login.jsx';
import Balances from './components/Balances.jsx';
import AddressChange from './components/AddressChange.jsx';
import Chequebook from './components/Chequebook.jsx';
import Support from './components/Support.jsx';

const TABS = [
  ['balances', 'Account Balances'],
  ['address', 'Change Address'],
  ['chequebook', 'Order Chequebook'],
  ['support', 'Support'],
];

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('balances');
  const [checking, setChecking] = useState(true);

  useEffect(() => { api.me().then(setUser).catch(() => {}).finally(() => setChecking(false)); }, []);

  async function logout() { await api.logout().catch(() => {}); setUser(null); }

  if (checking) return null;
  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="app">
      <header className="topbar">
        <h1>🏦 Retail Bank</h1>
        <div>
          <span className="muted">Signed in as {user.name}</span>
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </header>
      <nav className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      <main className="card">
        {tab === 'balances' && <Balances user={user} />}
        {tab === 'address' && <AddressChange user={user} />}
        {tab === 'chequebook' && <Chequebook user={user} />}
        {tab === 'support' && <Support />}
      </main>
    </div>
  );
}
