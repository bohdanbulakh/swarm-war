import { api } from '../lib/api.js';
import { createStore } from '../lib/store.js';

/** The account: the token is kept between visits, the user is loaded from the server. */
export const auth = createStore({ token: localStorage.getItem('token'), user: null });

export function saveSession(session) {
  localStorage.setItem('token', session.token);
  auth.set({ token: session.token, user: session.user });
}

export function signOut() {
  localStorage.removeItem('token');
  auth.set({ token: null, user: null });
}

export function updateUser(patch) {
  const { user } = auth.get();
  if (user) auth.set({ user: { ...user, ...patch } });
}

export async function loadUser() {
  if (!auth.get().token) return;
  try {
    auth.set({ user: await api('/me') });
  } catch (error) {
    if (error.message !== 'serverError') signOut();
  }
}

export async function signIn(mode, name, password) {
  saveSession(await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify({ name, password }) }));
}
