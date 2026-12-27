/** Toda mudança no projeto passa por aqui: recebe um projeto e devolve outro, sem tocar no original. */
import { BPM_MAX, BPM_MIN, LIMITS, MAX_TRACKS, clamp, mainPattern, type Hit, type Project, type Track } from './project.ts';

const withEvents = (p: Project, events: Hit[]): Project => ({
  ...p,
  patterns: p.patterns.map((q, i) => (i === 0 ? { ...q, events } : q)),
});

function cleanHit(h: Hit): Hit {
  const out: Hit = { trackId: h.trackId, step: h.step, velocity: clamp(h.velocity, LIMITS.velocity) };
  if (h.articulation) out.articulation = h.articulation;
  const offset = clamp(h.offset ?? 0, LIMITS.offset);
  if (Math.abs(offset) > 0.004) out.offset = offset;
  const split = Math.round(clamp(h.split ?? 1, [1, 4]));
  if (split > 1) out.split = split;
  return out;
}

/** Marca um passo ou troca o que havia nele. */
export function putHit(p: Project, hit: Hit): Project {
  const pattern = mainPattern(p);
  if (hit.step < 0 || hit.step >= pattern.steps || !p.tracks.some((t) => t.id === hit.trackId)) return p;
  const rest = pattern.events.filter((e) => e.trackId !== hit.trackId || e.step !== hit.step);
  return withEvents(p, [...rest, cleanHit(hit)]);
}

export function removeHit(p: Project, trackId: string, step: number): Project {
  const events = mainPattern(p).events;
  const next = events.filter((e) => e.trackId !== trackId || e.step !== step);
  return next.length === events.length ? p : withEvents(p, next);
}

export function patchHit(p: Project, trackId: string, step: number, patch: Partial<Omit<Hit, 'trackId' | 'step'>>): Project {
  const events = mainPattern(p).events;
  const i = events.findIndex((e) => e.trackId === trackId && e.step === step);
  return i < 0 ? p : withEvents(p, events.with(i, cleanHit({ ...events[i]!, ...patch })));
}

export function clearTrack(p: Project, trackId: string): Project {
  return withEvents(p, mainPattern(p).events.filter((e) => e.trackId !== trackId));
}

/** Alinha à grade: apaga o microtempo de cada toque da faixa. */
export function quantizeTrack(p: Project, trackId: string): Project {
  return withEvents(p, mainPattern(p).events.map((e) => (e.trackId === trackId && e.offset ? cleanHit({ ...e, offset: 0 }) : e)));
}

export type TrackPatch = Partial<Omit<Track, 'id' | 'eq' | 'sends'>> & { eq?: Partial<Track['eq']>; sends?: Partial<Track['sends']> };

export function patchTrack(p: Project, trackId: string, patch: TrackPatch): Project {
  return { ...p, tracks: p.tracks.map((t) => (t.id === trackId ? cleanTrack({ ...t, ...patch, eq: { ...t.eq, ...patch.eq }, sends: { ...t.sends, ...patch.sends } }) : t)) };
}

export function patchAllTracks(p: Project, patch: TrackPatch): Project {
  return p.tracks.reduce((q, t) => patchTrack(q, t.id, patch), p);
}

export function cleanTrack(t: Track): Track {
  return {
    ...t,
    gain: clamp(t.gain, LIMITS.gain),
    pan: clamp(t.pan, LIMITS.pan),
    tune: Math.round(clamp(t.tune, LIMITS.tune)),
    eq: { low: clamp(t.eq.low, LIMITS.eq), mid: clamp(t.eq.mid, LIMITS.eq), high: clamp(t.eq.high, LIMITS.eq) },
    sends: { reverb: clamp(t.sends.reverb, LIMITS.send), delay: clamp(t.sends.delay, LIMITS.send) },
    swing: clamp(t.swing, LIMITS.swing),
    human: clamp(t.human, LIMITS.human),
    shiftMs: clamp(t.shiftMs, LIMITS.shiftMs),
  };
}

export const canAddTrack = (p: Project) => p.tracks.length < MAX_TRACKS;

export function addTrack(p: Project, track: Track): Project {
  return canAddTrack(p) ? { ...p, tracks: [...p.tracks, track] } : p;
}

export function removeTrack(p: Project, trackId: string): Project {
  return withEvents({ ...p, tracks: p.tracks.filter((t) => t.id !== trackId) }, mainPattern(p).events.filter((e) => e.trackId !== trackId));
}

/** Troca o instrumento e mantém a batida. Articulação que o novo som não tem passa por `translate`. */
export function swapSound(p: Project, trackId: string, soundId: string, translate: (h: Hit) => string | undefined): Project {
  const tracks = p.tracks.map((t) => (t.id === trackId ? { ...t, soundId, tune: 0 } : t));
  return withEvents(
    { ...p, tracks },
    mainPattern(p).events.map((e) => {
      if (e.trackId !== trackId) return e;
      const { articulation: _, ...rest } = e;
      const articulation = translate(e);
      return articulation ? { ...rest, articulation } : rest;
    }),
  );
}

export function setBpm(p: Project, bpm: number): Project {
  const v = Math.round(clamp(bpm, [BPM_MIN, BPM_MAX]));
  return v === p.bpm ? p : { ...p, bpm: v };
}

export function rename(p: Project, name: string): Project {
  const n = name.trim().slice(0, 60);
  return !n || n === p.name ? p : { ...p, name: n };
}
