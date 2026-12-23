import { useEffect, useState } from 'react';
import { api } from './api.js';

// children are the entry screens: they are not drawn until the notice is accepted
export default function Notice({ children }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/notice').then(setState, (e) => setError(e.message)); }, []);
  const accept = () => api('/notice', {}).then(() => setState({ ...state, accepted: true }), (e) => setError(e.message));
  if (!state) return error ? <p role="alert">{error}</p> : null;

  return (
    <>
      <aside>
        <h2>Before you enter anything</h2>
        {state.notice.map((line) => <p key={line}>{line}</p>)}
        {!state.accepted && <button type="button" onClick={accept}>I have read this</button>}
        {error && <p role="alert">{error}</p>}
      </aside>
      {state.accepted && children}
    </>
  );
}
