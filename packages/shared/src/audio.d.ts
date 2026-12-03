import { z } from 'zod';
import type { NarrationVoice } from './content';
import type { NarrationKey } from './items';
/** Sound-effect id. 05 §12 describes the sounds but names no ids yet, so this stays open. */
export type SfxId = string;
/** Music track id (05 §12: island loop, per-workshop loops, festival and sunset themes). */
export type MusicId = string;
/** Narration clip id; resolves to a file through the audio manifest. */
export type ClipId = string;
export declare const sfxIdSchema: z.ZodString;
export declare const musicIdSchema: z.ZodString;
export declare const clipIdSchema: z.ZodString;
/**
 * 02 §5.5: the id of a clip-set clip (03 §8.3) in a character's own voice. The narrator's ids carry
 * no voice, so every existing id is the narrator's: `voiceClipId('num.23#0', 'guide')` is
 * `guide:num.23#0`, and `voiceClipId('num.23#0', 'narrator')` is `num.23#0`.
 */
export declare function voiceClipId(clip: ClipId, voice: NarrationVoice): ClipId;
/** One part of an AI phrase-bank line: a pre-rendered phrase (`ph.*` key) or a composed number. */
export type PhrasePart = {
    id: string;
} | {
    number: number;
};
export declare const phrasePartSchema: z.ZodUnion<readonly [z.ZodObject<{
    id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    number: z.ZodNumber;
}, z.core.$strip>]>;
export interface AudioManager {
    unlock(): Promise<void>;
    say(key: NarrationKey, vars?: Record<string, string | number>): Promise<void>;
    sayPhrases(parts: ({
        id: string;
    } | {
        number: number;
    })[]): Promise<void>;
    sayText(text: string, opts?: {
        voice?: 'glim' | 'narrator';
    }): Promise<void>;
    sfx(id: SfxId): void;
    music(track: MusicId | null): void;
    stop(): void;
    setVolumes(v: {
        voice: number;
        sfx: number;
        music: number;
    }): void;
}
/** `apps/web/public/audio/manifest.json`, produced by tools/narration (A02). */
export interface AudioManifest {
    version: string;
    clips: Record<ClipId, {
        file: string;
        durationMs: number;
    }>;
}
export declare const audioManifestSchema: z.ZodObject<{
    version: z.ZodString;
    clips: z.ZodRecord<z.ZodString, z.ZodObject<{
        file: z.ZodString;
        durationMs: z.ZodNumber;
    }, z.core.$strip>>;
}, z.core.$strip>;
//# sourceMappingURL=audio.d.ts.map