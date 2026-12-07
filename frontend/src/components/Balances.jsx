import React, { useEffect, useState } from 'react';
import * as api from '../api.js';

const money = (n) => n.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' });

export default function Balances({ user }) {
  const [accounts, setAccounts] = useState(null);
  useEffect(() => { api.getAccounts().then(setAccounts); }, [user]);

  if (!accounts) return <p>Loading…</p>;
  const total = accounts.reduce((s, a) => s + a.balance, 0);
  return (
    <>
      <h2>Account Balances</h2>
      <table>
        <thead><tr><th>Account</th><th>Number</th><th className="num">Balance</th></tr></thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}><td>{a.type}</td><td>{a.number}</td><td className="num">{money(a.balance)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan="2">Total</td><td className="num">{money(total)}</td></tr></tfoot>
      </table>
    </>
  );
}
