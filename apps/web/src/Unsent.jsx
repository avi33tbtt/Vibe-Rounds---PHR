// Values the clinic does not have, each with why.
export default function Unsent({ entries, onSend }) {
  if (!entries.length) return null;
  const item = (e) => (
    <li key={e.id}>
      {e.label}: {e.value} {e.unit}, taken {new Date(e.effective).toLocaleString()}. {e.reason}
    </li>
  );
  const waiting = entries.filter((e) => e.status === 'waiting');
  const rejected = entries.filter((e) => e.status === 'rejected');

  return (
    <section>
      <h2>Not sent to the clinic</h2>
      {waiting.length > 0 && (
        <>
          <p>Saved here and waiting to be sent.</p>
          <ul>{waiting.map(item)}</ul>
          <button type="button" onClick={onSend}>Send now</button>
        </>
      )}
      {rejected.length > 0 && (
        <>
          <p>Not accepted by the clinic. These will not be sent again. Enter the value again if it was wrong.</p>
          <ul>{rejected.map(item)}</ul>
        </>
      )}
    </section>
  );
}
