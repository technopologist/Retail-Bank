import React, { useEffect, useState } from 'react';
import * as api from '../api.js';

export default function Chequebook({ user }) {
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [leaves, setLeaves] = useState(25);
  const [requests, setRequests] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = () => api.listChequebookRequests().then(setRequests);
  useEffect(() => {
    api.getAccounts().then((a) => {
      const cur = a.filter((x) => x.type.startsWith('Current'));
      setAccounts(cur); setAccountId(cur[0]?.id || '');
    });
    refresh();
  }, [user]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setErr('');
    try {
      await api.submitChequebookRequest({ accountId, leaves: Number(leaves) });
      setMsg('Chequebook requested. It will be posted to your registered address.');
    } catch (err) { setErr(err.message); }
    await refresh(); setBusy(false);
  }

  return (
    <>
      <h2>Order Chequebook</h2>
      {accounts.length === 0 ? <p className="muted">No eligible current account.</p> : (
        <form onSubmit={submit}>
          <label>Account
            <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.type} {a.number}</option>)}
            </select>
          </label>
          <label>Number of leaves
            <select value={leaves} onChange={(e) => setLeaves(e.target.value)}>
              <option value="25">25</option><option value="50">50</option>
            </select>
          </label>
          {msg && <div className="msg ok">{msg}</div>}
        {err && <div className="msg error">{err}</div>}
          <button className="primary" disabled={busy}>Request chequebook</button>
        </form>
      )}
      <h3>Your requests</h3>
      {requests.length === 0 ? <p className="muted">None yet.</p> : (
        <table>
          <thead><tr><th>Ref</th><th>Account</th><th>Leaves</th><th>Status</th></tr></thead>
          <tbody>{requests.map((r) => (
            <tr key={r.id}><td>{r.id}</td><td>{r.accountId}</td><td>{r.leaves}</td><td><span className="badge">{r.status}</span></td></tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
