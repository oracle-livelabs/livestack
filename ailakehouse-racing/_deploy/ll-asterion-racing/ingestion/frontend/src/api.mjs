const api = '/api/dashboard';

const unavailable = 'Oracle-backed data is unavailable. Start the Asterion backend with its Oracle connection to load dashboard data.';

export async function request(path, options) {
  const headers = new Headers(options?.headers);
  const persona = globalThis.sessionStorage?.getItem('asterion-workshop-persona');
  if (persona) headers.set('X-Asterion-Persona', persona);
  let response;
  try {
    response = await fetch(path.startsWith('/api/') ? path : api + path, { ...options, headers });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new Error(unavailable);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error(unavailable);
  }
  const value = await response.json().catch(() => null);
  if (value === null) throw new Error(unavailable);
  if (!response.ok) {
    throw new Error(typeof value.error === 'string' && value.error ? value.error : unavailable);
  }
  return value;
}
