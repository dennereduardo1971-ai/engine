import { describe, expect, it } from 'vitest';
import { patchTrack, putHit, removeHit, setBpm } from '../src/domain/commands.ts';
import { projectFromBase } from '../src/catalog/bases.ts';
import { gridProject, rig } from './helpers.ts';

const SURDO = { surdo: 'x...X...x...X...' };
const EIGHT = Object.fromEntries(['surdo', 'tanta', 'ganza', 'chocalho', 'madeira', 'pandeiro', 'tamborim', 'agogo'].map((s) => [s, 'X.xX.xX.xXxX.x.x']));

describe('agendador', () => {
  it('a 96 BPM um passo dura 156,25 ms e o ciclo 2,5 s', () => {
    const r = rig();
    r.scheduler.start(gridProject({ ganza: 'xxxxxxxxxxxxxxxx' }), 0, 0);
    r.run(2.6);
    const whens = r.played.map((p) => p.when);
    expect(whens[1]! - whens[0]!).toBeCloseTo(0.15625, 9);
    expect(whens[16]! - whens[0]!).toBeCloseTo(2.5, 9);
  });

  it('120 ciclos somam 300 s exatos, sem acumular erro', () => {
    const r = rig();
    r.scheduler.start(gridProject(SURDO), 0, 0);
    r.run(300.2, () => 0.02 + Math.random() * 0.02);
    const hits = r.played.filter((p) => p.when < 300 - 1e-9);
    expect(hits).toHaveLength(480);
    hits.forEach((p, i) => expect(Math.abs(p.when - i * 0.625)).toBeLessThan(1e-9));
  });

  it('entrega cada toque antes da hora, com folga para o ataque da amostra', () => {
    const r = rig();
    r.scheduler.start(projectFromBase('samba-de-quintal'));
    r.run(20);
    for (const p of r.played.slice(12)) expect(p.when - p.at).toBeGreaterThan(0.12);
  });

  it('dez minutos com oito faixas, edição e troca de andamento: nada duplicado, nada perdido', () => {
    const r = rig();
    let p = gridProject(EIGHT);
    r.scheduler.start(p);
    const tempos = [96, 97, 104, 180, 120, 50, 88, 140, 141, 142, 96];
    for (let i = 0; i < 300; i++) {
      r.run(2, () => 0.015 + Math.random() * 0.03);
      if (i % 3 === 0) p = setBpm(p, tempos[(i / 3) % tempos.length]!);
      if (i % 5 === 0) p = i % 10 ? removeHit(p, 't2', 5) : putHit(p, { trackId: 't2', step: 5, velocity: 0.7 });
      if (i % 7 === 0) p = patchTrack(p, 't1', { gain: 0.3 + (i % 5) / 10 });
      r.scheduler.update(p);
    }
    // t0 nunca foi editada: 9 toques por ciclo, um em cada passo previsto, sem repetir.
    const mine = r.played.filter((x) => x.event.trackId === 't0');
    const steps = mine.map((x) => x.event.at);
    expect(new Set(steps).size).toBe(steps.length);
    const expected = [...'X.xX.xX.xXxX.x.x'].flatMap((c, i) => (c === '.' ? [] : [i]));
    steps.forEach((s, i) => expect(s).toBe(Math.floor(i / expected.length) * 16 + expected[i % expected.length]!));
    for (let i = 1; i < mine.length; i++) expect(mine[i]!.when).toBeGreaterThan(mine[i - 1]!.when);
  });

  it('andamento novo entra no começo de um tempo e mantém a fase', () => {
    const r = rig();
    const p = gridProject({ ganza: 'xxxxxxxxxxxxxxxx' });
    r.scheduler.start(p, 0, 0);
    r.run(1);
    r.scheduler.update(setBpm(p, 120));
    r.run(3);
    const gaps = r.played.slice(1).map((x, i) => x.when - r.played[i]!.when);
    const change = gaps.findIndex((g) => Math.abs(g - 0.125) < 1e-9);
    expect(change % 4).toBe(0);
    expect(change * 0.15625).toBeLessThan(1 + 0.17 + 0.16 + 0.625 + 0.16);
    gaps.forEach((g, i) => expect(g).toBeCloseTo(i < change ? 0.15625 : 0.125, 9));
  });

  it('arrastar o andamento não solta nem repete toque', () => {
    const r = rig();
    let p = gridProject({ ganza: 'xxxxxxxxxxxxxxxx' });
    r.scheduler.start(p, 0, 0);
    for (let b = 96; b <= 180; b++) {
      r.run(0.016, () => 0.016);
      p = setBpm(p, b);
      r.scheduler.update(p);
    }
    r.run(4);
    r.played.forEach((x, i) => expect(x.event.at).toBe(i));
    const gaps = r.played.slice(1).map((x, i) => x.when - r.played[i]!.when);
    for (const g of gaps) expect(g).toBeGreaterThan(60 / 180 / 4 - 1e-9);
    expect(gaps.at(-1)).toBeCloseTo(60 / 180 / 4, 9);
  });

  it('batida marcada num passo que já passou só vale na volta seguinte', () => {
    const r = rig();
    const p = gridProject(SURDO);
    r.scheduler.start(p, 0, 0);
    r.run(0.5);
    r.scheduler.update(putHit(p, { trackId: 't0', step: 2, velocity: 1 }));
    r.run(2.6);
    expect(r.played.filter((x) => x.event.at % 16 === 2).map((x) => x.event.at)).toEqual([18]);
  });

  it('retoma no meio do ciclo mantendo a distância até o próximo toque', () => {
    const r = rig();
    const p = gridProject(SURDO);
    r.scheduler.start(p, 5.5, 0);
    expect(r.scheduler.stepAt(0)).toBeCloseTo(5.5, 9);
    r.run(1);
    expect(r.played[0]!.event.at).toBe(8);
    expect(r.played[0]!.when).toBeCloseTo(2.5 * 0.15625, 9);
  });

  it('timer atrasado: toca o que ainda cabe e cala o que passou muito', () => {
    const r = rig();
    r.scheduler.start(gridProject({ ganza: 'xxxxxxxxxxxxxxxx' }), 0, 0);
    r.run(0.5);
    r.clock.t += 0.6;
    r.scheduler.tick();
    const late = r.played.filter((x) => x.at > 0.6);
    for (const x of late) expect(x.when).toBeGreaterThanOrEqual(x.at);
    expect(new Set(r.played.map((x) => x.event.at)).size).toBe(r.played.length);
  });
});
