import type { NoteEvent } from '../src/domain/timeline.ts';
import { createProject, createTrack, type Hit, type Project, type Track } from '../src/domain/project.ts';
import { Scheduler } from '../src/audio/scheduler.ts';

/** Projeto sem humanização nem balanço: cada toque deve cair cravado na grade. */
export function gridProject(tracks: Record<string, string>, patch: Partial<Project> = {}, track: Partial<Track> = {}): Project {
  const events: Hit[] = [];
  const list = Object.entries(tracks).map(([soundId, steps], i) => {
    [...steps.replace(/\s/g, '')].forEach((c, step) => {
      if (c !== '.') events.push({ trackId: `t${i}`, step, velocity: c === 'X' ? 0.9 : 0.55 });
    });
    return createTrack(soundId, { id: `t${i}`, swing: 0, human: 0, ...track });
  });
  return createProject({ tracks: list, patterns: [{ id: 'p1', steps: 16, events }], ...patch });
}

export interface Played {
  event: NoteEvent;
  when: number;
  /** Quando o agendador entregou o toque. */
  at: number;
}

/** Relógio falso: anda em passos que o teste escolhe e registra tudo que o agendador entrega. */
export function rig() {
  const clock = { t: 0 };
  const played: Played[] = [];
  const scheduler = new Scheduler(() => clock.t, (event, when) => played.push({ event, when, at: clock.t }));
  const run = (seconds: number, step: () => number = () => 0.025) => {
    const end = clock.t + seconds;
    while (clock.t < end) {
      clock.t += step();
      scheduler.tick();
    }
  };
  return { clock, played, scheduler, run };
}
