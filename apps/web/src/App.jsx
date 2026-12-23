import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Join from './Join.jsx';
import Notice from './Notice.jsx';
import SignIn from './SignIn.jsx';
import Tasks from './Tasks.jsx';

export default function App() {
  const [me, setMe] = useState(null);
  const load = useCallback(() => api('/auth/me').then(setMe, () => setMe(null)), []);
  useEffect(() => { load(); }, [load]);
  const signOut = () => api('/auth/logout', {}).finally(load);

  return (
    <main>
      <h1>Vibe Rounds PHR</h1>
      <p>Demo data only. Not for clinical use.</p>
      {me ? (
        <>
          <p>Signed in as {me.username} <button type="button" onClick={signOut}>Sign out</button></p>
          <Notice><Tasks /></Notice>
        </>
      ) : <><SignIn onDone={load} /><Join /></>}
    </main>
  );
}
