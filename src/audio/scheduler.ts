/**
 * Agenda os toques pelo relógio de áudio. Não conhece Web Audio: recebe um relógio e um destino,
 * então dá para testar cinco minutos de música em milissegundos.
 */
import type { Project } from '../domain/project.ts';
import { buildTimeline, eventsAt, stepSeconds, type NoteEvent, type Timeline } from '../domain/timeline.ts';

/** De quanto em quanto tempo conferir, e até onde olhar à frente. */
export const TICK_MS = 25;
export const HORIZON = 0.1;
/** Maior avanço de ataque entre as amostras do kit, com folga. */
const LEAD = 0.07;
/** Quanto um toque pode vir antes do próprio passo: microtempo, balanço exagerado e desvios em ms. */
const EARLY_STEPS = 0.7;
const EARLY_SECONDS = 0.045;
/** Toque novo mais perto que isto do cursor não dá tempo de entrar na hora. */
const NEAR = 0.04;
/** Atraso do timer que ainda se perdoa; além disso é melhor calar do que tocar fora. */
const LATE = 0.05;

export type Emit = (event: NoteEvent, when: number) => void;

/** Trecho com andamento constante: no passo `step` o relógio marca `time`. */
interface Tempo {
  step: number;
  time: number;
  dur: number;
}

export class Scheduler {
  private timeline: Timeline = { length: 0, strokes: [], perCycle: new Map() };
  private stepsPerBeat = 4;
  private tempos: Tempo[] = [{ step: 0, time: 0, dur: 0.15 }];
  private first = 0;
  private readonly emitted = new Map<number, Set<string>>();
  running = false;
  /** Maior intervalo entre duas verificações, em segundos. Acima de HORIZON o aparelho não está dando conta. */
  worstGap = 0;
  private lastTick = 0;

  constructor(private readonly now: () => number, private readonly emit: Emit) {}

  start(p: Project, from = 0, delay = 0.09) {
    this.load(p);
    this.tempos = [{ step: from, time: this.now() + delay, dur: stepSeconds(p.bpm, p.stepsPerBeat) }];
    this.first = Math.ceil(from - 1e-6);
    this.emitted.clear();
    this.running = true;
    this.worstGap = 0;
    this.lastTick = this.now();
    this.tick();
  }

  /** Para e devolve a posição em que estava. */
  stop(): number {
    const at = Math.max(0, this.stepAt(this.now()));
    this.running = false;
    this.emitted.clear();
    return at;
  }

  /** Troca o projeto com a música andando. O que já foi entregue ao áudio não muda. */
  update(p: Project) {
    this.load(p);
    if (!this.running) return;
    const now = this.now();
    // Batida marcada em cima do cursor sairia atrasada: só vale na próxima volta.
    const s = Math.floor(this.stepAt(now));
    for (let step = Math.max(this.first, s - 1); step <= s + 1; step++) {
      for (const [key, , when] of this.eventsOf(step)) if (when <= now + NEAR) this.mark(step, key);
    }
    this.retime(stepSeconds(p.bpm, p.stepsPerBeat));
  }

  private load(p: Project) {
    this.timeline = buildTimeline(p);
    this.stepsPerBeat = p.stepsPerBeat;
  }

  /** Andamento novo entra no começo do próximo tempo cujos toques ainda não foram entregues. A fase não muda. */
  private retime(dur: number) {
    const last = this.tempos.at(-1)!;
    if (Math.abs(dur - last.dur) < 1e-9) return;
    const open = (t: number, d: number) => t - EARLY_STEPS * d - EARLY_SECONDS > this.now() + HORIZON + LEAD;
    const before = this.tempos.at(-2);
    if (before && open(last.time, before.dur)) {
      last.dur = dur;
      return;
    }
    let step = Math.floor(last.step / this.stepsPerBeat) * this.stepsPerBeat;
    do step += this.stepsPerBeat;
    while (!open(this.timeOf(step), last.dur));
    this.tempos.push({ step, time: this.timeOf(step), dur });
  }

  private timeOf(step: number): number {
    const t = this.tempos.findLast((x) => step >= x.step) ?? this.tempos[0]!;
    return t.time + (step - t.step) * t.dur;
  }

  /** Posição em passos absolutos num instante do relógio de áudio. */
  stepAt(time: number): number {
    const t = this.tempos.findLast((x) => time >= x.time) ?? this.tempos[0]!;
    return t.step + (time - t.time) / t.dur;
  }

  get length() {
    return this.timeline.length;
  }

  private *eventsOf(step: number): Generator<[key: string, event: NoteEvent, when: number]> {
    const count = new Map<string, number>();
    for (const e of eventsAt(this.timeline, step)) {
      const k = count.get(e.trackId) ?? 0;
      count.set(e.trackId, k + 1);
      yield [`${e.trackId}#${k}`, e, this.timeOf(e.at) + e.ms / 1000];
    }
  }

  private mark(step: number, key: string) {
    let set = this.emitted.get(step);
    if (!set) this.emitted.set(step, (set = new Set()));
    set.add(key);
  }

  /** Chamar a cada TICK_MS. Cada toque sai uma única vez, mesmo com edição ou atraso no meio. */
  tick() {
    if (!this.running) return;
    const now = this.now();
    this.worstGap = Math.max(this.worstGap, now - this.lastTick);
    this.lastTick = now;
    // Um segundo de folga: a tela ainda consulta a posição de instantes atrás.
    while (this.tempos.length > 1 && this.tempos[1]!.time < now - 1) this.tempos.shift();
    const until = now + HORIZON + LEAD;
    const lo = Math.max(this.first, Math.floor(this.stepAt(now - LATE)) - 1);
    const hi = Math.ceil(this.stepAt(until) + EARLY_STEPS + EARLY_SECONDS / this.tempos.at(-1)!.dur);
    for (const step of this.emitted.keys()) if (step < lo) this.emitted.delete(step);
    for (let step = lo; step <= hi; step++) {
      for (const [key, event, when] of this.eventsOf(step)) {
        if (when > until || this.emitted.get(step)?.has(key)) continue;
        this.mark(step, key);
        if (when >= now - LATE) this.emit(event, Math.max(when, now));
      }
    }
  }
}
