import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

type Batuque = typeof globalThis.batuque;
declare const batuque: Batuque;

export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

export async function open(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tocar' }).waitFor();
}

export const state = (page: Page) =>
  page.evaluate(() => {
    const s = batuque.studio.state;
    const p = s.history.present;
    return {
      playback: s.playback,
      save: s.save,
      undo: s.history.past.length,
      solo: s.solo?.trackId ?? null,
      name: p.name,
      bpm: p.bpm,
      baseId: p.baseId,
      sounds: p.tracks.map((t) => t.soundId),
      muted: p.tracks.filter((t) => t.muted).map((t) => t.soundId),
      project: p,
    };
  });

export const stats = (page: Page) => page.evaluate(() => batuque.engine.stats());

/** Maior nível ouvido em `ms`: prova de que saiu som, e não só de que o botão mudou. */
export const loudest = (page: Page, ms = 900) =>
  page.evaluate(async (limit) => {
    let top = 0;
    const end = performance.now() + limit;
    while (performance.now() < end) {
      top = Math.max(top, batuque.engine.stats().level);
      await new Promise((r) => setTimeout(r, 20));
    }
    return top;
  }, ms);

export const cell = (page: Page, sound: string, beat: number, division: number) =>
  page.getByRole('button', { name: new RegExp(`^${sound}, tempo ${beat}, divisão ${division}, `) });

const kit = JSON.parse(readFileSync('src/catalog/kit.json', 'utf8')) as {
  sounds: Record<string, { articulations: Record<string, { at: number; dur: number; lead: number; gain: number }[][]> }>;
};

/** Quantos sons a biblioteca tem. */
export const SOUND_COUNT = Object.keys(kit.sounds).length;

/** Troca o arquivo de um som por impulsos de uma amostra, um em cada ataque. */
export async function impulses(page: Page, soundId: string) {
  const sr = 44100;
  const takes = Object.values(kit.sounds[soundId]!.articulations).flat(2);
  const n = Math.ceil(Math.max(...takes.map((t) => t.at + t.dur)) * sr) + 100;
  const wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + n * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24);
  wav.writeUInt32LE(sr * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(n * 2, 40);
  for (const t of takes) wav.writeInt16LE(20000, 44 + Math.round((t.at + t.lead) * sr) * 2);
  await page.route(`**/${soundId}.flac`, (r) => r.fulfill({ body: wav, contentType: 'audio/wav' }));
}
