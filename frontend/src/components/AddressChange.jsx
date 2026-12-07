import React, { useEffect, useState } from 'react';
import * as api from '../api.js';

export default function AddressChange({ user }) {
  const [current, setCurrent] = useState(null);
  const [form, setForm] = useState({ line1: '', city: '', postcode: '' });
  const [requests, setRequests] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = () => api.listAddressRequests().then(setRequests);
  useEffect(() => { api.getProfile().then((p) => setCurrent(p.address)); refresh(); }, [user]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(''); setErr('');
    try {
      await api.submitAddressChange(form);
      setForm({ line1: '', city: '', postcode: '' });
      setMsg('Address change request submitted. It is pending review.');
    } catch (err) { setErr(err.message); }
    await refresh(); setBusy(false);
  }

  return (
    <>
      <h2>Change Address</h2>
      {current && <p className="muted">Current address: {current.line1}, {current.city}, {current.postcode}</p>}
      <form onSubmit={submit}>
        <label>Address line<input value={form.line1} onChange={set('line1')} required /></label>
        <label>City<input value={form.city} onChange={set('city')} required /></label>
        <label>Postcode<input value={form.postcode} onChange={set('postcode')} required /></label>
        {msg && <div className="msg ok">{msg}</div>}
        {err && <div className="msg error">{err}</div>}
        <button className="primary" disabled={busy}>Submit request</button>
      </form>
      <h3>Your requests</h3>
      {requests.length === 0 ? <p className="muted">None yet.</p> : (
        <table>
          <thead><tr><th>Ref</th><th>New address</th><th>Status</th></tr></thead>
          <tbody>{requests.map((r) => (
            <tr key={r.id}><td>{r.id}</td><td>{r.address.line1}, {r.address.city}, {r.address.postcode}</td><td><span className="badge">{r.status}</span></td></tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
