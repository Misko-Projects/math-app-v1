import { createAudioManager } from '@number-island/ui';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { NarrationCaption } from './NarrationCaption';

afterEach(cleanup);

// Exercise the real queue with a local voice whose completion we control. No audio clips.
async function player() {
  let end = () => {};
  const audio = createAudioManager({
    narration: {
      prompt: { text: 'How many?', clips: [] },
      'fb.retry': { text: 'Look again.', clips: [] },
      hint: { text: 'Count each one.', clips: [] },
      'ph.have': { text: 'You have', clips: [] },
    },
    createContext: () => null,
    warn: () => {},
    speech: {
      available: true,
      speak: () => {
        const done = new Promise<void>((resolve) => {
          end = resolve;
        });
        return { done, cancel: end };
      },
      cancel: () => {},
      prime: () => {},
    },
  });
  await audio.unlock();
  audio.configure({ volumes: { voice: 0 } });
  const view = (enabled: boolean, bubble?: string, child = 'Ada', arrival = false) => (
    <div>
      <NarrationCaption key={child} audio={audio} enabled={enabled} />
      {bubble && <span className="ni-bubble__text">{bubble}</span>}
      {arrival && <dialog open data-residents="marlo" />}
    </div>
  );
  const { rerender, container } = render(view(true));
  return {
    audio,
    finish: () => act(async () => end()),
    caption: () => container.querySelector('.ni-narration')?.textContent,
    bubble: () => container.querySelector('[data-captioned]')?.textContent,
    show: (...args: Parameters<typeof view>) => rerender(view(...args)),
  };
}

it('captions muted playback, protected feedback and only the newest waiting line', async () => {
  const { audio, finish, caption, show, bubble } = await player();
  await act(async () => {
    void audio.say('prompt');
    void audio.say('fb.retry');
  });
  expect(caption()).toBe('How many?');
  await finish();
  expect(caption()).toBe('Look again.');
  await act(async () => {
    void audio.say('prompt');
    void audio.say('hint');
  });
  expect(caption()).toBe('Look again.');
  await act(async () => show(true, 'Look again.'));
  expect(bubble()).toBe('Look again.');
  expect(caption()).toBe('');
  await act(async () => show(true, 'Count each one.'));
  expect(caption()).toBe('Look again.');
  await finish();
  expect(bubble()).toBe('Count each one.');
  expect(caption()).toBe('');
  await finish();
  expect(bubble()).toBeUndefined();
  expect(caption()).toBeUndefined();
  await audio.dispose();
});

it('keeps the visible greeting as the caption when a newcomer arrives mid-line', async () => {
  const { audio, caption, show, bubble } = await player();
  show(true, 'Hello!');
  await act(async () => {
    void audio.sayText('Hello!');
  });
  await act(async () => show(true, 'Hello!', 'Ada', true));
  expect(bubble()).toBe('Hello!');
  expect(caption()).toBe('');
  await act(async () => audio.cancelSpeech());
  await audio.dispose();
});

it('clears interrupted and dismissed lines and never carries one across children', async () => {
  const { audio, caption, show, bubble } = await player();
  show(false);
  await act(async () => {
    void audio.say('prompt');
  });
  expect(caption()).toBeUndefined();
  show(true);
  expect(caption()).toBe('How many?');
  await act(async () => {
    void audio.say('hint');
  });
  expect(caption()).toBe('Count each one.');
  await act(async () => audio.cancelSpeech());
  expect(caption()).toBeUndefined();
  show(true, 'You have 7.');
  await act(async () => {
    void audio.sayPhrases([{ id: 'ph.have' }, { number: 7 }], { helper: true });
    void audio.sayText('Another line.', { helper: true });
  });
  expect(bubble()).toBe('You have 7.');
  expect(caption()).toBe('');
  await act(async () => audio.cancelHelperLines());
  expect(bubble()).toBeUndefined();
  expect(caption()).toBeUndefined();
  await act(async () => {
    void audio.sayText('One more.');
  });
  expect(caption()).toBe('One more.');
  show(true, undefined, 'Ben');
  expect(caption()).toBeUndefined();
  await audio.dispose();
});
