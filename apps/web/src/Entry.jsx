import { useState } from 'react';
import Field from './Field.jsx';
import { localMinute } from './when.js';

// the entry form of one task
export default function Entry({ task }) {
  const { field, start, end } = task;
  const [value, setValue] = useState('');
  const [when, setWhen] = useState(localMinute);
  const now = localMinute();
  const last = end && `${end}T23:59` < now ? `${end}T23:59` : now;

  return (
    <form onSubmit={(e) => e.preventDefault()}>
      <h3>{field.label}</h3>
      <p>{task.formTitle}. Asked: {task.frequency}.</p>
      <label>{field.unit ? `Value (${field.unit})` : 'Value'} <Field field={field} value={value} onChange={setValue} /></label>
      <label>Taken at <input type="datetime-local" value={when} min={`${start}T00:00`} max={last} onChange={(e) => setWhen(e.target.value)} required /></label>
    </form>
  );
}
