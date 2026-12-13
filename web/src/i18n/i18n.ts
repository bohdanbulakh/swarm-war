import { createStore, useStore } from '../lib/store';
import { Lang, texts, type TextKey } from './texts';

export { Lang };
export type { TextKey };
export type Translate = (key: TextKey, ...args: (string | number)[]) => string;

const saved = localStorage.getItem('lang');

export const language = createStore<{ lang: Lang }>({
  lang: saved === Lang.Uk || saved === Lang.En ? saved : /^uk\b/i.test(navigator.language) ? Lang.Uk : Lang.En,
});

export const currentLang = (): Lang => language.get().lang;

export function translate(lang: Lang, key: TextKey, ...args: (string | number)[]): string {
  return texts[lang][key].replace(/\{(\d)\}/g, (_, i: string) => String(args[Number(i)]));
}

/** The text for a key in the current language, for code outside components. */
export const t: Translate = (key, ...args) => translate(currentLang(), key, ...args);

/** Whether a string (e.g. an error code from the server) is one of the text keys. */
export const isTextKey = (key: string): key is TextKey => key in texts[Lang.Uk];

export function toggleLanguage(): void {
  const lang = currentLang() === Lang.Uk ? Lang.En : Lang.Uk;
  localStorage.setItem('lang', lang);
  language.set({ lang });
}

/** t() bound to the current language; components re-render when it changes. */
export function useT(): Translate {
  const { lang } = useStore(language);
  return (key, ...args) => translate(lang, key, ...args);
}
