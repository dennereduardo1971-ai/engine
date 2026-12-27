/**
 * Coordena projeto, motor e armazenamento. A interface só lê `state` e chama os métodos daqui.
 * Posição, prévia, "Só este" e seleção de tela ficam fora do projeto.
 */
import type { Engine, PreviewNote } from '../audio/engine.ts';
import { baseOf, defaultTrack, projectFromBase } from '../catalog/bases.ts';
import { normalize, type Nicknames } from '../catalog/search.ts';
import { SOUNDS, autoHit, soundName, soundOf, translateHit } from '../catalog/sounds.ts';
import * as cmd from '../domain/commands.ts';
import { commit, endGesture, redo, startHistory, undo, type History } from '../domain/history.ts';
import { parseProject } from '../domain/parse.ts';
import { copyProject, hitAt, mainPattern, nextName, type Hit, type Project } from '../domain/project.ts';
import type { ProjectStore, SavedProject } from '../storage/store.ts';

export type Playback = 'parado' | 'preparando' | 'tocando' | 'pausado';
export type SaveState = 'nada' | 'salvando' | 'salvo' | 'falha';

export interface Notice {
  id: number;
  text: string;
  tone: 'info' | 'erro';
  action?: { label: string; run: () => void };
}

export interface StudioState {
  history: History<Project>;
  playback: Playback;
  /** Passo em que a música parou. */
  cursor: number;
  solo: { trackId: string; wasPlaying: boolean } | null;
  /** Base tocando de mentira, por cima do projeto. */
  auditioning: { baseId: string; project: Project; resume: { playing: boolean; at: number } } | null;
  /** Sons que não carregaram. */
  failed: ReadonlySet<string>;
  named: boolean;
  save: SaveState;
  notice: Notice | null;
  nicknames: Nicknames;
  recent: readonly string[];
  /** Já editou alguma batida; some a frase de ajuda. */
  touched: boolean;
}

const AUTOSAVE_MS = 500;
const FIRST_BASE = 'samba-de-roda';

export class Studio {
  state: StudioState;
  private readonly listeners = new Set<() => void>();
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private saving: Promise<boolean> = Promise.resolve(true);
  private notices = 0;
  private failing = false;

  constructor(private readonly engine: Engine, private readonly store: ProjectStore) {
    this.state = {
      history: startHistory(projectFromBase(FIRST_BASE)),
      playback: 'parado',
      cursor: 0,
      solo: null,
      auditioning: null,
      failed: new Set(),
      named: false,
      save: 'nada',
      notice: null,
      nicknames: {},
      recent: [],
      touched: false,
    };
    engine.onInterrupted = () => this.interrupt('O som foi interrompido. Toque em Tocar para continuar.');
  }

  /** Reabre o último projeto. Sem projeto guardado, fica com a cópia de Samba de roda. */
  async restore() {
    try {
      const [last, nicknames] = await Promise.all([this.store.last(), this.store.nicknames()]);
      this.set({ nicknames });
      const found = last ? await this.store.open(last) : null;
      // Demorou e ele já começou a mexer: o que está na tela vale mais.
      if (this.state.touched) return;
      if (found?.ok) this.load(found.project, found.named ?? false, 'salvo');
      else if (found) this.notify(found.message, 'erro');
    } catch {
      // Navegação privada ou armazenamento bloqueado: o estúdio funciona, só não guarda.
    }
    void this.prefetchAll();
  }

  /** Primeiro o que está na tela; depois a biblioteca, um por vez. Assim a conexão pode cair sem emudecer som nenhum. */
  private async prefetchAll() {
    await this.engine.prefetch(this.project.tracks.map((t) => t.soundId));
    for (const { id } of SOUNDS) await this.engine.prefetch([id]);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getState = () => this.state;

  private set(patch: Partial<StudioState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  get project(): Project {
    return this.state.history.present;
  }

  /** O que está soando: o projeto ou a base em prévia. */
  private get audible(): Project {
    return this.state.auditioning?.project ?? this.project;
  }

  private get soloId() {
    return this.state.auditioning ? null : (this.state.solo?.trackId ?? null);
  }

  // Avisos -----------------------------------------------------------------

  notify(text: string, tone: Notice['tone'] = 'info', action?: Notice['action'], ms = tone === 'erro' ? 12000 : 5000) {
    clearTimeout(this.noticeTimer);
    const id = ++this.notices;
    this.set({ notice: { id, text, tone, ...(action ? { action } : {}) } });
    this.noticeTimer = setTimeout(() => this.state.notice?.id === id && this.set({ notice: null }), ms);
  }

  dismiss = () => this.set({ notice: null });

  // Reprodução -------------------------------------------------------------

  position(): number | null {
    return this.engine.position();
  }

  async play(from = this.state.cursor) {
    if (this.state.playback === 'preparando') return;
    this.set({ playback: 'preparando' });
    try {
      await this.prepare(this.audible.tracks.map((t) => t.soundId));
      // A espera pode ter terminado depois de um Pausar.
      if ((this.state.playback as Playback) !== 'preparando') return;
      if (await this.engine.play(this.audible, from, this.soloId)) this.set({ playback: 'tocando' });
    } catch {
      this.set({ playback: 'pausado' });
      this.notify('O navegador não liberou o som. Toque em Tocar de novo.', 'erro');
    }
  }

  pause() {
    const cursor = this.engine.pause();
    this.set({ playback: 'pausado', cursor: this.state.playback === 'tocando' ? cursor : this.state.cursor });
  }

  toggle = () => (this.state.playback === 'tocando' || this.state.playback === 'preparando' ? this.pause() : void this.play());

  /** Volta ao primeiro tempo; se estiver tocando, continua de lá. */
  rewind = () => {
    if (this.state.playback === 'tocando') void this.engine.play(this.audible, 0, this.soloId);
    else {
      this.engine.pause();
      this.set({ playback: 'parado', cursor: 0 });
    }
  };

  interrupt(text: string) {
    if (this.state.playback !== 'tocando' && this.state.playback !== 'preparando') return;
    this.pause();
    this.notify(text);
  }

  /** Prepara os sons e marca os que falharam. A marca de um som que não foi pedido agora fica como estava. */
  private async prepare(soundIds: string[]) {
    const failed = await this.engine.prepare(soundIds);
    const now = new Set([...this.state.failed].filter((id) => !soundIds.includes(id)).concat(failed));
    this.set({ failed: now });
    if (!failed.length) return;
    const mute = new Set(this.audible.tracks.map((t) => t.soundId).filter((id) => now.has(id)));
    if (mute.size) this.notify(`Não carregou: ${[...mute].map(soundName).join(', ')}.`, 'erro', { label: 'Tentar de novo', run: () => void this.retry() });
  }

  async retry() {
    this.dismiss();
    await this.prepare(this.audible.tracks.map((t) => t.soundId));
  }

  preview(note: PreviewNote) {
    this.engine.preview(note).catch(() => this.notify(`Não carregou: ${soundName(note.soundId)}.`, 'erro'));
  }

  /** Ouve uma batida de exemplo da faixa, mesmo muda. */
  previewTrack(trackId: string, hit?: Pick<Hit, 'velocity' | 'articulation'>) {
    const t = this.project.tracks.find((x) => x.id === trackId);
    if (!t) return;
    this.preview({ soundId: t.soundId, gain: t.gain, tune: t.tune, ...(hit ? { velocity: hit.velocity, ...(hit.articulation ? { articulation: hit.articulation } : {}) } : {}) });
  }

  toggleSolo(trackId: string) {
    const { solo, playback } = this.state;
    if (solo?.trackId === trackId) {
      this.set({ solo: null });
      if (!solo.wasPlaying && playback === 'tocando') this.pause();
      else this.engine.update(this.audible, null);
      return;
    }
    this.set({ solo: { trackId, wasPlaying: solo ? solo.wasPlaying : playback === 'tocando' } });
    if (playback === 'tocando') this.engine.update(this.audible, trackId);
    else void this.play();
  }

  // Edição -----------------------------------------------------------------

  /** Aplica uma mudança. Mudanças seguidas com o mesmo `gesture` viram uma ação só no Desfazer. */
  edit(change: (p: Project) => Project, gesture?: string) {
    this.apply(commit(this.state.history, change(this.project), gesture));
  }

  endGesture = () => this.set({ history: endGesture(this.state.history) });

  undo = () => this.apply(undo(this.state.history));

  redo = () => this.apply(redo(this.state.history));

  private apply(history: History<Project>) {
    if (history.present === this.project) return;
    const before = new Set(this.project.tracks.map((t) => t.soundId));
    const { solo } = this.state;
    const keep = solo && history.present.tracks.some((t) => t.id === solo.trackId);
    this.set({ history, touched: true, ...(keep ? {} : { solo: null }) });
    if (!this.state.auditioning) this.engine.update(this.project, this.soloId);
    const added = this.project.tracks.map((t) => t.soundId).filter((id) => !before.has(id));
    if (added.length && this.state.playback !== 'parado') void this.prepare(added);
    this.scheduleSave();
  }

  /** Liga ou desliga uma casa. Parado, também toca, para se ouvir o que foi marcado. */
  toggleStep(trackId: string, step: number, articulation?: string) {
    const on = hitAt(this.project, trackId, step);
    if (on) return this.edit((p) => cmd.removeHit(p, trackId, step));
    const track = this.project.tracks.find((t) => t.id === trackId);
    if (!track) return;
    const hit = autoHit(track.soundId, trackId, step, articulation);
    this.edit((p) => cmd.putHit(p, hit));
    if (this.state.playback !== 'tocando') this.previewTrack(trackId, hit);
  }

  addSound(soundId: string): string | null {
    if (!cmd.canAddTrack(this.project)) return null;
    const track = defaultTrack(soundId, this.grooveForNew());
    this.edit((p) => cmd.addTrack(p, track));
    this.remember(soundId);
    return track.id;
  }

  /** Faixa nova entra com o balanço das que já estão tocando. */
  private grooveForNew() {
    const t = this.project.tracks[0];
    return t ? { swing: t.swing, human: t.human } : {};
  }

  swapSound(trackId: string, soundId: string) {
    this.edit((p) => cmd.swapSound(p, trackId, soundId, (h) => translateHit(soundId, h)));
    this.remember(soundId);
  }

  removeTrack(trackId: string) {
    const t = this.project.tracks.find((x) => x.id === trackId);
    if (!t) return;
    this.edit((p) => cmd.removeTrack(p, trackId));
    this.notify(`${soundName(t.soundId)} saiu.`, 'info', { label: 'Desfazer', run: this.undo });
  }

  private remember(soundId: string) {
    this.set({ recent: [soundId, ...this.state.recent.filter((id) => id !== soundId)].slice(0, 4) });
  }

  /** Guarda a palavra que ele usou para achar um som que a busca não conhecia. */
  teach(word: string, soundId: string) {
    const key = normalize(word);
    if (key.length < 2 || !soundOf(soundId)) return;
    const nicknames = { ...this.state.nicknames, [key]: soundId };
    this.set({ nicknames });
    const [said, name] = [word.trim(), soundName(soundId)];
    this.store.setNicknames(nicknames).then(
      () => this.notify(`“${said}” agora encontra ${name}.`),
      () => this.notify(`“${said}” encontra ${name} só até você fechar: não deu para guardar.`),
    );
  }

  // Bases ------------------------------------------------------------------

  /** Toca a base por cima, sem encostar no projeto. */
  async audition(baseId: string) {
    const resume = this.state.auditioning?.resume ?? { playing: this.state.playback === 'tocando', at: this.state.playback === 'tocando' ? this.engine.pause() : this.state.cursor };
    this.engine.pause();
    this.set({ auditioning: { baseId, project: projectFromBase(baseId), resume }, playback: 'pausado' });
    await this.play(0);
  }

  /** Volta à criação dele: mesma mixagem, mesmo lugar, tocando ou parada como estava. */
  cancelAudition = () => {
    const a = this.state.auditioning;
    if (!a) return;
    this.engine.pause();
    this.set({ auditioning: null, playback: a.resume.at > 0 || a.resume.playing ? 'pausado' : 'parado', cursor: a.resume.at });
    if (a.resume.playing) void this.play(a.resume.at);
  };

  /** Abre uma cópia da base num projeto novo. A criação atual fica guardada antes. */
  async useBase(baseId: string, kept = false): Promise<boolean> {
    if (!kept && !(await this.keepCurrent(() => void this.useBase(baseId, true)))) return false;
    const names = await this.savedNames();
    const playing = this.state.playback === 'tocando';
    this.engine.pause();
    this.load(projectFromBase(baseId, this.state.save === 'nada' && !this.state.named ? 'Meu samba' : nextName(names)), false, 'nada');
    if (playing) void this.play(0);
    this.notify(`${baseOf(baseId)!.name} aberto em nova cópia.`);
    return true;
  }

  // Projetos ---------------------------------------------------------------

  private load(project: Project, named: boolean, save: SaveState) {
    clearTimeout(this.saveTimer);
    this.set({ history: startHistory(project), named, save, solo: null, auditioning: null, cursor: 0, playback: 'parado', failed: new Set(), touched: save !== 'nada' });
    this.engine.update(project, null);
    void this.engine.prefetch(project.tracks.map((t) => t.soundId));
  }

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    // Já conta como pendente: quem trocar de projeto agora espera esta gravação.
    this.set({ save: 'salvando' });
    this.saveTimer = setTimeout(() => void this.flush(true), AUTOSAVE_MS);
  }

  /**
   * Grava agora. Só diz "salvo" depois que a transação confirmou.
   * No salvamento automático, a falha é avisada uma vez, e não a cada edição.
   */
  flush(auto = false): Promise<boolean> {
    clearTimeout(this.saveTimer);
    this.saving = this.saving.then(async () => {
      const p = this.project;
      this.set({ save: 'salvando' });
      try {
        await this.store.save(p, this.state.named);
        this.failing = false;
        if (this.project === p) this.set({ save: 'salvo' });
        else this.scheduleSave();
        return true;
      } catch {
        this.set({ save: 'falha' });
        if (!auto || !this.failing) this.notify('Não deu para salvar neste aparelho. Sua batida continua aberta.', 'erro', { label: 'Baixar cópia', run: this.download });
        this.failing = true;
        return false;
      }
    });
    return this.saving;
  }

  /** Ao sair da tela: grava o que estiver pendente. */
  flushPending() {
    if (this.state.touched && this.state.save !== 'salvo') void this.flush();
  }

  async savedNames(): Promise<string[]> {
    return this.store.list().then((l) => l.filter((s) => s.named).map((s) => s.name), () => []);
  }

  async saveAs(name: string): Promise<boolean> {
    // O nome não é uma edição musical: vale para o histórico inteiro, e desfazer não o traz de volta.
    const { past, present, future } = this.state.history;
    const named = (p: Project) => cmd.rename(p, name);
    this.set({ named: true, touched: true, history: { past: past.map(named), present: named(present), future: future.map(named) } });
    const ok = await this.flush();
    if (ok) this.notify('Salvo neste aparelho.');
    else this.set({ named: false });
    return ok;
  }

  async save(): Promise<boolean> {
    const ok = await this.flush();
    if (ok) this.notify('Salvo neste aparelho.');
    return ok;
  }

  /** Antes de trocar de projeto: guarda o atual. Se falhar, não troca, mas oferece levar uma cópia e seguir. */
  private async keepCurrent(proceed?: () => void): Promise<boolean> {
    if (!this.state.touched || this.state.save === 'salvo' || (await this.flush())) return true;
    if (proceed) {
      this.notify('Não deu para salvar neste aparelho. Leve uma cópia da sua batida antes de trocar.', 'erro', {
        label: 'Baixar e trocar',
        run: () => {
          this.download();
          proceed();
        },
      });
    }
    return false;
  }

  listProjects(): Promise<SavedProject[]> {
    return this.store.list();
  }

  async openProject(id: string): Promise<boolean> {
    if (id === this.project.id) return true;
    if (!(await this.keepCurrent())) return false;
    const found = await this.store.open(id).catch(() => null);
    if (!found?.ok) {
      this.notify(found?.message ?? 'Não encontrei este projeto.', 'erro');
      return false;
    }
    this.engine.pause();
    this.load(found.project, found.named ?? false, 'salvo');
    return true;
  }

  /** Abre uma cópia do projeto atual e continua nela. O original fica como estava. */
  async duplicate(): Promise<boolean> {
    if (!(await this.keepCurrent())) return false;
    const copy = copyProject(this.project, nextName(await this.savedNames()));
    const at = this.engine.pause();
    const playing = this.state.playback === 'tocando';
    this.load(copy, true, 'nada');
    const ok = await this.flush();
    if (playing) void this.play(at);
    if (ok) this.notify(`Cópia aberta: ${copy.name}.`);
    return ok;
  }

  async removeProject(id: string): Promise<boolean> {
    if (id === this.project.id) return false;
    return this.store.remove(id).then(() => true, () => false);
  }

  /** Cópia em arquivo. Funciona mesmo com o armazenamento cheio. */
  download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(this.project, null, 1)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.project.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.batuque.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  async importText(text: string, kept = false): Promise<boolean> {
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      raw = null;
    }
    const r = parseProject(raw);
    if (!r.ok) {
      this.notify(r.message, 'erro');
      return false;
    }
    if (!kept && !(await this.keepCurrent(() => void this.importText(text, true)))) return false;
    const names = await this.savedNames();
    this.engine.pause();
    // Identidade nova: abrir uma cópia nunca escreve por cima do que já está guardado.
    this.load(copyProject(r.project, names.includes(r.project.name) ? nextName(names) : r.project.name), true, 'nada');
    this.set({ touched: true });
    const ok = await this.flush();
    if (ok) this.notify(`Aberto: ${this.project.name}.`);
    return ok;
  }

  get steps() {
    return mainPattern(this.project).steps;
  }
}
