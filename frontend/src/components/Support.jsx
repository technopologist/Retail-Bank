import React, { useRef, useEffect, useState } from 'react';
import * as api from '../api.js';

export default function Support() {
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! Ask me a question about your Retail Bank online banking.' },
  ]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send(e) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText(''); setBusy(true);
    setMessages((m) => [...m, { from: 'me', text: q }]);
    try {
      const { answer } = await api.askSupport(q);
      setMessages((m) => [...m, { from: 'bot', text: answer }]);
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: err.message, error: true }]);
    } finally { setBusy(false); }
  }

  return (
    <>
      <h2>Customer Support</h2>
      <div className="chat">
        {messages.map((m, i) => <div key={i} className={`bubble ${m.from}${m.error ? ' err' : ''}`}>{m.text}</div>)}
        {busy && <div className="bubble bot muted">Looking that up…</div>}
        <div ref={end} />
      </div>
      <form className="chat-form" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question…" maxLength={500} />
        <button className="primary" disabled={busy}>Send</button>
      </form>
    </>
  );
}
