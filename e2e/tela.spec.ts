import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { cell, open, state } from './helpers.ts';

const SIZES = [
  { width: 320, height: 640, cells: 4 },
  { width: 360, height: 740, cells: 4 },
  { width: 390, height: 844, cells: 8 },
  { width: 768, height: 1024, cells: 16 },
  { width: 844, height: 390, cells: 16 },
  { width: 1366, height: 768, cells: 16 },
];

for (const { width, height, cells } of SIZES) {
  test(`${width}×${height}: sem rolagem lateral, alvos de toque e transporte à mão`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await expect(page.locator('[data-cells="t1"] .cell')).toHaveCount(cells);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBe(0);
    const small = await page.locator('button:visible').evaluateAll((all) => all.filter((b) => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 28).map((b) => b.getAttribute('aria-label') ?? b.textContent));
    expect(small).toEqual([]);

    await page.mouse.wheel(0, 2000);
    await expect(page.getByRole('button', { name: 'Tocar' })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Ajustar Tamborim' }).click();
    await expect(page.getByRole('region', { name: 'Ajustar Tamborim' })).toBeVisible();
    expect(await overflow()).toBe(0);
    if (height > 500) {
      // A faixa em ajuste fica inteira entre a régua e o painel.
      const [row, panel, ruler] = await Promise.all(['[data-open]', '.adjust', '.ruler'].map((s) => page.locator(s).boundingBox()));
      expect(row!.y).toBeGreaterThanOrEqual(ruler!.y + ruler!.height - 1);
      expect(row!.y + row!.height).toBeLessThanOrEqual(panel!.y + 1);
    }
  });
}

test('acessibilidade: nenhuma falha WCAG A ou AA nas telas principais', async ({ page }) => {
  test.slow();
  // Contraste se mede com o painel parado.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${where}: ${v.id} → ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  };
  await check('grade');
  await page.getByRole('button', { name: 'Ajustar Pandeiro' }).click();
  await page.locator('[data-lane="5"]').click();
  await check('ajustar');
  await page.getByRole('button', { name: 'Trocar som' }).click();
  await check('biblioteca');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: /^Base:/ }).click();
  await check('bases');
  await page.getByRole('button', { name: 'Fechar' }).click();
  for (const [item, title] of [['Meus projetos', 'Meus projetos'], ['Ajuda', 'Ajuda'], ['Sobre os sons', 'Sobre os sons']] as const) {
    await page.getByRole('button', { name: 'Mais' }).click();
    await page.getByRole('button', { name: item }).click();
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    await check(title);
    await page.getByRole('button', { name: 'Fechar' }).click();
  }
});

test('teclado: setas andam, Enter liga, Espaço toca, Ctrl+Z desfaz', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await cell(page, 'Surdo', 1, 1).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(cell(page, 'Ganzá', 1, 2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell(page, 'Ganzá', 1, 2)).toHaveAttribute('aria-label', /^Ganzá, tempo 1, divisão 2, ligado/);
  // A seta atravessa para o trecho seguinte.
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  await expect(cell(page, 'Ganzá', 3, 1)).toBeFocused();
  await page.keyboard.press('Control+z');
  expect((await state(page)).undo).toBe(0);
  await page.locator('.hint, main').first().evaluate((el) => (el as HTMLElement).blur());
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).playback).toBe('tocando');
  await page.keyboard.press('Space');
  expect((await state(page)).playback).toBe('pausado');
});

test('mouse: clicar na grade não rouba o Espaço; arrastar na vertical muda a força', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await cell(page, 'Surdo', 1, 2).click();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).playback).toBe('tocando');
  await page.keyboard.press('Space');
  const b = (await cell(page, 'Surdo', 2, 1).boundingBox())!;
  await page.mouse.move(b.x + 15, b.y + 20);
  await page.mouse.down();
  await page.mouse.move(b.x + 16, b.y + 60, { steps: 6 });
  await page.mouse.up();
  await expect(cell(page, 'Surdo', 2, 1)).toHaveAttribute('aria-label', /força 65%/);
  await expect(page.getByRole('region', { name: /Ajustar/ })).toHaveCount(0);
});

test('200% de zoom continua utilizável', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 384 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Ajustar Surdo' }).click();
  await expect(page.getByRole('slider', { name: 'Volume' })).toBeVisible();
});
