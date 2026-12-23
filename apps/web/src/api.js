export async function api(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      signal: AbortSignal.timeout(20000),
      ...(body !== undefined && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    });
  } catch {
    throw new Error('The server cannot be reached.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data;
}
