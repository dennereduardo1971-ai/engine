import { expect, test } from '@playwright/test';
import { PHONE, SOUND_COUNT, cell, loudest, open, state, stats } from './helpers.ts';

test.use(PHONE);

test('abre em silêncio, sem cadastro, microfone ou tutorial', async ({ page }) => {
  await open(page);
  expect(await state(page)).toMatchObject({ playback: 'parado', name: 'Meu samba', sounds: ['surdo', 'ganza', 'pandeiro', 'tamborim'] });
  expect((await stats(page)).state).toBe('fechado');
  await expect(page.getByText('Toque nos quadrados para mudar a batida.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled();
});

test('passa quando: troca o tique, silencia o pandeiro, muda duas casas, ajusta a velocidade, salva e recupera', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
  expect(await loudest(page)).toBeGreaterThan(0.02);

  await page.getByRole('button', { name: 'Só este: Ganzá' }).tap();
  await expect.poll(async () => (await state(page)).solo).not.toBeNull();
  await page.getByRole('button', { name: 'Ajustar Ganzá' }).tap();
  await page.getByRole('button', { name: 'Trocar som' }).tap();
  await page.getByRole('searchbox').fill('tique');
  await page.getByRole('button', { name: 'Trocar por Chocalho de madeira' }).tap();
  await page.getByRole('button', { name: 'Fechar' }).tap();
  await page.getByRole('button', { name: 'Ouvir todos' }).tap();

  await page.getByRole('button', { name: 'Silenciar Pandeiro' }).tap();
  await cell(page, 'Surdo', 1, 3).tap();
  await cell(page, 'Tamborim', 1, 4).tap();
  await page.getByRole('button', { name: /^Andamento/ }).tap();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Um BPM a mais' }).tap();
  await page.getByRole('button', { name: 'Fechar' }).tap();
  expect(await state(page)).toMatchObject({ playback: 'tocando', solo: null, bpm: 100, sounds: ['surdo', 'chocalho', 'pandeiro', 'tamborim'], muted: ['pandeiro'] });

  await page.getByRole('button', { name: 'Salvar', exact: true }).tap();
  await expect(page.getByRole('textbox', { name: 'Nome' })).toHaveValue('Meu samba 01');
  await page.getByRole('button', { name: 'Salvar neste aparelho' }).tap();
  await expect(page.getByText('Salvo neste aparelho.')).toBeVisible();
  const mine = (await state(page)).project;

  await page.reload();
  await page.getByRole('button', { name: 'Tocar' }).waitFor();
  expect((await state(page)).project).toEqual(mine);
  await expect(cell(page, 'Surdo', 1, 3)).toHaveAttribute('aria-pressed', 'true');
  await expect(cell(page, 'Tamborim', 1, 4)).toHaveAttribute('aria-pressed', 'false');
});

test('Só este parado começa a tocar; Ouvir todos devolve o silêncio', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Só este: Tamborim' }).tap();
  await expect.poll(async () => (await state(page)).playback).toBe('tocando');
  await page.getByRole('button', { name: 'Ouvir todos' }).tap();
  expect(await state(page)).toMatchObject({ playback: 'pausado', solo: null });
});

test('faixa muda não soa, mas a prévia soa', async ({ page }) => {
  await open(page);
  for (const s of ['Surdo', 'Ganzá', 'Pandeiro', 'Tamborim']) await page.getByRole('button', { name: `Silenciar ${s}` }).tap();
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await expect.poll(async () => (await state(page)).playback).toBe('tocando');
  await page.waitForTimeout(200);
  expect(await loudest(page, 700)).toBeLessThan(1e-4);
  const [level] = await Promise.all([loudest(page, 500), page.getByRole('button', { name: 'Ouvir Surdo' }).tap()]);
  expect(level).toBeGreaterThan(0.02);
});

test('segurar abre o ajuste da batida; subir e descer muda a força numa ação só', async ({ page }) => {
  await open(page);
  const target = cell(page, 'Surdo', 1, 1);
  const box = (await target.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + 20, y: box.y + 24 + y }] });
  await touch('touchStart');
  await page.waitForTimeout(450);
  await expect(page.getByRole('region', { name: 'Ajustar Surdo' })).toBeVisible();
  for (let y = 4; y <= 48; y += 4) await touch('touchMove', y);
  await expect(page.locator('.bubble')).toHaveText('Força 25%');
  await touch('touchEnd');
  await expect(target).toHaveAttribute('aria-label', /força 25%/);
  await expect(page.getByRole('slider', { name: 'Força' })).toHaveAttribute('aria-valuetext', '25%');
  expect((await state(page)).undo).toBe(1);
  await page.getByRole('button', { name: 'Desfazer' }).tap();
  await expect(target).toHaveAttribute('aria-label', /força 55%/);
});

test('deslizar de lado pinta várias casas e vira uma ação só', async ({ page }) => {
  await open(page);
  const from = (await cell(page, 'Surdo', 1, 2).boundingBox())!;
  const to = (await cell(page, 'Surdo', 1, 4).boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const y = from.y + 20;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x + 10, y }] });
  for (let x = from.x + 14; x < to.x + 20; x += 8) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  for (const d of [2, 3, 4]) await expect(cell(page, 'Surdo', 1, d)).toHaveAttribute('aria-pressed', 'true');
  expect((await state(page)).undo).toBe(1);
});

test('escolher uma batida no painel não encosta em mais nada', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ajustar Pandeiro' }).tap();
  const panel = page.getByRole('region', { name: 'Ajustar Pandeiro' });
  // Distância de cada botão até o topo do painel: a animação de entrada e a rolagem não contam.
  const layout = () => panel.evaluate((el) => [...el.querySelectorAll<HTMLElement>('.pane-toques button, .pane-toques [role=slider]')].map((b) => b.offsetTop));
  const before = await layout();
  await panel.locator('[data-lane="5"]').tap();
  await expect(panel.getByText('Toque do tempo 2, divisão 2')).toBeVisible();
  expect(await layout()).toEqual(before);
  expect((await state(page)).undo).toBe(0);
  await panel.getByRole('button', { name: 'Tapa' }).tap();
  await panel.getByRole('button', { name: '3 toques no passo' }).tap();
  await expect(cell(page, 'Pandeiro', 2, 2)).toHaveAttribute('aria-label', /tapa/);
  expect((await state(page)).project.patterns[0]!.events.find((e) => e.trackId === 't3' && e.step === 5)).toMatchObject({ articulation: 'tapa', split: 3 });
});

test('palavra desconhecida: ele escolhe o som e a busca aprende', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Adicionar som' }).tap();
  await page.getByRole('searchbox').fill('chiquitim');
  await expect(page.getByText('Ainda não conheço “chiquitim”.')).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar Chocalho de madeira' }).tap();
  await expect(page.getByText('“chiquitim” agora encontra Chocalho de madeira.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Adicionar som' }).tap();
  await page.getByRole('searchbox').fill('Chiquitim');
  await expect(page.getByRole('button', { name: 'Adicionar Chocalho de madeira' })).toBeVisible();
  await expect(page.locator('.item')).toHaveCount(1);
});

test('oito faixas é o limite, e a saída é trocar', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Adicionar som' }).tap();
  for (const s of ['Agogô', 'Repique', 'Madeira', 'Palma']) await page.getByRole('button', { name: `Adicionar ${s}`, exact: true }).tap();
  await expect(page.getByText('Oito faixas é o limite.')).toBeVisible();
  await page.getByRole('group', { name: /Oito faixas/ }).getByRole('button', { name: 'Palma' }).tap();
  await page.getByRole('button', { name: 'Trocar por Cuíca' }).tap();
  expect((await state(page)).sounds).toEqual(['surdo', 'ganza', 'pandeiro', 'tamborim', 'agogo', 'repique', 'madeira', 'cuica']);
});

test('ouvir uma base e fechar devolve tudo; usar abre cópia e guarda a anterior', async ({ page }) => {
  await open(page);
  await cell(page, 'Surdo', 1, 2).tap();
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await page.getByRole('button', { name: /^Base:/ }).tap();
  await page.getByRole('button', { name: 'Ouvir Samba de quintal' }).tap();
  await expect(page.getByText('Ouvindo agora')).toBeVisible();
  expect(await loudest(page)).toBeGreaterThan(0.02);
  await page.getByRole('button', { name: 'Cancelar prévia e voltar' }).tap();
  expect(await state(page)).toMatchObject({ baseId: 'samba-de-roda', undo: 1 });
  await expect.poll(async () => (await state(page)).playback).toBe('tocando');

  await page.getByRole('button', { name: /^Base:/ }).tap();
  await page.getByRole('button', { name: 'Ouvir Samba com balanço de choro' }).tap();
  await page.getByRole('button', { name: 'Usar em nova cópia' }).tap();
  await expect(page.getByRole('button', { name: /^Base: Samba com balanço de choro/ })).toBeVisible();
  await page.getByRole('button', { name: 'Mais' }).tap();
  await page.getByRole('button', { name: 'Meus projetos' }).tap();
  await page.getByRole('button', { name: /^Abrir Meu samba/ }).tap();
  await expect(cell(page, 'Surdo', 1, 2)).toHaveAttribute('aria-pressed', 'true');
});

test('armazenamento cheio: avisa, não finge que salvou e entrega a cópia', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('cheio', 'QuotaExceededError');
    };
  });
  await open(page);
  await cell(page, 'Surdo', 1, 2).tap();
  await expect(page.getByRole('alert')).toContainText('Não deu para salvar neste aparelho. Sua batida continua aberta.');
  await expect(page.getByText('Salvo neste aparelho')).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar cópia' }).tap()]);
  expect(file.suggestedFilename()).toBe('meu-samba.batuque.json');
  await expect(cell(page, 'Surdo', 1, 2)).toHaveAttribute('aria-pressed', 'true');
});

test('som que não chega é nomeado, o resto toca e dá para tentar de novo', async ({ page }) => {
  let broken = true;
  await page.route('**/ganza.flac', (r) => (broken ? r.abort() : r.continue()));
  await open(page);
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await expect(page.getByRole('alert')).toContainText('Não carregou: Ganzá.');
  expect(await loudest(page)).toBeGreaterThan(0.02);
  broken = false;
  await page.getByRole('alert').getByRole('button', { name: 'Tentar de novo' }).tap();
  await expect(page.getByText('Não carregou.')).toHaveCount(0);
});

test('a conexão cai depois de abrir e nenhum som da biblioteca fica de fora', async ({ page, context }) => {
  const arrived = new Set<string>();
  page.on('requestfinished', (r) => r.url().endsWith('.flac') && arrived.add(r.url()));
  await open(page);
  await expect.poll(() => arrived.size).toBe(SOUND_COUNT);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Adicionar som' }).tap();
  const items = page.locator('.item-main');
  await expect(items).toHaveCount(SOUND_COUNT);
  for (const item of await items.all()) {
    await item.tap();
    expect(await loudest(page, 250)).toBeGreaterThan(0.001);
  }
  await expect(page.getByText(/Não carregou/)).toHaveCount(0);
});

test('sair da tela pausa, guarda o lugar e avisa', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText('A música parou quando a tela saiu de vista.')).toBeVisible();
  expect((await state(page)).playback).toBe('pausado');
});

test('nada sai do aparelho', async ({ page, baseURL }) => {
  const requests: string[] = [];
  page.on('request', (r) => !/^(blob|data):/.test(r.url()) && requests.push(`${r.method()} ${r.url()}`));
  await open(page);
  await page.getByRole('button', { name: 'Tocar' }).tap();
  await cell(page, 'Surdo', 1, 2).tap();
  await page.getByRole('button', { name: 'Salvar', exact: true }).tap();
  await page.getByRole('button', { name: 'Salvar neste aparelho' }).tap();
  await expect(page.getByText('Salvo neste aparelho.')).toBeVisible();
  expect(requests.length).toBeGreaterThan(4);
  for (const r of requests) expect(r).toMatch(new RegExp(`^GET ${baseURL}/`));
});
