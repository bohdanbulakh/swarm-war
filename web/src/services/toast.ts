import { createStore } from '../lib/store';

export const toast = createStore<{ text: string | null }>({ text: null });

let timer: ReturnType<typeof setTimeout> | undefined;
export function showToast(text: string): void {
  toast.set({ text });
  clearTimeout(timer);
  timer = setTimeout(() => toast.set({ text: null }), 3500);
}
