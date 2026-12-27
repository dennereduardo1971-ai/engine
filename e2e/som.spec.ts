import { expect, test } from '@playwright/test';
import { impulses, open, stats } from './helpers.ts';

type Batuque = typeof globalThis.batuque;
declare const batuque: Batuque;

test('120 ciclos a 96 BPM: 300 s exatos e cada ataque na amostra certa', async ({ page }) => {
  await impulses(page, 'madeira');
  await open(page);
  const r = await page.evaluate(async () => {
    const { studio, renderProject } = batuque;
    const steps = [0, 3, 6, 10, 12];
    const base = studio.project;
    const t = { ...base.tracks[0]!, id: 'm', soundId: 'madeira', swing: 0, human: 0, gain: 1 };
    const p = { ...base, tracks: [t], patterns: [{ id: 'p1', steps: 16, events: steps.map((step) => ({ trackId: 'm', step, velocity: 1 })) }] };
    const b = await renderProject(p, { cycles: 120 });
    const d = b.getChannelData(0);
    const found: number[] = [];
    for (let i = 0; i < d.length; i++) {
      if (Math.abs(d[i]!) < 0.01) continue;
      found.push(i);
      i += 200;
    }
    const wanted = Array.from({ length: 120 }, (_, c) => steps.map((s) => (c * 16 + s) * 0.15625 * 44100)).flat();
    return { length: b.length, count: found.length, worst: Math.max(...found.map((f, i) => Math.abs(f - wanted[i]!))) };
  });
  expect(r.length).toBe(300 * 44100);
  expect(r.count).toBe(600);
  // Uma amostra é 0,023 ms.
  expect(r.worst).toBeLessThanOrEqual(2);
});

test('nenhuma base passa de −1 dBFS, nem com oito faixas no máximo', async ({ page }) => {
  await open(page);
  const peaks = await page.evaluate(async () => {
    const { studio, renderProject } = batuque;
    const peak = (b: AudioBuffer) => 20 * Math.log10(Math.max(...[0, 1].map((c) => b.getChannelData(c).reduce((m, x) => Math.max(m, Math.abs(x)), 0))));
    const out: Record<string, number> = {};
    for (const id of ['samba-de-roda', 'samba-de-quintal', 'balanco-de-choro']) {
      await studio.audition(id);
      out[id] = peak(await renderProject(studio.state.auditioning!.project, { cycles: 4, tail: 1 }));
    }
    studio.cancelAudition();
    const base = studio.project;
    const tracks = ['surdo', 'tanta', 'pandeiro', 'repique', 'caixa', 'agogo', 'palma', 'cuica'].map((soundId, i) => ({ ...base.tracks[0]!, id: `x${i}`, soundId, gain: 1, sends: { reverb: 1, delay: 1 } }));
    const events = tracks.flatMap((t) => [0, 2, 4, 6, 8, 10, 12, 14].map((step) => ({ trackId: t.id, step, velocity: 1 })));
    out.maximo = peak(await renderProject({ ...base, tracks, patterns: [{ id: 'p1', steps: 16, events }] }, { cycles: 2, tail: 1 }));
    return out;
  });
  for (const [id, db] of Object.entries(peaks)) {
    expect(db, id).toBeLessThanOrEqual(-0.99);
    expect(db, id).toBeGreaterThan(-9);
  }
});

test('o mesmo projeto soa igual toda vez', async ({ page }) => {
  await open(page);
  const difference = await page.evaluate(async () => {
    const { studio, renderProject } = batuque;
    const [a, b] = await Promise.all([1, 2].map(() => renderProject(studio.project, { cycles: 2 })));
    return a!.getChannelData(0).reduce((m, x, i) => Math.max(m, Math.abs(x - b!.getChannelData(0)[i]!)), 0);
  });
  console.log(`maior diferença entre duas renderizações: ${difference}`);
  // O navegador soma os canais em ordem variável; sobra só arredondamento, abaixo de -120 dBFS.
  expect(difference).toBeLessThan(1e-6);
});

test('equalização, sala e eco mudam o som; em zero, não tocam nele', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const { studio, renderProject } = batuque;
    const p = structuredClone(studio.project);
    const energy = async (change: (t: (typeof p.tracks)[number]) => void) => {
      const q = structuredClone(p);
      q.tracks.forEach(change);
      const d = (await renderProject(q, { cycles: 1, tail: 1.5 })).getChannelData(0);
      const rms = (a: number, b: number) => Math.sqrt(d.subarray(a, b).reduce((s, x) => s + x * x, 0) / (b - a));
      return { all: rms(0, d.length), tail: rms(Math.round(2.95 * 44100), Math.round(3.4 * 44100)) };
    };
    return { dry: await energy(() => {}), low: await energy((t) => (t.eq.low = 12)), room: await energy((t) => (t.sends.reverb = 1)), echo: await energy((t) => (t.sends.delay = 1)) };
  });
  expect(r.low.all).toBeGreaterThan(r.dry.all * 1.3);
  expect(r.room.tail).toBeGreaterThan(r.dry.tail * 2);
  expect(r.echo.tail).toBeGreaterThan(r.dry.tail * 2);
});

test('ao vivo com oito faixas, editando e mudando o andamento, sobra folga', async ({ page }) => {
  await open(page);
  await page.evaluate(async () => {
    const { studio } = batuque;
    for (const s of ['agogo', 'repique', 'madeira', 'caixa']) studio.addSound(s);
    for (const t of studio.project.tracks) for (let s = 0; s < 16; s += 2) if (!studio.project.patterns[0]!.events.some((e) => e.trackId === t.id && e.step === s)) studio.toggleStep(t.id, s);
    await studio.play();
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 100));
      studio.edit((p) => ({ ...p, bpm: 90 + (i % 30) }), 'andamento');
      studio.toggleStep(studio.project.tracks[i % 8]!.id, i % 16);
    }
  });
  const s = await stats(page);
  expect(s.state).toBe('running');
  // O agendador olha 100 ms à frente, mais o avanço do ataque: abaixo disso nada sai atrasado.
  expect(s.worstGap).toBeLessThan(0.15);
  expect(s.voices).toBeLessThan(80);
});

test('com cache vazio, 10 Mbps e processador quatro vezes mais lento, a primeira batida sai em 3 s', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (10e6 / 8) * 0.95, uploadThroughput: 1e6 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const start = Date.now();
  await page.goto('/');
  await page.getByRole('button', { name: 'Tocar' }).click();
  await page.waitForFunction(() => batuque.engine.stats().level > 0.005);
  const ms = Date.now() - start;
  test.info().annotations.push({ type: 'primeira batida', description: `${ms} ms` });
  console.log(`primeira batida: ${ms} ms`);
  expect(ms).toBeLessThan(3000);
});
