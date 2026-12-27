/** Modelo do projeto. O formato em disco é este objeto em JSON; ver docs/PLANO.md, seção 05. */

export const SCHEMA_VERSION = 1;
export const KIT_VERSION = 'roda@1';
export const MAX_TRACKS = 8;
export const BPM_MIN = 50;
export const BPM_MAX = 180;

export interface Hit {
  trackId: string;
  step: number;
  /** Força, maior que 0 e até 1. */
  velocity: number;
  /** Como o instrumento é tocado; ausente quer dizer a articulação principal. */
  articulation?: string;
  /** Microtempo em fração de passo: -0,5 adianta meio passo, 0,5 atrasa. */
  offset?: number;
  /** Toques dentro do mesmo passo, de 1 a 4. */
  split?: number;
}

export interface Track {
  id: string;
  soundId: string;
  gain: number;
  muted: boolean;
  /** -1 é esquerda, 1 é direita. */
  pan: number;
  /** Afinação em semitons. */
  tune: number;
  /** Ganho de grave, médio e agudo, em dB. */
  eq: { low: number; mid: number; high: number };
  sends: { reverb: number; delay: number };
  /** 0 é reto; 1 é o balanço medido em gravações de samba. */
  swing: number;
  /** Variação de força e de tempo entre um toque e outro. */
  human: number;
  /** Adianta ou atrasa a faixa inteira, em milissegundos. */
  shiftMs: number;
}

export interface Pattern {
  id: string;
  steps: number;
  events: Hit[];
}

export interface Project {
  schemaVersion: number;
  id: string;
  name: string;
  /** Base de fábrica de onde esta cópia saiu. */
  baseId?: string;
  bpm: number;
  meter: [number, number];
  stepsPerBeat: number;
  kitVersion: string;
  tracks: Track[];
  patterns: Pattern[];
  arrangement: { patternId: string; repeats: number }[];
}

export const LIMITS = {
  gain: [0, 1],
  pan: [-1, 1],
  tune: [-12, 12],
  eq: [-12, 12],
  send: [0, 1],
  swing: [0, 1.5],
  human: [0, 1],
  shiftMs: [-30, 30],
  velocity: [0.05, 1],
  offset: [-0.5, 0.5],
} as const;

export const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createTrack(soundId: string, patch: Partial<Track> = {}): Track {
  return {
    id: newId('t'),
    soundId,
    gain: 0.6,
    muted: false,
    pan: 0,
    tune: 0,
    eq: { low: 0, mid: 0, high: 0 },
    sends: { reverb: 0, delay: 0 },
    swing: 1,
    human: 0.35,
    shiftMs: 0,
    ...patch,
  };
}

export function createProject(patch: Partial<Project> = {}): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('p'),
    name: 'Meu samba',
    bpm: 96,
    meter: [2, 4],
    stepsPerBeat: 4,
    kitVersion: KIT_VERSION,
    tracks: [],
    patterns: [{ id: 'p1', steps: 16, events: [] }],
    arrangement: [{ patternId: 'p1', repeats: 1 }],
    ...patch,
  };
}

/** Cópia independente, com identidade própria. */
export function copyProject(p: Project, name: string): Project {
  return { ...structuredClone(p), id: newId('p'), name };
}

/** Próximo nome livre: "Meu samba 01", "Meu samba 02"... */
export function nextName(taken: Iterable<string>, stem = 'Meu samba'): string {
  const used = new Set(taken);
  for (let i = 1; ; i++) {
    const n = `${stem} ${String(i).padStart(2, '0')}`;
    if (!used.has(n)) return n;
  }
}

export const mainPattern = (p: Project): Pattern => p.patterns[0]!;

export const hitAt = (p: Project, trackId: string, step: number): Hit | undefined =>
  mainPattern(p).events.find((e) => e.trackId === trackId && e.step === step);
