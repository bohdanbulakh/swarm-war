import { auth } from '../services/auth.js';

/** A call to the game server's HTTP API. Errors carry the server's code (e.g. nameTaken) or serverError. */
export async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json' };
  const { token } = auth.get();
  if (token) headers.authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error('serverError');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.code ?? (response.status >= 500 ? 'serverError' : 'unknown'));
  return body;
}
