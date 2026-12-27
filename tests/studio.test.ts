import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Studio } from '../src/app/studio.ts';
import type { Engine, PreviewNote } from '../src/audio/engine.ts';
import { SOUNDS } from '../src/catalog/sounds.ts';
import { patchTrack } from '../src/domain/commands.ts';
import { hitAt, mainPattern, type Project } from '../src/domain/project.ts';
import { IndexedDbStore, type ProjectStore } from '../src/storage/store.ts';

/** Motor simulado: guarda o que pediram e deixa o teste mandar na posição. */
class FakeEngine implements Engine {
  onInterrupted: (() => void) | null = null;
  playing: Project | null = null;
  solo: string | null = null;
  at = 0;
  failing = new Set<string>();
  previews: PreviewNote[] = [];
  starts: number[] = [];
  gate: Promise<void> = Promise.resolve();
  fetched: string[][] = [];
  fetching: Promise<void> = Promise.resolve();
  async prefetch(ids: Iterable<string>) {
    this.fetched.push([...ids]);
    await this.fetching;
  }
  async prepare(ids: Iterable<string>) {
    await this.gate;
    return [...new Set(ids)].filter((id) => this.failing.has(id));
  }
  async play(p: Project, from: number, solo: string | null) {
    Object.assign(this, { playing: p, at: from, solo });
    this.starts.push(from);
    return true;
  }
  pause() {
    const at = this.playing ? this.at : 0;
    this.playing = null;
    return at;
  }
  update(p: Project, solo: string | null) {
    if (this.playing) this.playing = p;
    this.solo = solo;
  }
  async preview(n: PreviewNote) {
    this.previews.push(n);
  }
  position() {
    return this.playing ? this.at : null;
  }
  async release() {}
}

let engine: FakeEngine;
let studio: Studio;
const open = (store: ProjectStore = new IndexedDbStore()) => {
  engine = new FakeEngine();
  studio = new Studio(engine, store);
  return studio;
};
const track = (soundId: string) => studio.project.tracks.find((t) => t.soundId === soundId)!.id;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  open();
});

describe('tocar', () => {
  it('abre em silêncio com uma cópia de Samba de roda', () => {
    expect(studio.state.playback).toBe('parado');
    expect(studio.project).toMatchObject({ name: 'Meu samba', baseId: 'samba-de-roda', bpm: 96 });
    expect(engine.starts).toEqual([]);
  });

  it('pausar preserva a posição; Início volta ao primeiro tempo', async () => {
    await studio.play();
    engine.at = 6.4;
    studio.toggle();
    expect(studio.state).toMatchObject({ playback: 'pausado', cursor: 6.4 });
    await studio.play();
    expect(engine.starts).toEqual([0, 6.4]);
    studio.pause();
    studio.rewind();
    expect(studio.state).toMatchObject({ playback: 'parado', cursor: 0 });
  });

  it('dois toques enquanto prepara não dão partida em dobro', async () => {
    let free = () => {};
    engine.gate = new Promise((r) => (free = r));
    const a = studio.play();
    const b = studio.play();
    expect(studio.state.playback).toBe('preparando');
    free();
    await Promise.all([a, b]);
    expect(engine.starts).toEqual([0]);
  });

  it('pausar durante a preparação cancela a partida', async () => {
    let free = () => {};
    engine.gate = new Promise((r) => (free = r));
    const a = studio.play();
    studio.toggle();
    free();
    await a;
    expect(engine.starts).toEqual([]);
    expect(studio.state.playback).toBe('pausado');
  });

  it('som que falha é nomeado e dá para tentar de novo', async () => {
    engine.failing.add('ganza');
    await studio.play();
    expect(studio.state.playback).toBe('tocando');
    expect(studio.state.failed.has('ganza')).toBe(true);
    expect(studio.state.notice).toMatchObject({ tone: 'erro', text: 'Não carregou: Ganzá.' });
    engine.failing.clear();
    await studio.retry();
    expect(studio.state.failed.size).toBe(0);
  });

  it('falha nova não apaga a marca das antigas, e tentar de novo vale para todas', async () => {
    engine.failing = new Set(['ganza', 'caixa']);
    await studio.play();
    studio.addSound('caixa');
    await vi.waitFor(() => expect([...studio.state.failed]).toEqual(['ganza', 'caixa']));
    expect(studio.state.notice?.text).toBe('Não carregou: Ganzá, Caixa.');
    engine.failing.clear();
    await studio.retry();
    expect(studio.state.failed.size).toBe(0);
  });

  it('som que volta a carregar perde a marca', async () => {
    engine.failing.add('caixa');
    await studio.play();
    const id = studio.addSound('caixa')!;
    await vi.waitFor(() => expect(studio.state.failed.has('caixa')).toBe(true));
    studio.removeTrack(id);
    engine.failing.clear();
    studio.addSound('caixa');
    await vi.waitFor(() => expect(studio.state.failed.size).toBe(0));
  });

  it('ao abrir, baixa primeiro o que está na tela e depois a biblioteca inteira, um som por vez', async () => {
    let arrive = () => {};
    engine.fetching = new Promise((r) => (arrive = r));
    await studio.restore();
    expect(engine.fetched).toEqual([['surdo', 'ganza', 'pandeiro', 'tamborim']]);
    arrive();
    await vi.waitFor(() => expect(new Set(engine.fetched.flat())).toEqual(new Set(SOUNDS.map((s) => s.id))));
    expect(engine.fetched.slice(1).every((ids) => ids.length === 1)).toBe(true);
  });

  it('interrupção do sistema pausa, guarda o lugar e avisa', async () => {
    await studio.play();
    engine.at = 3;
    engine.onInterrupted!();
    expect(studio.state).toMatchObject({ playback: 'pausado', cursor: 3 });
    expect(studio.state.notice?.text).toContain('Toque em Tocar');
  });
});

describe('Só este', () => {
  it('parado, começa a tocar; Ouvir todos volta ao silêncio de antes', async () => {
    studio.toggleSolo(track('ganza'));
    await vi.waitFor(() => expect(studio.state.playback).toBe('tocando'));
    expect(engine.solo).toBe(track('ganza'));
    studio.toggleSolo(track('ganza'));
    expect(studio.state).toMatchObject({ playback: 'pausado', solo: null });
  });

  it('tocando, troca de faixa e volta para todos sem parar', async () => {
    await studio.play();
    studio.toggleSolo(track('ganza'));
    studio.toggleSolo(track('surdo'));
    expect(engine.solo).toBe(track('surdo'));
    studio.toggleSolo(track('surdo'));
    expect(engine.solo).toBeNull();
    expect(studio.state.playback).toBe('tocando');
  });

  it('não entra no projeto', async () => {
    const before = JSON.stringify(studio.project);
    studio.toggleSolo(track('ganza'));
    expect(JSON.stringify(studio.project)).toBe(before);
  });
});

describe('editar', () => {
  it('parado, marcar toca a amostra; tocando, não', async () => {
    studio.toggleStep(track('surdo'), 1);
    expect(engine.previews).toHaveLength(1);
    studio.toggleStep(track('surdo'), 1);
    expect(engine.previews).toHaveLength(1);
    await studio.play();
    studio.toggleStep(track('surdo'), 1);
    expect(engine.previews).toHaveLength(1);
    expect(hitAt(engine.playing!, track('surdo'), 1)).toBeDefined();
  });

  it('arrastar o volume é uma ação só no Desfazer', () => {
    const id = track('surdo');
    const before = studio.project;
    for (let g = 0.7; g > 0.2; g -= 0.05) studio.edit((p) => patchTrack(p, id, { gain: g }), `volume:${id}`);
    studio.endGesture();
    studio.undo();
    expect(studio.project).toBe(before);
  });

  it('remover faixa oferece desfazer e traz as batidas de volta', () => {
    const events = mainPattern(studio.project).events.length;
    studio.removeTrack(track('pandeiro'));
    expect(studio.project.tracks).toHaveLength(3);
    studio.state.notice!.action!.run();
    expect(studio.project.tracks).toHaveLength(4);
    expect(mainPattern(studio.project).events).toHaveLength(events);
  });

  it('a nona faixa não entra', () => {
    for (const id of ['agogo', 'repique', 'madeira', 'palma']) expect(studio.addSound(id)).not.toBeNull();
    expect(studio.addSound('cuica')).toBeNull();
    expect(studio.project.tracks).toHaveLength(8);
  });

  it('só diz que aprendeu a palavra depois de gravar', async () => {
    let commit = () => {};
    open({ ...stub, setNicknames: () => new Promise((r) => (commit = r)) });
    studio.teach('Chiquitim', 'chocalho');
    await new Promise((r) => setTimeout(r));
    expect(studio.state.nicknames).toEqual({ chicitim: 'chocalho' });
    expect(studio.state.notice).toBeNull();
    commit();
    await vi.waitFor(() => expect(studio.state.notice?.text).toBe('“Chiquitim” agora encontra Chocalho de madeira.'));

    open({ ...stub, setNicknames: () => Promise.reject(new Error('cheio')) });
    studio.teach('Chiquitim', 'chocalho');
    await vi.waitFor(() => expect(studio.state.notice?.text).toContain('não deu para guardar'));
  });

  it('a palavra ensinada fica guardada', async () => {
    studio.teach('Chiquitim', 'chocalho');
    await vi.waitFor(async () => expect(await new IndexedDbStore().nicknames()).toEqual({ chicitim: 'chocalho' }));
  });
});

describe('bases', () => {
  it('ouvir uma base e cancelar devolve projeto, lugar e reprodução', async () => {
    await studio.play();
    engine.at = 9;
    const mine = studio.project;
    await studio.audition('samba-de-quintal');
    expect(engine.playing!.baseId).toBe('samba-de-quintal');
    await studio.audition('balanco-de-choro');
    studio.cancelAudition();
    await vi.waitFor(() => expect(engine.starts.at(-1)).toBe(9));
    expect(engine.playing).toBe(mine);
    expect(studio.state).toMatchObject({ playback: 'tocando', auditioning: null });
  });

  it('usar em nova cópia guarda a criação atual', async () => {
    studio.toggleStep(track('surdo'), 1);
    const mine = structuredClone(studio.project);
    expect(await studio.useBase('samba-de-quintal')).toBe(true);
    expect(studio.project.baseId).toBe('samba-de-quintal');
    const back = await new IndexedDbStore().open(mine.id);
    expect(back?.ok && back.project).toEqual(mine);
  });
});

describe('guardar', () => {
  it('troca o tique, muda batida e andamento, salva, fecha e reabre igual', async () => {
    studio.swapSound(track('ganza'), 'chocalho');
    studio.edit((p) => patchTrack(p, track('pandeiro'), { muted: true }));
    studio.toggleStep(track('surdo'), 2);
    studio.toggleStep(track('tamborim'), 3);
    studio.edit((p) => ({ ...p, bpm: 104 }));
    expect(await studio.saveAs('Meu samba 01')).toBe(true);
    const mine = studio.project;
    open();
    await studio.restore();
    expect(studio.project).toEqual(mine);
    expect(studio.state).toMatchObject({ named: true, save: 'salvo' });
  });

  it('salva sozinho meio segundo depois da última edição', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const save = vi.fn(async () => {});
    open({ ...stub, save });
    studio.toggleStep(track('surdo'), 1);
    vi.advanceTimersByTime(400);
    studio.toggleStep(track('surdo'), 2);
    vi.advanceTimersByTime(499);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await vi.waitFor(() => expect(studio.state.save).toBe('salvo'));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('editar e trocar de projeto na hora não perde a última edição', async () => {
    await studio.saveAs('Meu samba 01');
    const id = studio.project.id;
    studio.toggleStep(track('surdo'), 1);
    expect(studio.state.save).toBe('salvando');
    expect(await studio.useBase('vazio')).toBe(true);
    expect(await studio.openProject(id)).toBe(true);
    expect(hitAt(studio.project, track('surdo'), 1)).toBeDefined();
  });

  it('desfazer depois de dar nome não traz o nome antigo', async () => {
    studio.toggleStep(track('surdo'), 1);
    await studio.saveAs('Batuque do quintal');
    studio.undo();
    expect(studio.project.name).toBe('Batuque do quintal');
  });

  it('armazenamento cheio: não diz que salvou, mantém tudo aberto e oferece cópia', async () => {
    open({ ...stub, save: () => Promise.reject(new DOMException('cheio', 'QuotaExceededError')) });
    studio.toggleStep(track('surdo'), 1);
    const mine = studio.project;
    expect(await studio.saveAs('Meu samba 01')).toBe(false);
    expect(studio.state).toMatchObject({ save: 'falha', named: false });
    expect(studio.state.notice).toMatchObject({ tone: 'erro', action: { label: 'Baixar cópia' } });
    expect(mainPattern(studio.project)).toEqual(mainPattern(mine));
    expect(await studio.useBase('samba-de-quintal')).toBe(false);
    expect(studio.project.baseId).toBe('samba-de-roda');
    // Sem armazenamento ele não fica preso: leva a cópia e segue.
    const download = vi.spyOn(studio, 'download').mockImplementation(() => {});
    studio.state.notice!.action!.run();
    await vi.waitFor(() => expect(studio.project.baseId).toBe('samba-de-quintal'));
    expect(download).toHaveBeenCalledOnce();
  });

  it('duplicar continua na cópia e deixa o original quieto', async () => {
    await studio.saveAs('Meu samba 01');
    const id = studio.project.id;
    await studio.duplicate();
    expect(studio.project).toMatchObject({ name: 'Meu samba 02' });
    studio.toggleStep(track('surdo'), 1);
    await studio.flush();
    expect(await studio.openProject(id)).toBe(true);
    expect(hitAt(studio.project, track('surdo'), 1)).toBeUndefined();
    expect((await studio.listProjects()).map((p) => p.name).sort()).toEqual(['Meu samba 01', 'Meu samba 02']);
  });

  it('abrir arquivo confere antes e nunca escreve por cima', async () => {
    await studio.saveAs('Meu samba 01');
    const text = JSON.stringify(studio.project);
    expect(await studio.importText('{"oi":1}')).toBe(false);
    expect(await studio.importText('não é json')).toBe(false);
    expect(await studio.importText(text)).toBe(true);
    expect(studio.project.name).toBe('Meu samba 02');
    expect(await studio.listProjects()).toHaveLength(2);
  });

  it('projeto de versão futura não abre nem é alterado', async () => {
    const store = new IndexedDbStore();
    await store.save({ ...studio.project, id: 'novo', schemaVersion: 9 }, true);
    open();
    await studio.restore();
    expect(studio.state.notice?.text).toContain('versão mais nova');
    expect(studio.project.id).not.toBe('novo');
    expect(await store.open('novo')).toMatchObject({ ok: false, reason: 'futuro' });
  });
});

const stub: ProjectStore = {
  save: async () => {},
  list: async () => [],
  open: async () => null,
  remove: async () => {},
  last: async () => null,
  nicknames: async () => ({}),
  setNicknames: async () => {},
};
