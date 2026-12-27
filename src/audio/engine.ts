/** Motor de áudio: recebe projetos, devolve som e posição. Não conhece a interface. */
import { soundOf } from '../catalog/sounds.ts';
import type { Project } from '../domain/project.ts';
import { Mixer } from './mixer.ts';
import { SampleBank, download } from './samples.ts';
import { Scheduler, TICK_MS } from './scheduler.ts';
import { Timer } from './timer.ts';

export interface PreviewNote {
  soundId: string;
  articulation?: string;
  velocity?: number;
  gain?: number;
  tune?: number;
}

/** O que o estúdio espera de um motor. Os testes usam um simulado com este mesmo contrato. */
export interface Engine {
  /** Só baixa, sem avisar falha: quem precisar do som pede de novo. */
  prefetch(soundIds: Iterable<string>): Promise<void>;
  /** Carrega os sons e devolve os que falharam. */
  prepare(soundIds: Iterable<string>): Promise<string[]>;
  /** Começa em `from` (passos). Devolve falso se outra ordem chegou antes de ficar pronto. */
  play(p: Project, from: number, solo: string | null): Promise<boolean>;
  /** Para e devolve a posição em passos dentro do ciclo. */
  pause(): number;
  update(p: Project, solo: string | null): void;
  preview(note: PreviewNote): Promise<void>;
  /** Posição que se está ouvindo agora, em passos dentro do ciclo; null com a música parada. */
  position(): number | null;
  release(): Promise<void>;
  /** O sistema tomou o áudio: ligação, outro aplicativo, tela bloqueada. */
  onInterrupted: (() => void) | null;
}

const soundsOf = (p: Project) => p.tracks.map((t) => t.soundId);

export class WebAudioEngine implements Engine {
  onInterrupted: (() => void) | null = null;
  private ctx: AudioContext | null = null;
  private bank: SampleBank | null = null;
  private mixer: Mixer | null = null;
  private tunes = new Map<string, number>();
  private turn = 0;
  private previews = 0;
  private readonly scheduler = new Scheduler(
    () => this.ctx?.currentTime ?? 0,
    (e, when) => this.mixer?.play(e, when, this.tunes.get(e.trackId) ?? 0),
  );
  private readonly timer = new Timer(TICK_MS, () => this.scheduler.tick());

  /** Só é chamado dentro de um gesto: antes disso o navegador não libera o som. */
  private open() {
    if (this.ctx && this.bank && this.mixer) return { ctx: this.ctx, bank: this.bank, mixer: this.mixer };
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    // iPhone no silencioso: sem isto a música não sai.
    if (session) session.type = 'playback';
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running' && this.scheduler.running) this.onInterrupted?.();
    });
    this.ctx = ctx;
    this.bank = new SampleBank(ctx);
    this.mixer = new Mixer(ctx, this.bank);
    return { ctx, bank: this.bank, mixer: this.mixer };
  }

  async prefetch(soundIds: Iterable<string>) {
    await Promise.all([...soundIds].map((id) => download(id).catch(() => undefined)));
  }

  async prepare(soundIds: Iterable<string>) {
    const { ctx, bank } = this.open();
    const [failed] = await Promise.all([bank.load(soundIds), ctx.resume()]);
    return failed;
  }

  async play(p: Project, from: number, solo: string | null) {
    const turn = ++this.turn;
    await this.prepare(soundsOf(p));
    if (turn !== this.turn || !this.mixer) return false;
    this.tunes = new Map(p.tracks.map((t) => [t.id, t.tune]));
    this.mixer.silence();
    this.mixer.sync(p, solo, false);
    this.scheduler.start(p, from);
    this.timer.start();
    return true;
  }

  pause() {
    this.turn++;
    const cycle = this.scheduler.length || 1;
    const at = this.scheduler.running ? this.scheduler.stop() : 0;
    this.timer.stop();
    this.mixer?.silence();
    return at % cycle;
  }

  update(p: Project, solo: string | null) {
    this.tunes = new Map(p.tracks.map((t) => [t.id, t.tune]));
    if (!this.mixer) return;
    this.mixer.sync(p, solo, true);
    this.scheduler.update(p);
  }

  async preview(note: PreviewNote) {
    const { bank, mixer, ctx } = this.open();
    const n = ++this.previews;
    if (ctx.state !== 'running') await ctx.resume();
    if (!bank.has(note.soundId) && (await bank.load([note.soundId])).length) throw new Error(`Não carregou: ${note.soundId}`);
    // Quem tocou em três nomes seguidos quer ouvir o último, não os três juntos.
    if (n !== this.previews) return;
    const e = { trackId: 'previa', soundId: note.soundId, velocity: note.velocity ?? 0.85, at: 0, ms: 0, ordinal: n, ...(note.articulation ? { articulation: note.articulation } : {}) };
    mixer.preview(e, note.gain ?? soundOf(note.soundId)?.gain ?? 0.6, note.tune ?? 0);
  }

  position() {
    const { ctx, scheduler } = this;
    if (!ctx || !scheduler.running || !scheduler.length) return null;
    const heard = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
    return Math.max(0, scheduler.stepAt(heard)) % scheduler.length;
  }

  async release() {
    this.pause();
    await this.ctx?.close();
    this.ctx = this.bank = this.mixer = null;
  }

  /** Para diagnóstico: quanto som está saindo agora e se o relógio está em dia. */
  stats() {
    return { state: this.ctx?.state ?? 'fechado', level: this.mixer?.level() ?? 0, voices: this.mixer?.activeVoices ?? 0, worstGap: this.scheduler.worstGap, time: this.ctx?.currentTime ?? 0, sampleRate: this.ctx?.sampleRate ?? 0 };
  }
}
