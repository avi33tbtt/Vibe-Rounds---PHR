import { useState } from 'react';

export default function Join() {
  const [form, setForm] = useState({ code: '', username: '', password: '' });
  const [message, setMessage] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      const res = await fetch('/api/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const body = await res.json();
      setMessage(res.ok ? 'Your account is ready.' : body.error);
    } catch {
      setMessage('The server cannot be reached.');
    }
  };

  return (
    <form onSubmit={submit}>
      <h2>Join</h2>
      <label>Invite code <input value={form.code} onChange={set('code')} required /></label>
      <label>User name <input value={form.username} onChange={set('username')} autoComplete="username" required /></label>
      <label>Password <input type="password" value={form.password} minLength={10} onChange={set('password')} autoComplete="new-password" required /></label>
      <button>Create account</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
