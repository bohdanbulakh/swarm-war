import { auth } from '../services/auth';

/** A call to the game server's HTTP API. Errors carry the server's code (e.g. nameTaken) or serverError. */
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const { token } = auth.get();
  if (token) headers.authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error('serverError');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.code ?? (response.status >= 500 ? 'serverError' : 'unknown'));
  return body as T;
}
