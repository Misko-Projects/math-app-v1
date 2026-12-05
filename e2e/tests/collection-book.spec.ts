import { expect, test } from '@playwright/test';
import { seedLocalChild } from '../fixtures/localChild';
import { quietNarration } from '../fixtures/quietNarration';

// #25 slice 1, the Collection Book: from the home a child opens the book, sees a Pebbling the family
// has met (a starter) and one not met yet (a quiet shape with what brings it), hears nothing while
// looking and turning, hears a Pebbling only on a deliberate tap of its listen button, and comes
// back to the home with the focus on the book's button.
//
// The child is local to this browser (no pairing, no sync), with nothing built: the seven starter
// buddies are met, everyone else is not. Narration falls back to Web Speech (quietNarration), and
// every utterance is recorded, so "nothing spoken" is checked directly. No real time is asserted.

const CHILD = { id: '019c0000-0000-7000-8000-00000000e2b5', name: 'Ada', grade: 'K' as const };

test('the Collection Book: met and not yet met, silent until a listen tap, and back home', async ({
  page,
}) => {
  await quietNarration(page);
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { __said: string[] }).__said = said;
    const synth = window.speechSynthesis;
    if (!synth) return;
    // Headless Chromium has no voices: one local English voice (and a plain utterance that takes
    // it) makes the Web Speech fallback available; every utterance is recorded and ends at once.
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
      setTimeout(() => utterance.onend?.(), 0);
    };
  });
  const said = () => page.evaluate(() => [...(window as unknown as { __said: string[] }).__said]);

  await seedLocalChild(page, CHILD);
  await page.getByTestId('tap-to-start').click();
  await page.getByRole('button', { name: CHILD.name, exact: true }).click();
  await expect(page.getByTestId('child-home')).toBeVisible();

  await page.getByTestId('book-open').click();
  const book = page.getByTestId('collection-book');
  await expect(book).toBeVisible();
  const before = (await said()).length;

  // A starter is met: drawn with its name. A home's Pebbling is not met yet: a shape and its home.
  const nib = book.locator('[data-testid="book-tile"][data-resident="nib"]');
  await expect(nib).toHaveAttribute('data-met', 'true');
  await expect(nib.locator('[data-pebbling]')).toBeVisible();
  const hobb = book.locator('[data-testid="book-tile"][data-resident="hobb"]');
  await expect(hobb).toHaveAttribute('data-met', 'false');
  await expect(hobb.locator('[data-tile-cue]')).toHaveAttribute(
    'data-cue',
    'building:shell-cottage:1',
  );
  await expect(hobb).not.toContainText('Hobb');
  // Its cue in words for a screen reader, without its name.
  await expect(hobb).toHaveAccessibleName(/^Not here yet\. Comes with the /);

  // Turning chapters and opening a page is silent.
  await book.locator('[data-testid="book-tab"][data-chapter="special"]').click();
  await book.locator('[data-testid="book-tab"][data-chapter="small"]').click();
  await hobb.click();
  await expect(book.getByTestId('book-page')).toHaveAttribute('data-met', 'false');
  await expect(book.getByTestId('book-listen')).toHaveCount(0);
  await book.getByTestId('book-page-back').click();
  await nib.click();
  await expect(book.getByTestId('book-page')).toHaveAttribute('data-resident', 'nib');
  // The big picture is only a picture: tapping it says nothing either.
  await book.getByTestId('book-portrait').click();
  await book.getByTestId('book-next').click();
  await book.getByTestId('book-prev').click();
  await expect(book.getByTestId('book-page')).toHaveAttribute('data-resident', 'nib');
  expect((await said()).slice(before)).toEqual([]);

  // A deliberate tap on the listen button: Nib's name and hello line.
  await book.getByTestId('book-listen').click();
  await expect
    .poll(async () => (await said()).slice(before))
    .toEqual(['Nib', "Hi, I'm Nib! I love counting stones on the road."]);
  // The next tap: its likes line, and nothing else.
  await book.getByTestId('book-listen').click();
  await expect
    .poll(async () => (await said()).slice(before + 2))
    .toEqual(['I like one big stone at a time.']);
  const spoken = (await said()).length;

  // Back to the book, back home: the focus is on the book's button again.
  await book.getByTestId('book-page-back').click();
  await expect(nib).toBeFocused();
  await book.getByTestId('book-close').click();
  await expect(book).toHaveCount(0);
  await expect(page.getByTestId('book-open')).toBeFocused();
  // Back and close said nothing.
  expect((await said()).slice(spoken)).toEqual([]);
});
