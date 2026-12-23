import { useEffect, useState } from 'react';
import { api } from './api.js';

const W = 320;
const H = 120;
const PAD = 8;

// a line from the lowest to the highest value; no bands or colours that would read as advice
function Trend({ label, unit, points }) {
  const times = points.map((p) => Date.parse(p.effective));
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const x = (t) => PAD + (times.at(-1) === times[0] ? 0.5 : (t - times[0]) / (times.at(-1) - times[0])) * (W - 2 * PAD);
  const y = (v) => H - PAD - (high === low ? 0.5 : (v - low) / (high - low)) * (H - 2 * PAD);
  const day = (p) => new Date(p.effective).toLocaleDateString();
  const name = unit ? `${label} (${unit})` : label;

  return (
    <figure>
      <figcaption>{name}: {points.length === 1 ? `${values[0]} on ${day(points[0])}` : `lowest ${low}, highest ${high}, latest ${values.at(-1)}, from ${day(points[0])} to ${day(points.at(-1))}`}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label={`${name} over time`}>
        <polyline fill="none" stroke="currentColor" points={points.map((p, i) => `${x(times[i])},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => <circle key={i} cx={x(times[i])} cy={y(p.value)} r="3"><title>{`${day(p)}: ${p.value} ${unit || ''}`}</title></circle>)}
      </svg>
    </figure>
  );
}

// entries is only here to fetch again when the history changes
export default function Trends({ entries }) {
  const [series, setSeries] = useState([]);
  useEffect(() => { api('/history/trends').then((r) => setSeries(r.series), () => {}); }, [entries]);
  return series.map((s) => <Trend key={`${s.label} ${s.unit}`} {...s} />);
}
