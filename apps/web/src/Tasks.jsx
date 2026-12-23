import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Entry from './Entry.jsx';
import Unsent from './Unsent.jsx';
import { localDay } from './when.js';

export default function Tasks() {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [unsent, setUnsent] = useState([]);
  const check = useCallback(() => api('/entries/unsent').then((r) => setUnsent(r.entries), () => {}), []);
  useEffect(() => { api('/tasks').then(setState, (e) => setError(e.message)); check(); }, [check]);
  if (!state) return error ? <p role="alert">{error}</p> : <p>Loading your tasks.</p>;
  const today = localDay();
  const open = state.tasks.filter((t) => t.start <= today && (!t.end || t.end >= today));

  return (
    <>
      <section>
        <h2>Your tasks</h2>
        {!state.fresh && <p role="status">{state.why} This is the last list received.</p>}
        {!open.length && <p>Nothing to enter today.</p>}
        {open.map((t) => <Entry key={t.assignmentId} task={t} onSaved={check} />)}
      </section>
      <Unsent entries={unsent} onSend={check} />
    </>
  );
}
