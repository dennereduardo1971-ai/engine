/**
 * Do projeto aos eventos no tempo. A mesma função alimenta a reprodução e a renderização offline,
 * então o que se ouve e o que se exporta não podem divergir.
 */
import type { Hit, Project, Track } from './project.ts';

/**
 * Balanço do samba, em fração de semicolcheia, para cada divisão do tempo.
 * Média de seis solos de pandeiro do BRID a 80 BPM (três músicos): a 3ª e a 4ª vêm adiantadas.
 * Ver docs/SONS.md.
 */
export const SAMBA_SWING = [0, -0.022, -0.076, -0.106] as const;

/** Desvio máximo de tempo com humanização em 100%. */
const HUMAN_MS = 9;
const HUMAN_FORCE = 0.16;

export interface NoteEvent {
  trackId: string;
  soundId: string;
  articulation?: string;
  velocity: number;
  /** Instante em passos, contado do início absoluto da reprodução. */
  at: number;
  /** Desvio em milissegundos, que não acompanha o andamento. */
  ms: number;
  /** Quantos toques esta faixa já deu; escolhe a tomada da amostra. */
  ordinal: number;
}

interface Stroke {
  track: Track;
  hit: Hit;
  shift: number;
  force: number;
  index: number;
}

export interface Timeline {
  /** Duração do ciclo, em passos. */
  length: number;
  strokes: Stroke[][];
  perCycle: Map<string, number>;
}

export const stepSeconds = (bpm: number, stepsPerBeat: number) => 60 / bpm / stepsPerBeat;

export function swingOf(step: number, stepsPerBeat: number, amount: number): number {
  return stepsPerBeat === 4 ? SAMBA_SWING[step % 4]! * amount : 0;
}

/** Número estável entre -1 e 1: a mesma batida varia sempre do mesmo jeito. */
export function noise(key: string, n: number): number {
  let h = 2166136261 ^ n;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(n + 1, 3266489909);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 31 - 1;
}

export function buildTimeline(p: Project): Timeline {
  const strokes: Stroke[][] = [];
  const perCycle = new Map<string, number>();
  const tracks = new Map(p.tracks.map((t) => [t.id, t]));
  for (const block of p.arrangement) {
    const pattern = p.patterns.find((q) => q.id === block.patternId);
    if (!pattern) continue;
    for (let r = 0; r < block.repeats; r++) {
      for (let step = 0; step < pattern.steps; step++) {
        const here: Stroke[] = [];
        for (const hit of pattern.events) {
          const track = tracks.get(hit.trackId);
          if (hit.step !== step || !track) continue;
          const split = hit.split ?? 1;
          for (let k = 0; k < split; k++) {
            const index = perCycle.get(track.id) ?? 0;
            perCycle.set(track.id, index + 1);
            here.push({
              track,
              hit,
              shift: swingOf(step, p.stepsPerBeat, track.swing) + (hit.offset ?? 0) + k / split,
              force: k === 0 ? 1 : 0.82,
              index,
            });
          }
        }
        strokes.push(here);
      }
    }
  }
  return { length: strokes.length, strokes, perCycle };
}

/** Toques do passo absoluto `step`, em ordem de tempo. */
export function eventsAt(t: Timeline, step: number): NoteEvent[] {
  if (t.length === 0 || step < 0) return [];
  const cycle = Math.floor(step / t.length);
  return t.strokes[step % t.length]!
    .map(({ track, hit, shift, force, index }) => {
      const ordinal = cycle * t.perCycle.get(track.id)! + index;
      const e: NoteEvent = {
        trackId: track.id,
        soundId: track.soundId,
        velocity: Math.min(1, Math.max(0.03, hit.velocity * force * (1 + noise(track.id, ordinal) * track.human * HUMAN_FORCE))),
        at: step + shift,
        ms: track.shiftMs + noise(track.id + 'ms', ordinal) * track.human * HUMAN_MS,
        ordinal,
      };
      if (hit.articulation) e.articulation = hit.articulation;
      return e;
    })
    .sort((a, b) => a.at - b.at);
}

/** Escolhe entre `n` tomadas sem repetir a mesma em seguida; a ordem é fixa para cada faixa. */
export function pickTake(trackId: string, ordinal: number, n: number): number {
  if (n < 3) return n < 2 ? 0 : ordinal % 2;
  const deck = (block: number): number[] => {
    const d = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(((noise(trackId, block * 31 + i) + 1) / 2) * (i + 1)) % (i + 1);
      [d[i], d[j]] = [d[j]!, d[i]!];
    }
    return d;
  };
  const block = Math.floor(ordinal / n);
  const cards = deck(block);
  if (block > 0 && cards[0] === deck(block - 1)[n - 1]) [cards[0], cards[1]] = [cards[1]!, cards[0]!];
  return cards[ordinal % n]!;
}
