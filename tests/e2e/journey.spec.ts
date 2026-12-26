import { expect, test } from '@playwright/test';

const tops = (page: import('@playwright/test').Page) =>
  page.locator('.card').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));

test('desktop: chapters pile up into five strips, and a strip jumps back to its chapter', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' }); // instant jumps
  await page.goto('./journey/');
  await expect(page.locator('.card.on .name')).toHaveText('Put everything in');

  await page.goto('./journey/#step-5');
  await expect.poll(() => tops(page)).toEqual([84, 132, 180, 228, 276]);
  await expect(page.locator('.card.on .name')).toHaveText('Answer at a glance');

  await page.locator('.strip').nth(1).click();
  await expect.poll(async () => (await tops(page)).slice(0, 2)).toEqual([84, 132]);
  await expect(page.locator('.card.on .name')).toHaveText('Say one thing');
});

for (const [width, height] of [[390, 664], [360, 640], [820, 1180]]) {
  test(`${width}x${height}: each chapter fits the screen and the next slides over it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./journey/');
    const cards = await page.locator('.card').evaluateAll((els) => els.map((c) => ({
      position: getComputedStyle(c).position,
      spill: c.querySelector('img')!.getBoundingClientRect().bottom - c.getBoundingClientRect().bottom,
      gap: c.querySelector('img')!.getBoundingClientRect().top - c.querySelector('.card-text')!.getBoundingClientRect().bottom,
    })));
    expect(cards).toHaveLength(5);
    for (const c of cards) {
      expect(c.position).toBe('sticky');
      expect(c.spill).toBeLessThanOrEqual(1);
      expect(c.gap).toBeGreaterThanOrEqual(0);
    }
  });
}

test('very short screens: chapters follow each other without sliding', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./journey/');
  expect(await page.locator('.card').first().evaluate((c) => getComputedStyle(c).position)).toBe('static');
});

test('About links to the design journey', async ({ page }) => {
  await page.goto('./about/');
  await page.getByRole('link', { name: 'Design journey' }).click();
  await expect(page.locator('h1')).toHaveText('Design journey.');
});
