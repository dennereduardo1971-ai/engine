/** Renderização fora do tempo real, com os mesmos eventos e o mesmo mixer da reprodução. */
import { Mixer } from '../audio/mixer.ts';
import { SampleBank } from '../audio/samples.ts';
import type { Project } from '../domain/project.ts';
import { buildTimeline, eventsAt, stepSeconds } from '../domain/timeline.ts';

export interface RenderOptions {
  cycles: number;
  /** Segundos a mais para a cauda dos sons e efeitos. Zero dá um ciclo de duração exata. */
  tail?: number;
  sampleRate?: number;
}

export async function renderProject(p: Project, { cycles, tail = 0, sampleRate = 44100 }: RenderOptions): Promise<AudioBuffer> {
  const timeline = buildTimeline(p);
  const dur = stepSeconds(p.bpm, p.stepsPerBeat);
  const steps = cycles * timeline.length;
  const ctx = new OfflineAudioContext(2, Math.round((steps * dur + tail) * sampleRate), sampleRate);
  const bank = new SampleBank(ctx);
  const failed = await bank.load(p.tracks.map((t) => t.soundId));
  if (failed.length) throw new Error(`Sons que não carregaram: ${failed.join(', ')}`);
  const mixer = new Mixer(ctx, bank);
  mixer.sync(p, null, false);
  const tunes = new Map(p.tracks.map((t) => [t.id, t.tune]));
  for (let s = 0; s < steps; s++) {
    for (const e of eventsAt(timeline, s)) mixer.play(e, e.at * dur + e.ms / 1000, tunes.get(e.trackId)!);
  }
  return ctx.startRendering();
}
