import { describe, expect, it } from 'vitest';
import { addTrack, clearTrack, patchHit, patchTrack, putHit, quantizeTrack, removeHit, removeTrack, setBpm, swapSound } from '../src/domain/commands.ts';
import { HISTORY_LIMIT, commit, endGesture, redo, startHistory, undo } from '../src/domain/history.ts';
import { parseProject } from '../src/domain/parse.ts';
import { MAX_TRACKS, copyProject, createTrack, hitAt, mainPattern, nextName } from '../src/domain/project.ts';
import { SAMBA_SWING, buildTimeline, eventsAt, pickTake } from '../src/domain/timeline.ts';
import { gridProject } from './helpers.ts';

const base = () => gridProject({ surdo: 'x...X...x...X...', ganza: 'X.x.X.x.X.x.X.x.' });

describe('comandos', () => {
  it('marcam, mudam e apagam sem tocar no projeto original', () => {
    const p = base();
    const frozen = structuredClone(p);
    const q = putHit(p, { trackId: 't0', step: 3, velocity: 0.7 });
    expect(hitAt(q, 't0', 3)?.velocity).toBe(0.7);
    expect(hitAt(patchHit(q, 't0', 3, { offset: 0.2, split: 3 }), 't0', 3)).toMatchObject({ offset: 0.2, split: 3 });
    expect(hitAt(removeHit(q, 't0', 3), 't0', 3)).toBeUndefined();
    expect(p).toEqual(frozen);
  });

  it('prendem valores à faixa permitida', () => {
    const p = patchTrack(base(), 't0', { gain: 9, pan: -4, eq: { low: 99 }, shiftMs: 500 });
    expect(p.tracks[0]).toMatchObject({ gain: 1, pan: -1, eq: { low: 12, mid: 0, high: 0 }, shiftMs: 30 });
    expect(setBpm(p, 500).bpm).toBe(180);
    expect(setBpm(p, 1).bpm).toBe(50);
    expect(hitAt(putHit(p, { trackId: 't0', step: 1, velocity: 7, offset: -3 }), 't0', 1)).toMatchObject({ velocity: 1, offset: -0.5 });
  });

  it('ignoram passo fora do trecho e faixa que não existe', () => {
    const p = base();
    expect(putHit(p, { trackId: 't0', step: 16, velocity: 1 })).toBe(p);
    expect(putHit(p, { trackId: 'nada', step: 0, velocity: 1 })).toBe(p);
  });

  it('remover a faixa leva as batidas dela e só dela', () => {
    const p = removeTrack(base(), 't0');
    expect(p.tracks.map((t) => t.id)).toEqual(['t1']);
    expect(mainPattern(p).events.every((e) => e.trackId === 't1')).toBe(true);
    expect(mainPattern(clearTrack(base(), 't1')).events).toHaveLength(4);
  });

  it('param em oito faixas', () => {
    let p = base();
    for (let i = 0; i < 12; i++) p = addTrack(p, createTrack('agogo'));
    expect(p.tracks).toHaveLength(MAX_TRACKS);
  });

  it('trocar o som mantém a batida e traduz a articulação', () => {
    const p = putHit(base(), { trackId: 't0', step: 1, velocity: 0.5, articulation: 'mao' });
    const q = swapSound(p, 't0', 'tanta', (h) => (h.articulation === 'mao' ? 'corpo' : undefined));
    expect(q.tracks[0]!.soundId).toBe('tanta');
    expect(hitAt(q, 't0', 1)?.articulation).toBe('corpo');
    expect(mainPattern(q).events).toHaveLength(mainPattern(p).events.length);
  });

  it('alinhar à grade apaga só o microtempo daquela faixa', () => {
    let p = patchHit(base(), 't0', 0, { offset: 0.3 });
    p = patchHit(p, 't1', 0, { offset: 0.3 });
    const q = quantizeTrack(p, 't0');
    expect(hitAt(q, 't0', 0)?.offset).toBeUndefined();
    expect(hitAt(q, 't1', 0)?.offset).toBe(0.3);
  });
});

describe('histórico', () => {
  it('desfaz e refaz', () => {
    let h = startHistory(1);
    h = commit(commit(h, 2), 3);
    h = undo(h);
    expect(h.present).toBe(2);
    expect(redo(h).present).toBe(3);
    expect(undo(undo(undo(h))).present).toBe(1);
  });

  it('um arraste inteiro é uma ação só', () => {
    let h = startHistory(0);
    for (let i = 1; i <= 40; i++) h = commit(h, i, 'volume:t0');
    h = commit(endGesture(h), 41, 'volume:t0');
    expect(h.past).toEqual([0, 40]);
    expect(undo(undo(h)).present).toBe(0);
  });

  it('guarda cinquenta ações', () => {
    let h = startHistory(0);
    for (let i = 1; i <= 80; i++) h = commit(h, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });
});

describe('eventos no tempo', () => {
  it('sem balanço nem humanização, cada toque cai no passo exato', () => {
    const t = buildTimeline(base());
    expect(t.length).toBe(16);
    expect(eventsAt(t, 20).map((e) => [e.trackId, e.at, e.ms, e.velocity])).toEqual([['t0', 20, 0, 0.9], ['t1', 20, 0, 0.9]]);
  });

  it('o balanço adianta a terceira e a quarta semicolcheia, nunca o tempo', () => {
    const t = buildTimeline(gridProject({ ganza: 'xxxxxxxxxxxxxxxx' }, {}, { swing: 1 }));
    const shift = [0, 1, 2, 3].map((s) => eventsAt(t, s)[0]!.at - s);
    shift.forEach((v, i) => expect(v).toBeCloseTo(SAMBA_SWING[i]!, 9));
    expect(shift[0]).toBe(0);
    expect(shift[3]).toBeLessThan(shift[2]!);
  });

  it('subdivisão reparte o passo por igual', () => {
    const p = patchHit(base(), 't0', 4, { split: 3 });
    const at = eventsAt(buildTimeline(p), 4).filter((e) => e.trackId === 't0').map((e) => e.at);
    expect(at).toEqual([4, 4 + 1 / 3, 4 + 2 / 3]);
  });

  it('a humanização é pequena e sempre igual para o mesmo projeto', () => {
    const p = gridProject({ ganza: 'xxxxxxxxxxxxxxxx' }, {}, { human: 1 });
    const run = () => Array.from({ length: 160 }, (_, s) => eventsAt(buildTimeline(p), s)[0]!);
    const a = run();
    expect(a).toEqual(run());
    expect(new Set(a.map((e) => e.ms)).size).toBeGreaterThan(100);
    for (const e of a) expect(Math.abs(e.ms)).toBeLessThanOrEqual(9);
  });

  it('nunca repete a mesma tomada duas vezes seguidas e usa todas', () => {
    for (const n of [2, 3, 4, 8]) {
      const picks = Array.from({ length: 400 }, (_, i) => pickTake('t1', i, n));
      expect(new Set(picks).size).toBe(n);
      picks.slice(1).forEach((v, i) => expect(v).not.toBe(picks[i]));
    }
  });
});

describe('leitura de projeto', () => {
  // Exemplo reduzido da seção 05 do plano, sem nenhum campo novo.
  const plan = {
    schemaVersion: 1, id: 'meu-samba-01', name: 'Meu samba 01', bpm: 96, meter: [2, 4], stepsPerBeat: 4, kitVersion: 'roda@1',
    tracks: [{ id: 't1', soundId: 'surdo', gain: 0.72, muted: false }],
    patterns: [{ id: 'p1', steps: 16, events: [{ trackId: 't1', step: 0, velocity: 0.55 }, { trackId: 't1', step: 4, velocity: 0.9 }] }],
    arrangement: [{ patternId: 'p1', repeats: 1 }],
  };
  const parse = (patch: object) => parseProject({ ...plan, ...patch });

  it('abre o exemplo do plano e completa o que falta com valores neutros', () => {
    const r = parseProject(plan);
    expect(r.ok && r.project.tracks[0]).toMatchObject({ gain: 0.72, pan: 0, swing: 0, human: 0, eq: { low: 0, mid: 0, high: 0 } });
  });

  it('ida e volta pelo JSON não muda nada', () => {
    const p = patchHit(patchTrack(base(), 't0', { pan: 0.3, swing: 0.7 }), 't0', 0, { offset: -0.1, split: 2 });
    expect(parseProject(JSON.parse(JSON.stringify(p)))).toEqual({ ok: true, project: p });
  });

  it('recusa versão futura sem estragar', () => {
    expect(parse({ schemaVersion: 2 })).toMatchObject({ ok: false, reason: 'futuro' });
  });

  it.each([
    ['não é objeto', null],
    ['sem versão', { ...plan, schemaVersion: undefined }],
    ['faixa repetida', { ...plan, tracks: [plan.tracks[0], plan.tracks[0]] }],
    ['batida de faixa inexistente', { ...plan, patterns: [{ id: 'p1', steps: 16, events: [{ trackId: 'x', step: 0, velocity: 1 }] }] }],
    ['batida fora do trecho', { ...plan, patterns: [{ id: 'p1', steps: 16, events: [{ trackId: 't1', step: 16, velocity: 1 }] }] }],
    ['batida em dobro', { ...plan, patterns: [{ id: 'p1', steps: 16, events: [{ trackId: 't1', step: 1, velocity: 1 }, { trackId: 't1', step: 1, velocity: 1 }] }] }],
    ['ordem com trecho inexistente', { ...plan, arrangement: [{ patternId: 'p9', repeats: 1 }] }],
    ['andamento que não é número', { ...plan, bpm: 'rápido' }],
    ['sem trecho', { ...plan, patterns: [] }],
  ])('recusa: %s', (_, input) => {
    expect(parseProject(input)).toMatchObject({ ok: false, reason: 'invalido' });
  });
});

describe('nomes e cópias', () => {
  it('sugere o próximo número livre', () => {
    expect(nextName([])).toBe('Meu samba 01');
    expect(nextName(['Meu samba 01', 'Meu samba 03'])).toBe('Meu samba 02');
  });

  it('a cópia tem identidade própria', () => {
    const p = base();
    const c = copyProject(p, 'Outro');
    expect(c.id).not.toBe(p.id);
    expect(c.patterns).toEqual(p.patterns);
    expect(c.patterns).not.toBe(p.patterns);
  });
});
