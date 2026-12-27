/** Leitura de projeto vindo do disco ou de arquivo: confere tudo antes de deixar entrar. */
import { cleanTrack } from './commands.ts';
import { BPM_MAX, BPM_MIN, KIT_VERSION, LIMITS, MAX_TRACKS, SCHEMA_VERSION, clamp, createTrack, type Hit, type Pattern, type Project, type Track } from './project.ts';

export type ParseResult = { ok: true; project: Project } | { ok: false; reason: 'futuro' | 'invalido'; message: string };

type Raw = Record<string, unknown>;

/** De uma versão para a seguinte. A 1 é a primeira; as próximas entram aqui com teste próprio. */
const MIGRATIONS: Record<number, (raw: Raw) => Raw> = {};

class Invalid extends Error {}

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function text(v: unknown, what: string): string {
  if (typeof v !== 'string' || !v.trim() || v.length > 200) throw new Invalid(`${what} inválido`);
  return v;
}

function number(v: unknown, what: string, range: readonly [number, number], fallback?: number): number {
  if (v === undefined && fallback !== undefined) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Invalid(`${what} precisa ser um número`);
  return clamp(v, range);
}

function list(v: unknown, what: string, max: number): Raw[] {
  if (!Array.isArray(v) || v.length > max || !v.every(isObject)) throw new Invalid(`${what} inválida`);
  return v;
}

function unique(ids: string[], what: string) {
  if (new Set(ids).size !== ids.length) throw new Invalid(`${what} repetido`);
}

function track(raw: Raw): Track {
  const d = createTrack('');
  const eq = isObject(raw.eq) ? raw.eq : {};
  const sends = isObject(raw.sends) ? raw.sends : {};
  return cleanTrack({
    id: text(raw.id, 'Identificador de faixa'),
    soundId: text(raw.soundId, 'Som da faixa'),
    gain: number(raw.gain, 'Volume', LIMITS.gain, d.gain),
    muted: raw.muted === true,
    pan: number(raw.pan, 'Panorama', LIMITS.pan, 0),
    tune: number(raw.tune, 'Afinação', LIMITS.tune, 0),
    eq: { low: number(eq.low, 'Grave', LIMITS.eq, 0), mid: number(eq.mid, 'Médio', LIMITS.eq, 0), high: number(eq.high, 'Agudo', LIMITS.eq, 0) },
    sends: { reverb: number(sends.reverb, 'Sala', LIMITS.send, 0), delay: number(sends.delay, 'Eco', LIMITS.send, 0) },
    swing: number(raw.swing, 'Balanço', LIMITS.swing, 0),
    human: number(raw.human, 'Humanização', LIMITS.human, 0),
    shiftMs: number(raw.shiftMs, 'Posição da faixa', LIMITS.shiftMs, 0),
  });
}

function pattern(raw: Raw, trackIds: Set<string>): Pattern {
  const steps = number(raw.steps, 'Tamanho do trecho', [1, 256]);
  if (!Number.isInteger(steps)) throw new Invalid('Tamanho do trecho inválido');
  const seen = new Set<string>();
  const events = list(raw.events, 'Lista de batidas', 4096).map((e): Hit => {
    const trackId = text(e.trackId, 'Faixa da batida');
    const step = e.step;
    if (!trackIds.has(trackId)) throw new Invalid('Há batida de uma faixa que não existe');
    if (typeof step !== 'number' || !Number.isInteger(step) || step < 0 || step >= steps) throw new Invalid('Há batida fora do trecho');
    if (seen.has(`${trackId}/${step}`)) throw new Invalid('Há duas batidas da mesma faixa no mesmo passo');
    seen.add(`${trackId}/${step}`);
    const hit: Hit = { trackId, step, velocity: number(e.velocity, 'Força', LIMITS.velocity) };
    if (e.articulation !== undefined) hit.articulation = text(e.articulation, 'Articulação');
    if (e.offset !== undefined) hit.offset = number(e.offset, 'Microtempo', LIMITS.offset);
    if (e.split !== undefined) hit.split = Math.round(number(e.split, 'Subdivisão', [1, 4]));
    return hit;
  });
  return { id: text(raw.id, 'Identificador de trecho'), steps, events };
}

export function parseProject(input: unknown): ParseResult {
  try {
    if (!isObject(input)) throw new Invalid('O arquivo não é um projeto do Batuque Studio');
    let raw: Raw = input;
    const version = raw.schemaVersion;
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new Invalid('O arquivo não é um projeto do Batuque Studio');
    if (version > SCHEMA_VERSION) {
      return { ok: false, reason: 'futuro', message: 'Este projeto foi feito numa versão mais nova do Batuque Studio. Ele não foi alterado.' };
    }
    for (let v = version; v < SCHEMA_VERSION; v++) raw = MIGRATIONS[v]!(raw);

    const tracks = list(raw.tracks, 'Lista de faixas', MAX_TRACKS).map(track);
    unique(tracks.map((t) => t.id), 'Identificador de faixa');
    const ids = new Set(tracks.map((t) => t.id));
    const patterns = list(raw.patterns, 'Lista de trechos', 64).map((q) => pattern(q, ids));
    if (!patterns.length) throw new Invalid('O projeto não tem nenhum trecho');
    unique(patterns.map((q) => q.id), 'Identificador de trecho');
    const arrangement = list(raw.arrangement, 'Ordem dos trechos', 256).map((a) => {
      const patternId = text(a.patternId, 'Trecho da ordem');
      if (!patterns.some((q) => q.id === patternId)) throw new Invalid('A ordem usa um trecho que não existe');
      return { patternId, repeats: Math.round(number(a.repeats, 'Repetições', [1, 999])) };
    });
    if (!arrangement.length) throw new Invalid('A ordem dos trechos está vazia');
    const meter = raw.meter;
    if (!Array.isArray(meter) || meter.length !== 2 || !meter.every((m) => Number.isInteger(m) && m >= 1 && m <= 16)) throw new Invalid('Compasso inválido');

    const project: Project = {
      schemaVersion: SCHEMA_VERSION,
      id: text(raw.id, 'Identificador do projeto'),
      name: text(raw.name, 'Nome do projeto').slice(0, 60),
      bpm: number(raw.bpm, 'Andamento', [BPM_MIN, BPM_MAX]),
      meter: [meter[0] as number, meter[1] as number],
      stepsPerBeat: Math.round(number(raw.stepsPerBeat, 'Divisões por tempo', [1, 12], 4)),
      kitVersion: typeof raw.kitVersion === 'string' ? raw.kitVersion : KIT_VERSION,
      tracks,
      patterns,
      arrangement,
    };
    if (typeof raw.baseId === 'string') project.baseId = raw.baseId;
    return { ok: true, project };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, reason: 'invalido', message: `${e.message}.` };
    throw e;
  }
}
