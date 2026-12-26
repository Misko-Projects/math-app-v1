import type { Page } from '@playwright/test';

/**
 * Headless Chromium has no voices: one local English voice (and a plain utterance that takes it)
 * makes the Web Speech path available; every utterance is recorded in order and ends at once
 * unless held for a caption check. A held line ends on the spec's signal.
 * Returns a reader of what was said. Call before the page loads.
 */
export async function recordSpeech(page: Page, hold = false): Promise<() => Promise<string[]>> {
  await page.addInitScript((held) => {
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    const synth = window.speechSynthesis;
    if (!synth) return;
    const voice = {
      name: 'Test',
      lang: 'en-US',
      default: true,
      localService: true,
      voiceURI: 'test',
    };
    class Utterance {
      text: string;
      voice: unknown = null;
      lang = '';
      pitch = 1;
      rate = 1;
      volume = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      Utterance;
    synth.getVoices = () => [voice as SpeechSynthesisVoice];
    synth.speak = (u: SpeechSynthesisUtterance) => {
      const utterance = u as unknown as Utterance;
      said.push(utterance.text);
      if (held && utterance.text.trim()) {
        window.addEventListener('finish-speech', () => utterance.onend?.(), { once: true });
      } else setTimeout(() => utterance.onend?.(), 0);
    };
  }, hold);
  return () => page.evaluate(() => [...(window as unknown as { __said: string[] }).__said]);
}

/** A family projection (`island`, `collection`, …) as this browser stores it, or null. */
export async function familyProjection<T>(page: Page, key: string): Promise<T | null> {
  return page.evaluate(
    (k) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('number-island');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['projections'], 'readonly');
          const req = tx.objectStore('projections').get(k);
          tx.onerror = () => reject(tx.error);
          tx.oncomplete = () => {
            db.close();
            resolve((req.result as { data?: never } | undefined)?.data ?? null);
          };
        };
      }),
    key,
  ) as Promise<T | null>;
}
