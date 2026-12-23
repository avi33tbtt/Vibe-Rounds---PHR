// The only way the PHR reaches the EMR. Its error texts are written to be shown to the patient.
const problem = (message, status) => Object.assign(new Error(message), { status });

function emrClient(base = process.env.EMR_URL) {
  async function call(method, path, { token, body } = {}) {
    if (!base) throw problem('The clinic connection is not set up.', 503);
    let res;
    let data;
    try {
      res = await fetch(`${base.replace(/\/$/, '')}/api/patient/${path}`, {
        method, signal: AbortSignal.timeout(15000), redirect: 'error',
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
        ...(body && { body: JSON.stringify(body) })
      });
      data = await res.json();
    } catch {
      throw problem('The clinic cannot be reached. Try again later.', 503);
    }
    if (!res.ok) throw problem(res.status < 500 ? data.error : 'The clinic cannot be reached. Try again later.', res.status < 500 ? res.status : 503);
    return data;
  }
  return {
    join: (body) => call('POST', 'join', { body }),
    login: (body) => call('POST', 'login', { body }),
    tasks: (token) => call('GET', 'tasks', { token }),
    history: (token) => call('GET', 'history', { token }),
    submit: (token, body) => call('POST', 'submit', { token, body })
  };
}

module.exports = { emrClient };
