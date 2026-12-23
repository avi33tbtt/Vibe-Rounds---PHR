import { useState } from 'react';
import { api } from './api.js';
import Field from './Field.jsx';
import { newId } from './id.js';
import { localMinute, withZone } from './when.js';

// the entry form of one task
export default function Entry({ task, onSaved }) {
  const { field, start, end } = task;
  const [value, setValue] = useState('');
  const [when, setWhen] = useState(localMinute);
  // one id until the entry is known to be saved, so pressing Save again does not add a second one
  const [id, setId] = useState(newId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const now = localMinute();
  const last = end && `${end}T23:59` < now ? `${end}T23:59` : now;

  const change = (set) => (next) => { set(next); setId(newId()); setMessage(''); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const saved = await api('/entries', { id, assignmentId: task.assignmentId, value, effective: withZone(when) });
      setMessage({ sent: 'Sent to the clinic.', waiting: `Saved, not sent yet. ${saved.reason || ''}`, rejected: `Not accepted: ${saved.reason}` }[saved.status]);
      setValue('');
      setId(newId());
      onSaved();
    } catch (err) {
      setMessage(`${err.message} Press Save to try again.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <h3>{field.label}</h3>
      <p>{task.formTitle}. Asked: {task.frequency}.</p>
      <label>{field.unit ? `Value (${field.unit})` : 'Value'} <Field field={field} value={value} onChange={change(setValue)} /></label>
      <label>Taken at <input type="datetime-local" value={when} min={`${start}T00:00`} max={last} onChange={(e) => change(setWhen)(e.target.value)} required /></label>
      <button disabled={busy}>Save</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
