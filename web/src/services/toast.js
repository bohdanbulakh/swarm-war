import { createStore } from '../lib/store.js';

export const toast = createStore({ text: null });

let timer = null;
export function showToast(text) {
  toast.set({ text });
  clearTimeout(timer);
  timer = setTimeout(() => toast.set({ text: null }), 3500);
}
