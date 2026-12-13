import { api } from '../lib/api';
import { createStore } from '../lib/store';
import type { Session, User } from '../types/protocol';
import type { Page } from './router';

/** The account: the token is kept between visits, the user is loaded from the server. */
export const auth = createStore<{ token: string | null; user: User | null }>({
  token: localStorage.getItem('token'),
  user: null,
});

export function saveSession(session: Session): void {
  localStorage.setItem('token', session.token);
  auth.set({ token: session.token, user: session.user });
}

export function signOut(): void {
  localStorage.removeItem('token');
  auth.set({ token: null, user: null });
}

export function updateUser(patch: Partial<User>): void {
  const { user } = auth.get();
  if (user) auth.set({ user: { ...user, ...patch } });
}

export async function loadUser(): Promise<void> {
  if (!auth.get().token) return;
  try {
    auth.set({ user: await api<User>('/me') });
  } catch (error) {
    if ((error as Error).message !== 'serverError') signOut();
  }
}

export type AuthMode = Page.Login | Page.Register;

export async function signIn(mode: AuthMode, name: string, password: string): Promise<void> {
  saveSession(await api<Session>(`/auth/${mode}`, { method: 'POST', body: JSON.stringify({ name, password }) }));
}
