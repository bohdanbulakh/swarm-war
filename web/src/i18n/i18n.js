import { createStore, useStore } from '../lib/store.js';
import { texts } from './texts.js';

export const language = createStore({
  lang: localStorage.getItem('lang') ?? (/^uk\b/i.test(navigator.language) ? 'uk' : 'en'),
});

export const currentLang = () => language.get().lang;

export function translate(lang, key, ...args) {
  return (texts[lang][key] ?? key).replace(/\{(\d)\}/g, (_, i) => args[i]);
}

/** The text for a key in the current language, for code outside components. */
export const t = (key, ...args) => translate(currentLang(), key, ...args);

export const hasText = (key) => key in texts[currentLang()];

export function toggleLanguage() {
  const lang = currentLang() === 'uk' ? 'en' : 'uk';
  localStorage.setItem('lang', lang);
  language.set({ lang });
}

/** t() bound to the current language; components re-render when it changes. */
export function useT() {
  const { lang } = useStore(language);
  return (key, ...args) => translate(lang, key, ...args);
}
