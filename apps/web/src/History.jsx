// What the clinic holds from this patient, newest first.
import Trends from './Trends.jsx';

const VIA = { phr: 'this app', cip: 'chat' };

export default function History({ entries, fresh, why }) {
  return (
    <section>
      <h2>Your history</h2>
      {!fresh && <p role="status">{why} This is the last history received.</p>}
      {!entries.length && <p>Nothing sent yet.</p>}
      <Trends entries={entries} />
      <ul>
        {entries.map((e) => (
          <li key={e.id}>
            {new Date(e.effective).toLocaleString()}: {e.label} {e.value} {e.unit} (from {VIA[e.channel] || e.channel})
            {e.enteredInError && ' Struck out by the clinic.'}
          </li>
        ))}
      </ul>
    </section>
  );
}
