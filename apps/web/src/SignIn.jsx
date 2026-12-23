import { useState } from 'react';
import { api } from './api.js';

export default function SignIn({ onDone }) {
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try { await api('/auth/login', form); await onDone(); } catch (err) { setError(err.message); }
  };

  return (
    <form onSubmit={submit}>
      <h2>Sign in</h2>
      <label>User name <input value={form.username} onChange={set('username')} autoComplete="username" required /></label>
      <label>Password <input type="password" value={form.password} onChange={set('password')} autoComplete="current-password" required /></label>
      <button>Sign in</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
