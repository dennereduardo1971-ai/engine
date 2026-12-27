/**
 * O caminho do som: toque → canal (equalização, volume, panorama, envios) → saída.
 * Serve igual para AudioContext e OfflineAudioContext.
 */
import { articulationOf, chokedBy, soundOf } from '../catalog/sounds.ts';
import type { Project, Track } from '../domain/project.ts';
import { noise, stepSeconds, type NoteEvent } from '../domain/timeline.ts';
import { takeFor, type SampleBank } from './samples.ts';

const RAMP = 0.012;
/** Ganho da saída: uma base de fábrica chega perto de -18 LUFS com picos abaixo do teto. */
const OUTPUT = 2;
/** Teto da saída: -1 dBFS. */
const CEILING = 10 ** (-1 / 20);

/** O volume da faixa vai de 0 a 1; perto de 0,72 o som sai como foi gravado. */
export const faderGain = (g: number) => g * g * 1.93;
export const velocityGain = (v: number) => v ** 1.7;

interface Channel {
  input: GainNode;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
  fader: GainNode;
  gate: GainNode;
  pan: StereoPannerNode;
  reverb: GainNode;
  delay: GainNode;
}

interface Voice {
  key: string;
  articulation: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
  start: number;
  end: number;
}

/** Linear até -4 dBFS e daí em diante encosta no teto sem quina: nada passa de -1 dBFS. */
function ceilingCurve(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const knee = 0.63;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 4;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= knee ? a : knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee)));
  }
  return curve;
}

/** Sala curta: primeiras reflexões e uma cauda de 0,7 s que perde agudo, sempre igual. */
function room(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(2, Math.round(sr * 0.8), sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    let hp = 0;
    for (let i = Math.round(sr * 0.011); i < d.length; i++) {
      const t = i / sr;
      const w = noise(`sala${c}`, i) * Math.exp(-t * 9.8);
      const cut = 0.55 * Math.exp(-t * 3) + 0.12;
      lp += (w - lp) * cut;
      hp += (lp - hp) * 0.035;
      d[i] = (lp - hp) * 0.5;
    }
    for (const [ms, g] of [[11, 0.5], [17, -0.36], [23, 0.3], [31, -0.22], [41, 0.16]] as const) {
      d[Math.round((sr * (ms + c * 1.7)) / 1000)]! += g;
    }
  }
  return b;
}

export class Mixer {
  private readonly channels = new Map<string, Channel>();
  private voices: Voice[] = [];
  private readonly bus: GainNode;
  private readonly previewBus: GainNode;
  private readonly reverbIn: ConvolverNode;
  private readonly delayIn: GainNode;
  private readonly delayTime: AudioParam;
  readonly meter: AnalyserNode;

  constructor(private readonly ctx: BaseAudioContext, private readonly bank: SampleBank) {
    this.bus = ctx.createGain();
    this.bus.gain.value = OUTPUT / 4;
    const shaper = ctx.createWaveShaper();
    shaper.curve = ceilingCurve();
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.bus.connect(shaper).connect(this.meter).connect(ctx.destination);

    this.previewBus = ctx.createGain();
    this.previewBus.connect(this.bus);

    this.reverbIn = ctx.createConvolver();
    this.reverbIn.normalize = false;
    this.reverbIn.buffer = room(ctx);
    this.reverbIn.connect(this.bus);

    this.delayIn = ctx.createGain();
    const delay = ctx.createDelay(2);
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const dark = ctx.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = 3800;
    const thin = ctx.createBiquadFilter();
    thin.type = 'highpass';
    thin.frequency.value = 260;
    this.delayIn.connect(delay).connect(dark).connect(thin).connect(this.bus);
    thin.connect(feedback).connect(delay);
    this.delayTime = delay.delayTime;
  }

  private createChannel(): Channel {
    const { ctx } = this;
    const eq = (type: BiquadFilterType, f: number) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = f;
      if (type === 'peaking') n.Q.value = 0.8;
      return n;
    };
    const c: Channel = {
      input: ctx.createGain(),
      low: eq('lowshelf', 160),
      mid: eq('peaking', 900),
      high: eq('highshelf', 4500),
      fader: ctx.createGain(),
      gate: ctx.createGain(),
      pan: ctx.createStereoPanner(),
      reverb: ctx.createGain(),
      delay: ctx.createGain(),
    };
    c.input.connect(c.low).connect(c.mid).connect(c.high).connect(c.fader).connect(c.gate).connect(c.pan).connect(this.bus);
    c.gate.connect(c.reverb).connect(this.reverbIn);
    c.gate.connect(c.delay).connect(this.delayIn);
    return c;
  }

  private set(p: AudioParam, v: number, smooth: boolean) {
    if (!smooth) p.value = v;
    else p.setTargetAtTime(v, this.ctx.currentTime, RAMP);
  }

  private apply(c: Channel, t: Track, audible: boolean, smooth: boolean) {
    this.set(c.low.gain, t.eq.low, smooth);
    this.set(c.mid.gain, t.eq.mid, smooth);
    this.set(c.high.gain, t.eq.high, smooth);
    this.set(c.fader.gain, faderGain(t.gain), smooth);
    this.set(c.gate.gain, audible ? 1 : 0, smooth);
    this.set(c.pan.pan, t.pan, smooth);
    this.set(c.reverb.gain, t.sends.reverb ** 1.5 * 0.9, smooth);
    this.set(c.delay.gain, t.sends.delay ** 1.5 * 0.7, smooth);
  }

  /** Deixa os canais iguais ao projeto. Mudanças entram com rampa curta, sem estalo. */
  sync(p: Project, solo: string | null, smooth: boolean) {
    const keep = new Set(p.tracks.map((t) => t.id));
    for (const [id, c] of this.channels) {
      if (keep.has(id)) continue;
      c.pan.disconnect();
      c.reverb.disconnect();
      c.delay.disconnect();
      this.channels.delete(id);
    }
    for (const t of p.tracks) {
      const known = this.channels.get(t.id);
      const c = known ?? this.createChannel();
      if (!known) this.channels.set(t.id, c);
      this.apply(c, t, solo ? solo === t.id : !t.muted, smooth && !!known);
    }
    // Eco de colcheia pontuada, preso ao andamento.
    this.set(this.delayTime, Math.min(2, stepSeconds(p.bpm, p.stepsPerBeat) * 3), smooth);
  }

  /** Toca um evento no instante dado. O ataque cai em `when`; o gesto que o antecede começa antes. */
  play(e: NoteEvent, when: number, tune: number) {
    const channel = this.channels.get(e.trackId);
    if (channel) this.voice(e, when, channel.input, e.trackId, tune);
  }

  /** Prévia: canal próprio, então soa mesmo com a faixa muda ou outra em "Só este". */
  preview(e: NoteEvent, gain: number, tune: number) {
    const g = this.ctx.createGain();
    g.gain.value = faderGain(gain);
    g.connect(this.previewBus);
    this.voice(e, this.ctx.currentTime + 0.002, g, 'previa', tune, true)?.addEventListener('ended', () => g.disconnect());
  }

  private voice(e: NoteEvent, when: number, out: AudioNode, key: string, tune: number, soon = false): AudioBufferSourceNode | undefined {
    const { ctx } = this;
    const sound = soundOf(e.soundId);
    const buffer = this.bank.get(e.soundId);
    const take = takeFor(e.soundId, e.articulation, e.velocity, e.trackId, e.ordinal);
    if (!sound || !buffer || !take) return undefined;

    const rate = 2 ** (tune / 12);
    // Quem toca na tela quer ouvir já: a prévia pula o começo do gesto.
    let skip = soon ? Math.max(0, take.lead - 0.012) : 0;
    let start = when - take.lead / rate + skip / rate;
    if (start < ctx.currentTime) {
      skip += (ctx.currentTime - start) * rate;
      start = ctx.currentTime;
    }
    if (skip >= take.dur) return undefined;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = ctx.createGain();
    const level = take.gain * velocityGain(e.velocity);
    gain.gain.value = level;
    // Entrou no meio do gesto: sobe em até 2 ms, mas sem encostar no ataque.
    const fade = Math.min(0.002, (take.lead - skip) / rate - 0.0005);
    if (skip > 0 && fade > 0) {
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(level, start + fade);
    }
    if (e.velocity < 0.75) {
      // Toque leve excita menos o agudo.
      const soft = ctx.createBiquadFilter();
      soft.type = 'lowpass';
      soft.Q.value = 0.5;
      soft.frequency.value = Math.min(ctx.sampleRate * 0.45, 2600 * 8 ** (e.velocity / 0.75));
      source.connect(soft).connect(gain).connect(out);
    } else source.connect(gain).connect(out);

    const articulation = articulationOf(sound, e.articulation).id;
    const cut = chokedBy(sound, articulation);
    for (const v of this.voices) {
      if (v.key === key && cut.includes(v.articulation) && v.start < start && v.end > start) {
        v.gain.gain.setTargetAtTime(0, start, 0.014);
        v.source.stop(start + 0.09);
        v.end = start + 0.09;
      }
    }

    const end = start + (take.dur - skip) / rate;
    source.start(start, take.at + skip, take.dur - skip);
    const voice: Voice = { key, articulation, source, gain, start, end };
    this.voices.push(voice);
    source.addEventListener('ended', () => {
      gain.disconnect();
      const i = this.voices.indexOf(voice);
      if (i >= 0) this.voices.splice(i, 1);
    });
    return source;
  }

  /** Cala tudo em ~40 ms e desiste do que estava agendado. A prévia continua. */
  silence() {
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (v.key === 'previa') continue;
      if (v.start > now) v.source.stop(now);
      else {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setTargetAtTime(0, now, 0.012);
        v.source.stop(now + 0.07);
      }
    }
  }

  get activeVoices() {
    return this.voices.length;
  }

  /** Nível eficaz da saída neste instante; usado em diagnóstico e teste. */
  level(): number {
    const d = new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(d);
    return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length);
  }
}
